// Retain whole indexed batches for the roof atlas and rear-view mirrors.
// At draw time compact only visible cells, without re-uploading vertex data or
// adding a draw call per cell. Shadow and colour cameras use independent ranges.
function farmVisibility(T,mesh,size,split=Infinity,enabled=null){
  const geo=mesh.geometry,source=geo.index,idx=source.array,v=geo.attributes.position
  const cells=new Map(),point=new T.Vector3()
  for(let i=0;i<idx.length;i+=3){
    const x=Math.floor(v.getX(idx[i])/size),y=Math.floor(-v.getZ(idx[i])/size)
    const id=(x*65536+y)*2+(i>=split?1:0)
    let cell=cells.get(id)
    if(!cell){
      cell={x:(x+.5)*size,y:(y+.5)*size,detail:i>=split,bounds:new T.Box3(),indices:[],active:true}
      cells.set(id,cell)
    }
    // Include all three corners, even for long ridges crossing two cells.
    for(let j=i;j<i+3;j++){
      cell.indices.push(idx[j])
      cell.bounds.expandByPoint(point.fromBufferAttribute(v,idx[j]))
    }
  }
  const list=[...cells.values()]
  for(const c of list){
    c.indices=new idx.constructor(c.indices)
    c.bounds.expandByScalar(.32)
  }
  const view=new T.Frustum(),matrix=new T.Matrix4()
  const compact=new T.BufferAttribute(new idx.constructor(idx.length*2),1).setUsage(T.DynamicDrawUsage)
  const flags=[new Uint8Array(list.length),new Uint8Array(list.length)],counts=[0,0]
  let start,count
  function draw(camera,pass){
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
    view.setFromProjectionMatrix(matrix)
    const mask=flags[pass],offset=pass*idx.length
    let dirty=false
    for(let i=0;i<list.length;i++){
      const c=list[i],inRange=enabled?c.active:!c.detail||geo.drawRange.count>split
      const show=inRange&&view.intersectsBox(c.bounds)?1:0
      if(mask[i]!==show){mask[i]=show;dirty=true}
    }
    if(dirty){
      let n=0
      for(let i=0;i<list.length;i++)if(mask[i]){
        const a=list[i].indices
        compact.array.set(a,offset+n);n+=a.length
      }
      counts[pass]=n
      if(n){
        compact.clearUpdateRanges();compact.addUpdateRange(offset,n)
        compact.needsUpdate=true
      }
    }
    start=geo.drawRange.start;count=geo.drawRange.count
    geo.setIndex(compact);geo.setDrawRange(offset,counts[pass])
  }
  mesh.onBeforeRender=(_r,_s,camera)=>draw(camera,0)
  mesh.onBeforeShadow=(_r,_o,_c,light)=>draw(light,1)
  mesh.onAfterRender=mesh.onAfterShadow=()=>{geo.setIndex(source);geo.setDrawRange(start,count)}
  // Let Three release the actual GPU element buffer when the batch retires.
  geo.addEventListener('dispose',()=>geo.setIndex(compact))
  return enabled?(a,b)=>{for(const cell of list)cell.active=enabled(cell,a,b)}:null
}

