  function locomote(dt){
    let speed=0
    if(job){
      actionT+=dt/(job.type==='harvest'?1.95:job.type==='feed'?2.2:1.55)
      if(actionT>=1)finish()
    }else{
      let dx=key('d','arrowright')-key('a','arrowleft')+stickX, dz=key('s','arrowdown')-key('w','arrowup')+stickZ
      const mag=Math.hypot(dx,dz)
      if(mag>.08){
        cancel()
        if(camStyle!==1)setCam(1)
        const x=(dx*Math.cos(az)+dz*Math.sin(az))/mag, y=(dx*Math.sin(az)-dz*Math.cos(az))/mag
        const stepdt=dt*walking()*(keys.has('shift')?4.4:2.67)*Math.min(1,mag),n=Math.ceil(stepdt/.09)
        const ox=g.x,oy=g.y
        for(let k=0;k<n;k++){
          if(ok(g.x+x*stepdt/n,g.y))g.x+=x*stepdt/n
          if(ok(g.x,g.y+y*stepdt/n))g.y+=y*stepdt/n
        }
        speed=Math.hypot(ox-g.x,oy-g.y)/Math.max(dt,.001)
        g.yaw=Math.atan2(x,-y)
      }else if(route.length){
        const p=route[0],dist=d2(p,g),step=Math.min(3.5*dt*walking(),dist)
        if(dist>.0001){
          const ux=(p.x-g.x)/dist,uy=(p.y-g.y)/dist;g.x+=step*ux;g.y+=step*uy;g.yaw=Math.atan2(ux,-uy)
          speed=step/Math.max(dt,.001)
        }
        if(dist-step<.001){g.x=p.x;g.y=p.y;route.shift();if(!route.length&&autoDest)begin(autoDest)}
      }
    }
    if(mode!=='play')return
    const k=1-Math.exp(-17*dt)
    root.rotation.y+=Math.atan2(Math.sin(g.yaw-root.rotation.y),Math.cos(g.yaw-root.rotation.y))*k
    detectArea()
    const h=ground(g.x,g.y)+.008
    root.position.set(g.x,h,-g.y);contact.position.set(g.x,h+.005,-g.y)
    moveSpeed+=(speed-moveSpeed)*k
    pose(elapsed,dt,moveSpeed,job?.type||'',actionT,job?.id||'',
      {w:testSky?.w||w,cal:testSky||cal,hour:testSky?.hour??g.time,inside:inside(),busy:chatting||job||route.length})
    if(inside()&&job&&['warm','night'].includes(job.id)){
      sit(root,0,.77,actionT)
      root.position.set(8996.45,0,-9000.65);root.rotation.y=0;contact.visible=false
    }else contact.visible=true
    const blink=elapsed%4.32
    if(face.morphTargetInfluences){
      face.morphTargetInfluences[0]=Math.max(0,1-Math.abs(blink-2.8)/.101)
      face.morphTargetInfluences[1]=clamp(.19+Math.cos(elapsed*1.1)*.13+(job?.type==='feed'?.47:0)+(elapsed<toastUntil?.25:0),0,.89)
    }
    findNearby()
    sync()
    if(elapsed-lastSave>2.5){lastSave=elapsed;save()}
  }
  function findNearby(){
    const car=departures(),neighbor=(inside()?[]:people).filter(n=>!n.riding&&d2(n,g)<2.55).sort((a,b)=>d2(a,g)-d2(b,g))[0]
    const loc=avail().filter(t=>d2(t,g)<(t.id==='yardfeed'?1.9:1.36)).sort((a,b)=>d2(a,g)-d2(b,g))[0]
    near=neighbor&&(!loc||d2(neighbor,g)<d2(loc,g)+.3)?{id:'npc-'+neighbor.id,npc:neighbor,label:'和'+neighbor.name+'说话'}:loc|| (d2(g,car)<2.85?car:null)
    const pen=penStops.find(p=>d2(p.door,g)<2.92)
    if(pen)near=gateChoice(pen)
  }
