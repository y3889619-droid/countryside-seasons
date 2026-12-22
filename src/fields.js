// Bank crests follow the same curves as the low earth steps in the walkable mesh.
// Leave the headlands and the wheel approaches passable.
function createFieldEdges(T,scene,ground,valley,settlements){
  const {sin,cos,abs,max,min,floor,hypot}=Math
  const pos=[],col=[],idx=[]
  let seed=6745
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const clip=x=>min(1,max(0,x))
  const {region,lane,water}=valley
  const yards=settlements.yards.filter(p=>abs(p.x)<300&&abs(p.y)<300)
  function free(x,y,r){
    if(!region.clear(x,y,r)||(lane(x,y,true)?.edge??99)<r+.47||water(x,y)!=null)return false
    if(hypot(x-40,y-18)<14.6+r)return false
    for(const p of yards){
      const a=x-p.x,b=y-p.y
      if(abs(a*p.u+b*p.v)<p.hw+r+.9&&abs(b*p.u-a*p.v)<p.hd+r+.9)return false
    }
    return true
  }
  const vert=(x,y,h,c,k)=>{
    pos.push(x,h,-y);col.push(c.r*k,c.g*k,c.b*k)
    return pos.length/3-1
  }
  const earth=new T.Color(0x96744e),grass=new T.Color(0x878348),litter=new T.Color(0xb49a6e)
  const plant=new T.Color(0x818040)
  function tuft(x,y,z){
    const c=rand()<.38?litter:plant
    for(let i=0,n=3+3*rand();i<n;i++){
      const ang=rand()*6.283,u=cos(ang),v=sin(ang),spread=.04+.16*rand(),h=.086+.27*rand()
      const k=vert(x-.025*v,y+.025*u,z-.028,c,.45)
      vert(x+.025*v,y-.025*u,z-.028,c,.66);vert(x+spread*u,y+spread*v,z+h,c,1.32)
      idx.push(k,k+1,k+2)
    }
  }
  function line(point,length,wide,tall,grassiness){
    const count=Math.ceil(length/.83)
    let prev=-1
    for(let j=0;j<=count;j++){
      const t=length*(j/count-.5)
      const [x,y]=point(t,0)
      if(!free(x,y,wide+.2)){prev=-1;continue}
      const edge=clip(min(j,count-j)/2.3),k0=pos.length/3
      const f=.95+.09*sin(1.09*t+y)+.085*rand()
      const h=tall*edge*(.83+.18*sin(.28*t)+.29*rand())
      const w=wide*(.93+rand()*.2+.1*cos(.95*t))
      const cover=rand()<grassiness+.22*sin(.53*t+y*.13)
      for(const [offset,height,light] of [[-1,-.62,.54],[-.49,.42,.79],[-.16,1,1.12],[.29,.85,.97],[.74,.17,.8],[1,-.64,.54]]){
        const [a,b]=point(t,offset*w)
        vert(a,b,ground(a,b)+(height<0?-.105:h*height),cover&&height>.6?grass:height>.7?litter:earth,f*light)
      }
      if(prev>=0)for(let q=0;q<5;q++)idx.push(prev+q,k0+q,k0+q+1,prev+q,k0+q+1,prev+q+1)
      prev=k0
      if(cover&&rand()<.72)tuft(x,y,ground(x,y)+h*.92)
      if(rand()<.27){
        const [a,b]=point(t,-.62*w)
        tuft(a,b,ground(a,b)+.013)
      }
    }
  }
  let extent=0
  for(let detail=0;detail<=1;detail++){
  for(const [x,y,l,w,a,h,bend] of region.crofts){
    const u=cos(a),v=sin(a),pt=(s,t)=>{
      const d=t+bend*(1-(2*s/l)**2)+.21*sin(s*.126+x)
      return [x+s*u-d*v,y+s*v+d*u]
    }
    const side=(h%2?1:-1)*l*.5
    if(!detail){
    line((s,t)=>pt(s,t-.5*w),l,.65+rand()*.25,.13+rand()*.11,.48)
    line((t,s)=>pt(side+s+.056*t,t),w,.47,.182,.56)
    if(w>14&&h!==2)
      line((s,t)=>pt(s,t+.46*w),l*.93,.4,.112,.22)
    continue
    }
    // Short, raised cultivation rows, interrupted at bends and private paths.
    if(l<82&&h!==3)for(let q=1.22;q<w-1.04;q+=.82+.054*h){
      const inset=1.7+rand()*2+abs(q-.5*w)*.193
      line((s,t)=>pt(s,t+q-w*.5),l-2*inset,.236,.059,.024)
    }
  }
  if(!detail)extent=idx.length
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.98}))
  mesh.name='FieldBanks';mesh.userData.weather='ground'
  mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh)
  return {tick(state){
    const map=state.mode==='map',d=map?state.range:hypot(state.x,state.y)
    mesh.visible=map?d<1650:d<620
    if(mesh.visible)geo.setDrawRange(0,d>(map?146:245)?extent:idx.length)
    mesh.castShadow=!map&&d<220
  }}
}
