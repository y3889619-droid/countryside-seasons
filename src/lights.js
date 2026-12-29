// The road and settlement data use east/north. Three uses east/up/south.
function createVillageLights(THREE,scene,world,transit,valley){
  const T=THREE,{ground,region}=valley,{hypot,min,max,abs}=Math
  const car=world.getObjectByName('Trike'),fork=car.getObjectByName('Trike_Steering')
  const gate=world.getObjectByName('FrontWall')
  const yards=region.yardAnchors||[]
  transit.addRoofLines(yards)
  const clamp=x=>max(0,min(1,x))
  const smooth=x=>(x=clamp(x),x*x*(3-2*x))
  function mesh(parent,name,shape,mat,x,y,z){
    const m=new T.Mesh(shape,mat)
    m.position.set(x,y,z);m.name=name;m.userData.weather=false
    parent.add(m)
    return m
  }
  function lens(hex){
    return new T.MeshBasicMaterial({color:hex,toneMapped:false})
  }
  // Align the emitting faces with the glass and brake inserts in trike.py.
  const white=lens(0xffefbf),red=lens(0xff290e),reverse=lens(0xfff8e7)
  const bulb=mesh(fork,'前灯玻璃',new T.CircleGeometry(.088,24),white,0,.985,1.124)
  const stopShape=new T.BoxGeometry(.128,.070,.009),reversingShape=new T.BoxGeometry(.041,.047,.011)
  const stops=[],backup=[]
  for(const s of [-1,1]){
    stops.push(mesh(car,'刹车灯',stopShape,red,.431*s,.586,-1.492))
    backup.push(mesh(car,'倒车灯',reversingShape,reverse,.337*s,.586,-1.489))
  }
  // Both ends are parented to the steering assembly. Beam yaw, pitch and
  // roll follow the handlebars and wheel contact plane without a raycast.
  const beam=new T.SpotLight(0xfff2d4,0,33,.445,.73,1.28)
  beam.name='三轮车近光灯';beam.position.set(0,.985,1.155)
  beam.target.position.set(0,-.43,14.55)
  fork.add(beam,beam.target)
  const dots=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++){
    const r=hypot((i%64)-31.5,(i>>6)-31.5)/32
    dots.set([255,255,255,Math.round(255*(1-smooth(r))**3)],i*4)
  }
  const glow=new T.DataTexture(dots,64,64,T.RGBAFormat)
  glow.magFilter=glow.minFilter=T.LinearFilter;glow.needsUpdate=true
  function halo(parent,hex,size,x,y,z){
    const mat=new T.SpriteMaterial({color:hex,map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    const sprite=new T.Sprite(mat)
    sprite.position.set(x,y,z);sprite.scale.setScalar(size)
    sprite.name='灯罩柔光';parent.add(sprite)
    return sprite
  }
  const glare=halo(fork,0xffe9b6,1.03,0,.985,1.169)
  const tail=stops.map(o=>halo(car,0xff2c09,.49,o.position.x,.586,-1.514))
  // Keep the model's original glass, mullions and curtains.
  const panes=[]
  world.traverse(o=>{
    if(!o.isMesh||!(o.name==='HouseGlass'||o.name.includes('双层隔热玻璃')))return
    const mat=o.material=o.material.clone()
    if(o.name==='HouseGlass'){
      mat.transparent=true;mat.depthWrite=false;mat.opacity=.38
    }
    panes.push([mat,mat.opacity])
  })
  const warm=lens(0xffd796),porch=[]
  if(gate)for(const s of [-1,1]){
    porch.push(mesh(gate,'门柱灯罩',new T.BoxGeometry(.242,.196,.242),warm,s*2.22,2.128,6))
    porch.push(halo(gate,0xffbd62,1.64,s*2.22,2.128,6))
  }
  // A sparse set of luminaires along actual built-up stretches of road.
  // Keep poles away from courtyards, turnouts, the shoreline and steep banks.
  const poles=[]
  for(const v of region.villages){
    const candidates=[]
    for(const r of region.roads){
      if(r.width<3.5)continue
      for(let i=1;i<r.points.length-1;i++){
        const [x,y]=r.points[i],d=hypot(x-v.x,y-v.y)
        if(d>v.radius*.93)continue
        const [a,b]=r.points[i-1],[c,e]=r.points[i+1],l=hypot(c-a,e-b)
        if(l<.1)continue
        candidates.push({x,y,d,w:r.width*.5+.86,nx:(e-b)/l,ny:(a-c)/l})
      }
    }
    let count=0
    for(const p of candidates.sort((a,b)=>a.d-b.d)){
      if(count>=min(5,Math.ceil(v.radius/41)))break
      for(const side of [1,-1]){
        const u=side*p.nx,t=side*p.ny,x=p.x+u*p.w,y=p.y+t*p.w
        if(!region.clear(x,y,.49)||poles.some(q=>hypot(x-q.x,y-q.y)<57))continue
        if(yards.some(q=>hypot(x-q.x,y-q.y)<hypot(q.w,q.d)*.5+.8))continue
        const z=ground(x,y)
        if(abs(z-ground(p.x,p.y))>.62)continue
        poles.push({x,y,z,u,t,lx:x-u*1.2,ly:y-t*1.2})
        count++;break
      }
    }
  }
  const lampHeads=lens(0xffdfaa),steel=new T.MeshStandardMaterial({color:0x787e80,roughness:.72})
  const street=new T.Group()
  street.name='聚落路灯';scene.add(street)
  function line(name,shape,material,place){
    const group=new T.InstancedMesh(shape,material,poles.length),o=new T.Object3D()
    group.name=name;group.userData.weather=false
    poles.forEach((p,i)=>{place(o,p);o.updateMatrix();group.setMatrixAt(i,o.matrix)})
    street.add(group);return group
  }
  line('灯杆',new T.CylinderGeometry(.042,.08,4.84,7),steel,(o,p)=>o.position.set(p.x,p.z+2.23,-p.y))
  line('灯臂',new T.BoxGeometry(.075,.084,1.55),steel,(o,p)=>{
    o.position.set(p.x-p.u*.74,p.z+4.60,-p.y+p.t*.74);o.rotation.y=Math.atan2(-p.u,p.t)
  })
  line('路灯',new T.BoxGeometry(.28,.084,.52),lampHeads,(o,p)=>{
    o.position.set(p.lx,p.z+4.527,-p.ly);o.rotation.y=Math.atan2(-p.u,p.t)
  })
  // Static light pools are a single transparent draw. Follow the mesh
  // elevation instead of projecting a flat quad through a sloped road.
  const positions=[],tints=[],indices=[]
  function pool(cx,cy,radius,power,flat=false){
    const k=positions.length/3,n=12
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const u=i*2/n-1,v=j*2/n-1,x=cx+u*radius,y=cy+v*radius
      const a=power*(1-smooth(hypot(u,v)))**1.55
      positions.push(x,flat?transit.surface(x,y)+.007:ground(x,y)+.048,-y)
      tints.push(1,.41,.094,a)
      if(i&&j){const h=k+i+j*(n+1);indices.push(h-n-2,h-n-1,h,h-n-2,h,h-1)}
    }
  }
  for(const p of poles)pool(p.lx,p.ly,5.35,.22)
  for(const x of [-2.22,2.22])pool(x,-5.83,2.82,.28,true)
  for(const x of [-6.85,-1.66,2.31,6.18])pool(x,6.18,2.38,.135,true)
  const patch=new T.BufferGeometry()
  patch.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  patch.setAttribute('color',new T.Float32BufferAttribute(tints,4))
  patch.setIndex(indices)
  const spill=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  // Fog attenuates additive emissions. Do not add the fog colour a second time.
  spill.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
      #if defined(USE_FOG) && defined(FOG_EXP2)
        gl_FragColor.a*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
      #endif
    `)
  }
  const pools=mesh(street,'灯下地面',patch,spill,0,0,0)
  // Share one unshadowed local light across the yard and roadside fixtures.
  const nearby=new T.PointLight(0xffc078,0,10,1.95)
  nearby.name='邻近灯光';scene.add(nearby)
  const fixtures=[{lx:-6.88,ly:6.95,h:3.18,power:23},
    ...[-2.22,2.22].map(lx=>({lx,ly:-5.76,h:2.15,power:14})),
    ...poles.map(p=>({lx:p.lx,ly:p.ly,h:p.z+4.37,power:33}))]
  let active=null
  function tick(dt,time,state){
    const {hour=12,cal={},w={},inside=false,x=0,y=0}=state
    const altitude=meadowSunDirection(hour,cal.term??0)[1]
    const dusk=inside?0:smooth((.176-altitude)/.22)
    const bad=/大雨|雷暴|雷雨|雾|大雪|沙尘/.test(w.type)
    const {riding,braking,reversing}=transit.lamps()
    const on=!inside&&riding&&transit.fleet.id==="trike",level=on?max(dusk,bad?.68:0):0
    beam.intensity=level*(bad?72:96);beam.distance=bad?20:33
    bulb.visible=glare.visible=level>.01
    glare.material.opacity=.53*level
    const brake=on&&braking
    red.color.set(brake?0xff5831:0xff210a).multiplyScalar(brake?1.46:.8*level)
    for(let i=0;i<2;i++){
      stops[i].visible=tail[i].visible=brake||level>.01
      tail[i].material.opacity=brake?.84:.45*level
      backup[i].visible=on&&reversing
    }
    for(const [glass,alpha] of panes){
      glass.emissive.set(0xffbd6d);glass.emissiveIntensity=1.09*dusk;glass.opacity=alpha+.29*dusk
    }
    for(const o of porch){
      o.visible=dusk>.01
      if(o.isSprite)o.material.opacity=.53*dusk
    }
    warm.color.set(0xffdc9d).multiplyScalar(dusk)
    lampHeads.color.set(0xffe3ad).multiplyScalar(.09+1.13*dusk)
    pools.visible=dusk>.01;spill.opacity=dusk
    let next=null,dist=21
    if(dusk>.01)for(const f of fixtures){
      const d=hypot(x-f.lx,y-f.ly)
      if(d<dist){next=f;dist=d}
    }
    if(active!==next&&nearby.intensity>.03){
      nearby.intensity*=Math.exp(-24*dt)
    }else{
      active=next
      if(next)nearby.position.set(next.lx,next.h,-next.ly)
      nearby.intensity+=((next?.power||0)*dusk*smooth((21-dist)/8)-nearby.intensity)*(1-Math.exp(-15*dt))
    }
    if(!dusk)nearby.intensity=0
  }
  return {tick}
}
