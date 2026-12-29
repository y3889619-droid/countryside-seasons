// Small shale fragments, clods and last season's broken stalks on the soft
// shoulders. Use the exact centreline, road width and ground height from the
// driving surface. Keep the concrete and all through routes clear.
function valleyRoadEdges(T,scene,valley){
  let seed=9641187
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const {cos,sin,hypot,floor,abs,min,max}=Math
  const tiles=new Map(),color=new T.Color(),shade=new T.Color()
  const stone=[0x86735c,0x70634d,0xa9977e,0xad8960,0x918375,0x766858,0xb69975]
  const twig=[0xa88652,0xc6a467,0x6b4d30,0x83613b]
  for(const r of valley.region.roads){
    const line=r.points,w=r.width*.5
    for(let j=1;j<line.length;j++){
      const [a,b]=line[j-1],[c,d]=line[j]
      if(hypot(a,b)>302)continue
      const l=hypot(c-a,d-b)
      if(l<.18)continue
      const dx=(c-a)/l,dy=(d-b)/l
      for(const side of [-1,1]){
        const bare=rand()<.12
        if(bare)continue
        const groups=1+floor(rand()*2.3)
        for(let k=0;k<groups;k++){
          const t=rand()*l,gap=.03+rand()**2*.53,stony=rand()<.76
          const count=2+floor(rand()**2*9)
          for(let z=0;z<count;z++){
            const along=t+.64*(rand()-.5),across=side*(w+gap+(rand()-.5)*.37)
            const x=a+dx*along+dy*across,y=b+dy*along-dx*across
            if(hypot(x,y)>299||x>-24&&x<18&&y> -10&&y<13)continue
            const e=valley.lane(x,y)
            if(!e||e.edge<-.078||e.edge>1.28)continue
            const key=floor(x/39)*100+floor(y/39)
            let chunk=tiles.get(key)
            if(!chunk){chunk={pos:[],col:[],idx:[]};tiles.set(key,chunk)}
            const {pos,col,idx}=chunk
            const brash=!stony&&z%3===0,angle=6.28*rand()
            const slope=valley.ground(x,y)
            let size=brash?.061+rand()*.109:.009+rand()**3*.049
            if(e.edge<0)size*=.55
            if(e.edge>.31&&rand()<.055)size*=1.63
            const ry=brash?.004:size*(.49+rand()*.53),h=brash?.005:ry*(.38+.38*rand())
            const px=valley.ground(x+size,y)-slope,py=valley.ground(x,y+size)-slope
            if(abs(px)+abs(py)>size*1.28)continue
            const road=e.edge<(r.surface==='concrete'?.21:r.surface==='asphalt'?.31:.145)?r.entry?.012:r.surface==='concrete'?.031:r.surface==='asphalt'?.041:.021:0
            const palette=brash?twig:stone,base=pos.length/3
            color.setHex(palette[floor(rand()*palette.length)])
            const cs=cos(angle),sn=sin(angle),N=5
            for(let level=0;level<2;level++){
              for(let i=0;i<N;i++){
                const p=6.283*i/N,radius=(.76+rand()*.35)*(level?.61:1)
                const xx=cos(p)*radius*size,yy=sin(p)*radius*ry
                const u=xx*cs-yy*sn,v=yy*cs+xx*sn
                const hh=(px*u+py*v)/size
                pos.push(x+u,slope+road+hh+(level?h*(.62+rand()*.65):-.009),-y-v)
                shade.copy(color).multiplyScalar(level?.79+.36*rand():.35)
                col.push(shade.r,shade.g,shade.b)
                if(!level){
                  const m=base+i,n=base+(i+1)%N
                  idx.push(m,n,m+N,n,n+N,m+N)
                }
              }
            }
            for(let i=1;i<N-1;i++)idx.push(base+N,base+N+i,base+N+i+1)
          }
        }
      }
    }
  }
  const objects=[],mat=new T.MeshLambertMaterial({vertexColors:true})
  for(const {pos,col,idx} of tiles.values()){
    if(!idx.length)continue
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(col,3))
    g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere()
    const m=new T.Mesh(g,mat)
    m.name='Roadside shale';m.receiveShadow=true;m.userData.weather=false
    m.visible=false;objects.push(m);scene.add(m)
  }
  let lastX=1e9,lastZ=1e9,last=-1
  return (camera,tier,depth)=>{
    const x=camera.position.x,z=camera.position.z
    const range=depth>2||camera.position.y>150?0:tier===2?6:tier===1?22:35
    if(last===range&&hypot(x-lastX,z-lastZ)<3)return
    lastX=x;lastZ=z;last=range
    for(const m of objects){
      const {center,radius}=m.geometry.boundingSphere
      m.visible=range>0&&hypot(center.x-x,center.z-z)<range+radius
    }
  }
}
const edgeDetail=valleyRoadEdges(THREE,scene,valley)
