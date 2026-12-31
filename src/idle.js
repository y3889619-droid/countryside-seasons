// Player-only gestures. All motion is local to the skeleton. Even a complete
// turn leaves the gameplay heading, position, camera and footsteps untouched.
function createIdleMotion(THREE,root,{hips,chest,head,origin,limbs,reachWrist}){
  const {sin,cos,PI,sqrt,min,max,abs,random,floor}=Math,tau=PI*2
  const sat=x=>min(1,max(0,x))
  const ease=x=>(x=sat(x),x*x*(3-2*x))
  const ramp=(t,a,b)=>ease((t-a)/(b-a))
  const envelope=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
  const data=root.userData
  const timings={stretch:4.15,yawn:3.74,squat:4.57,turn:3.16,dance:5.16,
    warm:3.08,shade:3.16,wave:2.13,brush:2.47,neck:3.29,scan:3.17}
  const needsRoom=new Set(['squat','turn','dance','stretch'])
  let name='',previous='',age=0,length=0,side=1,delay=0,fading=0,interrupted=false
  let deck=[],greeted=false
  const held=new Set()
  const interrupt=()=>{interrupted=true}
  const clear=()=>{held.clear();interrupt()}
  const release=e=>{held.delete(e.pointerId);interrupt()}
  // Observe input before a game button can consume it. Never capture the
  // pointer here: both thumbs, the camera and the UI keep their own controls.
  if(typeof window!=='undefined'){
    const opt={capture:true,passive:true}
    window.addEventListener('pointerdown',e=>{held.add(e.pointerId);interrupt()},opt)
    for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,release,opt)
    for(const type of ['keydown','keyup','wheel','click'])window.addEventListener(type,interrupt,opt)
    for(const type of ['blur','pagehide'])window.addEventListener(type,clear,opt)
    document.addEventListener('visibilitychange',clear,opt)
  }
  function quiet(){
    name='';fading=0;age=0;delay=5.4+random()*2.7
    data.idleGesture='';data.idleEyes=data.idleSmile=0
  }
  quiet()
  function spacious(){
    // Probe only on a new gesture, never each frame. Avoid stepping on a
    // ledge, swinging an elbow through furniture or turning against a car.
    if(typeof ok!=='function')return true
    const x=root.position.x,y=-root.position.z
    for(let i=0;i<8;i++){
      const a=i*PI/4,u=x+.48*cos(a),v=y+.48*sin(a)
      if(!ok(u,v)||abs(ground(u,v)-root.position.y)>.225)return false
    }
    return true
  }
  function begin(context){
    const roomy=spacious(),weather=context.w?.type||'',hour=context.hour??12
    const cold=!context.inside&&(/雪|霜/.test(weather)||context.w?.high<6||context.cal?.season==='冬')
    const glare=!context.inside&&(/雨|风|沙尘|雹/.test(weather)||weather==='晴'&&hour>8&&hour<17)
    // Draw without replacement, saving wide movements until there is room.
    if(context.near&&!greeted&&previous!=='wave'){
      name='wave';greeted=true
    }else{
      if(!deck.length){
        deck=['stretch','yawn','squat','turn','dance']
        if(cold||glare)deck.push(cold?'warm':'shade')
        else deck.push(['neck','scan','brush'][floor(random()*3)])
      }
      const choices=deck.filter(id=>id!==previous&&(roomy||!needsRoom.has(id))&&
        (id!=='warm'||cold)&&(id!=='shade'||glare))
      if(choices.length){
        name=(hour>=22||hour<6)&&choices.includes('yawn')&&random()<.55?
          'yawn':choices[floor(random()*choices.length)]
        deck.splice(deck.indexOf(name),1)
      }else{
        if(roomy)deck=[]
        const extras=['neck','scan','brush','yawn']
        if(cold||glare)extras.push(cold?'warm':'shade')
        const available=extras.filter(id=>id!==previous)
        name=available[floor(random()*available.length)]
      }
    }
    length=timings[name]*(.93+random()*.14)
    side=random()<.5?-1:1
    age=0;previous=name;data.idleGesture=name
  }

  const V=THREE.Vector3,Q=THREE.Quaternion
  const up=new V(0,1,0),axis=new V(),target=new V(),bend=new V(),shinDir=new V()
  const invHip=new Q(),invThigh=new Q(),sole=new Q(),mouth=new V()
  const legs=limbs.map(leg=>({
    ...leg,ankle:leg.thigh.position.clone().add(leg.shin.position).add(leg.foot.position),
    first:leg.shin.position.clone().normalize(),second:leg.foot.position.clone().normalize(),
    a:leg.shin.position.length(),b:leg.foot.position.length()
  }))
  // Two-link knee solve in the pelvis frame. Anchor the soles in player
  // space, including lateral hip shifts and each supporting foot in a turn.
  function feet(x,y,z,yaw){
    hips.position.set(origin.x+x,origin.y-y,origin.z+z)
    hips.quaternion.setFromAxisAngle(up,yaw)
    invHip.copy(hips.quaternion).invert()
  }
  function step(l,yaw,lift=0,dx=0,dz=0,splay=.105){
    sole.setFromAxisAngle(up,yaw)
    target.copy(l.ankle).applyQuaternion(sole).add(origin)
    target.x+=dx;target.y+=lift;target.z+=dz
    axis.subVectors(target,hips.position).applyQuaternion(invHip).sub(l.thigh.position)
    const len=max(.11,min(l.a+l.b-.00002,axis.length()))
    const reach=(l.a*l.a+len*len-l.b*l.b)/(2*len)
    axis.normalize()
    bend.set(l.side*splay,0,1)
    bend.addScaledVector(axis,-bend.dot(axis)).setLength(sqrt(max(0,l.a*l.a-reach*reach)))
    bend.addScaledVector(axis,reach)
    shinDir.copy(axis).multiplyScalar(len).sub(bend)
    l.thigh.quaternion.setFromUnitVectors(l.first,bend.normalize())
    invThigh.copy(l.thigh.quaternion).invert()
    l.shin.quaternion.setFromUnitVectors(l.second,shinDir.applyQuaternion(invThigh).normalize())
    l.foot.quaternion.copy(l.shin.quaternion).invert().multiply(invThigh).multiply(invHip).multiply(sole)
  }
  function pose(u){
    const k=envelope(u,0,.226,.746,1)
    data.idleEyes=data.idleSmile=0
    if(name==='stretch'){
      const reach=envelope(u,.035,.337,.672,.983),tilt=side*sin(tau*(u-.265))*k
      chest.rotation.x-=.167*reach;chest.rotation.z+=.153*tilt
      head.rotation.x-=.11*k;head.rotation.z-=.085*tilt
      data.idleEyes=.84*envelope(u,.3,.36,.5,.59)
      for(const l of limbs){
        const s=l.side,arc=2.76*reach
        // Elbows open outward before the wrists reach overhead.
        reachWrist(l,s*(.177+.431*sin(arc)),.382-.526*cos(arc)+.035*tilt*s,
          .089+.109*sin(arc),-.24*s*tilt,0,s*(arc+.084),k)
      }
    }else if(name==='yawn'){
      const inhale=envelope(u,.1,.388,.555,.862),nod=envelope(u,.576,.759,.792,1)
      chest.rotation.x+=.095*nod-.092*inhale
      head.rotation.x+=.128*nod-.218*inhale
      head.rotation.z+=side*.057*k;head.rotation.y*=1-k
      data.idleEyes=envelope(u,.221,.332,.589,.731)
      // Follow the tilted head so the fingers cover the mouth during the
      // inhale, then lead the elbow down as the shoulders settle.
      mouth.set(.003,.078,.141).applyQuaternion(head.quaternion).add(head.position)
      const hand=side>0?limbs[0]:limbs[1]
      reachWrist(hand,mouth.x+side*.06,mouth.y-.077,mouth.z+.047,0,
        -side*PI/2,side*(PI+.71),envelope(u,.012,.239,.643,.958))
      const opposite=side>0?limbs[1]:limbs[0]
      opposite.arm.rotation.x+=.21*k;opposite.elbow.rotation.x-=.35*k
    }else if(name==='squat'){
      const low=envelope(u,.058,.288,.71,.94),lean=envelope(u,0,.22,.776,1)
      const look=side*low*sin(tau*(u-.261)),breath=low*sin(4*PI*u)
      feet(.021*look,.529*low+.009*breath,-.146*low,0)
      chest.rotation.x+=.46*lean+.156*(lean-low)+.022*breath
      head.rotation.x-=.296*lean;head.rotation.y+=.46*look
      for(const l of legs){
        const s=l.side
        step(l,0,0,0,0,.105+.134*low)
        reachWrist(l,s*.222,.216+.019*breath,.458-.025*s*look,-.29,s*.16,-s*.37,lean)
      }
    }else if(name==='turn'){
      const count=10,p=count*ramp(u,.074,.926),angle=side*tau/count
      const weight=side*sin(PI*p)*k
      feet(.023*weight*cos(p*angle),(.028+.015*abs(weight))*k,-.023*weight*sin(p*angle),angle*p)
      head.rotation.y+=.595*side*sin(tau*u)*k
      chest.rotation.y+=.292*side*sin(tau*u)*k
      chest.rotation.z+=.052*weight
      for(const l of legs){
        const s=l.side,parity=s===side?1:0
        const i=parity+2*floor((p-parity)*.5),f=sat(p-i)
        const start=i>=count?count:i<=1?0:i-.5,end=i<0?0:i>=count-2?count:i+1.5
        step(l,angle*(start+(end-start)*ease(f)),.069*sin(PI*f)**2)
        l.arm.rotation.x-=.216*k+.199*s*weight
        l.arm.rotation.z+=s*(.291+.169*side*s)*k
        l.elbow.rotation.x-=.493*k
      }
    }else if(name==='dance'){
      // Four alternating step-taps. Shift over the supporting leg before
      // lifting the opposite toe. Upper body accents lag the feet slightly.
      const p=8*sat((u-.087)/.826),beat=p*PI,rock=side*sin(beat-.54)
      const sway=-side*sin(beat+.172),bob=.5-.5*cos(beat*2)
      const a=envelope(u,.01,.162,.838,.996)
      feet(.086*a*sway,(.066+.052*bob)*a,.024*a*cos(beat),.166*a*rock)
      chest.rotation.y-=.389*a*rock;chest.rotation.z-=.161*a*sway
      chest.rotation.x+=a*(.084+.068*bob)
      head.rotation.x+=.088*a*sin(beat*2-.444)
      head.rotation.z+=.104*a*sway;head.rotation.y+=.16*a*rock
      data.idleSmile=.8*k
      for(const l of legs){
        const s=l.side,t=(p+(s===side?0:3))%4
        const opened=ramp(t,0,1)-ramp(t,2,3)
        const lift=(t%2)<1?sin(PI*(t%2))**2:0
        step(l,.165*s*opened,.093*lift*a,s*.14*opened,.067*lift*a)
        const accent=s*side*sin(beat*.5+.154)
        reachWrist(l,s*(.329+.146*accent),.359+.23*accent+.076*rock,
          .311-.072*accent,-1.535-.536*accent,.294*s,.143*s,a)
      }
    }else if(name==='warm'){
      const rub=.034*sin(age*16)
      for(const l of limbs)reachWrist(l,l.side*.039,.332+l.side*rub,.286+l.side*rub,-2.12,0,0,k)
      chest.rotation.x+=.125*k;head.rotation.x+=.338*k
    }else if(name==='shade'){
      reachWrist(limbs[1],-.146,.685,.217,0,PI,PI/2+.091*sin(u*tau),k)
      head.rotation.x-=.11*k;chest.rotation.y+=side*.33*k*cos(PI*u)
    }else if(name==='wave'){
      const swing=sin(u*tau*2.55)
      reachWrist(limbs[1],-.373+.06*swing,.641,.223,0,-PI/2,PI+.413*swing,k)
      data.idleSmile=.79*k;head.rotation.x+=.092*k*sin(tau*u)
    }else if(name==='brush'){
      chest.rotation.x+=.29*k;head.rotation.x+=.251*k
      for(const l of limbs){
        const swing=sin(10*age+.37*l.side)
        reachWrist(l,l.side*.143,-.071+.063*swing,.192-.044*swing,.12,0,0,k)
      }
    }else if(name==='neck'){
      head.rotation.z-=side*.184*k;head.rotation.x-=.199*k
      reachWrist(side>0?limbs[0]:limbs[1],side*.169,.57,-.022+.023*sin(13*age),0,side*PI/2,-side*2.41,k)
    }else{
      const gaze=side*k*cos(PI*u)
      head.rotation.y+=.95*gaze;chest.rotation.y+=.374*gaze;head.rotation.x-=.15*k
    }
    return k
  }
  // Keep a snapshot only while animated. On input, cross-fade this frame
  // into the *current* gait, so movement starts on the very next tick.
  const bones=[hips,chest,head,...limbs.flatMap(l=>[l.thigh,l.shin,l.foot,l.arm,l.elbow,l.hand])]
  const saved=bones.map(()=>new Q()),position=new V()
  let blink=0,smile=0
  return function update(dt,context,still){
    if(!context?.near)greeted=false
    const busy=!still||!context||context.busy||context.jump||interrupted||held.size>0
    interrupted=false
    if(!context||context.jump){
      if(name||delay<5.4)quiet()
      return 0
    }
    if(busy||fading){
      if(!name){if(delay<5.4)quiet();return 0}
      fading+=dt/(name==='turn'||name==='squat'?.317:.216)
      if(fading>=1){quiet();return 0}
      const k=1-ease(fading)
      hips.position.lerp(position,k)
      for(let i=0;i<bones.length;i++)bones[i].quaternion.slerp(saved[i],k)
      data.idleEyes=blink*k;data.idleSmile=smile*k
      return k
    }
    if(!name){
      if((delay-=dt)>0)return 0
      begin(context)
    }
    age+=dt
    if(age>=length){quiet();return 0}
    const k=pose(age/length)
    position.copy(hips.position)
    for(let i=0;i<bones.length;i++)saved[i].copy(bones[i].quaternion)
    blink=data.idleEyes;smile=data.idleSmile
    return k
  }
}
