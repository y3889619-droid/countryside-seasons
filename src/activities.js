  const catBar=$('#catBar'),catSpot=$('#catSpot')
  let catEnd='',catLast=-20,purrAt=-20,strokeCount=0
  const catPlaying=()=>job?.id==='pet'||job?.id==='nap'
  function beginCat(){
    catEnd='';catLast=-20;strokeCount=0;release()
    body.dataset.pet='1';root.userData.sleepTime=0;catSpot.hidden=true
    for(const b of ['#doze','#petNow','#standNow'])$(b).hidden=false
    $('#wakeNow').hidden=$('#nextMorning').hidden=true
    catBar.hidden=false;$('#doze').textContent=job.id==='nap'?'入睡':'陪猫睡觉'
    catBar.firstElementChild.textContent=indoor.bed?'坐在床沿':'点猫或划过它的头'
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
    if(best!==2){sounds.call('purr',g.x,g.y,1.7);g.catPats=(g.catPats||0)+1;save()}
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
    if(elapsed-purrAt>1.13){sounds.call('purr',g.x,g.y,2);purrAt=elapsed}
    catBar.firstElementChild.textContent='呼噜…　摸了 '+strokeCount+' 次'
    save()
  }
  function updateCat(){
    if(!indoor.catTarget||!catPlaying()||catEnd)return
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
      // Reframe from the side so the face and pillow remain above the quilt.
      az=1.462+(indoor.bed?.yaw||0);distance=2.39;pitch=.695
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
    az=.55+(indoor.bed?.yaw||0);distance=3.17;pitch=.464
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
    }else if(catEnd==='settle'){
      actionT=Math.min(.66,actionT+dt*.101)
      if(actionT===.66)holdSleep()
    }
    const stroke=clamp((elapsed-catLast)/.84,0,1)
    root.userData.rub=Math.min(1,Math.sin(stroke*Math.PI)*1.72)
    root.userData.nudge=Math.cos(stroke*Math.PI*1.68)
    if(!indoor.bed&&job.id==='nap'&&job.startX!=null)g.x=job.startX+(8997.46-job.startX)*smooth(actionT,.271,.434)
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

