  const sleepShoes=makeSleepShoes(THREE,scene,root)
  let nearbyAt=-1
  function locomote(dt){
    let speed=0
    boostTime+=(Number(boosted())-boostTime)*(1-Math.exp(-7*dt))
    if(doorBusy()){
      speed=advanceDoor(dt)
    }else if(jumpBusy()){
      speed=advanceJump(dt)
    }else if(job){
      if(job.type==='personal')animatePose(dt)
      else if(job.id==='pet'||job.id==='nap')advanceCat(dt)
      else if(job.seat)advanceSeat(dt)
      else actionT+=dt/({wood:3.4,cook:4.4}[job.id]||(job.type==='harvest'?1.95:job.type==='feed'?2.2:1.55))
      if(job&&job.type!=='personal'&&actionT>=1)finish()
    }else{
      let dx=key('d','arrowright')-key('a','arrowleft')+stickX, dz=key('s','arrowdown')-key('w','arrowup')+stickZ
      const mag=Math.hypot(dx,dz)
      if(mag>.08){
        cancel()
        if(camStyle!==1)setCam(1)
        const x=(dx*Math.cos(az)+dz*Math.sin(az))/mag, y=(dx*Math.sin(az)-dz*Math.cos(az))/mag
        const stepdt=dt*walking()*(inside()?1.96:2.08+5.92*boostTime)*Math.min(1,mag),n=Math.ceil(stepdt/.09)
        const ox=g.x,oy=g.y
        for(let k=0;k<n;k++){
          if(ok(g.x+x*stepdt/n,g.y))g.x+=x*stepdt/n
          if(ok(g.x,g.y+y*stepdt/n))g.y+=y*stepdt/n
        }
        speed=Math.hypot(ox-g.x,oy-g.y)/Math.max(dt,.001)
        g.yaw=Math.atan2(x,-y)
      }else if(route.length){
        const p=route[0],dist=d2(p,g),step=Math.min((3.5+4.5*boostTime)*dt*walking(),dist)
        if(dist>.0001){
          const ux=(p.x-g.x)/dist,uy=(p.y-g.y)/dist;g.x+=step*ux;g.y+=step*uy;g.yaw=Math.atan2(ux,-uy)
          speed=step/Math.max(dt,.001)
        }
        if(dist-step<.001){g.x=p.x;g.y=p.y;route.shift();if(!route.length&&autoDest)begin(autoDest)}
      }
    }
    if(mode!=='play')return
    if(!jumpBusy()&&!job){approachDoor(dt);if(!job)chooseWalkingRow()}
    const k=1-Math.exp(-17*dt)
    root.rotation.y+=Math.atan2(Math.sin(g.yaw-root.rotation.y),Math.cos(g.yaw-root.rotation.y))*k
    detectArea()
    const h=ground(g.x,g.y)+.008
    root.userData.lounge=inside()&&(!g.roomKey||g.roomKey==='main')
    const bench=job?.id==='rest'&&!!job.seat
    const seatShift=bench||root.userData.lounge&&['eat','sit'].includes(job?.id)?THREE.MathUtils.smoothstep(actionT,.012,.189)*(1-THREE.MathUtils.smoothstep(actionT,.843,.997)):0
    const seatedZ=-g.y+seatShift*(bench?-.835*Math.cos(job.dir):job?.id==='sit'?.72:.634)
    const restLift=catPlaying()&&indoor.bed?(indoor.bed.h-.685)*THREE.MathUtils.smoothstep(actionT,0,.18)*(1-THREE.MathUtils.smoothstep(actionT,.90,1)):0
    root.position.set(g.x,h+restLift+jumpRise(),seatedZ);contact.position.set(g.x,h+.005,seatedZ)
    if(doorBusy()){
      root.position.copy(job.feet)
      contact.position.copy(job.feet);contact.position.y+=.006
    }
    canopyView.set(g.x,root.position.y+1,-g.y,jumpMove?.kind==='tree'?jumpEase(jumpMove.p,.03,.33):0)
    moveSpeed+=(speed-moveSpeed)*k
    const hand=!job&&!jumpBusy()&&farmerMotion()
    const grade=moveSpeed>.1&&!inside()?clamp((ground(g.x+.4*Math.sin(g.yaw),g.y-.4*Math.cos(g.yaw))-h+.008)*2.5,-.32,.42):0
    const onKang=inside()&&job?.id==='warm'
    pose(elapsed,dt,moveSpeed,bench?'sit':onKang?'pet':hand?.type||job?.type||'',hand?.p??actionT,bench?'bench':onKang?'pet':hand?.id||job?.id||'',
      {grade,progressTime:job?.clock||0,rising:!!job?.rising,incline:job?.incline,bank:job?.bank,w:testSky?.w||w,cal:testSky||cal,hour:testSky?.hour??g.time,inside:inside(),near:!!near?.npc,jump:jumpMove,door:doorBusy()?job:null,busy:chatting||job||route.length||rowSession||testSky||autoDest||drag||stickId!=null||keys.size||camStyle>=5||jumpBusy()})
    {
      sleepShoes(job,actionT,inside(),indoor)
      contact.visible=!(inside()&&['pet','nap','warm'].includes(job?.id))
      contact.material.opacity=1/(1+2.6*jumpRise())
      const flat=job?.id==='lie'?actionT:0
      contact.rotation.order='YXZ'
      contact.rotation.set(-Math.PI/2+(job?.incline||0)*flat,root.rotation.y,-(job?.bank||0)*flat,'YXZ')
      contact.scale.set(1-.02*flat,1+1.98*flat,1)
    }
    fieldGesture(job,actionT)
    const blink=elapsed%4.32
    if(face.morphTargetInfluences){
      face.morphTargetInfluences[0]=job?.id==='lie'&&actionT>.91||job?.id==='nap'&&actionT>.545&&actionT<.724?1:Math.max(0,1-Math.abs(blink-2.8)/.101)
      face.morphTargetInfluences[1]=clamp(.19+Math.cos(elapsed*1.1)*.13+(job?.type==='feed'?.47:0)+(elapsed<toastUntil?.25:0),0,.89)
      if(root.userData.idleEyes)face.morphTargetInfluences[0]=Math.max(face.morphTargetInfluences[0],root.userData.idleEyes)
      if(root.userData.idleSmile)face.morphTargetInfluences[1]=Math.max(face.morphTargetInfluences[1],root.userData.idleSmile)
    }
    if(elapsed>=nearbyAt||!lastTask){nearbyAt=elapsed+.135;findNearby()}
    sync()
    if(elapsed-lastSave>2.5){lastSave=elapsed;save()}
  }
  function findNearby(){
    const car=departures(),neighbor=(inside()?[]:people).filter(n=>!n.riding&&d2(n,g)<2.55).sort((a,b)=>d2(a,g)-d2(b,g))[0]
    const loc=avail().filter(t=>d2(t,g)<(t.id==='yardfeed'?1.9:1.36)).sort((a,b)=>d2(a,g)-d2(b,g))[0]
    near=neighbor&&(!loc||d2(neighbor,g)<d2(loc,g)+.3)?{id:'npc-'+neighbor.id,npc:neighbor,label:'和'+neighbor.name+'说话'}:loc|| (d2(g,car)<2.85?car:null)
    const pen=penStops.find(p=>d2(p.door,g)<2.92)
    if(pen)near=gateChoice(pen)
    if(!inside()){const car=transit.fleet.nearest(g.x,g.y,3.6);if(!near&&car)near={id:'ride',label:'上车自驾'};const bag=nearestBag(g);if(bag&&d2(g,bag)<=footReach)near={id:'sacks-'+canLift(bag),label:canLift(bag)?'装车':'地头粮袋',sacks:true,bag};if(home()&&d2(g,cellarPos)<2.2)near={id:'sacks',label:'地窖',sacks:true}}
    if(!inside()&&(!near||['corn','potato'].includes(near.id)||rowSession&&!near.sacks))near=mapCropNear()||near
    if(!near&&!inside()){const q=observeCrop();if(q)near={id:'inspect-'+q.crop+'-'+q.stage,cropPlot:q,label:q.label+' · '+q.stage}}
  }
