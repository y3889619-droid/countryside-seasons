// A single ground batch for boots, paws, cloven hooves and three wheel paths.
// Positions and headings are measured in the game plane, +y towards the hills.
function createTracks(T,scene,ground,valley,land,settlements,trees,animals){
  const {abs,min,max,floor,sqrt,sin,cos,hypot}=Math
  const sat=n=>min(1,max(0,n))
  const ramp=t=>sat(t)**2*(3-2*sat(t))
  // Build an alpha atlas once. The white space around the sole keeps the
  // tread legible under minification. The tyre tile repeats along its length.
  const side=64,data=new Uint8Array(4*side*side*4)
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const u=(i+.5)/side*2-1,v=(j+.5)/side*2-1,x=abs(u)
    const oval=(a,b,r,s)=>sat((1-((u-a)/r)**2-((v-b)/s)**2)*6)
    const sole=max(oval(.058,.355,.735,.526),oval(0,-.539,.617,.34),oval(.29,-.156,.32,.343))
    const notches=abs(sin((v-.12*x)*22))
    const shoe=sole*(notches<.34?.57:1)
    const paw=max(oval(0,-.32,.53,.371),oval(-.32,-.46,.282,.294),oval(.32,-.46,.282,.294),
      oval(-.64,.19,.204,.273),oval(.64,.19,.204,.273),oval(-.224,.55,.186,.29),oval(.224,.55,.186,.29))
    const cleft=oval(Math.sign(u)*(.357-.082*v),.07,.306,.74)
    const hoof=max(cleft,.48*max(oval(.365,-.806,.13,.099),oval(-.365,-.806,.13,.099)))
    const tyre=sat((.893-x)*16)*(x>.715||x<.058?.87:x>.113&&sin(Math.PI*(v*3+x*1.19))>.17?.93:.48)
    for(const [k,a] of [shoe,paw,hoof,tyre].entries()){
      const index=(j*side*4+k*side+i)*4
      data[index]=data[index+1]=data[index+2]=255;data[index+3]=Math.round(255*a)
    }
  }
  const atlas=new T.DataTexture(data,side*4,side)
  atlas.generateMipmaps=true;atlas.minFilter=T.LinearMipmapLinearFilter;atlas.magFilter=T.LinearFilter
  atlas.anisotropy=4;atlas.needsUpdate=true
  // Keep a separate budget for the player and the trike. A whole herd moving
  // at feeding time cannot evict the player's most recent prints.
  const limit=768,split=504
  const geo=new T.BufferGeometry(),indices=new Uint16Array(limit*6)
  const attr=(key,n)=>{
    const a=new T.BufferAttribute(new Float32Array(limit*4*n),n)
    a.setUsage(T.DynamicDrawUsage);geo.setAttribute(key,a)
    return a
  }
  const pos=attr('position',3),uv=attr('uv',2),colors=attr('color',4)
  for(let i=0;i<limit;i++){
    const j=4*i
    indices.set([j,j+1,j+2,j,j+2,j+3],6*i)
  }
  geo.setIndex(new T.BufferAttribute(indices,1))
  const mat=new T.MeshBasicMaterial({map:atlas,vertexColors:true,transparent:true,
    side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  mat.forceSinglePass=true
  const batch=new T.Mesh(geo,mat)
  batch.name='GroundTracks';batch.userData.weather=false;batch.frustumCulled=false
  batch.visible=false;batch.renderOrder=1;batch.raycast=()=>{};scene.add(batch)
  const born=new Float64Array(limit),ink=new Float32Array(limit),ice=new Uint8Array(limit)
  const walkers=new WeakMap(),player={},wheels=[{a:1.178,b:0},{a:-.805,b:-.523},{a:-.805,b:.523}]
  let own=0,others=0,total=0,clock=0,nextFade=0,dirty=false,alive=0,frame=0
  let day,mode,cleared,yardClear,snow=0,mud=0,autumn=false,leafReady=0
  function swept(x,y){
    if(abs(x)>11||y>7.8||y< -15.6)return false
    if(yardClear&&(abs(x+2.28)<5.34&&abs(y+.62)<3.16||abs(x-4.24)<1.61&&abs(y+2.18)<.87||abs(x-.67)<7.85&&abs(y-5.24)<2.02||abs(x-6.9)<.87&&y>-.5&&y<3.7))return true
    return cleared&&y<-.38&&abs(x+6.1*(1-ramp((-y-1.12)/4.74)))<1.53
  }
  function level(x,y){
    const h=ground(x,y),lane=valley.lane(x,y,true)
    if(!lane||lane.edge>.025)return h
    const r=lane.road
    // Same raised road skin as surfaceRoads, including narrow entry lanes.
    const up=r.surface==='asphalt'?.041:r.surface==='concrete'?.031:r.road?.021:.012
    return max(h,valley.ground(x,y)+up)
  }
  function draw(owner,k,x,y,dx,dy,width,length,flip=false){
    if(valley.water(x,y)!=null||!land.free(x,y,width*.31))return
    if(k===0&&!settlements.free(x,y,width*.35))return
    const road=valley.lane(x,y)
    const paved=road&&road.edge<.08&&road.road.surface!=='earth'
    // Bare pavement takes only wet, faint impressions. Snow shovelling
    // clears both the snow and the old indentations right away.
    if(snow>0&&swept(x,y))return
    const density=snow>0?snow:mud*(paved?.29:1)
    if(density<.04)return
    const l=length*.5,w=width*.5,f=dx*l,g=dy*l,a=-dy*w,b=dx*w
    const p=level(x-f-a,y-g-b),q=level(x-f+a,y-g+b)
    const r=level(x+f+a,y+g+b),s=level(x+f-a,y+g-b)
    // Do not span a step edge with a floating print.
    if(max(p,q,r,s)-min(p,q,r,s)>length*.81+.04||abs(p+r-q-s)>.068)return
    const i=owner?own++%split:split+others++%(limit-split),j=i*4
    const u=(k+(flip?.992:.008))*.25,v=(k+(flip?.008:.992))*.25
    pos.setXYZ(j,x-f-a,p+.006,-y+g+b);uv.setXY(j,u,0)
    pos.setXYZ(j+1,x-f+a,q+.006,-y+g-b);uv.setXY(j+1,v,0)
    pos.setXYZ(j+2,x+f+a,r+.006,-y-g-b);uv.setXY(j+2,v,1)
    pos.setXYZ(j+3,x+f-a,s+.006,-y-g+b);uv.setXY(j+3,u,1)
    if(!ink[i])alive++
    born[i]=clock;ice[i]=+(snow>0)
    const strength=density*(k===3?.46:.605)
    ink[i]=strength
    for(let n=j;n<j+4;n++)colors.setXYZW(n,snow?.019:.027,snow?.041:.013,snow?.066:.004,strength)
    dirty=true;total=max(total,i+1)
  }
  function fade(reset){
    if(!alive||(!reset&&!dirty&&clock<nextFade))return
    nextFade=clock+.105
    for(let i=0;i<total;i++){
      if(!ink[i])continue
      const age=(clock-born[i])/(ice[i]?41:24)
      const expired=age>=1||reset||ice[i]!==+(snow>0)||(!ice[i]&&!mud)
      const opacity=expired?0:ink[i]*(1-ramp((age-.37)/.63))
      if(!opacity){ink[i]=0;alive--}
      for(let j=i*4;j<i*4+4;j++)colors.setW(j,opacity)
    }
    colors.needsUpdate=true
    if(!alive)total=own=others=0
  }
  // Accumulate distance rather than frame count. Discontinuities (indoor
  // transitions, map jumps, boarding or an actor leaving range) start afresh.
  function pace(actor,k,x,y,dt,env,scale=1){
    const primary=actor===player,tyre=k===3
    let a=walkers.get(actor)
    if(!a){a={};walkers.set(actor,a)}
    const dx=x-a.x,dy=y-a.y,d=hypot(dx,dy)
    const reset=a.frame!==frame-1||d>(tyre?21:primary?5.25:3.1)*dt+.099
    a.frame=frame;a.x=x;a.y=y
    if(reset){a.left=tyre?.26:k===0?.28:.14;a.side=1;a.px=a.py=undefined;return}
    if(d<.00001)return
    const fx=dx/d,fy=dy/d
    const spd=d/max(dt,.001)
    const stride=tyre?.26:k===0?max(.36,spd/(spd>2.4?2.094+.286*spd:1.39+.616*spd)):(k===1?.278:.54)*scale
    for(;a.left<=d;a.left+=stride){
      const u=x-(d-a.left)*fx,v=y-(d-a.left)*fy
      const sign=a.side;a.side=-sign
      if(primary&&autumn&&clock>=leafReady&&!trees.free(u,v,2.78)&&valley.water(u,v)==null){
        leafReady=clock+.114
        env.sound('leaves',u,v,.74+min(1,spd*.21)*.39)
      }
      if(!snow&&!mud)continue
      if(tyre){
        const px=a.px??u-fx*stride,py=a.py??v-fy*stride,len=hypot(u-px,v-py)
        a.px=u;a.py=v
        if(len>.03&&len<.31)draw(true,3,(u+px)/2,(v+py)/2,(u-px)/len,(v-py)/len,.169,len+.003)
      }else if(k===0){
        draw(primary,0,u-.109*fy*sign,v+.109*fx*sign,fx,fy,.177,.332,sign<0)
      }else{
        const off=(k===1?.066:.184)*scale*sign
        const size=(k===1?.126:.19)*scale,half=(k===1?.212:.545)*scale
        // The diagonally opposite hind and front feet land on one beat.
        for(const h of [-1,1])draw(false,k,u+h*(half*fx-off*fy),v+h*(half*fy+off*fx),fx,fy,size,size*1.075)
      }
    }
    a.left-=d
  }
  function tick(dt,env,yaw,blocked,roadClear,homeClear){
    frame++
    if(blocked||env.mode==='map'||env.inside){batch.visible=false;return}
    const {w,cal,x,y}=env,system=w.system||w.type,shower=w.shower??1
    const rain=/雨|雷暴|冰雹/.test(system)?shower:0
    const depth=max(sqrt(max(0,env.snow)/50),shower*(system==='大雪'?.74:system==='小雪'?.31:0))
    snow=ramp((depth-.105)/.62)
    mud=snow>0?0:sat(max(rain*.94,(env.moisture-56)/29,(env.pond||0)/54))
    autumn=cal.season==='秋'&&cal.term>=13&&!snow&&mud<.37
    clock+=dt*(1+rain*3.2+(/雪/.test(system)?shower*1.52:0))
    const reset=env.day!==day||roadClear!==cleared||homeClear!==yardClear
    if(reset||mode!==env.mode)frame++
    day=env.day;mode=env.mode;cleared=roadClear;yardClear=homeClear
    dirty=false
    if(mode==='play'&&!env.action&&(snow||mud||autumn))pace(player,0,x,y,dt,env)
    if(snow||mud){
      if(mode==='ride'){
        const c=cos(yaw),s=sin(yaw)
        for(const f of wheels)pace(f,3,x+f.a*s+f.b*c,y-f.a*c+f.b*s,dt,env)
      }
      for(const n of env.people)if(!n.riding&&n.group.visible&&hypot(n.x-x,n.y-y)<21)pace(n,0,n.x,n.y,dt,env)
      if(animals){
        const {dog,cattle,roadsideHerd,sheep}=animals
        if(dog.o.visible&&hypot(dog.x-x,dog.y-y)<21)pace(dog,1,dog.x,dog.y,dt,env)
        for(const herd of [cattle,roadsideHerd,sheep])for(const a of herd){
          if(!a.o.visible||hypot(a.x-x,a.y-y)>27)continue
          pace(a,2,a.x,a.y,dt,env,herd===sheep?.63*a.size:a.k??1)
        }
      }
    }
    fade(reset)
    if(dirty){pos.needsUpdate=uv.needsUpdate=true;geo.setDrawRange(0,total*6)}
    batch.visible=alive>0
  }
  return {tick}
}
