  const manualMode=()=>!!trip?.manual
  const meters=d=>d<1000?Math.round(d)+' 米':(d/1000).toFixed(2)+' 公里'
  const touchGas=new Map(),touchTurn=new Map()
  function release(){keys.clear();releaseTouch()}
  function releaseTouch(){
    stick.onpointerup()
    touchGas.clear();touchTurn.clear()
    document.querySelectorAll('#pedals button').forEach(b=>b.classList.remove('held'))
  }
  function navigate(p,name){
    if(mode==='map')toggle()
    if(trip&&!trip.manual)takeOver()
    navGoal={x:p.x,y:p.y,name};toast('已标记 · '+name+'　'+meters(d2(self(),p)),2)
  }
  function getIn(id='manual',guest=null){
    if(job||chatting||mode!=='play'||inside())return
    release();cancel()
    const c=transit.position(),d=d2(g,c)
    if(d<2.75){board(id,guest);return}
    if(d>100){navigate(c,'三轮车');return}
    const a=offSeat()
    if(!a)return toast('车旁空间太窄，可打开地图选择人车回家')
    follow({...a,id:'driver',label:'三轮车',destination:id,guest})
    if(!route.length)navigate(c,'三轮车')
  }
  const autoAvailable=()=>!trip&&g.dock&&lookup(g.dock)&&d2(g,transit.position())<50
  function pickRoute(id){
    if(mode!=='map')return
    if(autoAvailable()&&g.dock!==id){toggle();getIn(id)}
    else navigate(lookup(id),lookup(id).name)
  }
  function changeDrive(){
    body.dataset.manual=+manualMode();$('#driveMap').hidden=mode!=='ride'
    const is=manualMode()
    $('#manual').hidden=$('#skip').hidden=is
    setText('#to',is?'自由驾驶':'自动前往 · '+lookup(trip.id).name)
    setText('#brake',is?'刹车':stopped?'继续':'停车')
    setText('#keysCar',is?'W 前进　S 倒车　A D 转向':'W 加速　S 减速')
    $('#ridebar b').style.width='0%'
    lastTask='';sync()
  }
  function board(id,guest=null){
    if(trip)return
    const from=g.dock||g.area,c=transit.position(),manual=id==='manual'||!autoAvailable()
    release();cancel();rideLook=ridePitch=0;stopped=false;moveSpeed=0
    trip={id,manual,factor:F.road(),len:manual?0:transit.distance(from,id),speed:0,exit:false}
    trip.remaining=trip.len
    mode='ride';wall.visible=true;get('SideWall').visible=true;contact.visible=false
    updateCrops(g.fields,g.day,false)
    if(guest)boardGuest(guest)
    g.dock='';loadBed()
    if(navGoal?.name==='三轮车'||!manual)navGoal=null
    if(manual){transit.manual(c.x,c.y,c.yaw);toast('自己开车 · 随时按 V 停车下车')}
    else transit.start(from,id)
    changeDrive();save();forceFrame=true
  }
  function takeOver(){
    if(!trip||trip.manual)return
    transit.manual();trip.manual=true
    if(!navGoal)navGoal={...lookup(trip.id),name:lookup(trip.id).name}
    if(stopped)transit.drive(.01,{},0)
    stopped=false;changeDrive()
  }
  function onFoot(pt,yaw,whole=false){
    g.x=pt.x;g.y=pt.y;g.yaw=yaw
    if(passenger)releaseGuest()
    trip=null;mode='play';release();contact.visible=true;moveSpeed=0
    root.rotation.y=yaw;root.position.set(g.x,ground(g.x,g.y)+.008,-g.y)
    contact.position.copy(root.position);contact.position.y+=.006
    g.area=land.area(g.x,g.y);barriers=site().blocks;detectArea()
    if(g.dock==='home')g.supplies=0
    setCam(whole?0:1)
    if(!whole){az=yaw+Math.PI;pitch=.052;distance=5.2}
    // Input can arrive immediately after a jump, before the next walking frame.
    refresh();findNearby();save();camFollow(1,true);sync()
  }
  function unboard(){
    const p=transit.position(),a=offSeat()
    if(!a){trip.exit=false;toast('旁边没有落脚处，往前挪一点');return}
    transit.leave();onFoot(a,p.yaw);toast('已停好三轮车 · 按 V 可再上车',2.2)
  }
  function askExit(){
    if(!trip)return
    if(!trip.manual)takeOver()
    release();trip.exit=true
    if(Math.abs(trip.speed)<.07)unboard()
    else toast('正在刹车，停稳后下车',1.4)
  }
  function arrive(){
    if(!trip||trip.manual)return
    transit.finish();g.dock=trip.id
    if(trip.remaining>1)advanceClock((.12+trip.remaining/4200)/trip.factor*60,true)
    const p=lookup(trip.id),[x,y]=p.entry
    onFoot({x,y},p.id==='home'?1.52:p.id==='market'?0:Math.PI,true)
    toast('已下车 · '+p.name+'　'+labels[p.id],2.5)
  }
  let lastHit=-9
  function drive(dt){
    if(trip.manual){
      const gas=key('w','arrowup')-key('s','arrowdown')+Array.from(touchGas.values()).reduce((a,b)=>a+b,0)
      const steer=key('d','arrowright')-key('a','arrowleft')+Array.from(touchTurn.values()).reduce((a,b)=>a+b,0)
      if(gas&&!trip.exit)stopped=false
      const brake=keys.has(' ')||trip.exit||stopped
      const hub=transit.position(),ribbon=valley.lane(hub.x,hub.y)
      const bed=ribbon?.edge<=0?ribbon.road.surface:null
      const condition=bed==='concrete'?'水泥路':bed==='asphalt'?'柏油路':bed==='earth'?'土路':''
      const grip=bed==='earth'?.86-.17*clamp((g.soil-56)/38+w.mm/18,0,1):1
      const m=transit.drive(dt,{gas,steer,brake,look:rideLook,pitch:ridePitch},trip.factor*grip,(x,y,yaw)=>land.canDrive(x,y,yaw)&&settlements.free(x,y,.78)&&gardens.free(x,y,.76)&&blossoms.free?.(x,y,.76)!==false)
      trip.speed=m.speed
      if(m.hit&&elapsed-lastHit>3){lastHit=elapsed;toast('前面有障碍 · 倒一下车再转向',2)}
      if(trip.exit&&Math.abs(m.speed)<.07){unboard();return}
      const p=transit.position()
      setText('#speed',(condition?condition+'　':'')+(m.speed<-.05?'倒车　':brake?'制动　':'')+Math.round(Math.abs(m.speed)*3.6)+' km/h')
      setText('#to',passenger?'搭载 · '+passenger.n.name:(land.area(p.x,p.y)==='wild'?'自由驾驶':lookup(land.area(p.x,p.y)).name)+' · '+w.type)
      $('#ridebar b').style.width=pct(Math.min(1,Math.abs(m.speed)/13.4))
    }else{
      const factor=stopped?0:key('s','arrowdown')?.33:key('w','arrowup')?1.54:1
      const speed=clamp(Math.min(trip.len-trip.remaining,Math.max(0,trip.remaining-(trip.id==='home'?16:4)))*.66+2.86,2.86,7.65)*trip.factor*factor
      const p=transit.update(dt,speed);trip.remaining=p.remaining;trip.speed=speed
      setText('#speed',Math.round(speed*3.6)+' km/h　余 '+Math.ceil(p.remaining)+' 米')
      $('#ridebar b').style.width=pct(p.progress)
      if(p.progress>=1)arrive()
    }
    if(elapsed-lastSave>1.8){lastSave=elapsed;save()}
  }
  function returnHome(){
    if(mode==='map')toggle()
    if(trip)transit.leave()
    navGoal=null;transit.park('home');g.dock='home'
    onFoot({x:.05,y:-1.69},.26,true)
    toast('人和车都已回到农院')
  }
  $('#skip').onclick=arrive
  $('#manual').onclick=takeOver
  $('#brake').onclick=()=>{stopped=!stopped;setText('#brake',manualMode()?'刹车':stopped?'继续':'停车')}
  $('#exitCar').onclick=askExit;$('#carBtn').onclick=()=>getIn()
  $('#rescue').onclick=returnHome;$('#findCar').onclick=()=>navigate(transit.position(),'三轮车')
  $('#destination').onclick=()=>navGoal=null
  for(const b of document.querySelectorAll('#pedals button')){
    b.onpointerdown=e=>{
      e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('held')
      if(b.dataset.gas)touchGas.set(e.pointerId,+b.dataset.gas)
      else touchTurn.set(e.pointerId,+b.dataset.steer)
    }
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{
      touchGas.delete(e.pointerId);touchTurn.delete(e.pointerId);b.classList.remove('held')
    }
  }
