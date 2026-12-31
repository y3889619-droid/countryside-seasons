  // Keep the seated part of the animation separate from time spent at rest.
  // Only the two end segments should ever move the hips off the seat.
  const seatBar=$('#seatBar'),seatExtra=$('#seatExtra'),seatStand=$('#seatStand')
  const inviteLabel={eat:'开饭啦，来吃饭！',tea:'茶开了，过来喝一盅！',fire:'炉子正旺，都来烤烤火！'}
  const seatLabels={sit:'坐着歇脚',warm:'炕上歇脚',fire:'炉边烤火',rest:'长凳歇脚',tea:'围炉喝茶',eat:'坐着吃饭'}
  const isSeat=id=>Object.hasOwn(seatLabels,id)&&(inside()||id==='rest'&&g.area==='lookout')
  const atTelevision=()=>job?.id==='sit'&&indoor.key==='main'
  const tableAction=()=>job?.id==='tea'||job?.id==='eat'
  function seatControls(){
    const tv=atTelevision(),rising=job.seat==='rise'||job.seat==='return'
    body.dataset.seated=job.id
    if(tv)body.dataset.tv=g.tvOn?'on':'off'
    else delete body.dataset.tv
    seatBar.hidden=false
    seatBar.firstElementChild.textContent=rising?'正在起身…':tv?(g.tvOn?'看电视':'坐在沙发上'):seatLabels[job.id]
    seatStand.hidden=rising
    if(!rising&&job.together)seatBar.firstElementChild.textContent=({eat:'一家人吃饭',tea:'一起喝茶',fire:'围炉烤火'})[job.id]
    seatExtra.hidden=rising||(!tv&&!(job.id==='warm'&&job.seat==='hold'))
    seatExtra.textContent=tv?(g.tvOn?'关电视':'开电视'):'躺下睡觉'
  }
  function beginSeat(resume=false){
    release();moveSpeed=0;clearFrame(false)
    job.seat=resume?'hold':'enter'
    job.together=indoor.key==='main'&&!!inviteLabel[job.id]
    job.clock=0;job.nextBite=job.together?4.4:1.2
    if(!resume&&job.together)toast(inviteLabel[job.id],2.25)
    if(resume)actionT=tableAction()?.82:.48
    else if(atTelevision())g.tvOn=true
    seatControls()
  }
  function restoreSeat(){
    const id=g.seated
    if(!id)return
    const op=operations.find(t=>t.id===id)
    if(job||!isSeat(id)||!op||!findSpot(id)){delete g.seated;return}
    const a=target(op)
    g.x=a.x;g.y=a.y;root.rotation.y=a.dir
    begin(a,true)
  }
  function leaveSeat(){
    if(!job?.seat||paused||job.seat==='rise'||job.seat==='return')return
    release()
    if(job.seat==='enter')job.seat='return'
    else {job.seat='rise';if(!tableAction())actionT=.84}
    delete g.seated;job.together=false
    seatControls();save()
  }
  function seatAction(){
    if(!job?.seat||paused||seatExtra.hidden)return
    if(atTelevision()){g.tvOn=!g.tvOn;save()}
    else if(job.id==='warm'){
      const op=operations.find(t=>t.id==='nap')
      if(!op)return
      delete g.seated;delete body.dataset.seated;seatBar.hidden=true
      job=target(op);actionT=.245
      beginCat();endCat(true);save();return
    }
    seatControls()
  }
  function advanceSeat(dt){
    job.clock+=dt
    if(job.seat==='enter'){
      actionT=Math.min(.22,actionT+dt*.22)
      if(actionT===.22){
        job.seat='hold';g.seated=job.id
        // Apply a meal or a fire once. Clock time continues naturally.
        F.run(job.id,g.area,true)
        actionT=tableAction()?.82:.48
        refresh();save();seatControls()
      }
    }else if(job.seat==='hold'){
      if(tableAction()){
        // Only the upper body repeats. Let each person eat at their own pace.
        if(actionT===.82&&job.clock>=job.nextBite){
          actionT=.22
          job.pace=(job.id==='tea'?5.8:5.2)*(.91+Math.random()*.22)
          job.nextBite=job.clock+.6*job.pace+(job.id==='tea'?4.6:1.6)+Math.random()*3.9
        }
        if(actionT<.82)actionT=Math.min(.82,actionT+dt/job.pace)
      }
      return
    }else if(job.seat==='return'){
      actionT=Math.max(0,actionT-dt*.23)
      if(!actionT)actionT=1
    }else if(actionT<.82){
      // Finish lowering the cup or bowl before the feet take the weight.
      actionT=Math.min(.82,actionT+dt*1.18)
    }else actionT=Math.min(1,actionT+dt*.184)
    if(actionT===1){
      seatBar.hidden=true;delete body.dataset.seated;delete body.dataset.tv
    }
  }
  seatStand.onclick=leaveSeat
  seatExtra.onclick=seatAction
  const catBar=$('#catBar'),catSpot=$('#catSpot')
  let catEnd='',catLast=-20,strokeCount=0
  const petSoundAt=new WeakMap(),petAudioPosition=new THREE.Vector3()
  function petSound(target,dog=false,gain=1.7){
    const last=petSoundAt.get(target)??-20
    if(elapsed-last<(dog?2.6:1.13))return
    petSoundAt.set(target,elapsed)
    target.getWorldPosition(petAudioPosition)
    sounds.call(dog?'whine':'purr',petAudioPosition.x,-petAudioPosition.z,dog?.78:gain)
  }
  const catPlaying=()=>job?.id==='pet'||job?.id==='nap'
  function beginCat(){
    catEnd='';catLast=-20;strokeCount=0;release()
    body.dataset.pet='1';root.userData.sleepTime=0;catSpot.hidden=true
    for(const b of ['#doze','#petNow','#standNow'])$(b).hidden=false
    $('#wakeNow').hidden=$('#nextMorning').hidden=true
    catBar.hidden=false;$('#doze').textContent='陪猫睡觉'
    if(job.id==='nap'){restPanel('settle');catBar.firstElementChild.textContent=indoor.bed?'坐稳扶床…':'坐稳上炕…';return}
    catBar.firstElementChild.textContent='点猫或划过它的头'
    $('#petNow').hidden=!!indoor.bed
  }
  function petHouseHit(e){
    if(!indoor.pets)return false
    camera.updateMatrixWorld()
    const v=new THREE.Vector3()
    let best=-1,d=Math.max(23,innerHeight*.052)
    indoor.pets.targets.forEach((obj,i)=>{
      obj.getWorldPosition(v);v.y+=i===2?.31:.21;v.project(camera)
      if(Math.abs(v.z)>1)return
      const r=Math.hypot(e.clientX-(v.x+1)*innerWidth*.5,e.clientY-(1-v.y)*innerHeight*.5)
      if(r<d){d=r;best=i}
    })
    if(best<0)return false
    indoor.pets.pat(best)
    petSound(indoor.pets.targets[best],best===2)
    if(best!==2){g.catPats=(g.catPats||0)+1;save()}
    toast(best===2?'小黄狗摇了摇尾巴':best===1?'黑白猫蹭了蹭你':'银灰猫眯起眼睛打呼噜',1.5)
    return true
  }
  function catPoint(){
    camera.updateMatrixWorld()
    const pt=indoor.catTarget.getWorldPosition(new THREE.Vector3()).project(camera)
    return [(pt.x+1)*innerWidth*.5,(1-pt.y)*innerHeight*.5]
  }
  function catHit(e){
    const [x,y]=catPoint()
    return Math.hypot(e.clientX-x,e.clientY-y)<Math.max(23,innerHeight*.067)
  }
  function patCat(){
    if(!indoor.catTarget||!catPlaying()||catEnd||elapsed-catLast<.17)return
    catLast=elapsed;strokeCount++;g.catPats=(g.catPats||0)+1
    petSound(indoor.catTarget,false,2)
    catBar.firstElementChild.textContent='呼噜…　摸了 '+strokeCount+' 次'
    save()
  }
  function updateCat(){
    if(!indoor.catTarget||job?.id!=='pet'||catEnd)return
    const [x,y]=catPoint()
    catSpot.hidden=false;catSpot.style.left=x+'px';catSpot.style.top=y+'px'
    catSpot.classList.toggle('respond',elapsed-catLast<.45)
  }
  // Settling, staying asleep and waking have separate clocks. A long
  // frame or background tab cannot advance a sleeping character into wake.
  function restPanel(state){
    const idle=state==='sleeping'
    const text=state==='settle'?'慢慢躺下…':state==='rising'?'正在起身…':'熟睡中'
    catBar.firstElementChild.textContent=text
    for(const b of ['#doze','#petNow','#standNow'])$(b).hidden=true
    for(const b of ['#wakeNow','#nextMorning'])$(b).hidden=!idle
    catBar.hidden=false;catSpot.hidden=true
    body.dataset.pet=state
  }
  function endCat(sleep){
    if(!catPlaying())return
    if(catEnd==='sleeping')return wakeCat(false)
    if(catEnd)return
    catEnd=sleep?'settle':'leave'
    const id=sleep?'nap':'pet'
    if(indoor.bed&&!sleep){job.id='pet';job.rested=true}
    if(job.id!==id){job=target(operations.find(t=>t.id===id));g.yaw=job.dir}
    job.startX=g.x
    restPanel(sleep?'settle':'rising')
    if(sleep){
      // Look from the foot toward the pillow, aligned with each bed.
      az=.036+(indoor.bed?.yaw||0);distance=2.96;pitch=1.06
    }
  }
  function wakeCat(morning){
    if(catEnd!=='sleeping')return
    job.rested=true;job.morning=morning
    if(morning){
      F.run('nap','room');skyClock=g.time;refresh()
    }
    delete g.asleep;save();release()
    catEnd='rising';restPanel('rising')
    az=.31+(indoor.bed?.yaw||0);distance=3.17;pitch=.584
  }
  function holdSleep(){
    actionT=.66;catEnd='sleeping'
    g.asleep=true;job.rested=true;root.userData.sleepTime=0
    restPanel('sleeping');save()
  }
  function restoreSleep(){
    if(!inside()||!g.asleep)return
    const a=target(operations.find(t=>t.id==='nap'))
    g.x=a.x;g.y=a.y;g.yaw=a.dir;root.rotation.y=a.dir
    begin(a);endCat(true);holdSleep()
  }
  function advanceCat(dt){
    const smooth=THREE.MathUtils.smoothstep
    if(catEnd==='sleeping'){
      actionT=.66
      root.userData.sleepTime+=dt
    }else if(catEnd==='rising'){
      actionT=Math.min(1,actionT+dt*.085)
    }else if(catEnd==='leave'){
      // Reverse only the seated approach if the player stopped early.
      if(actionT<.245)actionT=Math.max(0,actionT-dt*.163)
      else actionT=Math.min(1,actionT+dt*(actionT<.8?1.78:.121))
      if(actionT===0)actionT=1
    }else if(actionT<.245){
      actionT=Math.min(.245,actionT+dt*.151)
    }else if(!catEnd&&job.id==='nap'){
      endCat(true)
    }else if(catEnd==='settle'){
      const pace=actionT<.447?.067:actionT<.573?.088:.112
      actionT=Math.min(.66,actionT+dt*pace)
      if(actionT===.66)holdSleep()
    }
    const stroke=clamp((elapsed-catLast)/.84,0,1)
    root.userData.rub=Math.min(1,Math.sin(stroke*Math.PI)*1.72)
    root.userData.nudge=Math.cos(stroke*Math.PI*1.68)
    if(!indoor.bed&&job.id==='nap'&&job.startX!=null)g.x=job.startX+(8997.46-job.startX)*smooth(actionT,.246,.457)*(1-smooth(actionT,.82,.897))
    if(actionT>=1){
      catBar.hidden=catSpot.hidden=true;root.userData.rub=0;root.userData.sleepTime=0
      delete body.dataset.pet;catEnd=''
    }
  }
  $('#wakeNow').onclick=()=>wakeCat(false)
  $('#nextMorning').onclick=()=>wakeCat(true)
  $('#petNow').onclick=patCat;$('#doze').onclick=()=>endCat(true);$('#standNow').onclick=()=>endCat(false)
  let swipe=null
  catSpot.onpointerdown=e=>{e.preventDefault();catSpot.setPointerCapture(e.pointerId);swipe=e;patCat()}
  catSpot.onpointermove=e=>{
    if(!swipe||e.pointerId!==swipe.pointerId)return
    if(Math.hypot(e.clientX-swipe.clientX,e.clientY-swipe.clientY)>25){patCat();swipe=e}
  }
  catSpot.onpointerup=catSpot.onlostpointercapture=catSpot.onpointercancel=()=>swipe=null
  catSpot.onclick=e=>{if(e.detail===0)patCat()}

