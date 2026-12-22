  // Outdoor and indoor coordinates have independent camera ranges.
  const outsideFog=scene.fog,roomBackground=new THREE.Color(0x422e24)
  function environment(){
    const enter=inside()
    for(const obj of [sun,sky,back,fill,dome])obj.visible=!enter
    scene.fog=enter?null:outsideFog
    scene.background=enter?roomBackground:haze
    if(enter)indoor.enter();else indoor.leave()
    camera.far=enter?65:7000;camera.near=enter?.035:.065
    camera.updateProjectionMatrix()
    forceFrame=true
  }
  function switchRoom(enter){
    release();cancel();navGoal=null;locationId=''
    g.area=enter?'room':'home'
    const kitchen=g.kitchenDoor===true
    ;[g.x,g.y]=enter?indoor.entry:kitchen?[kitchenEntry.x,kitchenEntry.y]:[2.52,-1.84]
    g.yaw=enter?Math.PI:0;root.rotation.y=g.yaw
    barriers=site().blocks
    environment();setCam(0);refresh();save();sync()
    camFollow(1,true)
    toast(enter?(kitchen?'厨房 · 按 F 选做饭、添煤或烧炕':'正房 · 按 F 选做饭、添煤或烧炕'):'回到自家农院',2)
  }
  function door(){
    if(mode!=='play'||chatting||testSky||job||paused)return
    if(inside())requestOp('out')
    else if(home()&&d2(g,kitchenEntry)<3.3)choose(kitchenEntry)
    else if(home())requestOp('inside')
    else navigate(farm,farm.name)
  }
  $('#house').onclick=door
  function sit(rig,yaw,h,t){
    const part=name=>rig.getObjectByName(name)
    const hips=part('Hips')
    hips.position.set(0,h/rig.scale.y,0)
    hips.rotation.set(0,yaw,0)
    part('Chest').rotation.set(.098+.022*Math.sin(t*3),0,0)
    part('Head').rotation.set(-.07,.116*Math.sin(t*1.7),0)
    for(const s of [-1,1]){
      const side=s<0?'_R':'_L'
      part('Thigh'+side).rotation.set(-1.47,s*.155,0,'YXZ')
      part('Shin'+side).rotation.set(1.49,0,0)
      part('Foot'+side).rotation.set(.067,0,0)
      part('UpperArm'+side).rotation.set(-.48,0,.112*s)
      part('Forearm'+side).rotation.set(-.91,0,0)
    }
  }
  function boardGuest(n){
    const car=get('Trike'),rig=villagers.seat(n,car)
    if(!rig)return
    const bench=new THREE.Group(),wood=new THREE.MeshStandardMaterial({color:0xa57345,roughness:.81})
    for(const [l,h,w,y,z] of [[.35,.052,.77,1.102,-.83],[.29,.34,.048,.927,-.51],[.29,.34,.048,.927,-1.15]]){
      const slat=new THREE.Mesh(new THREE.BoxGeometry(l,h,w),wood)
      slat.position.set(.338,y,z);slat.castShadow=true;bench.add(slat)
    }
    car.add(bench);passenger={n,rig,bench,wood,start:transit.position()}
    sit(rig,0,1.217,0)
    body.dataset.passenger=n.id
  }
  function releaseGuest(){
    const {n,bench,wood,start}=passenger,p=transit.position(),dest=standNear(p,2.65)||{x:g.x,y:g.y}
    villagers.drop(n,dest.x,dest.y);bench.removeFromParent()
    bench.children.forEach(o=>o.geometry.dispose());wood.dispose()
    if(d2(p,start)>10){g.friends[n.id]=friend(n)+1;F.write('捎了'+n.name+'一程，交情 +1')}
    passenger=null;delete body.dataset.passenger
  }
  function visitSpot(id){
    const s=spots.find(a=>a.id===id)
    if(!s)return
    if(trip||$('#navOnly').checked)return navigate(s,s.name)
    if(mode==='map')toggle()
    const where=ok(s.x,s.y)?s:standNear(s)
    if(!where)return navigate(s,s.name)
    navGoal=null
    const angle=s.az??0
    onFoot(where,angle+Math.PI)
    az=angle;pitch=id==='peak'?.27:s.pen?.095:.075
    distance=s.pen?5.7:({peak:9.8,terrace:9.4,pasture:5.3,bridge:8,river:6})[id]||7
    if(id==='peak'||id==='gully')setCam(5)
    if(s.village){distance=9.5;pitch=.104;if(s.id==='ham0')setCam(0)}
    camFollow(1,true);toast(s.name+' · 海拔约 '+Math.round(homeAltitude+s.z)+' 米',2)
  }
  const tracks=createTracks(THREE,scene,ground,valley,land,settlements,blossoms,fauna.trackActors)
  function lifeFrame(dt){
    const p=self(),cl=testSky||cal,weather=testSky?.w||F.current()
    const state={x:p.x,y:p.y,w:weather,cal:cl,snow:testSky?.snow??g.snow,pond:testSky?.pond??g.pond,hour:testSky?.hour??skyClock,day:g.day,mode,fields:g.fields,
      people,moisture:g.soil,gates:byres.gates,yardFed:g.yardFeed===g.day,yardWater:g.yardWater===g.day,
      sheepWatered:g.sheepWater===g.day,eastWater:g.eastWater===g.day,eastFeed:g.eastFeed===g.day,feed:g.feed===g.day,sheepFeed:g.sheepFeed===g.day,watered:g.watered===g.day,sound:sounds.call,
      heat:g.heat,kang:g.kang,cooking:job?.id==='cook',action:job?.id||'',phase:actionT,inside:inside()}
    lamps.tick(dt,elapsed,state)
    sounds.tick({...state,driving:!!trip,speed:trip?.speed||0,gas:keys.has('w')||touchGas.size>0,river:!inside()&&valley.lakeside(p.x,p.y)},elapsed)
    if(inside()){
      indoor.tick(dt,elapsed,state);indoor.cutaway(camera)
    }else{
      if(passenger)sit(passenger.rig,0,1.217,elapsed)
      const focusState=mode==='map'?{...state,x:controls.target.x,y:-controls.target.z,range:controls.getDistance()}:state
      fieldEdges.tick(focusState)
      byres.tick(dt,elapsed,focusState);threshing.tick(dt,elapsed,focusState)
      valley.tick(dt,elapsed,state);gardens.tick(dt,elapsed,state);blossoms.tick(dt,elapsed,focusState);settlements.tick(dt,elapsed,focusState)
      fauna.tick(dt,elapsed,focusState)
    }
    tracks.tick(dt,state,p.yaw,inside()||chatting||testSky||paused,g.cleared===g.day,g.yardClear)
    const heightText=inside()?'炉火 '+Math.round(g.heat)+'% · 炕温 '+Math.round(g.kang)+'%':'海拔约 '+Math.round(homeAltitude+p.z)+' m'
    if($('#elevation').textContent!==heightText)setText('#elevation',heightText)
  }
  environment()

