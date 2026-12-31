  // The rooms are built in a second coordinate frame. Keep the save position
  // on the approach tile until the foot actually crosses the threshold.
  function doorBusy(){return job?.type==='threshold'}
  let pushDoor=null,pushSeconds=0,doorCooldown=-1
  const houseEntries=[farm.actions.find(q=>q.id==='inside'),...roomDoors]
  const doorFrames={
    main:[1.56,2.08,.44,.255],study:[1.062,2.43,.37,.109],guest:[1.062,2.43,.37,.109],
    grain:[.91,2.31,.33,.103],tools:[.91,2.31,.33,.103],parlor:[1.17,2.43,.19,.262],
    suite:[1.03,2.2,.28,.154],kitchen:[.835,2.11,.424,.398]
  }
  function approachDoor(dt){
    const input=jumpInput()
    let facing=null
    if(elapsed>doorCooldown&&mode==='play'&&!autoDest&&!route.length&&!rowSession&&!testSky&&
        !chatting&&!paused&&!outing&&input.mag>.5&&(inside()||home())){
      for(const q of inside()?[findSpot('out')]:houseEntries){
        const x=q.px-g.x,y=q.py-g.y,u=Math.sin(q.dir),v=-Math.cos(q.dir)
        const along=x*u+y*v
        if(along>.05&&along<(inside()?.76:q.roomKey?1.16:1.52)&&
          Math.abs(x*v-y*u)<(q.roomKey?.37:.51)&&input.u*u+input.v*v>.91){
          facing=q;break
        }
      }
    }
    if(facing!==pushDoor){pushDoor=facing;pushSeconds=0}
    if(!facing)return
    pushSeconds+=Math.min(.1,dt)
    if(pushSeconds<.34)return
    pushDoor=null;pushSeconds=0
    const q={...facing,id:inside()?'out':'inside'}
    if(d2(q,g)<.37)startDoor(q)
    else if(ok(q.x,q.y)&&clear(g,q)){release();follow(q)}
  }
  // A hinged pair is shared by all entrances. The frame is aligned with each
  // existing sill. The view between the leaves is rendered once, on demand.
  const swingDoor=(()=>{
    const group=new THREE.Group(),cube=new THREE.BoxGeometry(),panels=[]
    group.name='Hinged doorway';group.visible=false;group.userData.weather=false;scene.add(group)
    const brass=new THREE.MeshStandardMaterial({color:0xc99044,roughness:.39,metalness:.48})
    const dark=new THREE.MeshLambertMaterial({color:0x40231b})
    const oak=new THREE.MeshLambertMaterial({color:0x835136})
    const frame=new THREE.MeshLambertMaterial({color:0x583527})
    function bar(parent,x,y,z,w,h,d,material){
      const mesh=new THREE.Mesh(cube,material)
      mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
      parent.add(mesh);return mesh
    }
    for(const side of [-1,1]){
      const pivot=new THREE.Group();pivot.position.set(.5*side,0,0)
      group.add(pivot);panels.push(pivot)
      bar(group,.516*side,.5,-.016,.046,1.045,.124,frame)
      bar(pivot,-.25*side,.5,0,.493,.988,.052,oak)
      for(const [y,h] of [[.257,.317],[.694,.429]]){
        bar(pivot,-.25*side,y,.029,.394,h,.013,dark)
        bar(pivot,-.25*side,y,.04,.368,h-.027,.013,oak)
        bar(pivot,-.25*side,y,.049,.324,h-.058,.009,frame)
      }
      bar(pivot,-.438*side,.454,.076,.023,.124,.026,brass)
      for(const y of [.398,.51])bar(pivot,-.438*side,y,.051,.032,.015,.059,brass)
      for(const y of [.14,.78])bar(pivot,0,y,.03,.025,.071,.024,brass)
    }
    bar(group,0,1.013,-.021,1.092,.042,.123,frame)
    bar(group,0,.011,0,1.061,.022,.155,dark)
    const windowView=new THREE.MeshBasicMaterial({color:0x392c24,toneMapped:false})
    const gap=new THREE.Mesh(new THREE.PlaneGeometry(1,1),windowView)
    gap.position.set(0,.5,-.046);group.add(gap)
    const lens=new THREE.PerspectiveCamera(79,.62,.07,950)
    let buffer=null
    function preview(m){
      const prev=renderer.getRenderTarget(),savedFog=scene.fog,savedBG=scene.background
      const actor=root.visible,shadow=contact.visible,needShadow=renderer.shadowMap.needsUpdate
      const lights=[sun,sky,back,fill,dome],visible=lights.map(o=>o.visible)
      try{
        const first=typeof firstPersonOn==='function'&&firstPersonOn()
        lens.aspect=first?camera.aspect:.62;lens.updateProjectionMatrix()
        buffer??=new THREE.WebGLRenderTarget(512,512,{depthBuffer:true})
        buffer.texture.repeat.set(1,1);buffer.texture.offset.set(0,0)
        root.visible=contact.visible=false
        if(m.enter){
          indoor.select(m.key);indoor.enter();indoor.room.traverse(o=>o.layers.enable(3))
          indoor.tick(0,elapsed,{hour:skyClock,day:g.day,w:F.current(),cal,snow:g.snow,heat:g.heat,kang:g.kang,
            inside:true,action:'',phase:0,tvOn:!!g.tvOn,x:indoor.entry[0],y:indoor.entry[1]})
          lens.layers.set(3);scene.background=roomBackground;scene.fog=null
          lens.position.set(indoor.entry[0],1.45,-indoor.entry[1]+.32);lens.rotation.set(-.262,0,0)
          indoor.cutaway(lens)
        }else{
          const q=m.outside
          lens.layers.set(0);scene.background=haze;scene.fog=outsideFog
          lights.forEach(o=>o.visible=true)
          lens.position.set(q.x,1.53,-q.y);lens.rotation.set(-.262,q.dir,0,'YXZ')
        }
        renderer.shadowMap.needsUpdate=false
        renderer.setRenderTarget(buffer);renderer.render(scene,lens)
        windowView.map=buffer.texture;windowView.color.setHex(m.enter?0xede8e3:0xf3f2ef);windowView.needsUpdate=true
      }finally{
        if(m.enter)indoor.leave()
        renderer.setRenderTarget(prev);renderer.shadowMap.needsUpdate=needShadow
        root.visible=actor;contact.visible=shadow
        scene.fog=savedFog;scene.background=savedBG
        lights.forEach((o,i)=>o.visible=visible[i])
      }
    }
    function show(m){
      const [w,h,z,offset]=m.enter?doorFrames[m.key]:[1.767,2.544,0,.163]
      preview(m)
      group.position.set(m.source.px-m.u*offset,z,-m.source.py+m.v*offset)
      group.rotation.y=m.dir+Math.PI
      // Real leaf width must also determine the swing radius.
      group.scale.set(w,h,w)
      oak.color.setHex(!m.enter?0x823c2b:['grain','tools','parlor'].includes(m.key)?0x856044:0x82432d)
      group.traverse(o=>o.layers.set(m.enter?0:3))
      group.visible=true;m.sill=z;m.offset=offset
      turn(0)
    }
    function turn(t){
      panels[0].rotation.y=-1.48*t;panels[1].rotation.y=1.48*t
    }
    function alignEyes(eye){
      if(!group.visible)return
      // Hold the far view in perspective as the eye nears the frame. Without
      // this correction a narrow detail (e.g. a gatepost) fills the screen.
      const dx=eye.x-group.position.x,dz=eye.z-group.position.z
      const c=Math.cos(group.rotation.y),s=Math.sin(group.rotation.y)
      const dist=Math.max(.06,dx*s+dz*c+.046*group.scale.x)
      const v=.87/(2*dist*Math.tan(Math.PI*.2)),u=v/camera.aspect
      buffer.texture.repeat.set(group.scale.x*u,group.scale.y*v)
      buffer.texture.offset.set(.5-u*(group.scale.x*.5+dx*c-dz*s),.5-v*(eye.y-group.position.y-dist*.096))
    }
    return {show,turn,alignEyes,hide(){group.visible=false}}
  })()
  function startDoor(t){
    if(job||jumpBusy()||mode!=='play'||inside()!==(t.id==='out'))return
    const enter=t.id==='inside',key=enter?t.roomKey||'main':indoor.key
    const outside=houseEntries.find(q=>(q.roomKey||'main')===key)
    const source=enter?outside:findSpot('out')
    if(!source||!outside||d2(g,source)>.38)return
    cancel();release();flash=0;actionT=0
    const dir=source.dir
    job={id:'threshold',type:'threshold',label:enter?'推门进屋':'开门出院',enter,key,source,outside,
      dir,u:Math.sin(dir),v:-Math.cos(dir),fromX:g.x,fromY:g.y,next:t.nextRoomOp,
      feet:root.position.clone(),startCam:camera.position.clone(),startAim:at.clone(),clock:0}
    g.yaw=dir;pushDoor=null;pushSeconds=0
    swingDoor.show(job)
    body.dataset.crossing=enter?'enter':'leave'
    sync()
  }
  function advanceDoor(dt){
    const m=job
    // Limit the travel per frame so the concealed cut is reached even when
    // shader compilation or a slow device causes a long frame.
    const prev=m.clock
    m.clock=Math.min(1.72,m.clock+Math.min(.112,dt))
    if(prev<1&&m.clock>=1)m.clock=1
    const t=m.clock
    actionT=t/1.72
    const step=(a,b)=>THREE.MathUtils.smoothstep(t,a,b)
    if(!m.started&&t>=.265){sounds.call('door');m.started=true}
    if(!m.switched&&t>=1){
      m.switched=true;swingDoor.hide()
      if(m.enter)selectHomeRoom(m.key)
      switchRoom(m.enter)
      m.exit=m.enter?findSpot('out'):m.outside
      setCam(1);az=g.yaw+Math.PI;pitch=inside()?.205:.125
      if(inside())distance=2.85
      if(typeof firstPersonOn==='function'&&firstPersonOn())pitch=.075
      else if(!m.enter){az=g.yaw;pitch=.287;distance=3.1}
    }
    if(!m.switched){
      const q=m.source,d=Math.hypot(q.px-m.fromX,q.py-m.fromY)
      const a=step(0,.32)*Math.max(0,d-.879),b=step(.52,1.08)
      const travel=a+b*(d-a-m.offset-.08)
      const floor=ground(m.fromX,m.fromY)
      const lift=(m.sill-floor)*step(.036,.75)+.044*Math.sin(Math.PI*b)
      m.feet.set(m.fromX+m.u*travel,floor+.008+lift,-m.fromY-m.v*travel)
      m.handle=step(.071,.328)*(1-step(.403,.675))
      swingDoor.turn(step(.265,.777))
    }else{
      const q=m.exit,k=step(.966,1.638),base=m.enter?0:doorFrames[m.key][2]
      m.feet.set(q.px+(g.x-q.px)*k,ground(g.x,g.y)*k+.008+base*(1-k)+.042*Math.sin(Math.PI*k),-q.py-(g.y-q.py)*k)
      m.handle=0
    }
    surface.style.opacity=String(1-step(.81,1)+step(1,1.24))
    if(t>=1.72){
      surface.style.opacity='';delete body.dataset.crossing
      job=null;actionT=0;doorCooldown=elapsed+.76
      hereAt=nearbyAt=-1;forceFrame=true
      if(m.next)requestOp(m.next)
      return 0
    }
    return t<.28||t>.527&&t<1.587?1.55:.07
  }
  function doorCamera(dt,instant){
    if(!doorBusy())return false
    const m=job,first=typeof firstPersonOn==='function'&&firstPersonOn()
    const u=Math.sin(g.yaw),v=-Math.cos(g.yaw),feet=m.feet
    const blend=THREE.MathUtils.smoothstep(m.clock,0,.32)
    pin.hidden=true
    if(first){
      camera.position.set(feet.x+u*.09,feet.y+1.532+.016*Math.sin(m.clock*11),feet.z-v*.09)
      at.set(feet.x+u*2,feet.y+1.347,feet.z-v*2)
      swingDoor.alignEyes(camera.position)
    }else{
      const arrive=THREE.MathUtils.smoothstep(m.clock,1.18,1.72)
      const side=(!inside()&&m.key==='kitchen'?-.56:.56)*(1-arrive),back=(m.switched&&!m.enter?-1:1)*((inside()?1.26:1.69)*(1-arrive)+distance*Math.cos(pitch)*arrive)
      dest.set(feet.x-u*back-v*side,feet.y+1.846+arrive*(distance*Math.sin(pitch)-.326),feet.z+v*back-u*side)
      aimAt.set(feet.x+u*.534*(1-arrive),feet.y+1.263+.257*arrive,feet.z-v*.534*(1-arrive))
      camera.position.lerpVectors(m.startCam,dest,blend);at.lerpVectors(m.startAim,aimAt,blend)
    }
    camera.lookAt(at);camera.near=.045;camera.fov=first?72:61;camera.updateProjectionMatrix()
    return true
  }
