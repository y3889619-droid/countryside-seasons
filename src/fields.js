// Bank crests follow the same curves as the low earth steps in the walkable mesh.
// Leave the headlands and the wheel approaches passable.
function createFieldEdges(T,scene,ground,valley,settlements){
  const {sin,cos,abs,max,min,floor,hypot}=Math
  const pos=[],col=[],idx=[]
  let seed=6745
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const clip=x=>min(1,max(0,x))
  const {region,lane,water}=valley
  const crops=createVillageCrops(T,scene,ground,valley,settlements)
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
    const count=Math.max(1,Math.ceil(length/(wide<.4?1.32:1.06)))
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
  // Hairline earth ridges between the fruit trees. Keep the central beds,
  // drives and headlands clear, even where the orchard boundary overlaps.
  const loam=new T.Color(0x8e794f)
  function orchard(row,width){
    const n=Math.ceil(width/1.51)
    let prev=-1
    for(let i=0;i<=n;i++){
      const s=width*(i/n-.5),[x,y]=row(s,0)
      if(x> -15&&x<13&&y> -32&&y< -16||!region.clear(x,y,1.14)||
         !settlements.free(x,y,2.02)||hypot(x-40,y-18)<16){prev=-1;continue}
      const j=pos.length/3,k=.95+.084*cos(x*.48+y*.64)
      for(const a of [-1,0,1]){
        const [u,v]=row(s,a*.218)
        vert(u,v,ground(u,v)+(a?-.024:.068),a?loam:grass,k*(a<0?.75:a?.87:1.17))
      }
      if(prev>=0)for(let q=0;q<2;q++)idx.push(prev+q,j+q,j+q+1,prev+q,j+q+1,prev+q+1)
      prev=j
    }
  }
  let extent=0
  for(let detail=0;detail<=2;detail++){
  const used=new Set()
  for(const [parcel,[h,fruit,polygon]] of region.parcels.entries()){
    // Adjacent fields share a bank. Follow every change of direction and leave the lane alone.
    const edges=polygon.map((p,i)=>[p,polygon[(i+1)%polygon.length]])
    const dist=([a,b])=>hypot(a[0]-b[0],a[1]-b[1])
    const mean=polygon.reduce((m,p)=>m+hypot(...p)/polygon.length,0)
    if(!detail){
      for(const [a,b] of edges){
        const key=[a.join(','),b.join(',')].sort().join('/')
        if(used.has(key))continue
        used.add(key)
        const len=dist([a,b])
        if(len<1.2)continue
        const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,offset=rand()*6.28
        const pt=(s,t)=>{
          s+=len*.5
          t+=.145*sin(s*.25+offset)*sin(Math.PI*s/len)
          return [a[0]+s*u-t*v,a[1]+s*v+t*u]
        }
        line(pt,len,.48+rand()*.31,.12+rand()*.159,.42)
      }
      continue
    }
    if(detail===1?(!fruit||mean>248):(fruit||h===3))continue
    // Clip cultivation rows to each plot's long axis, including concave corners.
    const [u,v]=region.plotAxis(polygon)
    const p=polygon.map(([x,y])=>[x*u+y*v,y*u-x*v]),ys=p.map(q=>q[1])
    for(let y=min(...ys)+1.45;y<max(...ys)-1.1;y+=fruit?1.54+.09*h:.96+.09*h){
      const spans=[]
      for(let i=0;i<p.length;i++){
        const [s,t]=p[i],[x,z]=p[(i+1)%p.length]
        if((t>y)!==(z>y))spans.push(s+(x-s)*(y-t)/(z-t))
      }
      spans.sort((a,b)=>a-b)
      for(let i=1;i<spans.length;i+=2){
        const width=spans[i]-spans[i-1]-3.36
        if(width<6)continue
        const mid=(spans[i]+spans[i-1])*.5
        const row=(s,t)=>{s+=mid;t+=y+.104*sin(s*.128)
          return [s*u-t*v,s*v+t*u]}
        if(fruit){orchard(row,width);continue}
        if(mean<=198)line(row,width,.273,.068,.023)
        crops.sow(row,width,(h+parcel)%3,u,v,.96+.09*h)
      }
    }
  }
  if(detail===1)extent=idx.length
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.98}))
  mesh.name='FieldBanks';mesh.userData.weather='ground'
  mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh)
  crops.finish()
  return {tick(state){
    const map=state.mode==='map',d=map?state.range:hypot(state.x,state.y)
    mesh.visible=map?d<1650:d<620
    if(mesh.visible)geo.setDrawRange(0,d>(map?146:245)?extent:idx.length)
    mesh.castShadow=!map&&d<220
    crops.tick(state)
  }}
}

