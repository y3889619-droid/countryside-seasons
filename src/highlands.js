// Wild stands are inferred from aspect, drainage and road margins, outside
// the mapped parcels. All distances and seeds are local to the game world.
function createHighlands(THREE,scene,ground,valley,settlements){
  const T=THREE,{floor,max,min,sin,cos,abs,hypot,PI}=Math,{region:R}=valley
  const small=navigator.maxTouchPoints>0||navigator.hardwareConcurrency<=4
  let seed=329513
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
  const TAU=2*PI,clamp=x=>max(0,min(1,x))
  const group=new T.Group()
  group.name='Highland stands';group.userData.weather=false;scene.add(group)

  // Eight plant silhouettes in a generated atlas, with separate channels
  // for leaves, twigs and flower heads. Twigs remain after the leaves drop.
  const sheet=document.createElement('canvas')
  sheet.width=1024;sheet.height=512
  const ctx=sheet.getContext('2d')
  ctx.lineCap='round'
  function segment(x,y,u,v,w,color){
    ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath()
    ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
  }
  function leaf(x,y,a,w,h,c){
    ctx.fillStyle=c
    ctx.beginPath();ctx.ellipse(x,y,w,h,a,0,TAU);ctx.fill()
  }
  for(let k=0;k<8;k++){
    ctx.save()
    ctx.translate(256*(k%4),256*floor(k/4))
    ctx.beginPath();ctx.rect(4,4,248,248);ctx.clip()
    const scrub=k>=3,willow=k===2
    if(k<5){
      // Keep the silhouettes inside each atlas tile, with a feathered
      // irregular outer edge, even when side shoots spread very far.
      ctx.translate(128,246)
      ctx.scale(scrub?.66:.73,scrub?.95:1)
      ctx.translate(-128,-246)
      const ends=[]
      function branch(x,y,a,L,w,n){
        const u=x+sin(a)*L,v=y-cos(a)*L
        segment(x,y,u,v,w,'rgb(0,'+floor(101+rnd()*113)+',0)')
        if(n<2)ends.push([u,v])
        if(!n)return
        const count=n>1?3:2
        for(let i=0;i<count;i++){
          const da=(i/(count-1)-.5)*1.33+.45*(rnd()-.5)
          branch(u,v,a*.75+da,L*(.51+.34*rnd()),w*.54,n-1)
        }
      }
      if(scrub){
        for(let j=-4;j<5;j++)branch(128+16*sin(j*4),248,j*.3,50+16*rnd(),6,3)
      }else{
        segment(128,248,125,194,13,'#00ab00')
        for(let i=-2;i<=2;i++)branch(125,196+rnd()*18,i*(willow?.29:.41),53+11*rnd(),8,3)
      }
      for(const [x,y] of ends.sort((a,b)=>b[1]-a[1])){
        const tone=58+88*(1-y/256)+rnd()*35
        for(let i=0;i<14;i++){
          const t=i*2.4,d=17*rnd()**.6,l=min(255,floor(tone+96*rnd()))
          leaf(x+cos(t)*d,y+sin(t)*d*(willow?1.56:.87),willow?t*.011+1.25:t,
            willow?11:4+5*rnd(),willow?2.26:2+3*rnd(),'rgb('+l+',0,0)')
        }
      }
      // Bring a few thin forks forward through the open parts of the crown.
      if(!scrub)for(let j=0;j<6;j++)segment(126,202,113+rnd()*47,161-rnd()*34,1.8,'#009400')
    }else{
      for(let j=0;j<109;j++){
        const x=69+rnd()*118,h=(39+141*rnd())*(1-.004*abs(x-128)),lean=(x-128)*.89+66*rnd()-33
        const c='rgb('+floor(74+164*rnd())+',0,0)'
        const y=247-h,u=x+lean
        segment(x,248,x+lean*.29,247-.64*h,4.4,c)
        segment(x+lean*.29,247-.64*h,u,y,2.4,c)
        if(j%7===0){
          if(k===5)leaf(u,y,1.19,16,3.1,'#7777ff')
          else for(let i=0;i<6;i++)leaf(u+5*cos(i*1.047),y+4*sin(i*1.047),i*1.047,4.8,2.6,'#0000ff')
        }
      }
    }
    ctx.restore()
  }
  const atlas=new T.CanvasTexture(sheet)
  atlas.minFilter=T.LinearMipmapLinearFilter
  const weather={value:new T.Vector4()},wind={value:new T.Vector2()}
  const foliage=new T.MeshLambertMaterial({side:T.DoubleSide,map:atlas,alphaTest:.32})
  foliage.customProgramCacheKey=()=>'upland-shoots-v1'
  foliage.onBeforeCompile=s=>{
    s.uniforms.hillWeather=weather;s.uniforms.hillWind=wind
    const pre='uniform vec4 hillWeather;\nuniform vec2 hillWind;\nvarying vec4 hillPlant;\n'
    s.vertexShader=pre+s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal.y+=2.06;').replace('#include <begin_vertex>',[
      '#include <begin_vertex>',
      'vec3 base=instanceMatrix[3].xyz;',
      'float k=floor(instanceColor.x);',
      'float phase=hillWeather.x+.34*sin(base.x*.08+base.z*.24);',
      'hillPlant=vec4(k,phase,instanceColor.y,instanceColor.z);',
      'float gust=sin(dot(base.xz,vec2(.46,.28))+hillWind.x*1.83);',
      'float bend=pow(uv.y,2.)*hillWind.y*gust;',
      'transformed.y-=hillWeather.z*uv.y*(k<3.?.045:.18);',
      'transformed.x+=bend*(k<3.?.011:.054);'
    ].join('\n')).replace('#include <color_vertex>','')
    s.fragmentShader=pre+s.fragmentShader.replace('#include <color_fragment>','').replace('#include <map_fragment>',[
      'float k=hillPlant.x;',
      'float season=hillPlant.y;',
      'vec2 tile=vec2(mod(k,4.),1.-floor(k*.25));',
      'vec4 samplePlant=texture2D(map,(vMapUv+tile)*vec2(.25,.5));',
      'float bud=3.6+.4*mod(k,3.);',
      'float leaf=smoothstep(bud-.66,bud+1.,season)*(1.-smoothstep(16.,18.5,season));',
      'float flush=k<.5?smoothstep(2.9,4.,season)*(1.-smoothstep(5.,6.3,season)):0.;',
      'float heat=smoothstep(6.,9.,season);',
      'float fade=smoothstep(13.,16.3,season)+.36*hillWeather.w;',
      'vec3 tone=k<1.5?vec3(.125,.223,.061):k<2.5?vec3(.147,.238,.11):k<3.5?vec3(.172,.244,.094):k<4.5?vec3(.216,.235,.121):vec3(.254,.292,.101);',
      'tone*=mix(vec3(1.81,1.47,1.24),vec3(1.),heat)*hillPlant.z;',
      'tone=mix(tone,k<3.5?vec3(.521,.241,.058):vec3(.364,.264,.11),min(1.,fade));',
      'tone=mix(tone,vec3(.95,.64,.59),flush);',
      'vec3 ink=samplePlant.rgb/max(.05,samplePlant.a);',
      'vec3 shade=tone*ink.r*1.34+ink.g*vec3(.127,.082,.044);',
      'if(k>4.5){',
      ' shade=mix(shade,k<5.5?vec3(.58,.41,.178):k<6.5?vec3(.998,.824,.52):vec3(.59,.51,.85),ink.b*leaf);',
      ' shade=mix(vec3(.29,.212,.094)*ink.r,shade,leaf);',
      '}else{',
      ' samplePlant.a*=max(step(.12,ink.g),mix(step(3.5,k)*.29,1.,max(leaf,flush)));',
      '}',
      'shade*=1.-.32*hillWeather.y;',
      'float edge=length((vMapUv-vec2(.5,.452))*vec2(2.,1.53));',
      'samplePlant.a*=1.-smoothstep(.84,.974,edge);',
      'diffuseColor.rgb*=mix(shade,vec3(.851,.894,.92),hillWeather.z*smoothstep(.1,.69,vMapUv.y));',
      'diffuseColor.a*=samplePlant.a;'
    ].join('\n'))
  }
  function pool(name,g,m,n){
    const mesh=new T.InstancedMesh(g,m,n)
    mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.name=name
    mesh.count=0;mesh.userData.weather=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(mesh)
    return mesh
  }
  function leaves(layers){
    const p=[],uv=[],idx=[]
    for(let i=0;i<layers;i++){
      const t=i*PI/layers,u=cos(t),v=sin(t),j=i*4
      for(const y of [0,1])for(const x of [0,1]){
        // Fixed world-space silhouettes only beyond the last solid LOD.
        const tip=y*(i%2?.135:-.127)
        p.push((x-.5)*u-v*tip,y-.054,(x-.5)*v+u*tip)
        uv.push(x,y)
      }
      idx.push(j,j+1,j+2,j+2,j+1,j+3)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
    g.computeVertexNormals();return g
  }
  const distant=pool('Slope thickets',leaves(2),foliage,small?17400:27000)
  // The first two LODs share a branching skeleton and leaf anchors. Each
  // blade folds along its midrib. Deciduous foliage collapses to its own
  // twig in winter, leaving continuous branch collars and the bare fork.
  // A real shoot supports a spray of leaves. Paint the fine veins into its
  // curved surface, maintaining a detailed silhouette even from underneath.
  function leafletTexture(){
    const c=document.createElement('canvas');c.width=c.height=256
    const pen=c.getContext('2d')
    pen.lineCap='round'
    function twig(x,y,u,v,w){
      pen.beginPath();pen.moveTo(x,y);pen.lineTo(u,v)
      pen.lineWidth=w;pen.strokeStyle='#918674';pen.stroke()
    }
    function fan(x,y,a,r,w,c){
      pen.save();pen.translate(x,y);pen.rotate(a)
      pen.beginPath();pen.moveTo(0,0)
      pen.bezierCurveTo(r*.2,-w,r*.69,-w*.93,r,0)
      pen.bezierCurveTo(r*.51,w,r*.21,w*.92,0,0)
      const tint=pen.createLinearGradient(0,-w,0,w)
      tint.addColorStop(0,'#828282');tint.addColorStop(.49,c)
      tint.addColorStop(.51,'#acacac');tint.addColorStop(1,c)
      pen.fillStyle=tint;pen.fill()
      pen.beginPath();pen.moveTo(0,0);pen.lineTo(r*.94,0)
      pen.strokeStyle='#d8d8d8';pen.lineWidth=1.4;pen.stroke()
      pen.restore()
    }
    twig(128,254,127,39,4.5)
    for(let j=0;j<7;j++){
      const y=224-25*j
      for(const side of [-1,1]){
        const span=18+30*sin(j*.46)
        const u=128+side*span,v=y-29+6*sin(j*11+side)
        twig(128,y,u,v,2.9)
        for(let i=0;i<3;i++){
          const f=.45+.275*i
          const a=side===1?-.32-.46*i:PI+.28+.46*i
          const col=128+Math.floor(110*(.5+.5*cos(j*7+side*2+i*3)))
          fan(128+f*(u-128),y+(v-y)*f,a,30+(span*.7),16+span*.23,'rgb('+col+','+col+','+col+')')
        }
      }
    }
    fan(128,68,-1.56,63,23,'#dddddd')
    return new T.CanvasTexture(c)
  }
  const living=new T.MeshLambertMaterial({side:T.DoubleSide,map:leafletTexture(),alphaTest:.27})
  living.customProgramCacheKey=()=>'upland-branches-v2'
  living.onBeforeCompile=s=>{
    s.uniforms.hillWeather=weather;s.uniforms.hillWind=wind
    s.vertexShader=`
      uniform vec4 hillWeather;
      uniform vec2 hillWind;
      attribute vec3 joint;
      attribute vec2 surface;
      varying float sprayMask;
    `+s.vertexShader.replace('#include <color_vertex>','').replace('#include <begin_vertex>',`
      vec3 base=instanceMatrix[3].xyz;
      float k=floor(instanceColor.x);
      float age=hillWeather.x+.34*sin(base.x*.08+base.z*.24);
      float ice=hillWeather.z;
      float bloom=k<.5?smoothstep(2.9,4.,age)*(1.-smoothstep(5.,6.3,age)):0.;
      float bud=3.6+.4*mod(k,3.);
      float growth=smoothstep(bud-.66,bud+1.,age)*(1.-smoothstep(16.,18.5,age));
      float heat=smoothstep(6.,9.,age);
      float fade=clamp(smoothstep(13.,16.3,age)+.36*hillWeather.w,0.,1.);
      bool wood=surface.x<.5,herb=k>4.5;
      sprayMask=wood||herb?0.:1.;
      vec3 leaf=k<1.5?vec3(.125,.223,.061):k<2.5?vec3(.147,.238,.11):
        k<3.5?vec3(.172,.244,.094):k<4.5?vec3(.216,.235,.121):vec3(.254,.292,.101);
      leaf*=mix(vec3(1.81,1.47,1.24),vec3(1.),heat)*instanceColor.y;
      leaf=mix(leaf,k<3.5?vec3(.521,.241,.058):vec3(.364,.264,.11),fade);
      float size=max(growth,bloom);
      if(herb){
        leaf=mix(vec3(.29,.212,.094),leaf,growth);
        size=.68+.32*growth;
        if(surface.x>1.5){
          leaf=k<5.5?vec3(.58,.41,.178):k<6.5?vec3(.998,.824,.52):vec3(.49,.38,.85);
          size=growth*(1.-smoothstep(12.,15.5,age));
        }
      }else if(wood){
        leaf=vec3(.127,.082,.044)*instanceColor.y;size=1.;
      }else{
        leaf=mix(leaf,vec3(.95,.64,.59),bloom);
      }
      vec3 transformed=joint+(position-joint)*size;
      float h=max(transformed.y,0.);
      float gust=sin(dot(base.xz,vec2(.46,.28))+hillWind.x*1.83);
      float flutter=sin(dot(joint,vec3(13.,7.,-19.))+hillWind.x*3.15);
      transformed.x+=h*h*hillWind.y*(gust*(k<3.?.011:.054)+flutter*.042*(position.y-joint.y)*size);
      transformed.y-=ice*h*(k<3.?.137*length(transformed.xz):.132);
      float glaze=ice*(wood?.29:.85)*smoothstep(.04,.49,h)*(.46+.54*abs(normal.y));
      vColor.rgb=mix(leaf*surface.y*(1.-.32*hillWeather.y),vec3(.851,.894,.92),glaze);
    `)
    s.fragmentShader='varying float sprayMask;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      if(sprayMask>.5){
        vec2 leafUV=vMapUv;
        leafUV.x=.5+(leafUV.x-.5)/max(.12,1.-abs(2.*leafUV.y-1.));
        vec4 spray=texture2D(map,leafUV);
        diffuseColor.a*=spray.a;
        diffuseColor.rgb*=1.43*spray.r/max(.32,spray.a);
      }
    `)
    if(typeof openCanopyView==='function')openCanopyView(s,'sprayMask>.5')
  }
  const hillForks=[]
  function specimen(family,detail){
    const p=[],pivot=[],surface=[],uv=[],idx=[],V=T.Vector3
    // Local sequence leaves the placement seed unaffected by device quality.
    let seq=462716+family*3911
    const dice=()=>((seq=seq*16807%2147483647)/2147483647)
    const step=(o,a,r,h)=>new V(o.x+r*cos(a),o.y+h,o.z+r*sin(a))
    function vert(v,o,kind,shade,u=.5,t=.5){
      uv.push(u,t)
      p.push(v.x,v.y,v.z);pivot.push(o.x,o.y,o.z);surface.push(kind,shade)
      return p.length/3-1
    }
    function shoot(a,b,width,tip,n,kind=0){
      const dir=b.clone().sub(a).normalize()
      const u=new V().crossVectors(dir,new V(0,0,1)).normalize(),v=new V().crossVectors(dir,u)
      const start=p.length/3
      for(let i=0;i<n;i++){
        const angle=i*TAU/n,axis=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle))
        const foot=a.clone().addScaledVector(dir,-.42*width)
        const crown=b.clone().addScaledVector(dir,.38*tip)
        vert(foot.addScaledVector(axis,width),a,kind,.63+.24*cos(i*7.1))
        vert(crown.addScaledVector(axis,tip),b,kind,.94+.23*sin(i*3.1))
        const j=start+i*2,k=start+((i+1)%n)*2
        idx.push(j,k,k+1,j,k+1,j+1)
      }
    }
    function blade(o,a,r,h,width,lift,kind=1,lit=1){
      const mid=step(o,a,r*.47,h*.57+lift)
      const j=vert(o,o,kind,.47*lit,.5,0)
      vert(step(mid,a+PI/2,width,-width*.41),o,kind,.78*lit,0,.5)
      vert(step(o,a,r,h),o,kind,1.29*lit,.5,1)
      vert(step(mid,a-PI/2,width,-width*.22),o,kind,.98*lit,1,.5)
      if(detail){
        vert(mid,o,kind,1.12*lit)
        idx.push(j,j+1,j+4,j+4,j+1,j+2,j,j+4,j+3,j+4,j+2,j+3)
      }else idx.push(j,j+1,j+2,j,j+2,j+3)
    }
    const root=new V(0,-.055,0),tree=family<2,willow=family===1
    if(family===3){
      for(let i=0;i<27;i++){
        const a=i*2.4,s=step(root,a,dice()*.16,0)
        blade(s,a,.08+.21*dice(),.31+.45*dice(),.012+.017*dice(),.086)
        if(i>=4)continue
        const tip=step(s,a,.133,.72+dice()*.31)
        shoot(s,tip,.007,.004,3,1)
        for(let j=0;j<7;j++)blade(tip,j*TAU/7,.054,.017+.026*cos(j),.021,.008,2)
      }
    }else{
      const elbow=tree?new V(.016,.17,0):root,hub=tree?new V(-.016,.323,.012):root
      if(tree){
        shoot(root,elbow,.028,.021,detail?8:5)
        shoot(elbow,hub,.021,.017,detail?7:4)
      }
      const n=tree?7:9
      for(let i=0;i<n;i++){
        const a=i*2.4+.46*dice(),top=i===n-1
        const bend=step(hub,a,top?.033:.071+.058*dice(),tree?.11+.081*dice():.29+.18*dice())
        const tip=step(bend,a+.74*dice()-.31,top?.041:.091+.071*dice(),tree?top?.268:.11+.096*dice():.23+.18*dice())
        if(family===0&&detail)hillForks.push([bend,tip])
        shoot(hub,bend,tree?.013:.014,.008,detail?5:3)
        shoot(bend,tip,.008,.004,3)
        for(let j=0;j<4;j++){
          const angle=a+2.4*j
          const base=j===3?bend:tip
          const end=step(base,angle,.051+.074*dice(),willow&&j%2?-.18: .026+.105*dice())
          if(detail||j%2===0)shoot(base,end,.0045,.0017,3)
          for(let l=0;l<13;l++){
            const at=base.clone().lerp(end,.18+.82*dice())
            const r=.055+.078*dice(),h=willow?-.126*dice():.245*dice()-.103
            if(!detail&&l%3!==0)continue
            const f=detail?1:1.38
            blade(at,angle+l*2.4,r*f,h*f,(willow?.033:.061)*f,.024,1,.69+.42*at.y)
          }
        }
      }
    }
    const g=new T.BufferGeometry()
    for(const [name,data,count] of [['position',p,3],['joint',pivot,3],['surface',surface,2],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,count))
    g.setIndex(idx);g.computeVertexNormals()
    return g
  }
  const stands=['Timber forks','Willow streamers','Sagebrush','Meadow blades'].map((name,family)=>{
    const pair=[pool(name,specimen(family,true),living,[23,13,34,198][family])]
    if(family<3)pair.push(pool(name+' outer',specimen(family,false),living,[68,34,68][family]))
    return pair
  })
  const stones=new T.MeshLambertMaterial({color:0xb29c7c})
  const rock=pool('Rubble',new T.DodecahedronGeometry(.5,0),stones,small?225:440)
  const shadow=new T.MeshBasicMaterial({color:0x261d0e,transparent:true,opacity:.29,
    depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1})
  shadow.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 hillUv;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhillUv=uv;')
    s.fragmentShader='varying vec2 hillUv;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.a*=1.-smoothstep(.06,.48,length(hillUv-.5));')
  }
  const roots=pool('Plant shadows',new T.PlaneGeometry(1,1).rotateX(-PI/2),shadow,small?4870:7120)
  const tint=new T.Color(),matrix=new T.Matrix4(),size=new T.Vector3()
  for(const m of [distant,...stands.flat()])m.setColorAt(0,tint)
  const key=(i,j)=>i*131072+j
  const parcels=R.parcels.map(([,,p])=>{
    const a=p.map(r=>r[0]),b=p.map(r=>r[1])
    return {p,l:min(...a)-2,r:max(...a)+2,b:min(...b)-2,t:max(...b)+2}
  })
  function tilled(x,y){
    if(x>179&&x<193&&y>-225&&y< -216||x>235&&x<252&&y> -32&&y< -17)return true
    for(const {p,l,r,b,t} of parcels){
      if(x<l||x>r||y<b||y>t)continue
      let inside=false
      for(let i=0,j=p.length-1;i<p.length;j=i++){
        const [a,b]=p[j],[u,v]=p[i],dx=u-a,dy=v-b
        if((v>y)!==(b>y)&&x<a+dx*(y-b)/dy)inside=!inside
        const q=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1))
        if((x-a-dx*q)**2+(y-b-dy*q)**2<2.89)return true
      }
      if(inside)return true
    }
    return false
  }
  const cells=new Map()
  // Generate a repeatable local tile on demand, including distant hamlets.
  // Large sloping clumps follow contour lines; the largest trees favour
  // damp hollows. Small isolated drought-tolerant shrubs fill the dry cuts.
  function tile(i,j){
    const id=key(i,j)
    if(cells.has(id))return cells.get(id)
    seed=1+((i*3271163+j*823853+2147483646)%2147483646)
    const items=[]
    const bank=id=>id>1.87?1:id>.95?0:2
    function add(x,y,k,h){
      if(abs(x)>R.limit-2||abs(y)>R.limit-2||hypot(x,y)<83||hypot(x-40,y-18)<26)return
      const r=k<3?2.15:.71
      if((valley.lane(x,y)?.edge??99)<r||valley.water(x,y)!=null||!settlements.free(x,y,2.48))return
      if(x> -30&&x<44&&y> -99&&y< -40||x> -96&&x< -41&&y> -15&&y<24)return
      if(abs(x)<760&&abs(y)<760&&tilled(x,y))return
      if(R.schools.some(p=>hypot(x-p.x,y-p.y)<p.r+3)||R.spots.some(p=>hypot(x-p.x,y-p.y)<(k<3?11:3.6)))return
      const z=ground(x,y)
      if(x> -610&&x<418&&y> -530&&y<202&&z<R.level-R.base+1.31&&valley.lakeside(x,y))return
      const dx=(ground(x+.8,y)-ground(x-.8,y))*.625,dz=(ground(x,y-.8)-ground(x,y+.8))*.625
      const slope=hypot(dx,dz)
      if(slope>(k<3?.72:1.38))return
      const w=h*(k===2?1.14:k<2?1.31:k<5?1.41:1.22)*(.82+.36*rnd())
      items.push({x,y,k,h,z,w,dx,dz,c:.71+.48*rnd(),a:rnd()*TAU})
    }
    const X=i*128,Y=j*128
    for(let s=0;s<38;s++){
      const x=X+128*rnd(),y=Y+128*rnd(),z=ground(x,y)
      const dx=ground(x+10,y)-ground(x-10,y),dy=ground(x,y+10)-ground(x,y-10)
      const t=Math.atan2(dx,-dy),u=cos(t),v=sin(t)
      const hollow=.25*(ground(x+23,y)+ground(x-23,y)+ground(x,y+23)+ground(x,y-23))-z
      const shade=sin(.026*x+.048*y)+.77*cos(.019*y-.041*x)
      const slope=hypot(dx,dy)*.05
      const lane=valley.lane(x,y,true)
      const gorge=lane&&!lane.road.road&&lane.edge<15
      const road=lane&&lane.road.road&&lane.edge<8
      const damp=hollow*.48+shade+.18*dy+(gorge?1.6:0)
      if(!road&&!gorge&&rnd()>(slope>.08?.54:.22)+max(-.14,min(.33,damp*.115)))continue
      const tall=s<13&&damp>.37&&slope<.52
      const n=tall?6+floor(rnd()*7):8+floor(rnd()*13)
      const species=bank(damp)
      for(let q=0;q<n;q++){
        const a=(rnd()-.5)*(tall?42:24),b=(rnd()-.5)*12
        const px=x+a*u+b*v,py=y+a*v-b*u
        if(tall&&q%3!==2)add(px,py,rnd()<.69?species:rnd()<.6?0:1,3.55+rnd()*4.61)
        else if(q%3===0)add(px,py,rnd()<.43?3:4,.61+rnd()*1.46)
        else if(q===1&&slope>.18)add(px,py,8,.48+1.23*rnd())
        else add(px,py,rnd()<.74?5:rnd()<.6?6:7,.35+.75*rnd())
      }
    }
    // Small grass drifts, low stones and scattered fruit trees on the
    // verges and side channels; leave the road itself open.
    for(const [x,y,u,v,stream] of margins.get(id)||[]){
      const side=rnd()<.5?-1:1
      for(let m=0;m<18;m++){
        const d=side*(stream?1+rnd()*15:2.8+6*rnd()),t=15*rnd()-7.5
        const a=x+u*t+v*d,b=y+v*t-u*d
        if(m===0&&rnd()<.51)add(a,b,stream?2:0,3.51+3.12*rnd())
        else if(m%5===0)add(a,b,8,.21+rnd()*.81)
        else if(m%4===0)add(a,b,rnd()<.5?3:4,.82+rnd()*1.18)
        else add(a,b,rnd()<.67?5:rnd()<.5?6:7,.33+rnd()*.73)
      }
    }
    cells.set(id,items)
    return items
  }
  const margins=new Map()
  function scatterLine(p,stream){
    let left=0
    for(let i=1;i<p.length;i++){
      const [x,y]=p[i-1],[a,b]=p[i],l=hypot(a-x,b-y)
      if(l<.01)continue
      const u=(a-x)/l,v=(b-y)/l
      for(;left<l;left+=(stream?4:7)+rnd()*(stream?10:21)){
        const A=x+left*u,B=y+left*v,id=key(floor(A/128),floor(B/128))
        if(!margins.has(id))margins.set(id,[])
        margins.get(id).push([A,B,u,v,stream])
      }
      left-=l
    }
  }
  for(const p of R.gorges)scatterLine(p,true)
  for(const r of R.roads)scatterLine(r.points,false)
  const full=m=>m.count>=m.instanceMatrix.count
  const meshes=[...stands.flat(),distant,roots,rock]
  let lastX=Infinity,lastY=Infinity,prev=-1
  // Retain only roots actually drawn near the player. The hillside generator
  // can evict and recreate its tiles without losing the cleared positions.
  const nearby=[],trunks=[],removed=new Set()
  function free(x,y,r=.22){
    for(const p of trunks)if(!p.removed&&(x-p.x)**2+(y-p.y)**2<(p.radius+r)**2)return false
    return true
  }
  const plantCode=(x,y)=>Math.round(x*100)*1048576+Math.round(y*100)
  function setPlant(point,cut){
    const id=plantCode(point.x,point.y)
    point.removed=cut
    for(const p of nearby)if(plantCode(p.x,p.y)===id)p.removed=cut
    if(cut)removed.add(id);else removed.delete(id)
    lastX=Infinity
  }
  function gatherable(x,y,r,visit){
    for(const p of nearby){
      const d=(p.x-x)**2+(p.y-y)**2
      if(d<=r*r)visit(p,d)
    }
  }
  function tick(dt,time,s={}){
    const {cal={},w={},snow=0,x=0,y=0}=s
    const map=s.mode==='map',r=map?(s.range||0):0
    const ice=clamp(Math.sqrt(snow/31)+(w.glaze?.96:w.frost?.16:0)),wet=clamp((w.mm||0)/3.5)
    weather.value.set((cal.term??6)+(cal.offset||0)/(cal.length||15),wet,ice,clamp(1-(s.moisture??46)/27))
    wind.value.set(time,.47+min(2.31,(w.wind||0)*.25))
    stones.color.setHex(0xb29c7c).multiplyScalar(1-.38*wet).lerp(tint.setHex(0xdae2e8),ice*.88)
    shadow.opacity=.30-.15*ice
    const tier=map?0:(s.tier||0),zoom=map?floor(r/168):-1-tier
    if(hypot(x-lastX,y-lastY)<(map?12:5+tier)&&zoom===prev)return
    lastX=x;lastY=y;prev=zoom;nearby.length=0;trunks.length=0
    for(const m of meshes)m.count=0
    const far=(small?955:1260)*(1-.105*tier)
    const herbLimit=(small?146:206)**2,shrubLimit=(small?369:534)**2,maxDistance=far*far
    const lod=(small?1.58:1)*(1+.24*tier)
    const order=[]
    for(let i=floor((x-far)/128);i<=floor((x+far)/128);i++)
    for(let j=floor((y-far)/128);j<=floor((y+far)/128);j++){
      const d=hypot((i+.5)*128-x,(j+.5)*128-y)
      if(d<far+95)order.push({i,j,d})
    }
    order.sort((a,b)=>a.d-b.d)
    for(const {i,j,d} of order){
      if(full(distant)&&d>282)break
      for(const p of tile(i,j)){
        const k=p.k
        const range=(p.x-x)**2+(p.y-y)**2
        if(range>maxDistance||k>4&&range>herbLimit||k>2&&(range>shrubLimit||r>610))continue
        const q=Math.sqrt(range)
        if(k===8){
          if(!full(rock)&&q<99){
            matrix.makeRotationY(p.a).scale(size.set(p.w,p.h*.88,p.w*.82)).setPosition(p.x,p.z+.069,-p.y)
            rock.setMatrixAt(rock.count++,matrix)
          }
          continue
        }
        const family=k<2?0:k===2?1:k<5?2:3
        const [close,mid]=stands[family]
        const distance=max(q,r*.76)*lod
        const m=distance<(k<3?56:k<5?26:31)&&!full(close)?close:
          mid&&distance<(k<3?179:66)&&!full(mid)?mid:distant
        if(full(m))continue
        if(removed.size&&removed.has(plantCode(p.x,p.y)))continue
        if(q<37&&!map&&(k<3||k>4)){
          p.removed=false
          if(!p.id){
            p.id='h'+k+':'+plantCode(p.x,p.y)
            p.hill=true;p.herb=k>4;p.fruit=k===0
            p.kind=k===0?0:k===2?6:5;p.radius=.028*p.h
            if(!p.herb){
              const u=cos(p.a)*p.w,v=sin(p.a)*p.w
              p.bole=[p.x+.016*u,p.z-.024+.17*p.h,p.y+.016*v,
                p.x-.016*u+.012*v,p.z-.024+.323*p.h,p.y-.016*v-.012*u]
            }
            if(p.fruit){
              const u=cos(p.a)*p.w,v=sin(p.a)*p.w
              p.anchors=hillForks.map(pair=>pair.flatMap(o=>[p.x+o.x*u+o.z*v,p.z-.024+o.y*p.h,-p.y-o.x*v+o.z*u]))
            }
          }
          nearby.push(p)
          if(!p.herb)trunks.push(p)
        }
        matrix.makeRotationY(p.a).scale(size.set(p.w,p.h,p.w)).setPosition(p.x,p.z-.024,-p.y)
        m.setMatrixAt(m.count,matrix);m.setColorAt(m.count++,tint.setRGB(k+.1,p.c,1))
        if(k<5&&q<516&&!full(roots)){
          const a=p.w*(k<3?1.16:.98),b=a*.81
          matrix.set(a,0,0,p.x,p.dx*a,1,p.dz*b,p.z+.031,0,0,b,-p.y,0,0,0,1)
          roots.setMatrixAt(roots.count++,matrix)
        }
      }
    }
    for(const m of meshes){
      m.visible=m.count>0
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
    if(cells.size>545){
      const keep=new Set(order.map(t=>key(t.i,t.j)))
      for(const id of cells.keys())if(!keep.has(id))cells.delete(id)
    }
  }
  return {tick,gatherable,setPlant,free,trunks}
}