// Bank crests follow the same curves as the low earth steps in the walkable mesh.
// Leave the headlands and the wheel approaches passable.
function createFieldEdges(T,scene,ground,valley,settlements){
  const {sin,cos,abs,max,min,floor,hypot}=Math
  const pos=[],col=[],idx=[]
  // Thin, soil-tucked film follows the furrows of the spring row crops.
  // Each strip bends at the surveyed slope breaks and stops at the field margin.
  const filmP=[],filmC=[],filmI=[]
  function layMulch(row,span,width){
    const n=Math.ceil(span/.74)
    let beam=-1
    for(let i=0;i<=n;i++){
      const f=span*(i/n-.5),[cx,cy]=row(f,0)
      if(!free(cx,cy,.56)||abs(ground(cx+.6,cy)-ground(cx-.6,cy))>.55||abs(ground(cx,cy+.6)-ground(cx,cy-.6))>.55){beam=-1;continue}
      const next=filmP.length/3
      const crest=.088+.009*sin(7.4*cx-3.42*cy),k=.93+.079*cos(cx*4+cy*6)+.06*sin(cx*12)
      for(const [a,r,b] of [[-.32,-.014,.37],[-.204,.037,.62],[-.048,crest,1.1],[.087,crest-.004,.91],[.22,.036,.64],[.32,-.015,.4]]){
        const [x,y]=row(f,a*width+.016*sin(3.11*cx+cy+a*2.91))
        filmP.push(x,ground(x,y)+r,-y)
        filmC.push(.58*b*k,.592*b*k,.58*b*k)
      }
      if(beam>=0)for(let j=0;j<5;j++)filmI.push(beam+j,next+j,next+j+1,beam+j,next+j+1,beam+j+1)
      beam=next
    }
  }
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
        if([18,24,25,71].includes(parcel))layMulch(row,width,.96+.09*h)
        const kind=[2,11,19,23,30,51,60,69,76,78].includes(parcel)?3:(h+parcel)%3
        crops.sow(row,width,kind,u,v,.96+.09*h,parcel)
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
  // Preserve the same 36 m bank tiles, detail bands and update cadence.
  const compact=typeof navigator!=='undefined'&&(navigator.maxTouchPoints>0||navigator.hardwareConcurrency<=4)
  let near=0,far=0
  const windowBanks=farmVisibility(T,mesh,36,extent,(cell,x,y)=>hypot(x-cell.x,y-cell.y)<(cell.detail?near:far))
  let bankKey=''
  function bankWindow(x,y,map,range,tier){
    const a=floor(x/12),b=floor(y/12),r=map?Math.ceil(range/36):0
    const key=a+'/'+b+'/'+r+'/'+tier
    if(key===bankKey)return
    bankKey=key
    far=map?r*54+74:tier>=2?94:compact?117:194
    near=map?r<=3?152:0:tier>=2?58:compact?73:112
    windowBanks(a*12+6,b*12+6)
  }


  const plastic=new T.BufferGeometry()
  plastic.setAttribute('position',new T.Float32BufferAttribute(filmP,3))
  plastic.setAttribute('color',new T.Float32BufferAttribute(filmC,3))
  plastic.setIndex(filmI);plastic.computeVertexNormals()
  const film=new T.Mesh(plastic,new T.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.11,side:T.DoubleSide}))
  film.name='Spring mulch';film.userData.weather=false
  film.receiveShadow=true;film.visible=false;scene.add(film)
  crops.finish()
  return {sites:crops.sites,observe:crops.observe,setStage:crops.setStage,stage:crops.stage,
    furrows:crops.furrows,setPicked:crops.setPicked,focusRow:crops.focusRow,tick(state){
    const map=state.mode==='map',d=map?state.range:hypot(state.x,state.y)
    mesh.visible=map?d<1650:d<620
    if(mesh.visible)bankWindow(state.x,state.y,map,d,state.tier||0)
    mesh.castShadow=!map&&d<220
    const term=state.cal?.term??0
    film.visible=term>=3&&term<=7&&(state.snow||0)<5&&d<390
    if(film.visible){
      const dusk=Math.max(0,1-Math.abs(meadowSunDirection(state.hour??12,term)[1])/.19)
      const glow=dusk*(1-Math.min(1,(state.w?.mm||0)/5))
      film.material.emissive.setRGB(.099*glow,.049*glow,.026*glow)
    }
    crops.tick(state)
  }}
}

