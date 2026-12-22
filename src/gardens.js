// Vegetable beds, flower borders, household orchards and agricultural outbuildings.
function createGardens(THREE,scene,world,ground,land,transit,valley){
  const T=THREE,{sin,cos,abs,max,min,hypot,PI}=Math,V=T.Vector3
  const v=(x,y,h)=>new V(x,h,-y),up=v(0,0,1)
  const garden=new T.Group();garden.name='菜畦与果园';scene.add(garden)
  // Stand in the walking lane and reach east into the first row. Home pins
  // use the old courtyard datum, while this bed lies downhill of the road.
  const spots=[{id:'garden',name:'菜园',label:'菜园',x:0,y:-21.5,px:.95,py:-21.5,
    h:ground(.95,-21.5)+.86,dir:PI/2}]
  const obstacles=[]
  function free(x,y,r=.22){
    for(const a of obstacles){
      const dx=x-a.x,dy=y-a.y
      if(abs(dx)>a.size+r||abs(dy)>a.size+r)continue
      const ex=max(0,abs(dx*a.u+dy*a.v)-a.w),ey=max(0,abs(dy*a.u-dx*a.v)-a.d)
      if(ex*ex+ey*ey<=(r+a.radius)**2)return false
    }
    return true
  }
  let seed=8173
  const rand=()=>((seed=seed*16807%2147483647)/2147483647),pick=arr=>arr[Math.floor(rand()*arr.length)]
  const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,6),sphere=new T.SphereGeometry(1,6,4)
  const twig=new T.CylinderGeometry(1,1,1,4,1,true),berry=new T.SphereGeometry(1,5,3)
  const distant=new T.OctahedronGeometry(1,0)
  distant.setIndex(Array.from({length:distant.attributes.position.count},(_,i)=>i))
  const matrix=new T.Matrix4(),normal=new T.Matrix3(),point=new V(),color=new T.Color()
  const quat=new T.Quaternion(),rot=new T.Euler()
  const layers=new Map()
  let X=0,Y=0,Z=0,angle=0,u=1,w=0,zone=0
  function site(x,y,z,a=0){X=x;Y=y;Z=z;angle=a;u=cos(a);w=sin(a)}
  function pos(x,y,z){return v(X+x*u-y*w,Y+x*w+y*u,Z+z)}
  function block(width,depth,radius=0){
    obstacles.push({x:X,y:Y,u,v:w,w:width/2,d:depth/2,radius,size:hypot(width,depth)/2+radius})
  }
  // Batch by material role. Seasonal produce and blossom meshes can be
  // skipped entirely out of season, including their shadows.
  function add(g,center,scale,tint,kind=0){
    const key=kind+zone*10
    if(!layers.has(key))layers.set(key,{p:[],c:[],n:[],i:[],kind,zone})
    const a=layers.get(key),base=a.p.length/3
    matrix.compose(center,quat,scale);normal.getNormalMatrix(matrix)
    color.setHex(tint)
    const shade=.85+rand()*.16
    for(let i=0;i<g.attributes.position.count;i++){
      point.fromBufferAttribute(g.attributes.position,i).applyMatrix4(matrix)
      a.p.push(point.x,point.y,point.z)
      point.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normal)
      a.n.push(point.x,point.y,point.z)
      const f=shade*(.92+.08*point.y)
      a.c.push(color.r*f,color.g*f,color.b*f)
    }
    for(const k of g.index.array)a.i.push(base+k)
  }
  function box(x,y,z,width,depth,h,c,pitch=0,turn=0,kind=0){
    quat.setFromEuler(rot.set(pitch,angle+turn,0,'YXZ'))
    add(cube,pos(x,y,z),new V(width,h,depth),c,kind)
  }
  function oval(x,y,z,rx,ry,h,c,kind=0,tilt=0,turn=0){
    quat.setFromEuler(rot.set(0,angle+turn,tilt,'YXZ'))
    add((zone||rx<.05)?distant:kind>=2?berry:sphere,pos(x,y,z),new V(rx,h,ry),c,kind)
  }
  function pole(a,b,r,c,kind=0){
    const start=pos(...a),end=pos(...b),step=end.clone().sub(start)
    quat.setFromUnitVectors(up,step.normalize())
    add(zone||r<.025?twig:cylinder,start.clone().lerp(end,.5),new V(r,start.distanceTo(end),r),c,kind)
  }
  const iron=0x5d6461,bark=0x71503c,wood=0xa6794d,twine=0xc9ae74,soil=0x79523a
  const leafColors=[0x618040,0x7d9443,0x4c7437,0x72873c]
  const fired=[0x9d583d,0xb66f4d,0x995436,0xad684a,0x8d533e]
  // A creased blade uses only six triangles rather than a full ellipsoid.
  const blade=new T.BufferGeometry()
  blade.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.43,.13,-.45,.38,.23,0,.43,.13,.45,.82,.19,-.34,.82,.19,.34,1,.08,0],3))
  blade.setIndex([0,2,1,0,3,2,1,2,4,2,3,5,2,6,4,2,5,6]);blade.computeVertexNormals()
  const petal=blade.clone();petal.setIndex([0,3,1,1,3,6])
  function leaf(x,y,z,a,t,r,b,c,kind=1){
    quat.setFromEuler(rot.set(0,angle+a,t,'YXZ'))
    add(zone?petal:blade,pos(x,y,z),new V(r,r,b),c,kind)
  }
  function bed(width,depth,h,edging,low=0){
    block(width,depth)
    box(0,0,(h+low)/2,width-.06,depth-.06,h-low,soil)
    for(const s of [-1,1]){
      if(edging){
        const n=Math.ceil(width/.305),t=width/n
        for(let j=0;j<n;j++)box((j+.5)*t-width/2,s*(depth/2-.039),h/2,t-.008,.091,h+.035,pick(fired))
        for(let j=0;j<4;j++)box(s*(width/2-.039),depth*((j+.5)/4-.5),h/2,.092,depth/4-.01,h+.035,pick(fired))
      }else{
        box(0,s*(depth/2-.025),h/2,width,.056,h+.056,wood)
        box(s*(width/2-.03),0,h/2,.059,depth,h+.066,wood)
      }
    }
  }
  function cabbage(x,y,z,r){
    for(let i=0;i<9;i++){
      const a=i*2.399,t=.1+.077*i
      leaf(x,y,z,a,t,r*(.97+rand()*.21),r*.87,pick(leafColors))
    }
    oval(x,y,z+r*.39,.52*r,.51*r,.61*r,pick([0x99b75c,0xadbe72,0x93ac58]),1)
  }
  function tomato(x,y,z,h){
    pole([x-.065,y,z],[x+.036,y,h+.11],.018,wood)
    pole([x,y,z],[x-.033,y,h],.012,0x456331,1)
    for(let i=0;i<7;i++){
      const a=i*2.44+.43,l=.116+.046*rand(),b=z+.102+i*(h-z-.18)/7
      const ex=x+l*cos(a),ey=y+l*sin(a)
      pole([x,y,b],[ex,ey,b+.052],.007,0x52743d,1)
      for(let j=-1;j<=1;j++)leaf(ex,ey,b+.052,a+j*1.26,.09+rand()*.36,.142,.083,pick(leafColors))
      if(i%2===0){
        oval(ex,ey,b-.017,.062,.059,.062,pick([0xb93724,0xd05429,0xd07837]),2)
        oval(ex-.052,ey+.029,b+.003,.04,.043,.045,0xb8a53e,2)
      }
    }
  }
  function border(x,y,z,width,depth=.69,count=14,low=0){
    bed(width,depth,.174,true,low)
    const palette=[0xbe502d,0xe4aa34,0xe58f28,0xd36350,0xe1cda0,0xaf3343]
    for(let j=0;j<count;j++){
      const a=x+(j/(count-1)-.5)*(width-.221),b=y+(j%2?.152:-.141)*depth/.69
      const h=z+.43+rand()*.314,c=pick(palette)
      pole([a,b,z+.164],[a,b,h],.009,0x425e37,1)
      for(let i=0;i<9;i++)leaf(a,b,z+.169+(h-z-.18)*i/13,i*2.419,.2+rand()*.83,.11+.094*rand(),.092,pick(leafColors))
      const outer=zone?5:8
      for(let i=0;i<outer;i++){
        const t=i*2*PI/outer
        leaf(a,b,h,t,.126+.23*rand(),.089,.061,c,3)
      }
      oval(a,b,h+.018,.032,.033,.028,0xce8226,3)
    }
  }
  // Cross-sections travel east along a terrace, or north up the footpath.
  // Reuse the opaque garden batch so wet weather and snow reach the earth.
  function strip(n,profile,sample,tint){
    const p=[],idx=[],m=profile.length
    for(let i=0;i<=n;i++)for(let k=0;k<m;k++){
      const [x,y,z]=sample(i/n,...profile[k])
      p.push(x,z,-y)
      if(i&&k){
        const j=i*m+k
        idx.push(j-m-1,j-1,j,j-m-1,j,j-m)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setIndex(idx);g.computeVertexNormals()
    quat.identity();add(g,new V(),new V(1,1,1),tint);g.dispose()
  }
  // The centre strip joins the track at y=-20.5 and continues between
  // the lower beds and the orchard. Leave both ends free of posts.
  strip(56,[[-.70,-.04],[-.55,.022],[0,.029],[.55,.022],[.70,-.04]],(t,d,h)=>{
    const y=-28.83+11.23*t,x=-d*(1+.064*sin(y*3.3))+.33*sin((y+20.45)*1.11)*max(0,min(1,y+20.45))
    return [x,y,ground(x,y)+h]
  },0xbf9869)
  for(let i=0;i<42;i++){
    const x=(i%2?1:-1)*(.43+.18*rand()),y=-20.58-8.1*rand(),r=.021+.052*rand()
    site(x,y,ground(x,y))
    oval(0,0,.023,r,r*.64,r*.53,pick([0x92734e,0x99836a,0xb78e61]),0,.14,rand()*PI)
  }
  // Each bed has two shallow planting ridges and a central watering furrow.
  // Cut the uphill side into the slope and build up the downhill lip.
  const profile=[[-.65,-.15],[-.56,.015],[-.49,.042],[-.41,-.03],[-.23,0],
    [0,-.049],[.23,0],[.41,-.03],[.49,.034],[.56,.019],[.65,-.25]]
  function terrace(left,right,y,crop){
    const width=right-left,mid=(left+right)/2
    const top=x=>ground(x,y)+.161
    site(mid,y,ground(mid,y));block(width,1.26)
    const n=Math.ceil(width/.36)
    strip(n,profile,(t,d,h)=>{
      const x=left+t*width,offset=d*(1+.026*sin(6.31*x+y))
      const end=t===0||t===1
      return [x,y+offset,end||abs(d)>.6?ground(x,y+offset)-.036:top(x)+h+.008*sin(7*x+3*d)]
    },pick([0x885839,0x825136,0x8d6041]))
    // Clods and small fieldstones pin the outer bank above the next row.
    for(let i=0;i<n;i++){
      const x=left+width*(i+.5)/n
      site(x,y,top(x))
      oval(0,-.555,-.043,.115+rand()*.104,.082,.063+rand()*.039,
        pick([0x996c45,0xa07048,0x855a40,0x927a5e]),0,.14*rand(),.13)
    }
    const count=Math.floor((width-.5)/({cabbage:.46,onion:.185,tomato:.64}[crop]))
    for(const d of crop==='tomato'?[0]:[-.23,.23]){
      let prev
      for(let i=0;i<count;i++){
        const x=left+.25+(i+.5)*(width-.5)/count+(rand()-.5)*.046
        const by=y+d+.035*(rand()-.5),z=top(x)-.012
        site(x,by,z)
        if(crop==='cabbage')cabbage(0,0,0,.191+.042*rand())
        if(crop==='onion')for(let k=0;k<6;k++)
          leaf(0,0,0,1.047*k+rand()*.3,.91+.61*rand(),.22+.16*rand(),.025,pick(leafColors))
        if(crop==='tomato'){
          tomato(0,0,-.052,.88+.22*rand())
          if(prev)for(const h of [.47,.91])
            pole([prev.x-x,prev.y-by,prev.z-z+h],[0,0,h],.011,twine)
          prev={x,y:by,z}
        }
      }
    }
  }
  // The west ends widen below the apricot tree. On the east, a narrow
  // cross-path separates the short beds, which stop above the orchard.
  terrace(-4.82,-.76,-21.5,'tomato')
  terrace(-5.07,-.76,-23.48,'onion')
  terrace(-5.62,-.76,-25.47,'cabbage')
  terrace(-6.13,-.76,-27.51,'onion')
  terrace(.76,5.48,-21.5,'cabbage')
  terrace(6.23,10.21,-21.5,'onion')
  terrace(.76,5.48,-23.48,'tomato')
  terrace(6.23,10.21,-23.48,'cabbage')
  // A narrow worked field continues the west bank next to the vegetable beds.
  // Leave a headland under the apricot and follow the slant of the lane.
  for(let j=0;j<10;j++){
    strip(32,[[-.29,-.05],[-.23,.022],[-.11,.072],[.06,.081],[.21,.021],[.288,-.04]],(t,d,h)=>{
      const y=-28.79+t*(5.03-.13*j),x=-6.62-.553*j+.24*t+.15*sin(3.13*t)-d
      return [x,y,ground(x,y)+h+.013*sin(x*15+y*3)]
    },[0x916447,0x8a5c3e,0x916046,0x966a50][j%4])
  }
  site(7.3,-5.25,.014);border(0,0,0,3.3,.74,23)
  site(-2.1,-.86,.014);border(0,0,0,2.5,.43,16)
  // The regional map supplies verified settlement footprints. The optional
  // template outbuildings on either side of the old farm are not part of it.
  if(!valley?.region){
    // A low polytunnel on the west side. The film shares the same rib profile.
    site(-15.64,6.08,ground(-15.64,6.08))
    block(6.66,3.59)
    box(0,0,-.093,6.64,3.58,.23,0x8d714e)
    for(let j=0;j<4;j++){
      const y=(j-1.5)*.754
      box(0,y,.116,6.41,.638,.192,soil)
      for(let i=0;i<12;i++)cabbage((i-5.5)*.508,y,.197,.242)
    }
    for(let j=0;j<=7;j++){
      const x=(j-3.5)*.933
      const pt=(u,t)=>[u,1.754*cos(t*PI/10),.024+1.915*sin(t*PI/10)]
      for(let i=0;i<10;i++){
        pole(pt(x,i),pt(x,i+1),.026,iron)
        if(j<7){
          const plane=new T.BufferGeometry(),points=[]
          for(const a of [pt(x,i),pt(x+.933,i),pt(x+.933,i+1),pt(x,i+1)])points.push(...pos(...a).toArray())
          plane.setAttribute('position',new T.Float32BufferAttribute(points,3));plane.setIndex([0,1,2,0,2,3]);plane.computeVertexNormals()
          quat.identity();add(plane,new V(),new V(1,1,1),0xb1c9c0,5);plane.dispose()
        }
      }
    }
    for(const t of [2,5,8])pole([-3.359,1.754*cos(t*PI/10),.024+1.915*sin(t*PI/10)],[3.359,1.754*cos(t*PI/10),.024+1.915*sin(t*PI/10)],.032,iron)
    // Storage lean-to on the east flank: corrugated sheets, wood stack, drum and forks.
    site(21.07,4.42,ground(21.07,4.42));block(4.17,3.29)
    box(0,0,-.098,4.18,3.27,.246,0x9d9179)
    for(const x of [-1.96,0,1.96])for(const y of [-1.54,1.54]){
      const h=2.381+.133*y
      box(x,y,h/2,.109,.111,h,bark)
      box(x,y,.132,.191,.19,.26,0x87847a)
      pole([x,y,h-.51],[x,y*.64,h-.133*y*.36],.039,wood)
    }
    for(const x of [-1.96,0,1.96])box(x,0,2.375,.11,3.61,.126,bark,.131)
    for(let i=0;i<17;i++){
      const x=(i-8)*.262
      box(x,0,2.473,.269,3.747,.061,i%3?0x4e727a:0x52777e,.131)
      box(x-.101,0,2.52,.029,3.767,.051,0x68888b,.131)
      if(i>0&&i<16)box(x,1.594,1.266,.251,.064,2.451,i%4?0x9a7652:0x866247)
    }
    for(let i=0;i<6;i++)for(let j=0;j<7-i%2;j++){
      const x=-1.663+j*.21+.099*(i%2),z=.135+i*.169
      pole([x,-.092,z],[x,1.318,z],.104,bark)
      pole([x,-.104,z],[x,-.088,z],.088,0xc2a170)
    }
    pole([.486,-.381,.018],[.486,-.381,.879],.307,0x38617a)
    for(const z of [.112,.694,.871])pole([.486,-.381,z],[.486,-.381,z+.027],.313,iron)
    for(const x of [1.06,1.406,1.716]){
      pole([x,.641,.052],[x,1.391,1.871],.027,wood)
      box(x,.645,.144,.19,.061,.248,iron,-.35)
    }
  }
  // Small fruit trees, with exposed branching in winter and summer fruit.
  function orchard(x,y,h){
    site(x,y,ground(x,y));block(0,0,.174)
    pole([0,0,-.082],[.068,.037,h*.573],.088,bark)
    pole([0,0,-.018],[.026,.016,h*.224],.093,0xd8d5bf)
    for(let i=0;i<8;i++){
      const a=i*2.3997,r=(.322-.016*i)*h,z=(.65+i*.047)*h
      const p=[r*cos(a),r*sin(a),z],b=[p[0]*.56,p[1]*.56,h*(.41+i*.054)]
      pole([.044,.024,h*(.31+i*.029)],b,.045,bark);pole(b,p,.027,bark)
      for(const t of [-.64,.64]){
        const dx=p[0]+.292*cos(a+t),dy=p[1]+.288*sin(a+t)
        pole(b,[dx,dy,z-.166],.016,bark)
        if(!zone)oval(dx,dy,z-.092,.277,.292,.349,pick(leafColors),1)
      }
      oval(...p,.531,.541,.597,pick(leafColors),1,a,.27)
      for(let j=0;j<(zone?2:7);j++){
        const e=a+2.37*j,dx=p[0]+.474*cos(e),dy=p[1]+.474*sin(e)
        oval(dx,dy,z-.192+.259*sin(e*3),.077,.074,.083,i%2?0xb44029:0xc77728,2)
        oval(dx,dy,z+.206+.184*cos(e*3),.124,.112,.137,i%2?0xefccba:0xf5dfc5,4)
      }
    }
  }
  if(!valley?.region)for(const [x,y,h] of [[-17.71,-8.91,3.37],[-17.676,-4.116,3.11],[-17.859,.54,3.68],
    [20.932,-.424,3.475],[21.464,9.172,3.782],[17.526,8.781,3.12]])orchard(x,y,h)
  // Neighbouring garden plots follow local courtyard axes. Their gates, vehicle
  // tracks, the main road, ramps and river paths stay outside the planted area.
  zone=1
  const yards=Array.from(land.yards||[])
  function open(x,y,r){
    if(!free(x,y,r)||!land.free(x,y,r))return false
    if(valley?.region)return valley.region.clear(x,y,r)&&valley.water(x,y)==null
    if(abs(y-transit.road(x))<5+r)return false
    if(valley?.walkable&&!valley.walkable(x,y))return false
    if(valley?.paths)for(const path of valley.paths)for(const [a,b] of path)if(abs(x-a)<r+3&&abs(y-b)<r+3)return false
    return ![[-126,-30],[40,-27],[-254,-138]].some(([a,b])=>abs(x-a)<9+r&&abs(y-b)<11+r)
  }
  for(const [j,p] of yards.entries()){
    const u=p.u??cos(p.a),w=p.v??sin(p.a)
    for(const s of [-1,1]){
      const a=s*(p.w*.5-1.436),b=-p.d*.5-1.153
      const x=p.x+a*u-b*w,y=p.y+a*w+b*u
      if(![-.965,0,.965].every(t=>open(x+t*u,y+t*w,.476)))continue
      const levels=[-.98,0,.98].map(t=>ground(x+t*u,y+t*w))
      if(max(...levels)-min(...levels)>.48)continue
      site(x,y,max(...levels),p.a)
      const floor=min(...levels)-max(...levels)-.22
      if((j+s)%3===0){
        bed(2.135,.826,.15,false,floor)
        for(const b of [-.171,.171])for(let i=-2;i<=2;i++)cabbage(.387*i,b,.157,.163)
      }else border(0,0,0,2.158,.639,10,floor)
    }
    const x=p.x-w*(p.d*.5+2.36),y=p.y+u*(p.d*.5+2.36)
    if(open(x,y,1.36))orchard(x,y,2.97+rand()*.871)
  }
  const sky={value:new T.Vector4()},clock={value:0},palette={value:new T.Vector3()}
  const batches=[]
  for(const {p,n,c,i,kind,zone} of layers.values()){
    const g=new T.BufferGeometry()
    for(const [k,data] of [['position',p],['normal',n],['color',c]])g.setAttribute(k,new T.Float32BufferAttribute(data,3))
    g.setIndex(i);g.computeBoundingSphere()
    const film=kind===5
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:film?.43:.87,side:kind?T.DoubleSide:T.FrontSide,
      transparent:film,opacity:film?.32:1,depthWrite:!film})
    mat.customProgramCacheKey=()=>'meadow-gardens-'+kind
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{gardenSky:sky,gardenTime:clock,gardenTone:palette})
      const head='uniform vec4 gardenSky;uniform float gardenTime;uniform vec3 gardenTone;varying float gardenTop;\n'
      s.vertexShader=head+s.vertexShader.replace('#include <begin_vertex>',[
        '#include <begin_vertex>',
        'gardenTop=objectNormal.y;',
        kind>=1&&kind<=4?
          'transformed.x+=gardenSky.y*.018*sin(transformed.x*3.5+transformed.z*1.8+gardenTime*2.75);':''
      ].join('\n'))
      s.fragmentShader=head+s.fragmentShader.replace('#include <color_fragment>',[
        '#include <color_fragment>',
        kind===1?'diffuseColor.rgb*=gardenTone;':'',
        'float cap=smoothstep(.13,.91,gardenTop);',
        'diffuseColor.rgb*=1.-.27*gardenSky.z;',
        'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.871,.93),gardenSky.x*cap);'
      ].join('\n'))
    }
    const mesh=new T.Mesh(g,mat);mesh.name=['砖畦与农具','菜叶果树','番茄与果实','花坛','春花','小拱棚膜'][kind]
    mesh.castShadow=!film&&!zone;mesh.receiveShadow=true;garden.add(mesh)
    batches.push({mesh,kind,zone})
  }
  layers.clear()
  for(const g of [sphere,blade,cylinder,cube,berry,twig,petal,distant])g.dispose()
  // Use the existing house walls and their real openings. Only the pale masonry
  // receives the new texture, with a separate bond for fired brick and adobe.
  const white=[0xebe4d4,0xdcdbc9,0xcfc8b7,0xdfdfd5].map(c=>new T.Color(c))
  world.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith('村宅')||!o.material?.isMeshStandardMaterial||!yards.length)return
    const geo=o.geometry,p=geo.attributes.position,c=geo.attributes.color,n=geo.attributes.normal
    if(!c||!n)return
    const uv=new Float32Array(p.count*3)
    for(let i=0;i<p.count;i++){
      if(abs(n.getY(i))>.31||!white.some(m=>abs(m.r-c.getX(i))+abs(m.g-c.getY(i))+abs(m.b-c.getZ(i))<.009))continue
      const x=p.getX(i),y=-p.getZ(i)
      let nearest=171,number=-1
      for(let j=0;j<yards.length;j++){
        const d=(x-yards[j].x)**2+(y-yards[j].y)**2
        if(d<nearest){nearest=d;number=j}
      }
      if(number<0||number%3===0)continue
      const yard=yards[number],dx=x-yard.x,dy=y-yard.y
      const u=yard.u??cos(yard.a),w=yard.v??sin(yard.a)
      uv[i*3]=abs(n.getX(i)*u-n.getZ(i)*w)>.6?-dx*w+dy*u:dx*u+dy*w
      uv[i*3+1]=p.getY(i)-yard.z;uv[i*3+2]=number%3
    }
    geo.setAttribute('earthenWall',new T.BufferAttribute(uv,3))
    const original=o.material,mat=original.clone()
    mat.customProgramCacheKey=()=>original.customProgramCacheKey()+'-masonry'
    mat.onBeforeCompile=(s,r)=>{
      // Preserve the seasonal shader installed by createAtmosphere.
      original.onBeforeCompile(s,r)
      s.vertexShader='attribute vec3 earthenWall;varying vec3 masonry;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nmasonry=earthenWall;')
      s.fragmentShader='varying vec3 masonry;\n'+s.fragmentShader.replace('#include <color_fragment>',[
        '#include <color_fragment>',
        'if(masonry.z>.5){',
        'bool raw=masonry.z>1.5;',
        'vec2 st=masonry.xy/(raw?vec2(.48,.215):vec2(.272,.096));',
        'st.x+=.5*mod(floor(st.y),2.);',
        'float grain=fract(sin(dot(floor(st),vec2(5.18,7.23)))*4587.61);',
        'vec2 seam=min(fract(st),1.-fract(st));',
        'float mortar=1.-smoothstep(.012,.059,min(seam.x*2.,seam.y));',
        'vec3 clay=raw?vec3(.486,.279,.127):vec3(.377,.13,.066);',
        'clay*=.82+.31*grain;',
        'clay*=.76+.24*smoothstep(.0,.61,masonry.y);',
        'diffuseColor.rgb=mix(clay,vec3(.437,.372,.273),mortar*(raw?.48:.89));',
        '}'
      ].join('\n'))
    }
    o.material=mat
  })
  let last=''
  function tick(dt,time,state={}){
    const {w={},cal={},snow=0,pond=0,x=0,y=0,mode='play'}=state
    garden.visible=mode!=='indoor'&&mode!=='inside'
    clock.value=time||0
    const season=cal.season||'春',summer=season==='夏',autumn=season==='秋',winter=season==='冬'
    const cover=min(1,max(Math.sqrt(max(0,snow)/50),w.type==='大雪'?.83:w.type==='小雪'?.23:w.frost?.15:0))
    sky.value.set(cover,min(1,(w.wind||0)/7),min(1,max(pond/100,/雨|雷/.test(w.type||'')?.81:0)),0)
    for(const {mesh,kind} of batches)if(kind===5)mesh.material.opacity=.31+.41*cover
    const visible=mode==='map'||x*x+y*y<170*170
    const day=cal.term??3,stamp=[season,winter,day,cover>.48,visible].join('/')
    if(stamp===last)return
    last=stamp
    palette.value.set(...(summer?[.81,1.06,.89]:autumn?[1.64,.93,.61]:[1.04,1.17,.79]))
    for(const {mesh,kind,zone} of batches){
      if(!zone&&!visible){mesh.visible=false;continue}
      mesh.visible=kind===0||kind===5||(!winter&&cover<.49&&(
        kind===1||(kind===2&&(summer||autumn&&day<16))||
        (kind===3&&(summer||season==='春'&&day>=2||autumn&&day<15))||
        (kind===4&&season==='春'&&day>0&&day<5)))
    }
  }
  tick(0,0,{})
  return {tick,free,spots}
}
