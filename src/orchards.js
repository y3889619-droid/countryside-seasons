/* Local planting plan in east / north metres. The orchard outlines guide
   stand placement. Individual trunks, species and canopy sizes are inferred. */
function createOrchards(THREE,scene,ground,valley,transit,settlements){
  const T=THREE,V=T.Vector3,{sin,cos,max,min,abs,hypot,floor,PI}=Math
  let seed=4782931
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const smooth=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
  const group=new T.Group();group.name='Farm trees and orchards';group.userData.weather=false;scene.add(group)
  const texN=128,texW=texN*5,data=new Uint8Array(texW*texN*4)
  // Paint elliptical leaves and five-petalled flowers. Red stores luminance,
  // green selects the heart of a flower, blue the grass flower heads.
  function oval(slot,x,y,w,h,a,l,g=0,b=0){
    const r=max(w,h),u=cos(a),v=sin(a)
    for(let j=max(0,floor(y-r));j<=min(texN-1,y+r);j++){
      for(let i=max(0,floor(x-r));i<=min(texN-1,x+r);i++){
        const dx=i-x,dy=j-y,s=(dx*u+dy*v)/w,t=(dy*u-dx*v)/h
        if(s*s+t*t>1)continue
        const k=4*(slot*texN+j*texW+i)
        data[k]=min(255,l*(1+.16*t));data[k+1]=g;data[k+2]=b;data[k+3]=255
      }
    }
  }
  function flower(slot,x,y,r,b=0){
    const a=rand()*PI,l=157+rand()*74
    for(let j=0;j<5;j++){
      const t=a+2*PI*j/5
      oval(slot,x+.60*r*cos(t),y+.60*r*sin(t),.64*r,.51*r,t,l,0,b)
    }
    oval(slot,x,y,.373*r,.373*r,0,221,255,b)
  }
  for(let j=0;j<22;j++){
    const a=j*2.40,h=16+rand()*31
    for(let i=0;i<8;i++){
      const t=i/8,r=h*(.38+t*.62)
      const x=64+r*cos(a)+rand()*13-6,y=64+r*sin(a)+rand()*13-6
      oval(0,x,y,6+rand()*5,2.5+rand()*2,a+(i%2?1:-1)*.72,95+rand()*155)
      if(i%2===0)flower(1,x,y,3+rand()*2.9)
    }
  }
  for(let i=0;i<31;i++){
    const a=(rand()-.5)*1.22,h=40+rand()*70,x=37+rand()*56
    oval(2,x+.45*h*sin(a),.44*h*cos(a),.59*h,1.2+rand()*1.6,PI/2-a,100+rand()*135)
    if(i%5===0)flower(2,x+h*sin(a),h*cos(a),3+rand()*3,255)
  }
  // The fourth tile has long, narrow blades carried on hanging shoots.
  for(let j=0;j<16;j++){
    const x0=13+rand()*101,d=rand()*24-12
    for(let i=0;i<11;i++){
      const y=116-i*9-rand()*7,x=x0+d*(1-y/120)
      oval(3,x,y,8+rand()*8,1.4+rand()*1.48,PI*.5+(i%2?1:-1)*(.3+rand()*.51),101+rand()*145)
    }
  }
  // Seed a few ripe fruits into the second broadleaf tile.
  for(let y=0;y<texN;y++){
    const i=4*y*texW
    data.copyWithin(i+texN*16,i,i+texN*4)
  }
  for(const [x,y] of [[39,67],[78,83],[85,37]]){
    oval(4,x,y,5.8,6.4,.1,146,255)
    oval(4,x-1.7,y+2,2.3,2.2,-.3,234,255)
    oval(4,x,y+6,.67,3,.3,90)
  }
  const tex=new T.DataTexture(data,texW,texN,T.RGBAFormat)
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  const shift={value:new T.Vector4()},climate={value:new T.Vector4()},growth={value:new T.Vector4()}
  const uniforms={orchardShift:shift,orchardClimate:climate,orchardState:growth}
  const pre='uniform vec4 orchardShift, orchardClimate, orchardState;\n'
  const limbShader=pre+`attribute vec4 rootStem;
    vec3 swayFork(vec3 p){
      if(rootStem.w<.01)return p;
      float level=clamp((p.y-rootStem.y)/rootStem.w,0.,1.);
      vec2 arm=p.xz-rootStem.xz;
      float tip=smoothstep(.035,.33,length(arm)/rootStem.w)*level;
      float load=tip*orchardClimate.z;
      float gust=sin(orchardClimate.x*1.76+rootStem.x*.073+rootStem.z*.2);
      p.xz+=arm*load*.067+vec2(1.,.37)*level*level*gust*orchardClimate.y*.009*rootStem.w;
      p.y-=rootStem.w*.103*load;
      return p;
    }
  `
  const wood=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  wood.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader=limbShader+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=swayFork(position);')
      .replace('#include <color_vertex>',`
      #include <color_vertex>
      vColor.rgb*=1.0-orchardClimate.w*.28;
      vColor.rgb=mix(vColor.rgb,vec3(.82,.85,.88),smoothstep(.21,.76,normal.y)*orchardClimate.z);`)
  }
  const APRICOT=0,PEACH=1,POPLAR=4,ELM=5,WILLOW=6,APPLE=7
  // The bloom, bud-break and leaf drop are offset by species and stand.
  // Compact irregular whorls live inside the sprays for distant views.
  const cardVertex=`
    float kind=treeType;
    bool grass=kind>1.5&&kind<3.5;
    float phase=orchardState.x+.21*sin(dot(rootStem.xz,vec2(.49,.72)));
    float bloom=kind<1.5||kind>6.5?1.:0.;
    float start=kind>6.5?4.85:kind>.5?4.26:3.82;
    bloom*=smoothstep(start-.8,start+.52,phase)*(1.-smoothstep(start+1.05,start+1.93,phase));
    float bud=kind>5.5&&kind<6.5?3.25:kind>3.5&&kind<5.5?3.92:start+1.04;
    float leaf=smoothstep(bud-.64,bud+1.14,phase)*(1.-smoothstep(16.15,18.41,phase));
    float size=grass?orchardShift.w:max(leaf,bloom);
    size*=1.-orchardState.y*(grass?.41:.12);
    float fall=smoothstep(12.88,16.14,phase+.27*sin(rootStem.x));
    plant=vec4(treeType,bloom,fall,phase);
    vec3 transformed=swayFork(pivot)+(position-pivot)*size;
    transformed.x+=orchardClimate.y*(.017+.031*float(grass))*uv.y*size*
      sin(orchardClimate.x*2.68+position.x*.83-position.z*1.26+uv.y*.6);
  `
  const colorMap=`
    float kind=plant.x;
    bool grass=kind>1.5&&kind<3.5;
    bool willow=kind>5.5&&kind<6.5;
    float bloom=plant.y;
    bool ripe=kind>6.5&&plant.w>12.7&&plant.w<16.4;
    float slot=grass?2.:willow?3.:ripe?4.:0.;
    vec4 spray;
    {
      vec2 st=vec2((vMapUv.x+slot)*.2,vMapUv.y);
      spray=texture2D(map,st);
      if(bloom>.001)spray=mix(spray,texture2D(map,vec2((vMapUv.x+1.)*.2,vMapUv.y)),bloom);
    }
    spray.rgb/=max(.34,spray.a);
    if(!grass)spray.a*=1.-smoothstep(.355,.498,length(vMapUv-.5));
    vec3 spring=willow?vec3(.286,.352,.18):kind<4.5?vec3(.306,.366,.135):vec3(.234,.30,.115);
    vec3 summer=willow?vec3(.153,.245,.112):kind>4.5?vec3(.106,.202,.068):vec3(.147,.251,.075);
    vec3 autumn=kind>3.5&&kind<4.5?vec3(.772,.482,.064):willow?vec3(.452,.348,.082):vec3(.563,.245,.036);
    vec3 leaf=mix(mix(spring,summer,smoothstep(5.2,8.4,plant.w)),autumn,plant.z);
    leaf=mix(leaf,vec3(.332,.262,.094),orchardState.y*(grass?.73:.36));
    vec3 petal=kind>6.5?vec3(.98,.862,.81):kind>.5?vec3(.956,.46,.507):vec3(.975,.757,.681);
    petal=mix(petal,vec3(.63,.153,.042),spray.g);
    vec3 tone=mix(leaf,petal,bloom);
    if(ripe)tone=mix(tone,vec3(.712,.076,.012),spray.g);
    if(grass)tone=mix(leaf,mix(vec3(1.,.7,.15),vec3(1.,.92,.7),step(2.5,kind)),spray.b);
    tone*=spray.r*1.17*(1.-.29*orchardClimate.w);
    diffuseColor.rgb*=mix(tone,vec3(.91,.95,.96),orchardClimate.z*.81);
    diffuseColor.a*=spray.a;
  `
  const sprays=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:tex,alphaTest:.225})
  const depth=new T.MeshDepthMaterial({map:tex,alphaTest:.225,depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  const depthMap=`
    {
      float slot=plant.x>5.5&&plant.x<6.5?3.:plant.y>.5?1.:0.;
      diffuseColor.a*=texture2D(map,vec2((vMapUv.x+slot)*.2,vMapUv.y)).a*(1.-smoothstep(.355,.498,length(vMapUv-.5)));
    }
  `
  function paint(s,fragment){
    Object.assign(s.uniforms,uniforms)
    s.vertexShader=limbShader+'attribute vec3 pivot;attribute float treeType;varying vec4 plant;\n'+
      s.vertexShader.replace('#include <begin_vertex>',cardVertex)
    s.fragmentShader=pre+'varying vec4 plant;\n'+s.fragmentShader.replace('#include <map_fragment>',fragment)
  }
  sprays.onBeforeCompile=s=>paint(s,colorMap)
  depth.onBeforeCompile=s=>paint(s,depthMap)
  const contact=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const trunks=new Map(),zones=[],key=(i,j)=>i*32768+j
  function free(x,y,r=.22){
    const a=floor(x/8),b=floor(y/8)
    for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
      const cell=trunks.get(key(i,j))
      if(cell)for(const p of cell)if((x-p.x)**2+(y-p.y)**2<(r+p.radius)**2)return false
    }
    return true
  }
  const up=new V(0,1,0),col=new T.Color()
  const fresh=()=>({p:[],stem:[],c:[],i:[],lo:[],uv:[],pivot:[],type:[]})
  let bark=fresh(),cards=fresh(),shade=fresh(),barkTone=0x664c31
  // Follow the measured ground surface. A tight contact ring remains
  // under the bole after the directional shadow pass leaves the area.
  function shadeRoot(x,y,z,r){
    const base=shade.p.length/3,n=10
    shade.p.push(x,z+.023,-y);shade.c.push(.015,.011,.006,.63)
    for(let j=0;j<3;j++){
      for(let i=0;i<n;i++){
        const a=i*2*PI/n,reach=(.86+rand()*.25)*[.18,.56,1.16][j]*r
        const u=x+cos(a)*reach,v=y+sin(a)*reach
        shade.p.push(u,ground(u,v)+.023,-v)
        shade.c.push(.019,.023,.009,[.42,.21,0][j])
        const l=base+1+j*n+i,m=base+1+j*n+(i+1)%n
        if(!j)shade.i.push(base,l,m)
        else shade.i.push(l-n,l,m,l-n,m,m-n)
      }
    }
  }
  function finishShade(){
    if(!shade.i.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(shade.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(shade.c,4))
    g.setIndex(shade.i);g.computeBoundingSphere()
    const o=new T.Mesh(g,contact);o.name='Root contact';o.renderOrder=1;group.add(o)
    zones.push({o,range:285,bounds:g.boundingSphere,shadow:true})
    shade=fresh()
  }

  function batch(name,range){
    for(const b of [bark,cards]){
      if(!b.i.length)continue
      const g=new T.BufferGeometry(),isCard=b===cards
      function add(n,d,k=3){g.setAttribute(n,new T.Float32BufferAttribute(d,k))}
      add('position',b.p);add('color',b.c);add('rootStem',b.stem,4);g.setIndex(b.i)
      if(isCard){add('uv',b.uv,2);add('pivot',b.pivot);add('treeType',b.type,1)}
      g.computeVertexNormals();g.computeBoundingSphere()
      const o=new T.Mesh(g,isCard?sprays:wood);o.name=name+(isCard?'_flowers':'_branches')
      o.receiveShadow=true;if(isCard)o.customDepthMaterial=depth
      group.add(o)
      const low=b.lo.length?new T.BufferAttribute(new g.index.array.constructor(b.lo),1):g.index
      zones.push({o,isCard,range,bounds:g.boundingSphere,high:g.index,low})
    }
    finishShade()
    bark=fresh();cards=fresh()
  }
  function branch(a,b,r,t,n){
    const k=bark.p.length/3,d=b.clone().sub(a).normalize()
    const u=new V().crossVectors(d,abs(d.y)>.97?new V(1,0,0):up).normalize()
    const v=new V().crossVectors(d,u)
    col.setHex(barkTone).multiplyScalar(.81+rand()*.32)
    for(let i=0;i<n;i++){
      const angle=2*i*PI/n,q=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle))
      const l=i*2+k,m=((i+1)%n)*2+k,s=.59+.6*rand()
      for(const [p,w] of [[a,r],[b,t]]){
        bark.p.push(p.x+w*q.x,p.y+w*q.y,p.z+w*q.z)
        bark.c.push(col.r*s,col.g*s,col.b*s)
      }
      bark.i.push(l,m,m+1,l,m+1,l+1)
      if(n>3||r>.036)bark.lo.push(l,m,m+1,l,m+1,l+1)
    }
  }
  function spray(p,w,h,a,f,kind){
    const k=cards.p.length/3,b=kind===2||kind===3,shade=.72+rand()*.52
    const u=new V(cos(a)*w,0,sin(a)*w)
    const v=new V(-sin(a)*sin(f)*h,cos(f)*h,cos(a)*sin(f)*h)
    for(let i=0;i<4;i++){
      const x=i%2,y=i>>1,q=p.clone().addScaledVector(u,x-.5).addScaledVector(v,y-(b?0:.5))
      cards.p.push(q.x,q.y,q.z);cards.pivot.push(p.x,p.y,p.z)
      if(b)cards.stem.push(0,0,0,0)
      cards.type.push(kind);cards.c.push(shade,shade,shade);cards.uv.push(.01+x*.964,y)
    }
    cards.i.push(k,k+1,k+3,k,k+3,k+2)
    if(k%12<8)cards.lo.push(k,k+1,k+3,k,k+3,k+2)
  }
  // Crossed foliage at differing depths leaves gaps in the crown. No solid
  // shells: light, wind and the shadow pass use the same leaf silhouettes.
  function heart(p,w,h,kind,a,near){
    for(let i=0;i<(near?5:3);i++){
      const t=a+2.4*i,q=p.clone()
      q.x+=cos(t)*w*.296;q.z+=sin(t)*w*.296
      q.y+=sin(i*3.7+a)*h*.19
      spray(q,w*(.73+.16*cos(t)),h*(.91+.17*sin(t)),t+1.36,.51*sin(t*.39),kind)
    }
  }
  const plantings=[]
  function tree(x,y,h,kind,close=false,homeRoot=false){
    const column=kind===POPLAR,elm=kind===ELM,willow=kind===WILLOW
    const fruit=kind===APRICOT||kind===PEACH||kind===APPLE
    const radius=h*(column?.156:willow?.45:elm?.42:.49)
    if(!homeRoot&&(!free(x,y,max(2.96,radius*1.38))||!plantable(x,y,max(1.55,radius*.67))))return false
    const z=ground(x,y)
    if(!Number.isFinite(z)||valley.water(x,y)!=null)return false
    const cell=key(floor(x/8),floor(y/8))
    if(!trunks.has(cell))trunks.set(cell,[])
    const thick=h*(column?.015:elm?.028:willow?.031:.034)
    const record={x,y,h,kind,radius:thick*1.24}
    trunks.get(cell).push(record);plantings.push(record)
    const foot=new V(x,z-.22,-y),start=new V(x,z,-y)
    // The apricot beside the kitchen has been pruned back on the wall side.
    const byKitchen=homeRoot&&kind===APRICOT
    const step=(p,a,l,r)=>{
      const q=p.clone().add(new V(l*cos(a)*h,r*h,l*sin(a)*h))
      if(byKitchen)q.x=max(q.x,x-.11+min(.59,(q.y-z)*.31))
      return q
    }
    const theta=rand()*6.283
    const lower=step(start,theta,column?.007:.026,.176+rand()*.032)
    const joint=step(lower,theta+2,column?.009:.042,fruit?.095:willow?.119:.164)
    barkTone=column?0x86806a:willow?0x695d4e:elm?0x645e4b:kind===APPLE?0x675243:0x765847
    branch(foot,lower,thick*1.29,thick,close?10:7)
    branch(lower,joint,thick,thick*.82,close?9:6)
    if(close)for(let j=0;j<5;j++){
      const a=theta+j*1.257,r=thick*(1.6+1.6*rand())
      const u=x+r*cos(a),v=y+r*sin(a)
      branch(step(start,a,0,.053),new V(u,ground(u,v)-.04,-v),thick*.66,.013,5)
    }
    function tuft(tip,a,w,r,fill){
      w*=column?1.15:1.11
      const height=w*r
      if(fill)heart(tip,w,height,kind,a,close)
      spray(tip,w,height,a,.48*rand()-.26,kind)
      spray(tip,w*.96,height*.91,a+1.66,.32+rand()*.49,kind)
      if(close||fill)spray(tip,w*.88,w*.86,a-.63,1.17+rand()*.55,kind)
    }
    if(column){
      // Straight leader with short rising laterals; mature trees narrow at
      // the top and keep a long clear lower trunk along the field edge.
      let p=joint
      const n=close?12:9
      for(let j=0;j<n;j++){
        const t=j/n,a=theta+2.401*j+rand()*.33
        const q=step(p,a,.003+.004*rand(),.555/n)
        const b=step(p,a,(.037+.032*sin(t*PI))*(1.02-t*.46),.038+.042*rand())
        const tip=step(b,a+.47*rand(),(.018+rand()*.023)*(1-t*.41),.069+rand()*.047)
        branch(p,q,thick*(.82-.71*t),thick*(.75-.69*t),5)
        branch(p,b,thick*(.34-.18*t),thick*.154,4)
        branch(b,tip,thick*.16,thick*.046,3)
        tuft(tip,a+.65,(.136+rand()*.062)*h*(1-.41*t*t),1.56,true)
        if(close||j%2===0){
          const u=step(b,a-1.3,.043,.083)
          branch(b,u,thick*.117,thick*.031,3)
          tuft(u,a-1.02,.134*h,1.61,false)
        }
        p=q
      }
      tuft(p,theta,.114*h,1.6,true)
    }else{
      const limbs=close?6:4
      for(let j=0;j<limbs;j++){
        const a=theta+j*2.4+(rand()-.5)*.55,top=j===limbs-1
        const base=j||!fruit?joint:lower
        const elbow=step(base,a,top?.053:.113+rand()*.061,.104+rand()*.095)
        const fork=step(elbow,a+rand()-.46,top?.028:.092+rand()*.065,top?.218:.093+rand()*.078)
        branch(base,elbow,thick*.67,thick*.43,5);branch(elbow,fork,thick*.43,thick*.239,4)
        const span=(willow?.324:fruit?.302:.322)*h*(.91+rand()*.25)
        tuft(fork,a,span,.86,true)
        for(let t=0;t<(close?4:2);t++){
          const angle=a+(t-.72)*1.41+rand()*.5,origin=t===2?elbow:fork
          const tip=step(origin,angle,.049+rand()*.093,(t===0?.051:.094)+rand()*.079)
          branch(origin,tip,thick*.242,thick*.07,3)
          const w=span*(.68+rand()*.24)
          tuft(tip,angle,w,.87,t===1)
          if(willow){
            const bend=step(tip,angle,.055+rand()*.034,-.069)
            const low=step(bend,angle,.018,-.085-rand()*.093)
            branch(tip,bend,thick*.076,thick*.044,3);branch(bend,low,thick*.044,thick*.012,3)
            const center=bend.clone().lerp(low,.37)
            spray(center,w*.61,w*1.27,angle,.03,kind)
            spray(center,w*.63,w*1.18,angle+1.45,.12,kind)
          }else if(close){
            for(let q=0;q<2;q++){
              const off=step(tip,angle+q*2.7,.043+rand()*.056,.023+.075*rand())
              branch(tip,off,thick*.093,thick*.023,3)
              spray(off,.61*w,.51*w,angle+q*1.25+.52,rand()*.81-.34,kind)
            }
          }
        }
      }
    }
    for(const b of [bark,cards])while(b.stem.length/4<b.p.length/3)b.stem.push(x,z,-y,h)
    shadeRoot(x,y,z,radius)
    return true
  }
  function grass(x,y){
    const kind=rand()<.6?2:3
    for(let j=0;j<4;j++){
      const a=rand()*6.283,u=x+.48*cos(a),v=y+.32*sin(a)
      if(!plantable(u,v,.26))continue
      const h=.17+.24*rand(),p=new V(u,ground(u,v)-.022,-v)
      spray(p,h*1.22,h,a,.18,kind);spray(p,h,h,a+1.47,-.24,kind)
    }
  }
  const region=valley.region
  const wallTrees=[[14.53,2.1,3.43,APRICOT],[17.61,3.43,12.69,POPLAR],[19.34,-4.66,8.92,ELM]]
  function protectedSite(x,y,r){
    if(region?.homeBeds?.contains(x,y,r+.72))return true
    if((x> -5.6&&x<10.5&&y> -25.5&&y< -20)||(abs(x)<1.3&&y> -30&&y< -19))return true
    if(hypot(x-40,y-18)<16+r)return true
    if(x> -27-r&&x<44+r&&y> -99-r&&y< -43+r)return true
    if(x> -93-r&&x< -45+r&&y> -10-r&&y<21+r)return true
    if(x>176-r&&x<196+r&&y> -233-r&&y< -213+r)return true
    if(x>232-r&&x<254+r&&y> -34-r&&y< -15+r)return true
    if(region.spots?.some(p=>hypot(x-p.x,y-p.y)<6+r))return true
    if(landings.some(p=>hypot(x-p.x,y-p.y)<7.25+r))return true
    // Keep a clear apron on either side of each entry, even for courts
    // without a generated lane. No planting inside a walled farmstead.
    for(const p of localYards.get(key(floor(x/32),floor(y/32)))||[]){
      const a=(x-p.x)*p.u+(y-p.y)*p.v,b=(y-p.y)*p.u-(x-p.x)*p.v
      if(abs(a)<p.hw+2.1&&abs(b)<p.hd+2.1)return true
      if(abs(a-(p.gateX||0))<3.4+r&&abs(b+p.hd)<6.1+r)return true
    }
    return false
  }
  const landings=Object.values(settlements?.landings||{}),localYards=new Map()
  for(const p of settlements?.yards||[]){
    const r=hypot(p.hw,p.hd)+12
    for(let i=floor((p.x-r)/32);i<=floor((p.x+r)/32);i++)
    for(let j=floor((p.y-r)/32);j<=floor((p.y+r)/32);j++){
      const k=key(i,j)
      if(!localYards.has(k))localYards.set(k,[])
      localYards.get(k).push(p)
    }
  }
  function plantable(x,y,r){
    if(!region)return true
    if(!region.clear(x,y,r)||valley.water(x,y)!=null||protectedSite(x,y,r))return false
    if(settlements&&!settlements.free(x,y,max(2.22,r)))return false
    const z=ground(x,y)
    if(!Number.isFinite(z))return false
    for(const d of [.58,1.91]){
      const dx=max(abs(ground(x+d,y)-z),abs(z-ground(x-d,y)))
      const dy=max(abs(ground(x,y+d)-z),abs(z-ground(x,y-d)))
      if(!(hypot(dx,dy)<=.42*d))return false
    }
    return true
  }
  function plantRegion(){
    // The imported model includes an old continuous windbreak across the
    // new back lane and trees beneath the west wing. Keep its low flowers.
    scene.traverse(o=>{
      if(/^Grove/.test(o.name)&&(/苹果树|白杨/.test(o.name)||o.position.x< -11))o.visible=false
    })
    for(const p of wallTrees){
      const [x,y]=p
      if((valley.lane(x,y,true)?.edge??99)>2.5&&(!settlements||settlements.free(x,y,.6)))tree(...p,true,true)
    }
    // Stagger the trunks on the gable sides. The view through the front
    // gate, northern path, vegetable beds and threshing ground stays open.
    for(const [x,y,h,k] of [[15.76,20.82,12.1,POPLAR],[15.4,26.1,8.42,POPLAR],
      [-23.18,22.57,10.13,ELM],[-28.67,25.74,5.23,APRICOT],[-32.96,8.81,8.86,POPLAR],
      [10.4,41.08,9.36,ELM],[-7.82,-22.31,5.09,APRICOT]])tree(x,y,h,k,true)
    batch('Courtyard canopy',440)
    // Short runs following each field's own axis. Skip individual trees and
    // occasional whole sections, so the terraces remain open between rows.
    const orchards=(region.groves||[]).filter(({x,y})=>hypot(x-9,y+29)<3||x< -380||y< -337)
    for(const [index,{x,y,rx,ry,a=0}] of orchards.entries()){
      if(!(rx>0&&ry>0))continue
      const strip=hypot(x-9,y+29)<3,u=cos(a),v=sin(a)
      const pitch=strip?4.32:6.8+rand()*2.44,across=strip?5.03:7.3+rand()*2.81
      const type=strip?APRICOT:[APRICOT,APRICOT,APPLE,APRICOT,PEACH][index%5]
      const rows=strip?2:max(1,floor(ry*1.64/across))
      for(let j=0;j<rows;j++){
        const b=(j-(rows-1)*.5)*across,l=rx*Math.sqrt(max(0,1-(b/ry)**2))
        const count=strip?(j?5:4):max(1,floor(l*1.92/pitch))
        const gap=rand()<.4?floor(rand()*count):-4
        const base=(rand()-.5)*(strip?1.1:pitch*.57)
        for(let i=0;i<count;i++){
          if(!strip&&(rand()<.16||abs(i-gap)<1.01))continue
          const along=(i-(count-1)*.5)*pitch+base+.65*(rand()-.5)
          const cross=b+.6*(rand()-.5)+sin(along*.11)*.44
          if((along/rx)**2+(cross/ry)**2>.99)continue
          const X=x+u*along-v*cross,Y=y+v*along+u*cross
          const kind=strip&&j===1?APPLE:type
          tree(X,Y,3.21+rand()*1.47,kind,strip||hypot(X,Y)<54)
        }
      }
      batch('Orchard '+index,505)
    }
    // Narrow orchard plots run parallel to the field, including the bend above the inlet.
    for(const [index,[shade,fruit,poly]] of (region.parcels||[]).entries()){
      if(!fruit)continue
      const [u,v]=region.plotAxis(poly)
      const uv=poly.map(([x,y])=>[x*u+y*v,y*u-x*v]),ys=uv.map(q=>q[1])
      const a=min(...ys),b=max(...ys),rows=max(1,Math.round((b-a)/11.9))
      const species=[APRICOT,PEACH,APPLE,APRICOT,APPLE][index%5]
      for(let j=0;j<rows;j++){
        const t=a+(j+.5)*(b-a)/rows,ends=[]
        for(let i=0;i<uv.length;i++){
          const [m,k]=uv[i],[w,h]=uv[(i+1)%uv.length]
          if((k>t)!==(h>t))ends.push(m+(w-m)*(t-k)/(h-k))
        }
        ends.sort((a,b)=>a-b)
        for(let i=1;i<ends.length;i+=2){
          const width=ends[i]-ends[i-1],n=floor(width/(9+rand()*2))
          for(let l=0;l<n;l++){
            if(rand()<.18)continue
            const r=ends[i-1]+(l+.5)*width/n+.61*(rand()-.5),q=t+sin(r*.086)*.43
            const x=u*r-v*q,y=v*r+u*q
            if(hypot(x-9,y+29)<23)continue
            tree(x,y,2.91+rand()*1.33,species,hypot(x,y)<67)
          }
        }
      }
      batch('Cropped orchard '+index,611)
    }
    // Small discontinuous stands on the sheltered east and south-east
    // flanks. No added forest on the open northern hilltop.
    const patches=[[105,58,7],[109,91,4],[138,21,8],[65,1,6],[59,-7,3],[145,-15,5],
      [47,-105,6],[157,-122,5],[73,-147,4],[201,-58,5],[-54,-38,4],[-107,34,4]]
    for(const [x,y,n] of patches)for(let i=0;i<n;i++){
      const a=2.4*i+rand()*.52,r=Math.sqrt(i)*5.87
      const k=i===0||rand()<.44?ELM:rand()<.64?POPLAR:APRICOT
      tree(x+cos(a)*r,y+sin(a)*r,k===POPLAR?7.72+rand()*4.99:k===ELM?5.66+rand()*2.17:3.56+rand()*1.24,k,hypot(x,y)<82)
    }
    batch('Sheltered slopes',620)
    // Riparian groups grow above the maximum seasonal water surface.
    // Follow the actual bank, then reject rocky cuts or submerged roots.
    const line=region.waterline||[],level=region.level-region.base
    let nextBank=23
    for(let j=0;j<line.length;j++){
      const [x,y]=line[j],[u,v]=line[(j+1)%line.length]
      const length=hypot(u-x,v-y)
      if(length<.2)continue
      const dx=(u-x)/length,dy=(v-y)/length
      for(;nextBank<length;nextBank+=42+rand()*86){
        for(const side of [-1,1]){
          const n=1+floor(rand()*4)
          for(let i=0;i<n;i++){
            const t=nextBank+(i?5.8*i+rand()*3:0),r=side*(4.6+rand()*8.9)
            const a=x+t*dx+dy*r,b=y+t*dy-dx*r,h=ground(a,b)-level
            if(h<.7||h>7.2)continue
            const species=h<4.3?WILLOW:rand()<.65?POPLAR:ELM
            tree(a,b,(species===POPLAR?8.6:5.6)+3.38*rand(),species,hypot(a+291,b+116)<38)
          }
        }
      }
      nextBank-=length
      if(j%24===23)batch('Shore copse '+j,530)
    }
    batch('Shore copse end',530)
    // Scattered rows follow one shoulder of a road for a few metres.
    const choices=[],tufts=[]
    for(const road of region.roads||[]){
      const line=road.points,width=road.width
      if(!line?.length||!(width>=2.65))continue
      let next=21+rand()*62,atGrass=rand()*3
      for(let i=1;i<line.length;i++){
        const [x,y]=line[i-1],dx=line[i][0]-x,dy=line[i][1]-y
        const len=hypot(dx,dy)
        if(!(len>.001))continue
        const u=dx/len,v=dy/len
        for(;next<len;next+=81+rand()*145){
          const side=rand()<.5?1:-1,offset=side*(width*.5+3.47+rand()*1.42)
          const a=x+u*next-v*offset,b=y+v*next+u*offset,d=hypot(a,b)
          if(d<57||b>120&&abs(a)<250||d>600&&rand()<.68)continue
          choices.push({a,b,u,v,priority:rand()+.00007*d})
        }
        next-=len
        for(;atGrass<len;atGrass+=1.31+rand()*2.33){
          const side=rand()<.5?1:-1,offset=side*(width*.5+1.42+rand()*.88)
          const a=x+u*atGrass-v*offset,b=y+v*atGrass+u*offset,d=hypot(a,b)
          if(d>280||d<24||rand()<.34)continue
          if(tufts.length<298)tufts.push([a,b])
        }
        atGrass-=len
      }
    }
    const blocks=new Map()
    for(const c of choices.sort((a,b)=>a.priority-b.priority).slice(0,69)){
      const id=key(floor(c.a/840),floor(c.b/840))
      if(!blocks.has(id))blocks.set(id,[])
      blocks.get(id).push(c)
    }
    for(const [id,points] of blocks){
      for(const {a,b,u,v} of points){
        const kind=rand()<.64?POPLAR:ELM,n=rand()<.51?1:2+floor(rand()*3)
        for(let j=0;j<n;j++){
          const t=j*6.34+rand()*1.1
          const k=j&&rand()<.17?ELM:kind
          tree(a+u*t+.46*rand(),b+v*t+.63*rand(),(k===POPLAR?8.25:5.7)+rand()*3.37,k,hypot(a,b)<77)
        }
      }
      batch('Shelterbelt '+id,635)
    }
    // Orchard fragments belong to rear or side walls, not every house.
    let hamlet=''
    for(const p of settlements?.yards||[]){
      if(hamlet!==p.id){
        if(hamlet)batch('Back garden '+hamlet,390)
        hamlet=p.id
      }
      const central=hypot(p.x,p.y)<202
      if(!central&&rand()>(p.recorded?.43:.23)||central&&(rand()<.28||p.y>115))continue
      const side=rand()<.5?-1:1,n=central?3:p.recorded?2:1
      const type=rand()<.59?APRICOT:rand()<.57?APPLE:PEACH
      for(let i=0;i<n;i++){
        const offset=3.47+rand()*1.62
        const a=i===2?side*(p.hw+offset):(i-.5)*5.72+rand()-.5
        const b=i===2?1.28+rand()*1.27:p.hd+offset
        tree(p.x+a*p.u-b*p.v,p.y+a*p.v+b*p.u,3.67+rand()*1.49,type,hypot(p.x,p.y)<58)
      }
    }
    if(hamlet)batch('Back garden '+hamlet,390)
    for(const [x,y] of tufts)grass(x,y)
    batch('Edge grasses',94)
  }
  if(region)plantRegion()
  else {
    const open=(x,y)=>!valley.paths.some((path,i)=>path.some(([a,b])=>
      abs(a-x)<4&&abs(b-y)<4&&(a-x)**2+(b-y)**2<(i<3?12:4)))
    // Keep the gate, both crop approaches and the roadside footpaths clear.
    for(const p of wallTrees)tree(...p,true)
    for(const s of [-1,1])for(let x=-96;x<100;x+=6+rand()*7){
      const y=transit.road(x)+s*(4.12+.83*rand())
      if((s>0&&abs(x)<19)||abs(x-40)<8||!open(x,y))continue
      tree(x,y,3.44+rand()*1.21,.08+.83*rand(),abs(x)<37)
    }
    batch('VillageApricots',235)
    for(const [a,b,n,m,tilt] of [[-35,38,5,3,-.42],[-68,73,6,4,-.48],
      [-115,93,5,4,.28],[-157,144,7,3,-.19],[-235,191,7,4,-.13],[-337,277,7,3,-.09]]){
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        if(rand()<.16)continue
        const x=a+(i-n*.5)*4.72+rand()*1.3,y=b+(j-m*.5)*4.65+(x-a)*tilt+rand()*1.34
        if(open(x,y))tree(x,y,3.2+rand()*1.53,(j%2?.78:.13)+rand()*.15)
      }
      batch('MountainApricots'+a,201)
    }
    for(let x=-94;x<106;x+=.63+rand()*1.34){
      for(const s of [-1,1]){
        const y=transit.road(x)+s*(3.19+rand()*1.74)
        if((s>0&&abs(x)<16)||abs(x-40)<6||!open(x,y))continue
        grass(x,y)
      }
    }
    for(let x=-10;x<14;x+=.78)if(abs(x)>3&&abs(x-5.23)>1.4)grass(x,-6.73)
    batch('RoadsideWildflowers',94)
  }
  function tick(dt,time,s={}){
    const {cal={},w={},snow=0,x=0,y=0}=s
    const stage=(cal.term??({春:4,夏:8,秋:15,冬:21}[cal.season]||0))+(cal.offset||0)/(cal.length||15)
    const leaf=smooth(2.51,4.72,stage)*(1-smooth(16,18.74,stage))
    const grass=smooth(2.18,5,stage)*(1-smooth(16.4,19.2,stage))
    const dry=1-smooth(12,39,(s.moisture??46)+(w.mm||0))
    const wet=min(1,(w.mm||0)/12+(s.pond||0)/130)
    shift.value.set(0,leaf,0,grass)
    growth.value.set(stage,dry,wet,0)
    climate.value.set(time||0,min(2.5,.26+(w.wind||0)*.271),min(1,Math.sqrt(snow/25)+(w.frost?.126:0)),wet)
    contact.opacity=(.53+.38*leaf)*(1-.28*wet)
    for(const {o,isCard,range,bounds,shadow,high,low} of zones){
      const c=bounds.center,d=hypot(x-c.x,y+c.z)-bounds.radius
      o.visible=(!isCard||(range<100?grass:leaf)>.001)&&(s.mode==='map'?range>=100:d<range)
      o.castShadow=o.visible&&!shadow&&range>=100&&d<38&&s.mode!=='map'
      if(o.visible&&!shadow&&range>=100){
        // Reuse the same vertices and animated branch anchors at both scales.
        const distance=s.mode==='map'?max(d,(s.range??220)*.69):d
        const index=distance>142?low:distance<126?high:o.geometry.index
        if(o.geometry.index!==index)o.geometry.setIndex(index)
      }
    }
  }
  return {tick,free}
}