// Neighbouring fields are rooted in the actual mapped surfaces, separately
// from the two playable plots. Only a small pool near the camera uses full
// plant geometry; long furrows at distance are single rippling strips.
function createVillageCrops(T,scene,ground,valley,settlements){
  const {region,lane,water}=valley,{floor,hypot,sin,cos,min,max,abs}=Math
  const kinds=['wheat','corn','potato','buckwheat']
  const showcase=[17,27,26,19],names=['Wheat Field','Corn Field','Potato Field','Buckwheat Field']
  const demo=Array(4).fill(null),sites=[],beds=new Map(),plots=[],lookup=new Map()
  // The harvest index follows the same clipped rows as the three render
  // levels. Parcel / strip / slot addresses never depend on drawing order,
  // current crop stage, visibility or the number of neighbouring plants.
  const home=region.homeBeds?.harvest,furrows=home?[...home.nodes]:[]
  const rowNumbers=new Map(),sections=new Map(),picked=new Set(),resting=new Set()
  let target=null,lastState=null
  const small=typeof navigator!=='undefined'&&(navigator.maxTouchPoints>0||navigator.hardwareConcurrency<=4)
  const near=small?5.05:9.65,mid=small?15.2:25.5
  const spread=[1.06,1.09,1.16,1.15]
  const breeze={value:new T.Vector2(0,0)},focus={value:new T.Vector3()}
  const models=kinds.concat(kinds).map(k=>villagePlant(T,k,breeze))
  const tdist=(v,u)=>Math.atan2(-u,v)
  const serial=(i,j)=>i*65536+j
  function setStage(crop,cal){
    const i=kinds.indexOf(crop)
    if(i<0)return false
    demo[i]=cal?{...cal}:null
    return true
  }
  function observe(x,y,cal,radius=5){
    let closest=null,best=radius*radius
    let stubble=null,stubbleDistance=best
    for(let i=floor((x-radius)/8);i<=floor((x+radius)/8);i++)
      for(let j=floor((y-radius)/8);j<=floor((y+radius)/8);j++){
        const cell=lookup.get(serial(i,j))
        if(!cell)continue
        for(const root of cell){
          const d=(root.x-x)**2+(root.y-y)**2
          if(root.id&&picked.has(root.id)){
            if(d<=stubbleDistance){stubbleDistance=d;stubble=root}
            continue
          }
          if(d>best)continue
          best=d;closest=root
        }
      }
    // Keep the plot's sowing controls reachable after the final collection.
    if(!closest&&stubble)return {...meadowCropStage(stubble.crop,{cropPhase:'harvest'}),
      demo:stubble.model>=4,x:stubble.x,y:stubble.y,distance:Math.sqrt(stubbleDistance)}
    if(!closest)return null
    const m=closest.model
    return {...meadowCropStage(kinds[m%4],(m>=4&&demo[m%4])||cal),demo:m>=4,x:closest.x,y:closest.y,distance:Math.sqrt(best)}
  }
  const farMat=models.map((model,i)=>{
    const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
    mat.onBeforeCompile=shader=>{
      shader.uniforms.cropFocus=focus
      shader.uniforms.cropWind=breeze
      shader.vertexShader='varying vec3 fieldPos;varying float plantHeight;uniform vec2 cropWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',[
        '#include <begin_vertex>',
        'fieldPos=position;plantHeight=1.-abs(mod(float(gl_VertexID),3.)-1.);',
        'transformed.x+=.056*cropWind.y*max(0.,color.r-.61)*sin(.58*fieldPos.x+.84*fieldPos.z+cropWind.x*1.5);'
      ].join('\n'))
      shader.fragmentShader=[
        'varying vec3 fieldPos;varying float plantHeight;uniform vec3 cropFocus;',
        'float fieldGrain(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}',
        shader.fragmentShader
      ].join('\n').replace('#include <color_fragment>',[
        '#include <color_fragment>',
        'vec2 tufts=fieldPos.xz+fieldPos.y*vec2(.145,.081);',
        'float lodGrain=1.-smoothstep(.15,.72,length(fwidth(tufts)));',
        'float blade=fieldGrain(floor(tufts*vec2(9.,5.)))-.5;',
        'float patchGrain=fieldGrain(floor(tufts*2.45))-.5;',
        'if(distance(cropFocus.xy,fieldPos.xz)<cropFocus.z+blade*1.83)discard;',
        // Ragged crests and slots between the outer stems, with the original
        // parcel vertex order retained so harvested sectors remain hidden.
        'vec2 stemCoord=fieldPos.xz+fieldPos.y*.034;',
        'float stalk=fieldGrain(floor(stemCoord*7.13));',
        'float grain=fieldGrain(floor(stemCoord*vec2(23.27,16.91)));',
        'float fringe=.838+.201*stalk+.097*grain;',
        'if(plantHeight>fringe || grain+stalk*.35<.084+plantHeight*.094)discard;',
        'diffuseColor.rgb*=.79+.27*stalk+.15*grain;',
        'float glint=sin(19.*fieldPos.y+7.*tufts.x+tufts.y)*.083;',
        'diffuseColor.rgb*=vec3(.94,.92,.9)+vec3(.23,.22,.17)*patchGrain+lodGrain*(blade*.74+glint);'
      ].join('\n'))
    }
    mat.customProgramCacheKey=()=>'stand-grain-v5'
    return mat
  })
  let seed=138905
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  function add(model,x,y,u,v,key=''){
    const id=(floor(x/36)*10000+floor(y/36))*8+model
    const tag=key||id
    if(!beds.has(tag))beds.set(tag,{model,key,roots:[],p:[],c:[],idx:[],crest:[]})
    const b=beds.get(tag),root={x,y,u,v,model}
    b.roots.push(root)
    if(!key){
      const cell=serial(floor(x/8),floor(y/8))
      if(!lookup.has(cell))lookup.set(cell,[])
      lookup.get(cell).push(root)
    }
    return b
  }
  function section(b,row,s,width,join){
    const [x,y]=row(s,0),j=b.p.length/3
    const w=width*(.499+.016*sin(x*.4+y*.34)+.023*sin(x*2.21+y*3.77))
    const k=.91+.144*sin(.28*x-.37*y)+.072*cos(1.9*x+2.4*y)
    for(const a of [-1,0,1]){
      const [u,v]=row(s,a*w),z=ground(u,v)
      const light=k*(a===0?1.17:a<0?.66:.54)
      if(!a)b.crest.push(z,.958+.087*cos(.55*x+.63*y)+.077*sin(3.11*x+2.97*y))
      b.p.push(u,z+(a?-.03:.47),-v);b.c.push(light,light,light)
    }
    if(join)for(let q=j;q<j+2;q++)b.idx.push(q-3,q,q+1,q-3,q+1,q-2)
  }
  function sow(row,width,kind,u,v,spacing,parcel){
    const n=Math.max(3,Math.round(width/2.24)),demo=showcase.indexOf(parcel)
    const model=demo>=0?demo+4:kind
    const crop=kinds[model%4],collect=crop==='corn'||crop==='potato'
    const ordinal=rowNumbers.get(parcel)||0
    rowNumbers.set(parcel,ordinal+1)
    const address='f'+parcel.toString(36)+'.'+ordinal.toString(36)
    let prev=null,last=-2
    for(let i=0;i<n;i++){
      const [x,y]=row(width*((i+.5)/n-.5),.054*(rand()-.5))
      if(x>179&&x<193&&y>-225&&y< -216||x>235&&x<252&&y> -32&&y< -17)continue
      if(!region.clear(x,y,1.72)||hypot(x-40,y-18)<16.2||!settlements.free(x,y,2.25))continue
      const bed=add(model,x,y,u,v)
      // Harvest addresses still refer to the original clipped sections. The
      // extra plants live inside their own section and disappear with it.
      const root=bed.roots[bed.roots.length-1]
      root.span=width/n
      if(collect){
        Object.assign(root,{id:address+'.'+i.toString(36),row:address,parcel,crop,source:demo>=0?'plot':'wild'})
        furrows.push(root)
      }
      if(prev!==bed||i!==last+1)section(bed,row,width*(i/n-.5),spacing,false)
      section(bed,row,width*((i+1)/n-.5),spacing,true)
      prev=bed;last=i
    }
  }
  function locate(){
    for(let k=0;k<4;k++){
      let best=-Infinity,spot
      const roots=[...beds.values()].filter(b=>b.model===k+4).flatMap(b=>b.roots)
      for(const p of roots)for(const sign of [1,-1]){
        const u=-sign*p.v,v=sign*p.u,x=p.x-u*1.67,y=p.y-v*1.67
        if(water(x,y)!=null||!settlements.free(x,y,.94)||!region.clear(x,y,.53))continue
        let front=0,behind=0,flank=0
        for(const q of roots){
          const a=(q.x-x)*u+(q.y-y)*v,b=(q.x-x)*v-(q.y-y)*u
          if(abs(b)>7||a>10||a< -5)continue
          if(a>=.9){front++;if(abs(b)<2.1)flank++}
          else if(abs(b)<2.3)behind++
        }
        const rise=ground(p.x,p.y)-ground(x,y)
        const diff=ground(x-3*u,y-3*v)-ground(x,y)
        const score=front+flank*2.7-23*behind-13*abs(rise)-14*max(0,diff)+min(0,rise)*2
        if(score<=best)continue
        const crop=kinds[k]
        spot={id:'crop-'+crop,crop,label:meadowCropStage(crop).label,name:names[k],x,y,az:tdist(v,u),radius:10}
        best=score
      }
      if(spot)sites.push(spot)
    }
  }
  function finish(){
    locate()
    for(let j=0;j<10;j++)for(let i=0;i<10;i++){
      const t=(i+.54)/10,y=-28.79+t*(5.03-.13*j)
      const x=-6.62-.553*j+.24*t+.15*sin(3.13*t)
      if((lane(x,y,true)?.edge??99)>.69&&water(x,y)==null)add(0,x,y,0,1,'garden')
    }
    for(const [key,rows] of [['potato',[-11.53,-10.59,-4.06,-2.48]],['corn',[3.12,4.13,12.48,13.51]]]){
      for(const x of rows)for(let j=0;j<13;j++){
        const localY=-12.57+.399*j+.034*rand(),y=localY+(region.homeBeds?.y??0)
        if((lane(x,y,true)?.edge??99)<.43||x>-3&&x<0&&abs(localY+8.33)<.74)continue
        add(0,x+.042*(rand()-.5),y,0,1,key)
      }
    }
    for(const {model,key,roots,p,c,idx,crest} of beds.values()){
      const plot={model,key,roots}
      if(!key){
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(p,3))
        g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(idx)
        g.computeVertexNormals();g.computeBoundingSphere();g.boundingSphere.radius+=2.28
        const strip=plot.strip=new T.Mesh(g,farMat[model])
        if(model%4===1||model%4===2){
          // Each accepted slot created exactly two double-triangle bands.
          // Keeping a separate address for each avoids cutting both adjacent
          // plants when two sections share their end vertices.
          g.index.setUsage(T.DynamicDrawUsage)
          roots.forEach((r,i)=>sections.set(r.id,{plot,offset:i*12}))
        }
        strip.name='FieldCanopy_'+kinds[model%4]
        strip.receiveShadow=true;strip.userData.weather=false
        plot.crest=new Float32Array(crest)
        plot.bounds=g.boundingSphere
        scene.add(strip)
      }else plot.bounds=new T.Sphere(new T.Vector3(0,0,29),21)
      plots.push(plot)
    }
    beds.clear()
  }
  const matrix=new T.Matrix4(),color=new T.Color(),scale=new T.Vector3()
  const buckets=models.map((model,k)=>[0,1].map(i=>{
    const cap=i?(small?2890:7700):(small?480:1640)
    const mesh=new T.InstancedMesh(i?model.medium:model.close,model.material,cap)
    mesh.name='VillageRows_'+kinds[k%4]+(i?'_mid':'_detail')
    mesh.receiveShadow=true;mesh.userData.weather=false
    mesh.boundingSphere=new T.Sphere();mesh.count=0;mesh.visible=false
    mesh.setColorAt(0,color);scene.add(mesh)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    return mesh
  }))
  function place(mesh,x,y,u,v,model,key){
    if(mesh.count>=mesh.instanceMatrix.count)return
    const angle=Math.atan2(v,u)+.24*sin(x*54+y*12)+(sin(x*6.1+y*18.7)>.04?Math.PI:0)
    const size=.978+.124*cos(x*49-y*38)+.067*sin(.43*x+y*.28)
    const shade=.947+.15*sin(x*31+y*18)+.122*cos(x*.17-y*.24)
    const h=(key?.968:1.01)+.045*cos(.78*x-.3*y)
    const f=model%4===1?.032:0
    const cropFocus=target&&model%4===1&&(target.x-x)**2+(target.y-y)**2<.95**2
    const width=size*(cropFocus?.73:spread[model%4])
    matrix.makeRotationY(angle).scale(scale.set(width,size*h*(cropFocus?.35:1),width)).setPosition(x,ground(x,y)+f,-y)
    mesh.setMatrixAt(mesh.count,matrix);mesh.setColorAt(mesh.count++,color.setRGB(shade*(1.01+.14*sin(x*.73+y)+.11*cos(5.73*x-3.99*y)),shade,shade*(1.03+.184*sin(3.22*x-17.03*y))))
  }
  // Crop stages can change without refilling the instance rings. Use roots
  // plus a full-height and wind margin, independent of the seedling mesh.
  const rootsBox=new T.Box3(),basePoint=new T.Vector3()
  function uploadPlants(mesh){
    const a=mesh.instanceMatrix.array
    rootsBox.makeEmpty()
    for(let i=0;i<mesh.count;i++)rootsBox.expandByPoint(basePoint.fromArray(a,i*16+12))
    rootsBox.getBoundingSphere(mesh.boundingSphere);mesh.boundingSphere.radius+=4.5
    for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0,mesh.count*attribute.itemSize)
      attribute.needsUpdate=true
    }
  }
  let last='',lx=Infinity,ly=Infinity,prevRange=-1,prevKey=''
  function refill(){
    lx=Infinity
    if(lastState)tick(lastState)
  }
  function focusRow(node){
    const next=node?.crop==='corn'&&node.source!=='home'?node:null
    if(target?.id===next?.id)return
    target=next
    refill()
  }
  function setPicked(ids=new Set()){
    // Keep a snapshot because callers may reuse and mutate their Set. The
    // untouched index buffers are shared until a bed is actually harvested.
    let dirty=false
    function change(id,hide){
      dirty=true
      if(hide)picked.add(id);else picked.delete(id)
      const section=sections.get(id)
      if(!section)return
      const {plot,offset}=section,index=plot.strip.geometry.index
      if(!plot.original)plot.original=index.array.slice()
      if(hide)index.array.fill(0,offset,offset+12)
      else index.array.set(plot.original.subarray(offset,offset+12),offset)
      index.needsUpdate=true
    }
    for(const id of picked)if(!ids.has(id))change(id,false)
    for(const id of ids)if(!picked.has(id))change(id,true)
    if(!dirty)return
    resting.clear()
    if(home){
      for(const node of home.nodes)if(picked.has(node.id))resting.add(node.crop)
      home.apply(ids)
    }
    refill()
  }
  function tick(state){
    lastState=state
    const {x,y,cal={},w={},fields,mode,range,snow=0,moisture=54}=state
    const now=typeof performance==='undefined'?0:performance.now()*.001
    breeze.value.set(now%8192,.38+min(1.86,(w.wind||0)*.21))
    const ice=min(1,snow/32+(w.glaze?.72:w.frost?.32:0)),wet=min(1,(w.mm||0)/3.4),dry=max(0,1-moisture/31)
    const stamp=[cal.term,cal.offset,cal.length,Math.round(ice*32),Math.round(wet*24),Math.round(dry*24),...demo.map(c=>c?[c.term,c.offset,c.length,c.cropPhase].join(':'):'')].join('/')
    if(stamp!==last){
      last=stamp
      models.forEach((model,i)=>{
        const stage=meadowCropStage(kinds[i%4],(i>=4&&demo[i%4])||cal)
        model.season(stage,wet,ice,dry)
        farMat[i].color.copy(model.canopy)
      })
      for(const {model,strip,crest} of plots)if(strip){
        const a=strip.geometry.attributes.position
        for(let j=0,i=1;j<crest.length;j+=2,i+=3)a.setY(i,crest[j]+models[model].height*crest[j+1])
        a.needsUpdate=true
      }
    }
    const map=mode==='map',r=map?range:0
    const scale=map?1:1-(state.tier||0)*.181
    const radius=r>=63?0:r>28?mid*.71:mid*scale,key=Number(!!fields?.potato)+Number(!!fields?.corn)*2
    // Refill two bounded instance rings only when the observer moves to a new patch.
    const refresh=hypot(x-lx,y-ly)>2.4||radius!==prevRange||key!==prevKey
    if(refresh){
      prevRange=radius;prevKey=key;lx=x;ly=y
      focus.value.set(x,-y,radius?radius-2.35:-2)
      for(const pair of buckets)for(const mesh of pair)mesh.count=0
    }
    for(const plot of plots){
      const {model,key,strip,bounds}=plot
      const {center:c,radius:br}=bounds,d=hypot(x-c.x,y+c.z)
      if(strip)strip.visible=models[model].active&&r<1650&&d<max(327,r*1.28)+br&&d+br>radius-3
      if(!refresh||key&&(fields?.[key]||resting.has(key))||!key&&(!radius||d>br+radius+1)||key&&d>br+116)continue
      for(const {x:px,y:py,u,v,id,span} of plot.roots){
        if(id&&picked.has(id))continue
        const d2=(px-x)**2+(py-y)**2
        if(!key&&d2>(radius+1.44)**2)continue
        const mesh=buckets[model][d2<near*near*scale*scale&&r<30?0:1] 
        if(key){place(mesh,px,py,u,v,model,key);continue}
        // Repeated gaps on lower tiers used to erase both outer plants in
        // every row section. Keep the full span, thinning evenly at distance.
        const grain=model%4===0||model%4===3
        const outer=mesh===buckets[model][1]
        const count=state.tier===2&&d2>57?5:grain?(outer?5:6):outer&&small?6:7
        for(let i=0;i<count;i++){
          const along=span*((i+.5)/count-.5)+.043*cos(px*43+py+i)
          const cross=(grain?.094:.047)*sin(py*16+i*2.47)
          const a=px+along*u-cross*v,b=py+along*v+cross*u
          place(mesh,a,b,u,v,model)
        }
      }
    }
    for(let i=0;i<buckets.length;i++)for(const mesh of buckets[i]){
      mesh.visible=!!(mesh.count&&models[i].active)
      mesh.castShadow=mesh.visible&&!map&&mesh===buckets[i][0]&&!small
      if(refresh&&mesh.count)uploadPlants(mesh)
    }
  }
  return {sow,finish,tick,sites,setStage,observe,stage:meadowCropStage,furrows,setPicked,focusRow}
}