// Neighbouring fields have their own crop calendar, independent of inventory
// and of the two playable plots. All their roots use the same survey as roads.
function createVillageCrops(T,scene,ground,valley,settlements){
  const {region,lane,water}=valley,{floor,hypot,sin,cos,min,max,abs}=Math
  const types=['wheat','maize','potato'],beds=new Map(),plots=[]
  const models=types.map(k=>villagePlant(T,k))
  const canopy=models.map(m=>{
    const mat=m.material.clone()
    // Fine clumps of seed heads break up the long highlights along a ridge.
    // Anchor the grain in the field and average it at a distance.
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 fieldPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfieldPos=position;')
      shader.fragmentShader=[
        'varying vec3 fieldPos;',
        'float fieldGrain(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}',
        shader.fragmentShader
      ].join('\n').replace('#include <color_fragment>',[
        '#include <color_fragment>',
        'vec2 tufts=fieldPos.xz+fieldPos.y*vec2(.145,.081);',
        'float lodGrain=1.-smoothstep(.15,.72,length(fwidth(tufts)));',
        'float blade=fieldGrain(floor(tufts*vec2(9.,5.)))-.5;',
        'float patchGrain=fieldGrain(floor(tufts*2.45))-.5;',
        'float glint=sin(19.*fieldPos.y+7.*tufts.x+tufts.y)*.083;',
        'diffuseColor.rgb*=vec3(.91,.90,.86)+vec3(.25,.23,.16)*patchGrain+lodGrain*(blade*.74+glint);'
      ].join('\n'))
    }
    mat.customProgramCacheKey=()=>'stand-grain-v1'
    return mat
  })
  let seed=138905
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  function add(kind,x,y,u,v,key=''){
    const id=(floor(x/42)*10000+floor(y/42))*3+kind
    const tag=key||id
    if(!beds.has(tag))beds.set(tag,{kind,key,roots:[],p:[],c:[],idx:[],crest:[]})
    const b=beds.get(tag)
    b.roots.push([x,y,u,v])
    return b
  }
  // Use a continuous crown along each furrow when viewed from the village.
  // Adjacent cells share the same end section. A road interrupts the strip.
  function section(b,row,s,width,join){
    const [x,y]=row(s,0),j=b.p.length/3
    const w=width*(.437+.025*sin(x*.4+y*.34))
    const k=.91+.084*sin(.28*x-.37*y)+.041*cos(1.9*x+2.4*y)
    for(const a of [-1,0,1]){
      const [u,v]=row(s,a*w),z=ground(u,v)
      const light=k*(a===0?1.19:a<0?.68:.51)
      if(!a)b.crest.push(z,.92+.075*cos(.55*x+.63*y))
      b.p.push(u,z+(a?-.03:.47),-v);b.c.push(light,light,light)
    }
    if(join)for(let q=j;q<j+2;q++)b.idx.push(q-3,q,q+1,q-3,q+1,q-2)
  }
  function sow(row,width,kind,u,v,spacing){
    const n=Math.round(width/2.24)
    let prev=null,last=-2
    for(let i=0;i<n;i++){
      const [x,y]=row(width*((i+.5)/n-.5),.054*(rand()-.5))
      // Reserved work areas at Low Fields and Terraces are rendered by valley.js.
      if(x>179&&x<193&&y> -225&&y< -216||x>235&&x<252&&y> -32&&y< -17)continue
      if(!region.clear(x,y,1.72)||hypot(x-40,y-18)<16.2||!settlements.free(x,y,2.25))continue
      const bed=add(kind,x,y,u,v)
      if(prev!==bed||i!==last+1)section(bed,row,width*(i/n-.5),spacing,false)
      section(bed,row,width*((i+1)/n-.5),spacing,true)
      prev=bed;last=i
    }
  }
  const matrix=new T.Matrix4(),color=new T.Color(),scale=new T.Vector3()
  function place(mesh,k,x,y,u,v){
    const a=Math.atan2(v,u)+.17*sin(x*54+y*12)
    const s=.96+.114*cos(x*49-y*38)+.049*sin(.43*x+y*.28)
    const shade=.99+.17*sin(x*31+y*18)+.089*cos(x*.17-y*.24)
    matrix.makeRotationY(a).scale(scale.setScalar(s)).setPosition(x,ground(x,y),-y)
    mesh.setMatrixAt(k,matrix);mesh.setColorAt(k,color.setScalar(shade))
  }
  // Split a distant canopy into individual rooted plants only when approached.
  // The first plant stays at its original centre. Cache the rest for return trips.
  function refine(plot){
    const {mesh,kind,roots}=plot
    for(const [x,y,u,v] of roots)for(const i of [-2,-1,1,2]){
      const d=.447*i+.047*cos(x*43+y+i),q=.04*sin(y*16+i)
      const a=x+d*u-q*v,b=y+d*v+q*u
      if(Math.sin(a*76+b*51)>.996)continue
      place(mesh,plot.n++,a,b,u,v)
    }
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    plot.roots=null
  }
  function finish(){
    // Use the original vegetable garden's ten narrow, curved ridges.
    for(let j=0;j<10;j++)for(let i=0;i<10;i++){
      const t=(i+.54)/10,y=-28.79+t*(5.03-.13*j)
      const x=-6.62-.553*j+.24*t+.15*sin(3.13*t)
      if((lane(x,y,true)?.edge??99)>.69&&water(x,y)==null)add(0,x,y,0,1,'garden')
    }
    // Spring wheat edging stops before the water gates and access lanes.
    // Clear the edging on preparing a plot. Never set a field or spend seed.
    for(const [key,rows] of [['potato',[-11.53,-10.59,-4.06,-2.48]],['corn',[3.12,4.13,12.48,13.51]]]){
      for(const x of rows)for(let j=0;j<13;j++){
        const localY=-12.57+.399*j+.034*rand(),y=localY+(region.homeBeds?.y??0)
        if((lane(x,y,true)?.edge??99)<.43||x>-3&&x<0&&abs(localY+8.33)<.74)continue
        add(0,x+.042*(rand()-.5),y,0,1,key)
      }
    }
    for(const {kind,key,roots,p,c,idx,crest} of beds.values()){
      const model=models[kind],n=roots.length
      const mesh=new T.InstancedMesh(model.close,model.material,key?n:n*5)
      mesh.name='VillageRows_'+types[kind]+(key?'_'+key:'')
      mesh.receiveShadow=true;mesh.userData.weather=false
      roots.forEach(([x,y,u,v],i)=>place(mesh,i,x,y,u,v))
      mesh.count=n;mesh.computeBoundingSphere();mesh.boundingSphere.radius+=2
      const plot={mesh,kind,key,n,roots:key?null:roots}
      if(!key){
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(p,3))
        g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(idx)
        g.computeVertexNormals();g.boundingSphere=mesh.boundingSphere.clone()
        const strip=plot.strip=new T.Mesh(g,canopy[kind])
        strip.name='FieldCanopy_'+types[kind]
        strip.receiveShadow=true;strip.userData.weather=false
        plot.crest=new Float32Array(crest)
        scene.add(strip)
      }
      scene.add(mesh);plots.push(plot)
    }
    beds.clear()
  }
  let last='',active=[]
  function tick({x,y,cal={},w={},fields,mode,range,snow=0,moisture=54}){
    const t=(cal.term??5)+(cal.offset||0)/(cal.length||15)
    const ice=min(1,snow/32+(w.frost?.32:0)),wet=min(1,(w.mm||0)/17),dry=max(0,1-moisture/31)
    const stamp=[t,ice,wet,dry].join('/')
    if(stamp!==last){
      last=stamp;active=models.map(m=>m.season(t,wet,ice,dry))
      // Match the existing distant plant's tip colour and current height.
      const heights=models.map((model,i)=>{
        const {position,color}=model.far.attributes
        let top=0
        for(let j=1;j<position.count;j++)if(position.getY(j)>position.getY(top))top=j
        canopy[i].color.fromBufferAttribute(color,top)
        return position.getY(top)
      })
      for(const {kind,strip,crest} of plots)if(strip&&active[kind]){
        const a=strip.geometry.attributes.position
        for(let j=0,i=1;j<crest.length;j+=2,i+=3)a.setY(i,crest[j]+heights[kind]*crest[j+1])
        a.needsUpdate=true
      }
    }
    const map=mode==='map',r=map?range:0
    for(const plot of plots){
      const {mesh,kind,key,strip}=plot
      const {center:c,radius}=mesh.boundingSphere,d=hypot(x-c.x,y+c.z)
      const visible=active[kind]&&!fields?.[key]&&r<1550&&d<(key?130:max(261,r*1.2))+radius
      const near=!!key||d<radius+12&&r<64
      if(strip)strip.visible=visible&&!near
      mesh.visible=visible&&near
      if(!mesh.visible)continue
      if(plot.roots)refine(plot)
      mesh.count=plot.n
      mesh.castShadow=near&&d<32&&!map
    }
  }
  return {sow,finish,tick}
}
