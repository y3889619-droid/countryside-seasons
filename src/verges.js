// Short perennial bunches, bent seed stems and spent dry grass. The vertices
// are in metres relative to each root. One shared mesh serves every roadside.
function roadsideTufts(T,scene,valley,skyFX){
  const {PI,sin,cos,floor,min,abs,hypot}=Math
  let seed=376536
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
  const p=[],n=[],col=[],idx=[],bladeTint=new T.Color()
  function blade(len,width,lean,theta,head){
    const j=p.length/3,c=cos(theta),s=sin(theta)
    const x=(rnd()-.5)*.045,z=(rnd()-.5)*.045
    const u=cos(theta+.85),v=sin(theta+.85)
    bladeTint.setHex(head?0xb69a4f:[0x91a445,0x86963d,0x6d812f,0x64743b,0xc4af62][floor(5*rnd())])
    for(const [t,w,k] of [[0,-1,.16],[0,1,.19],[.61,-.76,.67],[.61,.76,.82],[1,0,1.02]]){
      p.push(x+c*lean*t*t+u*width*w,len*t-.009,z+s*lean*t*t+v*width*w)
      n.push(c*.32,.946,s*.32)
      col.push(bladeTint.r*k,bladeTint.g*k,bladeTint.b*k)
    }
    idx.push(j,j+1,j+2,j+1,j+3,j+2,j+2,j+3,j+4)
    if(head){
      const a=j+5
      for(const [t,w] of [[.82,0],[.91,1],[.91,-1],[1.03,0]]){
        p.push(x+c*lean*t*t+u*.006*w,len*t-.009,z+s*lean*t*t+v*.006*w)
        n.push(.12,.98,.11);col.push(.55,.392,.142)
      }
      idx.push(a,a+1,a+2,a+2,a+1,a+3)
    }
  }
  for(let i=0;i<13;i++)blade(.081+rnd()*.137,.005+rnd()*.0074,.046+.143*rnd(),2.4*i+.64*rnd(),false)
  blade(.257,.002,.045,1.37,true)
  const geo=new T.BufferGeometry()
  for(const [name,arr] of [['position',p],['color',col],['normal',n]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,3))
  geo.setIndex(idx)
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),radius={value:26}
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{dryCycle:skyFX.season,water:skyFX.wet,air:skyFX.wind,outerCut:radius})
    s.vertexShader='uniform vec4 dryCycle, water, air; uniform float outerCut;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float farFade=1.-smoothstep(outerCut*.52,outerCut,distance(root,cameraPosition));
      float green=dryCycle.y+.86*dryCycle.x;
      float tip=max(.0,position.y);
      float swell=sin(air.x*.92+root.x*1.93+root.z*1.42);
      transformed.xz+=clamp(air.yz,vec2(-1.7),vec2(1.7))*swell*tip*tip*.43;
      // Retain full heads into early autumn, then leave dry bent stems.
      float stand=dryCycle.x*.82+dryCycle.y+dryCycle.z*.58;
      float bloom=(.26+.93*stand)*(1.-.94*water.x);
      transformed.xz*=.73+.54*stand;
      transformed.y=position.y*farFade*bloom-.027*(1.-farFade);
      vec3 straw=mix(vec3(1.19,.76,.32),vec3(1.56,1.02,.37),.5+.5*sin(dot(root.xz,vec2(.93,.47))));
      vColor.rgb=mix(dot(vColor.rgb,vec3(.3,.6,.1))*straw,vColor.rgb,green);
      vColor.rgb*=vec3(1.+.08*dryCycle.x,1.+.12*green,1.+.09*dryCycle.y);
      vColor.rgb*=1.-.34*water.y;
      vColor.rgb=mix(vColor.rgb,vec3(.52,.58,.62),.87*water.x+.09*water.z);`)
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nif(!gl_FrontFacing)normal=-normal;')
  }
  const cells=new Map(),m=new T.Matrix4(),tint=new T.Color()
  function scatter(x,y,size,hue){
    const k=floor(x/8)*128+floor(y/8)
    if(!cells.has(k))cells.set(k,[])
    const h=valley.ground(x,y)
    if(!Number.isFinite(h))return
    cells.get(k).push([x,h,-y,size,hue,rnd()*2*PI])
  }
  function tussock(x,y,r,strength,road){
    const count=floor(5+rnd()*12),hue=rnd()
    for(let i=0;i<count;i++){
      const a=PI*2*rnd(),b=rnd()*r,u=x+cos(a)*b,v=y+sin(a)*b
      if(road){
        const edge=valley.lane(u,v)?.edge
        if(edge==null||edge<.19||edge>2.45)continue
        if(abs(u)<2.2&&v< -16&&v> -21||v> -14&&v< -9&&u> -19&&u<15)continue
      }
      scatter(u,v,strength*(.48+1.1*rnd())*(1-b*.41/r),hue)
    }
  }
  for(const r of valley.region.roads){
    if(r.entry)continue
    const a=r.points
    for(let i=1;i<a.length;i++){
      const [x,y]=a[i-1],[u,v]=a[i]
      if(hypot(x,y)>296)continue
      const l=hypot(u-x,v-y)
      if(l<.05)continue
      for(const side of [-1,1]){
        const inner=hypot(x,y)<72
        if(rnd()>(inner?.83:.46))continue
        const groups=inner?5:2
        for(let j=0;j<groups;j++){
          const f=rnd(),b=(r.width*.5+.246+rnd()**2*1.16)*side/l
          const X=x+(u-x)*f+(v-y)*b,Y=y+(v-y)*f-(u-x)*b
          if(hypot(X,Y)>298||valley.water(X,Y)!=null)continue
          tussock(X,Y,.17+.42*rnd(),.51+.52*rnd(),true)
        }
      }
    }
  }
  // Orchard interstices; never extend a planted bed or obstruct its centre.
  for(let i=0;i<530;i++){
    const x=-11+22*rnd(),y=-29.92+9.1*rnd()
    if(y> -24.5&&x>.2&&x<10.48||y> -28.3&&x<0&&x> -6.35||abs(x)<.98)continue
    tussock(x,y,.15+.23*rnd(),.37+.52*rnd(),false)
  }
  for(const side of [-1,1])for(let i=0;i<47;i++){
    const y=-29.91+9.17*rnd(),x=side*(y< -28.54?.48+.34*rnd():.678+.068*rnd())
    tussock(x,y,.108,.26+.29*rnd(),false)
  }
  // Two compact instance streams, refreshed only after moving a few
  // steps. Sub-pixel tips in the outer band share a smaller silhouette.
  const short=new T.BufferGeometry()
  for(const [k,v] of Object.entries(geo.attributes))short.setAttribute(k,v)
  short.setIndex(idx.slice(0,5*9).concat(idx.slice(-15)))
  let maxCount=0
  for(const spots of cells.values())for(const a of spots){
    const [x,h,z,size,hue,b]=a,w=size*(1.+rnd()*.34)
    m.makeRotationY(b);m.scale({x:w,y:size,z:w});m.setPosition(x,h,z)
    a[6]=new Float32Array(m.elements);maxCount++
  }
  function stream(shape){
    const o=new T.InstancedMesh(shape,mat,maxCount)
    o.instanceMatrix.setUsage(T.DynamicDrawUsage)
    o.setColorAt(0,tint);o.instanceColor.setUsage(T.DynamicDrawUsage)
    o.name='Verge seedheads';o.userData.weather=false;o.receiveShadow=true
    o.frustumCulled=false;o.count=0;o.visible=false;scene.add(o)
    return o
  }
  const near=stream(geo),small=stream(short)
  let X=1e6,Y=X,last=-1
  return (cam,tier)=>{
    const x=cam.position.x,y=-cam.position.z
    const far=skyFX.wet.value.x>.92?0:[36,28,19][tier]
    if(far===last&&hypot(x-X,y-Y)<1.73&&Math.abs(cam.position.y-near.userData.elevation)<2.)return
    X=x;Y=y;last=radius.value=far;near.userData.elevation=cam.position.y
    near.count=small.count=0
    const full=[15,11,8][tier],p=far+2
    if(far>0&&abs(x)<340&&abs(y)<340){
      for(let i=floor((x-p)/8);i<=floor((x+p)/8);i++)
        for(let j=floor((y-p)/8);j<=floor((y+p)/8);j++){
          const spots=cells.get(i*128+j)
          if(!spots)continue
          for(const a of spots){
            const dist=(a[0]-x)**2+(a[1]-cam.position.y)**2+(a[2]+y)**2
            if(dist>p*p)continue
            const o=dist<full*full?near:small,k=o.count++,hue=a[4]
            o.instanceMatrix.array.set(a[6],16*k)
            o.setColorAt(k,tint.setRGB(.43+.51*hue,.64+.27*hue,.45+.22*hue))
          }
        }
    }
    for(const o of [near,small]){
      o.visible=o.count>0
      if(o.visible)for(const a of [o.instanceMatrix,o.instanceColor]){
        a.clearUpdateRanges();a.addUpdateRange(0,o.count*a.itemSize);a.needsUpdate=true
      }
    }
  }
}
const refreshVerge=roadsideTufts(THREE,scene,valley,skyFX)
