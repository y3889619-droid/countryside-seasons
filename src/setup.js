  const KEY='seasons.meadow.v8',clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
  let storage=true,saved=null,F
  try{saved=JSON.parse(localStorage.getItem(KEY))}catch{storage=false}
  if(saved&&saved.version===8&&Number.isSafeInteger(saved.day)&&saved.day>=0&&['home','market','coop','lookout','wild','room'].includes(saved.area)&&saved.fields)F=makeFarm(saved)
  else for(let i=0;i<20;i++){
    F=makeFarm(null,Math.floor(Math.random()*2147483647))
    if(F.ops().filter(t=>t.id.startsWith("sow-")).every(t=>!t.block)&&['晴','多云'].includes(F.weather().type)&&!F.weather().mm&&!F.weather().frost&&F.weather().wind<5)break
  }
  const g=F.g;g.version=8;g.rate=[1,3,6,12].includes(g.rate)?g.rate:1;g.friends??={};g.favors??={};g.dock??=g.car?'':g.area
  let w=F.weather(),cal=F.cal(),mode='play',camStyle=0,distance=12,pitch=.395,az=.13,autoDest=null,route=[],job=null,elapsed=0,last=0,actionT=0,paused=false,toastUntil=0,moveSpeed=0
  let keys=new Set(),stickX=0,stickZ=0,near=null,lastTask='',lastHud=0,frameNo=0,lastSave=0,flash=0,trip=null,stopped=false,forceFrame=true
  const btn=$('#go'),pin=$('#pin'),interact=$('#interact'),body=document.body
  function save(){
    try{
      g.car=transit.position()
      const data=trip?{...g,x:g.car.x,y:g.car.y,yaw:g.car.yaw,area:land.area(g.car.x,g.car.y),dock:'',inTransit:true}:g
      localStorage.setItem(KEY,JSON.stringify(data))
    }catch{storage=false}
  }
  const walking=()=>clamp(.26+.74*F.road(),.53,1)
  const valley=createValley(THREE,scene,world)
  const region=valley.region,homeBeds=region.homeBeds,homeAltitude=region.base,height=valley.ground
  if(terrain.material.map?.image&&!terrain.material.map.image.complete)await terrain.material.map.image.decode().catch(()=>{})
  const sounds=createSounds()
  const indoor=createIndoors(THREE,scene,root)
  const inside=()=>g.area==='room',indoorSite={id:'room',name:'Farmhouse',z:0,x:9000,y:9000,actions:indoor.actions,blocks:[],entry:indoor.entry}
  let locationId='',passenger=null
  const skyFX=createAtmosphere(THREE,scene,world,camera,renderer,sun,sky,back,fill,dome,haze,height)
  const updateCrops=createCrops(THREE,world,homeBeds)
  const away=createPlaces(THREE,scene,height)
  const transit=createTransit(THREE,scene,world,camera,root,height,away)
  const lamps=createVillageLights(THREE,scene,world,transit,valley)
  const cargo=createCargo(THREE,world)
  function loadBed(){
    if(passenger)cargo(0,0,0,0)
    else if(g.dock==='home'&&!trip)cargo()
    else cargo(g.stock.potato,g.stock.corn,g.jars,g.supplies||0)
  }
  const spot=(id,x,y,px,py,h,dir)=>({id,x,y,px,py,h,dir})
  const vehicle=spot('ride',-4.51,-1.41,-6.1,-1.45,1.47,-Math.PI/2)
  const farm={id:'home',name:'Homestead',entry:[-4.51,-1.41],x:0,y:0,z:0,bounds:[-18,15.86,homeBeds.y-14.75,11.69],
    blocks:[
      [-10.8,-2,-6.39,-5.6],[2,15.9,-6.39,-5.6],[-10.7,-10.26,-6,-4.29],[-23.53,-15.95,-4.62,-4.31],[-12.52,-10.46,-4.62,-4.31],
      [-23.59,-23.25,-4.47,11.65],[-10.68,-10.34,-4.5,11.65],[15.23,15.57,-6,11.68],[-23.54,15.41,11.36,11.66],
      [-22.96,-10.98,6.20,11.14],[-23.14,-18.15,-2.99,5.69],[-9.56,-9.14,-4.22,.935],[-9.23,-8.51,-3.6,.21],
      [-4.53,-4.19,-4.19,-3.87],[-4.53,-4.19,.59,.92],
      [-3.51,6.106,-.405,2.811],[7.83,9.71,-.405,2.811],[-3.51,9.67,4.17,7.21],
      [9.28,13.87,-1.51,8.81],[10.5,13.98,-2.37,-1.4],[-4.79,9.47,9.02,11.67],
      [1.25,3.79,-1.42,-.22],[-3.39,-.81,-1.13,-.6],[5.55,9.05,-5.63,-4.88]
    ],
    actions:[vehicle,spot('inside',2.52,-1.84,2.52,-.44,2.27,Math.PI),spot('yard',.55,-2,.55,-2.6,.5,0),spot('bankpotato',-1.61,-8.33,-2.27,-8.33,.55,-Math.PI/2),spot('bankcorn',5.23,-7.15,5.85,-7.15,.55,Math.PI/2),spot('potato',-3.06,-7.78,-3.2,-8.3,.56,0),spot('corn',5.23,-8.13,6,-8.16,1.39,Math.PI/2),
    spot('store',4.12,8.09,4.12,9.17,1.93,Math.PI),spot('wood',12.92,-2.86,12.96,-2.08,.88,Math.PI),
    spot('sleep',2.52,-1.84,2.52,-.44,2.17,Math.PI),spot('gate',0,-5.3,0,-6.4,.54,0)]}
  const kitchenEntry={...spot('kitchen',8.75,-.86,9.68,-.784,1.67,Math.PI/2),label:'进厨房'}
  farm.actions.push(kitchenEntry,{...spot('sluice',0,-6.35,0,-6.69,.54,0),label:'田头分水闸'})
  for(const a of farm.actions)if(['bankpotato','bankcorn','potato','corn','sluice'].includes(a.id)){
    a.y+=homeBeds.y;a.py+=homeBeds.y;a.elevation=homeBeds.z
  }
  const places=[farm,...away],lookup=id=>places.find(s=>s.id===id),home=()=>g.area==='home'
  const land=createLand(world,height,transit,places,valley)
  const ground=(x,y)=>x>8000?0:land.ground(x,y),wild={id:'wild',name:'Backcountry',actions:[],blocks:[],x:0,y:0,z:0,entry:[0,0]}
  const settlements=createSettlements(THREE,scene,world,ground,region)
  const byres=createByres(THREE,scene,ground,settlements)
  const penStops=[
    {id:'pasture',name:'West Fold',pen:'west',label:'西羊圈'},
    {id:'midpen',name:'Cattle Yard',pen:'center',label:'自家牛棚'},
    {id:'eastpen',name:'East Fold',pen:'east',label:'东羊圈'}
  ]
  g.penGates??={}
  for(const p of penStops){
    const gate=p.door=byres.gates.find(q=>q.id===p.pen)
    gate.open=g.penGates[p.pen]===true
    p.x=gate.x;p.y=gate.y-1.62;p.az=0
  }
  const penAt=()=>penStops.find(p=>p.id===locationId)
  const yardFree=settlements.free
  settlements.free=(x,y,r=.22)=>yardFree(x,y,r)&&byres.free(x,y,r)
  valley.gatePaths(settlements)
  const gardens=createGardens(THREE,scene,world,ground,land,transit,valley)
  farm.actions.push(...gardens.spots)
  const fauna=createFauna(THREE,scene,world,ground,valley)
  const blossoms=createOrchards(THREE,scene,ground,valley,transit,settlements)
  const threshing=createThreshing(THREE,scene,ground,valley,settlements,byres,blossoms)
  const compoundsFree=settlements.free
  settlements.free=(x,y,r=.22)=>compoundsFree(x,y,r)&&threshing.free(x,y,r)
  const fieldEdges=createFieldEdges(THREE,scene,ground,valley,settlements)
  const staticFree=settlements.free
  settlements.free=(x,y,r=.22)=>staticFree(x,y,r)&&fauna.westFree(x,y,r)
  const site=()=>inside()?indoorSite:lookup(g.area)||wild
  const villageSpots=region.villages.map(v=>{
    const pt=v.id==='ham0'?{x:0,y:-1.69,yaw:.26}:settlements.landings[v.id]||v
    return {...v,village:true,x:pt.x,y:pt.y,az:(pt.yaw??3.14)+Math.PI}
  })
  const spots=[...valley.spots,...penStops,{id:'westyard',x:-75.4,y:-7.28,az:0,name:'West Cattle Farm'},{id:'floor',x:40,y:18,az:-.65,name:'Grain Yard'},...villageSpots]
  for(const s of spots)s.z=ground(s.x,s.y)
  const nowSpot=()=>spots.find(p=>p.id===locationId)
  let barriers=site().blocks
  if(g.car&&[g.car.x,g.car.y,g.car.yaw].every(Number.isFinite))transit.setPark(g.car.x,g.car.y,g.car.yaw)
  else transit.park(home()||!lookup(g.area)?'home':g.area)
  // Recover only vehicles left inside a new wall by an earlier version.
  if(g.car&&g.car.x<20&&g.car.x>-96&&Math.abs(g.car.y)<20&&(!land.canDrive(g.car.x,g.car.y,g.car.yaw)||!staticFree(g.car.x,g.car.y,1.33))){
    transit.park('home');g.dock='home'
  }
  function ok(x,y){
    if(inside())return indoor.free(x,y)
    if(!land.free(x,y)||!settlements.free(x,y,.22)||!gardens.free(x,y,.23)||blossoms.free?.(x,y,.23)===false)return false
    const c=transit.position(),dx=x-c.x,dy=y-c.y
    if(dx*dx+dy*dy>4.9)return true
    const co=Math.cos(c.yaw),sn=Math.sin(c.yaw)
    return Math.abs(dx*co+dy*sn)>.84||Math.abs(dx*sn-dy*co)>1.7
  }
  function offSeat(){
    const c=transit.position(),co=Math.cos(c.yaw),sn=Math.sin(c.yaw)
    for(const d of [1.16,1.49,1.9,2.6,3.2,4.5,6])for(const u of [0,.6,-.8,1.3,-1.3])for(const side of [1,-1]){
      const x=c.x+co*d*side+u*sn,y=c.y+sn*d*side-u*co
      if(ok(x,y)&&Math.abs(ground(x,y)-c.z)<1.4+d*.35)return {x,y}
    }
    return standNear(c,2.1)
  }
  function standNear(p,r=.85){
    for(let d=r;d<=12;d+=.55)for(let i=0;i<18;i++){
      const angle=2*Math.PI*i/18,x=p.x+d*Math.sin(angle),y=p.y+d*Math.cos(angle)
      if(ok(x,y))return {x,y}
    }
    return null
  }
  if(!inside()&&g.x< -10.48&&g.x> -94&&g.y> -8&&g.y<19&&(!ok(g.x,g.y)||g.area==='market'||g.area==='home'))Object.assign(g,{area:'home',x:.05,y:-1.69})
  if(inside()&&!indoor.free(g.x,g.y))[g.x,g.y]=indoor.entry
  if(g.inTransit||!ok(g.x,g.y))Object.assign(g,home()&&!g.inTransit?{x:.05,y:-1.69}:(offSeat()||{x:0,y:-1.7}))
  delete g.inTransit
  const updateBanks=createBunds(THREE,scene,world,ground,homeBeds)
  const villagers=createVillagers(THREE,scene,root,ground,setupMotion,{sites:villageSpots.filter(v=>v.id!=='ham0'),ok,clear})
  const people=villagers.people
  let focus=null,navGoal=null,chatting=null,originMap='play',rideLook=0,ridePitch=0
  const self=()=>trip?transit.position():{x:g.x,y:g.y,z:ground(g.x,g.y),yaw:g.yaw}
  function detectArea(){
    if(inside())return
    const next=land.area(g.x,g.y)
    const inRun=next==='wild'&&g.x> -22.7&&g.x<42.5&&g.y< -48&&g.y> -86
    const nextSpot=inRun?(g.x< -1?'pasture':g.x<19?'midpen':'eastpen'):next==='wild'?spots.filter(p=>Math.hypot(p.x-g.x,p.y-g.y)<(p.village?p.radius:12)).sort((a,b)=>Math.hypot(a.x-g.x,a.y-g.y)-Math.hypot(b.x-g.x,b.y-g.y))[0]?.id||'':''
    if(next!==g.area||nextSpot!==locationId){locationId=nextSpot;g.area=next;barriers=site().blocks;refresh()}
  }
  const labels={room:'煤炉、灶台和火炕',wild:'在村子周围自由探索',home:'农田和家，牛在下坡中棚',market:'卖粮、买干粮',coop:'买农资、帮工挣钱',lookout:'歇脚、远眺村庄'}
  const findSpot=id=>site().actions.find(a=>a.id===id)
  function motion(op){
    const [v,k]=op.id.split('-')
    if(v==='feed'||v==='flock'||v==='eastfeed'||v==='yardfeed')return 'feed'
    if(['rest','sleep','eat','view','inside','out','warm','night'].includes(v))return 'rest'
    if(k||['clear','yard','ditch','wood','garden'].includes(v))return 'harvest'
    if(v==='sell')return 'sell'
    return 'store'
  }
  const target=t=>({...findSpot(t.target),...t,type:motion(t)})
  let operations=[],recommended=null,localSpots=[]
  const avail=()=>localSpots.slice()
  const departures=()=>{const c=transit.position();return {x:c.x,y:c.y,px:c.x,py:c.y,h:c.z-ground(g.x,g.y)+1.75,id:'ride',label:'三轮车自驾',note:'就近上车，或在地图上标记想去的地方。',target:'ride'}}
  function refresh(){
    w=F.weather();cal=F.cal();operations=F.ops()
    wild.actions=[];wild.name=nowSpot()?.name||'Backcountry';wild.z=nowSpot()?.z||0
    if(g.area==='wild'&&nowSpot()){
      const p=nowSpot()
      if(p.id==='floor'){
        operations=F.ops('floor')
        wild.actions=[spot('bale',40,18,40,19.1,1,Math.PI)]
      }else if(p.pen){
        operations=F.ops(p.id)
        const point=(id,x,y)=>spot(id,x,y,x,y+1.12,1,Math.PI)
        wild.actions=p.pen==='west'?[point('flock',-8.14,-62.2),point('trough',-11.7,-62.14)]:
          p.pen==='east'?[point('eastfeed',33.56,-68.2),point('eastwater',30,-68.12)]:
          [point('yardfeed',12.9,-66.52),point('yardwater',8.5,-65.65)]
      }else if(['plain','terrace'].includes(p.id)){
        const k=p.id==='plain'?'corn':'potato',dir=k==='corn'?-2.52:-1.37
        operations=F.ops('home').filter(t=>t.target===k)
        wild.actions=[spot(k,p.x,p.y,p.x+Math.sin(dir),p.y-Math.cos(dir),1,dir)]
      }
    }
    loadBed();updateBanks(g,w)
    localSpots=site().actions.filter(q=>q.id!=='ride'&&(!['gate','yard','bankpotato','bankcorn','wood'].includes(q.id)||operations.some(t=>t.target===q.id))).map(q=>({...q,label:operations.find(t=>t.target===q.id)?.label||({corn:'玉米地',potato:'洋芋地',store:'仓库',wood:'柴堆',gate:'出车道',sluice:'田头分水闸',yard:'院子',bankpotato:'洋芋地',bankcorn:'玉米地'})[q.id]||q.label}))
    const priorities=['store','harvest-potato','harvest-corn','sow-potato','sow-corn','clear','yard','ditch','repair-potato','repair-corn','drain-potato','drain-corn','water-potato','water-corn','weed-potato','weed-corn','fert-potato','fert-corn','wood','pickle','sleep']
    let op=home()?priorities.map(id=>operations.find(t=>t.id===id&&!t.block)).find(Boolean):operations.find(t=>!t.block&&t.id!=='eat')
    if(inside())op=['light','coal','cook','kang','warm','out'].map(id=>operations.find(t=>t.id===id&&!t.block&&(id!=='coal'||g.heat<41))).find(Boolean)
    if(!home()&&op?.id==='buy'&&g.meals>=3)op=null
    if(g.area==='lookout'&&camStyle===3)op=operations.find(t=>t.id==='rest'&&!t.block)
    const viewTip={peak:'顺着山路下坡回村，也可沿步道抄近路。',bridge:'沿坝顶向北去 Fox Hollow，向南去 Reed End。',river:'库湾岸边有野鸭和黄鹅，远处可望见对岸的梯田。',ford:'支沟大多只有浅滩，雨天低处会更湿。',gully:'沿北沟向西南走，低处连接库湾。'}
    recommended=op?target(op):g.area==='wild'&&d2(g,transit.position())>4?{x:g.x,y:g.y,px:g.x,py:g.y,h:1.9,id:'scenery',label:wild.name,note:viewTip[locationId]||'按 J 传送，或沿山路自由探索。'}:departures()
    const pen=penAt()
    if(pen&&g.area==='wild'&&!pen.door.open&&g.y<=pen.door.y+.15)recommended=gateChoice(pen)
    near=null;lastTask='';forceFrame=true;lastHud=-1
  }
  refresh()
  const nextTask=()=>recommended
  function toast(s,life=3.8){$('#tip').textContent=s;$('#tip').hidden=false;toastUntil=elapsed+life}
  function gateChoice(p){
    const q=p.door
    return {id:'door-'+q.id+'-'+Number(q.open),penDoor:p,label:(q.open?'关上':'打开')+p.label+'门',note:'西边养羊 · 中间养牛 · 东边养羊',x:q.x,y:q.y-1.46,px:q.x,py:q.y,h:1.67}
  }
  function handleGate(p){
    const q=p.door
    if(d2(q,g)>2.94)return follow(gateChoice(p))
    if(q.open&&Math.abs(g.y-q.y)<.64)return toast('先往门里或门外走两步，再关门')
    cancel()
    q.open=!q.open;g.penGates[q.id]=q.open
    refresh();save();sync()
    toast(p.label+(q.open?'已打开，走到槽边按 E 喂养':q.sheepOut?'正在收群，牲畜回来后自动关门':'正在关门'),2.1)
  }
  function choose(q){
    if(mode!=='play'||job)return
    if(q.penDoor)return handleGate(q.penDoor)
    if(q.id==='kitchen')return follow({...kitchenEntry,id:'inside',viaKitchen:true})
    if(q.id==='ride')return getIn()
    if(q.npc)return visit(q.npc)
    const op=operations.filter(t=>t.target===q.id)
    if(op.length===1&&!op[0].block&&!op[0].price&&op[0].id!=='sell')requestOp(op[0].id)
    else openPanel(op.length||q.id==='corn'||q.id==='potato'?'ops':'stock')
  }
  function requestOp(id){
    const t=operations.find(t=>t.id===id)
    if(!t||t.block||mode!=='play'||job)return
    closePanel()
    if(!t.target){toast(F.run(t.id));refresh();save();sync();return}
    const pen=penAt()
    if(pen&&!pen.door.passable&&g.y<=pen.door.y+.1){
      if(!pen.door.open)handleGate(pen)
      else toast('等栏门打开再进去')
      return
    }
    follow(target(t))
  }
  function begin(t){
    if(!t||job)return
    cancel()
    if(t.penDoor)return handleGate(t.penDoor)
    if(t.npc)return converse(t.npc)
    if(t.destination)return board(t.destination,t.guest)
    if(t.id==='inside'||t.id==='out'){if(t.id==='inside')g.kitchenDoor=!!t.viaKitchen;switchRoom(t.id==='inside');return}
    job=t;actionT=0;g.yaw=t.dir;sync()
  }
  function finish(){
    const act=job;job=null
    const source=g.area==='wild'?(penAt()||locationId==='floor'?locationId:locationId==='plain'||locationId==='terrace'?'home':'wild'):g.area
    toast(F.run(act.id,source))
    if(act.id==='night')setCam(0)
    if(act.id==='sleep'){flash=.36;setCam(0)}
    if(act.id==='view')setCam(3)
    refresh();save();sync()
  }
  function use(){
    if(mode!=='play'||job)return
    findNearby()
    if(near)choose(near)
    else openPanel('ops')
  }
