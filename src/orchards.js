/* Peach and apricot copses, including a few trees against the outside of the
   wall. Cards carry locally generated sprays of blossoms, leaves and grass.
   Branches remain visible after leaf drop and retain snow along the forks. */
function createOrchards(THREE,scene,ground,valley,transit,settlements){
  const T=THREE,V=T.Vector3,{sin,cos,max,min,abs,hypot,floor,PI}=Math
  let seed=4782931
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const smooth=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
  const group=new T.Group();group.name='山杏与路边桃林';group.userData.weather=false;scene.add(group)
  const texN=128,texW=texN*3,data=new Uint8Array(texW*texN*4)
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
  const tex=new T.DataTexture(data,texW,texN,T.RGBAFormat)
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  const shift={value:new T.Vector4()},climate={value:new T.Vector4()}
  const pre='uniform vec4 orchardShift, orchardClimate;\n'
  // Displace branches and their blossom pivots together. Snow weighs on
  // the outer forks, retaining a fixed trunk at each measured planting site.
  const limbShader=pre+`attribute vec4 rootStem;
    vec3 swayFork(vec3 p){
      if(rootStem.w<.01)return p;
      float level=clamp((p.y-rootStem.y)/rootStem.w,0.,1.);
      vec2 arm=p.xz-rootStem.xz;
      float tip=smoothstep(.045,.42,length(arm)/rootStem.w)*level;
      float load=tip*orchardClimate.z;
      float gust=sin(orchardClimate.x*1.76+rootStem.x*.073+rootStem.z*.2);
      p.xz+=arm*load*.074+vec2(1.,.37)*level*level*gust*orchardClimate.y*.047;
      p.y-=rootStem.w*.117*load;
      return p;
    }
  `
  const wood=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  wood.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{orchardShift:shift,orchardClimate:climate})
    s.vertexShader=limbShader+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=swayFork(position);')
      .replace('#include <color_vertex>',`
      #include <color_vertex>
      vColor.rgb*=1.0-orchardClimate.w*.29;
      vColor.rgb=mix(vColor.rgb,vec3(.82,.85,.88),smoothstep(.21,.76,normal.y)*orchardClimate.z);`)
  }
  const sprays=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:tex,alphaTest:.42})
  sprays.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{orchardShift:shift,orchardClimate:climate})
    s.vertexShader=limbShader+'attribute vec3 pivot;attribute float treeType;varying float plantType;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      plantType=treeType;
      float grass=step(1.5,treeType);
      float bloom=orchardShift.x;
      float leaf=orchardShift.y;
      float size=mix(max(leaf,bloom),orchardShift.w,grass);
      vec3 transformed=swayFork(pivot)+(position-pivot)*size;
      transformed.x+=orchardClimate.y*(.022+.012*grass)*uv.y*size*
        sin(orchardClimate.x*2.68+position.x*.83-position.z*1.26+uv.y*.6);
      `)
    s.fragmentShader=pre+'varying float plantType;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      float grass=step(1.5,plantType);
      float inFlower=(1.0-grass)*smoothstep(.03,.7,orchardShift.x);
      vec2 st=vec2((vMapUv.x+.006+2.*grass)*.333333,vMapUv.y);
      vec4 spray=texture2D(map,st);
      if(inFlower>0.)spray=mix(spray,texture2D(map,st+vec2(.333333,0.)),inFlower);
      vec3 leaf=mix(vec3(.133,.262,.048),vec3(.72,.315,.031),orchardShift.z);
      vec3 petal=mix(vec3(.99,.80,.75),vec3(.99,.41,.51),plantType);
      petal=mix(petal,vec3(.78,.17,.042),spray.g);
      vec3 tone=mix(leaf,petal,inFlower);
      if(grass>.5)tone=mix(leaf,mix(vec3(1.,.7,.15),vec3(1.,.92,.7),step(2.5,plantType)),spray.b);
      tone*=spray.r*1.16*(1.-.30*orchardClimate.w);
      diffuseColor.rgb*=mix(tone,vec3(.91,.95,.96),orchardClimate.z*.79);
      diffuseColor.a*=spray.a;`)
  }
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
  const fresh=()=>({p:[],stem:[],c:[],i:[],uv:[],pivot:[],type:[]})
  let bark=fresh(),cards=fresh()
  function batch(name,range){
    for(const b of [bark,cards]){
      if(!b.i.length)continue
      const g=new T.BufferGeometry(),isCard=b===cards
      function add(n,d,k=3){g.setAttribute(n,new T.Float32BufferAttribute(d,k))}
      add('position',b.p);add('color',b.c);add('rootStem',b.stem,4);g.setIndex(b.i)
      if(isCard){add('uv',b.uv,2);add('pivot',b.pivot);add('treeType',b.type,1)}
      g.computeVertexNormals();g.computeBoundingSphere()
      const o=new T.Mesh(g,isCard?sprays:wood);o.name=name+(isCard?'_flowers':'_branches')
      o.receiveShadow=true;o.castShadow=!isCard&&range<=240;group.add(o)
      zones.push({o,isCard,range,bounds:g.boundingSphere})
    }
    bark=fresh();cards=fresh()
  }
  function branch(a,b,r,t,n){
    const k=bark.p.length/3,d=b.clone().sub(a).normalize()
    const u=new V().crossVectors(d,abs(d.y)>.97?new V(1,0,0):up).normalize()
    const v=new V().crossVectors(d,u)
    col.setHex(rand()<.37?0x685442:0x584639)
    for(let i=0;i<n;i++){
      const angle=2*i*PI/n,q=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle))
      const l=i*2+k,m=((i+1)%n)*2+k,s=.59+.6*rand()
      for(const [p,w] of [[a,r],[b,t]]){
        bark.p.push(p.x+w*q.x,p.y+w*q.y,p.z+w*q.z)
        bark.c.push(col.r*s,col.g*s,col.b*s)
      }
      bark.i.push(l,m,m+1,l,m+1,l+1)
    }
  }
  function spray(p,w,h,a,f,kind){
    const k=cards.p.length/3,b=kind>1,shade=.72+rand()*.52
    const u=new V(cos(a)*w,0,sin(a)*w)
    const v=new V(-sin(a)*sin(f)*h,cos(f)*h,cos(a)*sin(f)*h)
    for(let i=0;i<4;i++){
      const x=i%2,y=i>>1,q=p.clone().addScaledVector(u,x-.5).addScaledVector(v,y-(b?0:.5))
      cards.p.push(q.x,q.y,q.z);cards.pivot.push(p.x,p.y,p.z)
      if(b)cards.stem.push(0,0,0,0)
      cards.type.push(kind);cards.c.push(shade,shade,shade);cards.uv.push(.01+x*.964,y)
    }
    cards.i.push(k,k+1,k+3,k,k+3,k+2)
  }
  function tree(x,y,h,species,near=false){
    if(!free(x,y,2.67)||valley.water(x,y)!=null||!plantable(x,y,1.53))return
    const z=ground(x,y)
    if(!Number.isFinite(z)||abs(ground(x+.38,y)-z)>.57||abs(ground(x,y+.38)-z)>.57)return
    const cell=key(floor(x/8),floor(y/8))
    if(!trunks.has(cell))trunks.set(cell,[])
    trunks.get(cell).push({x,y,radius:.035*h})
    const foot=new V(x,z-.18,-y),start=new V(x,z,-y)
    const step=(p,a,l,r)=>p.clone().add(new V(l*cos(a)*h,r*h,l*sin(a)*h))
    const theta=rand()*6.283,lower=step(start,theta,.027,.211)
    const joint=step(lower,theta+2,.044,.145+rand()*.07)
    branch(foot,lower,.043*h,.033*h,7);branch(lower,joint,.034*h,.027*h,6)
    const limbs=near?5:4
    for(let j=0;j<limbs;j++){
      const a=theta+j*2.40+(rand()-.5)*.51,top=j===limbs-1
      const base=j||near?joint:lower,elbow=step(base,a,top?.047:.14+rand()*.067,.113+rand()*.122)
      const fork=step(elbow,a+rand()-.5,top?.053:.111+rand()*.089,.083+rand()*.118)
      branch(base,elbow,.021*h,.015*h,5);branch(elbow,fork,.015*h,.009*h,4)
      for(let t=0;t<(near?4:3);t++){
        const angle=a+(t-1)*1.065+rand()*.5,origin=t===2?elbow:fork
        const tip=step(origin,angle,.046+rand()*.157,.063+rand()*.175)
        branch(origin,tip,.008*h,.0024*h,3)
        const w=(near?.34:.36)*h*(.91+.31*rand())
        spray(tip,w,w*.80,angle,rand()*.87-.42,species)
        spray(tip,w*.94,w*.86,angle+1.57,.75+rand()*.95,species)
        if(t!==2)spray(origin.clone().lerp(tip,.31),w*.74,w*.62,angle-.84,.61,species)
        if(near)for(let q=0;q<2;q++){
          const off=step(tip,angle+q*2.7,.055+rand()*.08,.029+.085*rand())
          branch(tip,off,.003*h,.00091*h,3)
          spray(off,.57*w,.49*w,angle+q*1.25+.52,rand()*.81-.34,species)
        }
      }
    }
    for(const batch of [bark,cards])while(batch.stem.length/4<batch.p.length/3)batch.stem.push(x,z,-y,h)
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
  const wallTrees=[[-5.28,-6.67,3.96,.09],[-9.55,-6.71,4.47,.82],[8.92,-6.7,4.22,.81],
    [13.66,-6.72,3.86,.17],[-12.69,-2.76,4.58,.25],[12.17,12.51,4.72,.12]]
  const region=valley.region
  // Reject banks, cut terraces, waterways, gardens, homesteads and paths.
  // Test both the immediate root ball and the broader shoulder of the slope.
  function plantable(x,y,r){
    if(!region)return true
    if(!region.clear(x,y,r)||valley.water(x,y)!=null)return false
    if(settlements&&!settlements.free(x,y,2.16))return false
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
    // Each ellipse follows the orientation of the recorded parcel. Rows are
    // parallel in its local axes; missing trees leave small, irregular gaps.
    for(const p of wallTrees)tree(...p,true)
    batch('CourtyardApricots',215)
    const groves=(region.groves||[]).filter(p=>p.rx>0&&p.ry>0)
    const area=groves.reduce((sum,g)=>sum+PI*g.rx*g.ry,0)
    const pitch=max(4.92,Math.sqrt(area/324))
    for(const [index,{x,y,rx,ry,a=0}] of groves.entries()){
      const u=cos(a),v=sin(a),hc=rand()<.72?.11:.79
      const nx=floor(rx/pitch),ny=floor(ry/(pitch*.92))
      for(let j=-ny;j<=ny;j++)for(let i=-nx;i<=nx;i++){
        if((i||j)&&rand()<.086)continue
        const along=i*pitch+(rand()-.5)*.38,across=j*pitch*.92+(rand()-.5)*.31
        if((along/rx)**2+(across/ry)**2>.94)continue
        const tx=x+u*along-v*across,ty=y+v*along+u*across
        tree(tx,ty,3.04+rand()*1.22,hc+rand()*.11,hypot(tx,ty)<45)
      }
      batch('Orchard_'+index,324)
    }
    // Distances are measured along the polyline, not per vertex. A denser
    // road survey therefore cannot turn into a solid wall of roadside trees.
    const choices=[],tufts=[]
    for(const road of region.roads||[]){
      const line=road.points,width=road.width
      if(!line?.length||!(width>=2.65))continue
      let next=11+rand()*21,atGrass=rand()*3
      for(let i=1;i<line.length;i++){
        const [x,y]=line[i-1],dx=line[i][0]-x,dy=line[i][1]-y
        const len=hypot(dx,dy)
        if(!(len>.001))continue
        const u=dx/len,v=dy/len
        for(;next<len;next+=30+rand()*54){
          if(rand()<.34)continue
          const side=rand()<.5?1:-1,offset=side*(width*.5+2.78+rand()*.84)
          const a=x+u*next-v*offset,b=y+v*next+u*offset
          if(hypot(a,b)<25)continue
          choices.push({a,b,u,v,priority:rand()+.00031*hypot(a,b)})
        }
        next-=len
        for(;atGrass<len;atGrass+=1.18+rand()*2.3){
          const side=rand()<.5?1:-1,offset=side*(width*.5+1.42+rand()*.88)
          const a=x+u*atGrass-v*offset,b=y+v*atGrass+u*offset,d=hypot(a,b)
          if(d>280||d<24||rand()<.28)continue
          if(tufts.length<330)tufts.push([a,b])
        }
        atGrass-=len
      }
    }
    const shoulder=choices.sort((a,b)=>a.priority-b.priority).slice(0,154)
    // Bin sparse roadside fruit trees to cull distant groups on foot.
    const blocks=new Map()
    for(const c of shoulder){
      const id=key(floor(c.a/450),floor(c.b/450))
      if(!blocks.has(id))blocks.set(id,[])
      blocks.get(id).push(c)
    }
    for(const [id,points] of blocks){
      for(const {a,b,u,v} of points){
        tree(a,b,3.44+rand()*.87,.12+rand()*.66,hypot(a,b)<68)
        if(rand()<.31)tree(a+u*6.9,b+v*6.9,3.06+rand(),.09+rand()*.49)
      }
      batch('Verge_'+id,280)
    }
    // Irregular short rows against the back and gable walls of homes.
    // Gate paths, gardens and the paved lane remain walkable.
    let hamlet=''
    for(const p of settlements?.yards||[]){
      if(hamlet!==p.id){
        if(hamlet)batch('Fruit_'+hamlet,295)
        hamlet=p.id
      }
      const central=hypot(p.x,p.y)<202,side=rand()<.5?-1:1
      const n=central?6:p.recorded?3:2
      for(let i=0;i<n;i++){
        const along=i<3,offset=3.18+rand()*1.53
        const a=along?(i-1)*5.42+rand()-.5:side*(p.hw+offset)
        const b=along?p.hd+offset:(i-4)*5.14+.64*rand()
        if(!central&&rand()<.51)continue
        tree(p.x+a*p.u-b*p.v,p.y+a*p.v+b*p.u,4.17+rand()*1.69,.08+rand()*.8)
      }
    }
    if(hamlet)batch('Fruit_'+hamlet,295)
    for(const [x,y] of tufts)grass(x,y)
    batch('EdgeGrasses',94)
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
    const bloom=smooth(2.5,3.84,stage)*(1-smooth(5,5.92,stage))
    const leaf=smooth(4.46,6.11,stage)*(1-smooth(15.82,18.2,stage))
    const grass=smooth(2.18,5,stage)*(1-smooth(16.4,19.2,stage))
    shift.value.set(bloom,leaf,smooth(12.55,16,stage),grass)
    climate.value.set(time||0,min(2.5,.26+(w.wind||0)*.271),min(1,Math.sqrt(snow/25)+(w.frost?.126:0)),min(1,(w.mm||0)/12))
    for(const {o,isCard,range,bounds} of zones){
      const c=bounds.center
      o.visible=(!isCard||(range<100?grass:max(leaf,bloom))>.001)&&(s.mode==='map'?range>=100:hypot(x-c.x,y+c.z)<range+bounds.radius)
    }
  }
  return {tick,free}
}
