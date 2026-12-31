  // Local +Z is the tail. Flight and boating share the chase camera but have separate surfaces.
  function makeExcursionCraft(){
    const T=THREE,up=new vec(0,1,0),pi=Math.PI
    function group(parent=scene){const o=new T.Group();parent.add(o);return o}
    const chopper=group(),boat=group(),rotor=group(chopper),tail=group(chopper)
    chopper.name='Kestrel';boat.name='Reed raft'
    chopper.visible=boat.visible=false
    const mat=(color,metalness=0,roughness=.66)=>new T.MeshStandardMaterial({color,metalness,roughness})
    const black=mat(0x171e20,.28),steel=mat(0x989892,.62,.27),coal=mat(0x343d40,.29,.42),olive=mat(0x5d6451,.26,.43)
    const dark=mat(0x393f32,.22,.51),tan=mat(0xb79058,.21),yellow=mat(0xe4b441)
    const glass=mat(0x28475a,.31,.14);glass.emissive.set(0x102332)
    const glow=(color)=>new T.MeshBasicMaterial({color,toneMapped:false})
    const white=glow(0xffedcb),red=glow(0xff3124),green=glow(0x69ff84)
    const ballG=new T.SphereGeometry(1,22,16),boxG=new T.BoxGeometry(),pipeG=new T.CylinderGeometry(1,1,1,12)
    function obj(p,geo,m,x=0,y=0,z=0){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o}
    function sized(p,geo,m,x,y,z,w,h,d){const o=obj(p,geo,m,x,y,z);o.scale.set(w,h,d);return o}
    const box=(p,...a)=>sized(p,boxG,...a),oval=(p,...a)=>sized(p,ballG,...a)
    function rod(p,m,r,a,b,r2=r){
      const d=new vec().fromArray(b).sub(new vec().fromArray(a)),mid=new vec().fromArray(a).addScaledVector(d,.5)
      const o=r2===r?sized(p,pipeG,m,mid.x,mid.y,mid.z,r,d.length(),r):obj(p,new T.CylinderGeometry(r2,r,d.length(),14),m,...mid.toArray())
      o.quaternion.setFromUnitVectors(up,d.normalize());return o
    }
    // Loft a ribbed, elliptical fuselage, tapering through the gearbox into a narrow tail.
    const ribs=[[-3.68,.14,.14,1.23],[-3.44,.53,.36,1.26],[-2.62,.88,.68,1.36],[-1.7,1.04,.91,1.4],[-.42,1.08,.99,1.42],[1.16,.95,.87,1.49],[2,.65,.54,1.56],[3.07,.37,.36,1.77],[6.9,.156,.18,2.14],[7.3,.128,.13,2.18]]
    const pts=[],inds=[]
    ribs.forEach(([z,w,h,y],i)=>{
      for(let j=0;j<24;j++){
        const a=pi*2*j/24;pts.push(w*Math.cos(a),y+h*Math.sin(a),z)
        if(i){const n=i*24+j,b=i*24+(j+1)%24;inds.push(n-24,b-24,n,n,b-24,b)}
      }
    })
    const skin=new T.BufferGeometry();skin.setAttribute('position',new T.Float32BufferAttribute(pts,3));skin.setIndex(inds);skin.computeVertexNormals();obj(chopper,skin,olive)
    oval(chopper,glass,0,1.91,-1.86,.964,.84,1.48).rotation.x=.26
    oval(chopper,glass,0,2.04,-.58,1.02,.85,1.32)
    for(let i=0;i<=12;i++){
      const z=-3.25+i*.31,y=2.02+Math.sqrt(Math.max(0,1-((z+1.9)/1.45)**2))*.696+(z+1.9)*.218
      if(z< -1.3)rod(chopper,black,.027,[0,y-.15,z],[0,y+.066,z+.28])
    }
    oval(chopper,dark,0,1.17,-3.42,.36,.34,.43)
    oval(chopper,black,0,.88,-3.08,.294,.33,.334)
    oval(chopper,glass,0,.87,-3.328,.182,.174,.107)
    oval(chopper,white,0,1.32,-3.84,.135,.055,.023)
    for(const s of [-1,1]){
      rod(chopper,dark,.053,[s*.94,1.83,-1.48],[s*.68,2.61,-1.43])
      rod(chopper,dark,.046,[s*.68,2.61,-1.43],[0,2.8,-1.45])
      rod(chopper,dark,.049,[s*.83,1.698,-2.34],[s*.998,1.834,.31])
      oval(chopper,dark,s*.746,2.17,.91,.506,.528,1.67)
      rod(chopper,coal,.387,[s*.759,2.24,.44],[s*.759,2.2,-.55])
      rod(chopper,black,.333,[s*.759,2.2,-.57],[s*.759,2.2,-.59])
      for(let j=-2;j<3;j++)box(chopper,steel,s*.759+.115*j,2.19,-.607,.022,.52-Math.abs(j)*.061,.015)
      rod(chopper,coal,.34,[s*.802,2.13,1.56],[s*.907,2.08,2.39],.279)
      rod(chopper,black,.23,[s*.907,2.08,2.39],[s*.91,2.08,2.42])
      box(chopper,olive,s*1.535,1.322,.256,2.51,.128,.976).rotation.z=-s*.108
      box(chopper,dark,s*2.747,1.24,.25,.064,.305,.943)
      oval(chopper,s<0?red:green,s*2.8,1.2,.104,.084,.065,.073)
      box(chopper,coal,s*2.09,1.057,.17,.207,.41,.49)
      rod(chopper,dark,.263,[s*2.09,.874,-.906],[s*2.09,.874,.942])
      for(const z of [-.923,.954])rod(chopper,black,.196,[s*2.09,.874,z],[s*2.09,.874,z+.03])
      for(const j of [-1.65,1.08])rod(chopper,coal,.073,[s*.626,1.02,j*.8],[s*1.135,.134,j])
      rod(chopper,black,.091,[s*1.135,.114,-1.94],[s*1.135,.114,1.87])
      rod(chopper,coal,.082,[s*1.135,.114,-1.94],[s*1.135,.304,-2.43])
      for(let j=0;j<5;j++)box(chopper,black,s*1.036,1.56,j*.09-.14,.036,.226,.037).rotation.x=-.22
      box(chopper,olive,s*.774,2.2,5.896,1.69,.082,.704).rotation.z=s*.083
      for(const z of [4.82,5.03])box(chopper,tan,s*.245,1.976,z,.012,.125,.115)
    }
    const rudder=box(chopper,olive,0,2.76,7.045,.137,2.56,.728);rudder.rotation.x=.364
    box(chopper,yellow,0,3.912,7.5,.15,.096,.687).rotation.x=.364
    const beacon=oval(chopper,red,0,4.08,7.53,.078,.066,.08)
    rod(chopper,steel,.135,[0,2.188,.22],[0,3.354,.22]);rotor.position.set(0,3.245,.22)
    oval(rotor,coal,0,0,0,.51,.16,.51)
    for(let j=0;j<4;j++){
      const blade=group(rotor);blade.rotation.y=j*pi*.5
      rod(blade,steel,.057,[0,0,0],[0,0,1.13])
      box(blade,black,0,.035,3.658,.276,.043,5.624).rotation.z=.093
      box(blade,yellow,0,.035,6.38,.278,.057,.128)
    }
    tail.position.set(.164,3.16,7.21)
    for(let j=0;j<3;j++){
      const blade=group(tail);blade.rotation.x=2*j*pi/3
      box(blade,black,0,.623,0,.058,1.22,.157);box(blade,white,0,1.16,0,.061,.121,.159)
    }
    const blur=()=>new T.MeshBasicMaterial({color:0x242831,transparent:true,opacity:.088,side:T.DoubleSide,depthWrite:false})
    const disk=obj(rotor,new T.RingGeometry(.94,6.47,72),blur());disk.rotation.x=-pi/2;disk.castShadow=false
    const wake=[]
    const pine=[0x9e693c,0xbc8a50,0x875a36,0xb57f4b].map(c=>mat(c))
    const rope=mat(0xcdb080),orange=mat(0xc54d27)
    for(let i=-4;i<=4;i++){
      const x=i*.245,z=2.24+.085*Math.cos(i*46)
      rod(boat,pine[(i+4)%4],.137,[x,.038,-z],[x,.038,z],.111)
      for(const s of [-1,1]){
        const end=s*z
        rod(boat,tan,.111,[x,.038,end],[x,.038,end+s*.012])
        for(let j=-1;j<=1;j++)obj(boat,new T.TorusGeometry(.134,.014,6,13),rope,x,.036,1.591*s+.035*j)
      }
    }
    for(const i of [-1,1]){
      const rail=i<0?-1.58:2.08
      rod(boat,pine[2],.063,[-1.139,.183,rail],[1.139,.183,rail])
      for(const j of [-1,1])rod(boat,pine[2],.05,[i*.91,.141,j*1.53],[i*.91,.721,j*1.53])
      for(let t=0;t<10;t++)rod(boat,rope,.016,[i*.91,.64-.192*Math.sin(t*pi/10),.306*t-1.53],[i*.91,.64-.192*Math.sin((t+1)*pi/10),.306*(t+1)-1.53])
    }
    const ring=obj(boat,new T.TorusGeometry(.301,.078,8,28),orange,-.415,.233,-1.196);ring.rotation.x=pi/2
    for(let i=0;i<4;i++){const part=obj(ring,new T.TorusGeometry(.301,.081,8,5,.32),rope);part.rotation.z=i*pi/2}
    for(let i=-3;i<=3;i++)box(boat,pine[(i+3)%4],i*.247,.183,-.195,.24,.051,1.367)
    // Stand on the starboard planks. The farmer faces +Z in his own frame.
    // The upper palm is the shaft origin, the lower palm is 51 cm down it.
    const stance=group(boat),paddle=group(stance)
    stance.position.set(.445,.2085,-.399);stance.rotation.y=pi
    const tickRoof=makeRaftRoof({T,boat,box,oval,rod,obj,mat,group,glow,pine,rope,vec})
    const picnic=raftPicnic({T,boat,mat,rod,oval,obj,box,group,vec})
    const moored=new T.Quaternion().setFromUnitVectors(new vec(0,-1,0),new vec(0,0,-1))
    const rack=new vec(-.583,.105,1.07),localYaw=new T.Quaternion()
    const ease=T.MathUtils.smoothstep
    function sitAboard(dt,s,u){
      // Walk around the starboard side of the table, turn towards the bow,
      // then settle on the cushion. Retrace this path to take the paddle.
      const walk=ease(u,.92,2.85),side=ease(u,2.68,3.52),sit=ease(u,3.54,4.65)
      const x=.445+.058*Math.sin(walk*pi)-.655*side
      const z=-.399+1.586*walk+.279*sit
      const yaw=pi*(1-ease(u,.84,1.39))-.5*pi*ease(u,2.52,2.95)-.5*pi*ease(u,3.22,3.65)
      root.position.set(x,.2085,z).applyQuaternion(boat.quaternion).add(boat.position)
      root.quaternion.multiplyQuaternions(boat.quaternion,localYaw.setFromAxisAngle(up,yaw))
      if(u>3.54)pose(elapsed,dt,0,'sit',.207*sit,'bench',{busy:true})
      else pose(elapsed,dt,(1.17*Math.sin(walk*pi)+.99*Math.sin(side*pi)), '',0,'',{busy:true})
      if(u>=4.65)picnic(s.sipTime)
    }
    paddle.name='Raft paddle'
    rod(paddle,pine[0],.021,[0,.097,0],[0,-1.946,0])
    oval(paddle,pine[1],0,.097,0,.03,.028,.03)
    const blade=oval(paddle,pine[1],0,-1.914,0,.132,.309,.028)
    blade.name='Paddle blade'
    for(const side of [-1,1])oval(paddle,pine[0],0,-1.79,.018*side,.021,.255,.014)
    const shaftAxis=new vec(0,-1,0),stroke={top:paddle.position,down:new vec(),span:.51}
    function paddleRaft(dt,s){
      const power=Math.tanh(Math.abs(s.speed)*.82)
      s.stroke=((s.stroke||0)+dt*Math.sign(s.speed)*power*(2.54+.21*Math.abs(s.speed)))%(2*pi)
      const draw=power*Math.cos(s.stroke),dip=power*Math.sin(s.stroke)
      const lift=Math.max(0,-dip),press=Math.max(0,dip)
      const tilt=.756+.073*press-.093*lift,forward=.31*draw
      stroke.down.set(-Math.sqrt(1-tilt*tilt-forward*forward),-tilt,forward)
      stroke.top.set(.038,1.433-.056*press+.096*lift,.451+.026*draw)
      stroke.draw=draw;stroke.press=press
      paddle.quaternion.setFromUnitVectors(shaftAxis,stroke.down)
      paddle.rotateY(.95*lift)
      if(s.settle>0){
        const f=ease(s.settle,.21,1.07)
        paddle.position.lerp(rack,f);paddle.quaternion.slerp(moored,f)
        if(s.settle>.43)return sitAboard(dt,s,s.settle)
      }
      root.position.copy(stance.position).applyQuaternion(boat.quaternion).add(boat.position)
      root.quaternion.multiplyQuaternions(boat.quaternion,stance.quaternion)
      pose(elapsed,dt,0,'paddle',0,'paddle',stroke)
    }
    // Fine, broken crests follow the hull. A full circle looks like a tyre.
    const ripples=new T.RingGeometry(.96,1,18,1,-1.09,2.18)
    for(let i=0;i<18;i++){
      const m=new T.MeshBasicMaterial({color:0xf7ffff,transparent:true,opacity:.3,depthWrite:false})
      const w=obj(boat,ripples,m);w.rotation.x=-pi/2;w.rotation.z=i%2?0:pi;w.castShadow=false;wake.push(w)
    }
    return {chopper,boat,animate(dt,s){
      if(s.kind==='air'){
        rotor.rotation.y+=Math.min(.06,dt)*33;tail.rotation.x+=dt*41
        beacon.visible=elapsed%1.31<.14
      }else{
        tickRoof(elapsed,skyClock)
        picnic(0);paddleRaft(dt,s)
        wake.forEach((o,i)=>{
          const a=(elapsed*.49+i/18)%1
          o.position.set((i%2?1:-1)*(.981+.83*a),.049+Math.sin(i)*.011,Math.sign(s.speed)*(-1.35+5.6*a))
          o.scale.set(.125+.49*a,.34+.51*a,1);o.material.opacity=.255*(1-a)*Math.min(1,Math.abs(s.speed)*.41)
        })
      }
    }}
  }
  let craft=null,liftKey=0
  for(const [id,sign] of [['ascend',1],['descend',-1]]){
    const b=$('#'+id)
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);liftKey=sign}
    b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>liftKey=0
  }
  function safeWater(x,y){
    return [[0,0],[2,0],[-2,0],[0,2],[0,-2]].every(([a,b])=>valley.water(x+a,y+b)!=null)
  }
  function bankOrWater(p,shore){
    for(let r=shore?1:10;r<234;r+=2.15)for(let i=0;i<48;i++){
      const a=Math.PI*(i/24-.25),x=p.x+r*Math.sin(a),y=p.y-r*Math.cos(a)
      if(shore?valley.water(x,y)==null&&ok(x,y):safeWater(x,y)&&safeWater(x+6,y)&&safeWater(x-6,y)&&safeWater(x,y-6)&&safeWater(x,y+6))return {x,y}
    }
  }
  function beginOuting(kind){
    if(outing||trip||job||inside())return
    const air=kind==='air',pt=air?g:bankOrWater(spots.find(s=>s.id==='river'),false)
    if(!pt)return toast('这段水位太低，无法放筏')
    craft??=makeExcursionCraft()
    release();cancel();navGoal=null;liftKey=0
    const {x,y}=pt,z=air?ground(x,y)+6:valley.water(x,y)
    outing={x,y,z,kind,speed:0,yaw:air?1.09:1.03,vs:0,soundAt:-5,landing:false,launch:air?1.22:0}
    mode=kind;root.visible=!air;contact.visible=false
    craft.chopper.visible=air;craft.boat.visible=!air
    wall.visible=true;get('SideWall').visible=true
    az=air?.54:1.08;pitch=air?.29:.278;distance=air?15.36:6.21
    if(eyeChosen){outing.chase={az,pitch,distance};az=0;pitch=air?.2:.115}
    $('#skyRide').hidden=false;$('#ascend').hidden=$('#descend').hidden=!air
    $('#leaveRide').textContent=air?'降落':'靠岸'
    $('#raftPause').hidden=air;$('#raftPause').disabled=false;$('#raftPause').textContent='篷下小酌'
    if(!air){outing.settle=0;outing.sipTime=0;outing.resting=false}
    forceFrame=true;sync();travelOuting(.015)
    const touch=matchMedia('(pointer:coarse)').matches
    toast(air?(touch?'左手操纵方向 · 右手长按升高或降低':'WASD 驾驶 · 空格升高 · X 降低 · V 降落'):
      (touch?'推摇杆划筏 · 松手后可在篷下小酌':'WASD 划筏 · E 篷下小酌 · V 靠岸'),3)
  }
  function togglePicnic(){
    const s=outing
    if(paused||s?.kind!=='raft'||$('#raftPause').disabled)return
    release()
    s.resting=!s.resting
    if(s.resting){
      body.dataset.picnic='1';s.sipTime=0
      s.rowView={az,pitch,distance}
      az=eyeChosen?0:1.89;pitch=eyeChosen?.38:.141;distance=3.42
    }else if(s.rowView)({az,pitch,distance}=s.rowView)
    $('#raftPause').disabled=true
    setText('#raftPause',s.resting?'收桨入座…':'正在起身…')
  }
  $('#raftPause').onclick=togglePicnic
  function endOuting(){
    if(!outing)return
    if(outing.kind==='air'&&!outing.landing){
      outing.landing=true;release();liftKey=0
      $('#leaveRide').textContent='落地';toast('正在降落，再按一次立即落地');return
    }
    const s=outing,pt=s.kind==='raft'?bankOrWater(s,true):ok(s.x,s.y)?s:standNear(s)||bankOrWater(s,true)
    if(flightDeck)flightDeck.group.visible=false
    outing=null;liftKey=0;craft.chopper.visible=craft.boat.visible=false
    delete body.dataset.picnic
    if(s.kind==='raft'){
      root.rotation.set(0,s.yaw+Math.PI,0,'YXZ')
      pose(elapsed,0,0,'',0,'',{busy:true})
    }
    root.visible=contact.visible=true;$('#skyRide').hidden=true
    onFoot(pt||g,s.yaw+Math.PI);forceFrame=true
    toast(pt?(s.kind==='raft'?'已靠岸':'已安全降落'):'这里没有安全落脚处，已返回出发地')
  }
  $('#leaveRide').onclick=endOuting
  function travelOuting(dt){
    const s=outing,air=s.kind==='air',obj=air?craft.chopper:craft.boat
    const moored=!air&&(s.resting||s.settle>0)
    if(moored){
      s.settle=clamp(s.settle+dt*(s.resting?1:-1),0,4.65)
      if(s.settle===4.65){
        s.sipTime+=dt
        setText('#raftPause','继续划船');$('#raftPause').disabled=false
      }else if(!s.settle){
        delete body.dataset.picnic
        setText('#raftPause','篷下小酌');$('#raftPause').disabled=false
      }
    }
    const gas=moored?0:clamp(key('w','arrowup')-key('s','arrowdown')-stickZ+(heldFast?1:0),-1,1)
    const steering=moored?0:clamp(key('d','arrowright')-key('a','arrowleft')+stickX,-1,1)
    s.yaw-=s.landing?0:steering*dt*(air?.975:1.28)
    s.speed+=((s.landing?0:gas)*(air?(boosted()?75:33):boosted()?7:3.72)-s.speed)*(1-Math.exp(-dt*(s.landing?6:2.11)))
    const dx=-Math.sin(s.yaw),dy=Math.cos(s.yaw),n=Math.ceil(Math.abs(s.speed*dt)/.65)||1
    for(let i=0;i<n;i++){
      const x=s.x+dx*s.speed*dt/n,y=s.y+dy*s.speed*dt/n
      if(Math.max(Math.abs(x),Math.abs(y))>=land.limit-8||!air&&!safeWater(x,y)){s.speed=0;break}
      s.x=x;s.y=y
    }
    const floor=Math.max(ground(s.x,s.y),valley.water(s.x,s.y)??-1e3)
    if(air){
      const stick=liftKey+key(' ','q')-key('x','control')
      s.launch=Math.max(0,s.launch-dt)
      const v=s.landing?-clamp((s.z-floor)*1.36,3,66):stick?clamp(stick,-1,1)*25:s.launch?11:0
      s.vs+=(v-s.vs)*(1-Math.exp(-dt*5))
      s.z=clamp(s.z+s.vs*dt,floor+(s.landing?0:5.45),floor+352)
      if(s.landing&&s.z<=floor+.38)return endOuting()
      if(elapsed-s.soundAt>.436){sounds.call('rotor');s.soundAt=elapsed}
    }else{
      s.z=(valley.water(s.x,s.y)??floor)+.018*Math.sin(elapsed*2.3)
      if(Math.abs(s.speed)>1&&elapsed-s.soundAt>1.74){sounds.call('splash');s.soundAt=elapsed}
    }
    obj.position.set(s.x,s.z,-s.y)
    obj.rotation.set(air?-.0037*s.speed:.007*Math.cos(elapsed*1.55),s.yaw,air?-.16*steering:.013*Math.sin(2*elapsed),'YXZ')
    craft.animate(dt,s)
    const blend=air?0:THREE.MathUtils.smoothstep(s.settle,0,4.65)
    const theta=s.yaw+az,tilt=clamp(pitch,air?-.55:-.18,1.24),range=clamp(distance,air?11:moored?2.06:4.55,air?42:17)
    const cx=s.x-1.15*dx*blend+range*Math.sin(theta)*Math.cos(tilt),cy=s.y-1.15*dy*blend-range*Math.cos(theta)*Math.cos(tilt)
    const eye=air?1.9:1.19
    camera.position.set(cx,Math.max(ground(cx,cy)+1.24,s.z+eye+range*Math.sin(tilt)),-cy)
    camera.lookAt(s.x+dx*(air?2.5:.47-1.46*blend),s.z+eye,-s.y-dy*(air?2.5:.47-1.46*blend))
    camera.fov=air?62:59;camera.near=.16;camera.updateProjectionMatrix()
    eyesDuringTrip(s,air)
    setText('#skyRide span',moored?'篷下听水':(air?'离地 '+Math.round(s.z-floor)+' m　':'')+Math.round(Math.abs(s.speed)*3.6)+' km/h')
  }

