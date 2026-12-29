// Family members have independent rigs and chore cycles. The working hand
// follows the prop with a two-bone shoulder and elbow solve in house space.
function householdLife(T,villagers,indoor){
  const {sin,cos,PI,atan2,hypot}=Math,S=T.MathUtils.smoothstep
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const occupants=new Map(),axis=V(),joint=V(),from=V(),original=V(),toward=V(),pole=V()
  const q=new T.Quaternion(),goal=new T.Quaternion(),bend=new T.Quaternion()
  const mix=(a,b,k)=>a+(b-a)*k,wrap=a=>atan2(sin(a),cos(a))
  const up=V(0,1,0),palm=V(0,-.088,.018).normalize(),lip=V(),grasp=V()
  const profiles=[
    {woman:1,age:48,build:.944,h:.943,coat:0x7c3445,arms:0x89454d,pants:0x353343,hair:0x26202a,bun:1,floral:1,apron:0xbd925a,band:0x5a2a27},
    {age:61,build:1.076,h:.976,coat:0x365557,arms:0x556365,pants:0x2e333b,hair:0x635f5b,vest:0x4e4333,stubble:.2,glasses:1},
    {woman:1,age:35,build:.897,h:.965,coat:0x354a60,arms:0x475e71,pants:0x3e3841,hair:0x221b15,tail:1,apron:0xa85333,band:0x916445}
  ]
  const ball=new T.SphereGeometry(1,14,9),rod=new T.CylinderGeometry(1,1,1,12),cube=new T.BoxGeometry()
  const paint=new Map()
  function solid(g,geo,color,x,y,z,w,h,d){
    if(!paint.has(color))paint.set(color,new T.MeshStandardMaterial({color,roughness:.78}))
    const m=new T.Mesh(geo,paint.get(color));m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m)
    m.castShadow=m.receiveShadow=true;return m
  }
  function build(index,room){
    const parent=new T.Group(),prop=new T.Group()
    room.add(parent,prop)
    const f=villagers.family(parent,profiles[index],index)
    const get=name=>f.rig.getObjectByName(name)
    const arms=[-1,1].map(s=>{
      const k=s===1?'_L':'_R',a=get('UpperArm'+k),e=get('Forearm'+k),p=get('Hand'+k)
      return {s,a,e,p,len:e.position.length(),fore:p.position.length()}
    })
    const handles=[]
    for(const s of [-1,1]){const o=new T.Object3D();prop.add(o);handles.push(o)}
    if(index===0){
      solid(prop,rod,0xdcd5b7,0,0,0,.181,.044,.181)
      solid(prop,rod,0x405760,0,.021,0,.191,.014,.191)
      solid(prop,ball,0xf2e9d8,0,.033,0,.188,.017,.188)
      for(let j=0;j<7;j++)solid(prop,ball,j%2?0xd37535:0x78904a,.105*sin(j*2.38),.065+.027*sin(j),.096*cos(j*2.38),.054,.043,.054)
      handles.forEach((o,j)=>o.position.set(j?.164:-.164,.014,-.038))
    }else if(index===1){
      solid(prop,rod,0x97663e,0,.91,0,.018,1.23,.018)
      for(let i=-7;i<=7;i++){
        const x=i*.014
        solid(prop,rod,[0x9f7438,0xc39549,0xb4844a][(i+9)%3],x,.194,.018*sin(i*5),.017,.364,.016).rotation.z=x*3.3
      }
      for(const y of [.27,.31,.375])solid(prop,ball,0x684325,0,y,0,.091-(y-.27)*.51,.019,.044)
      handles[0].position.y=1.26;handles[1].position.y=.89
    }else{
      solid(prop,rod,0xb88147,0,0,0,.037,.532,.037).rotation.z=PI/2
      handles.forEach((o,j)=>o.position.set(j?.184:-.184,.032,0))
      solid(room,cube,0xb88656,-2.09,.722,.554,.571,.644*.045,.541)
      solid(room,ball,0xe9d5aa,-2.043,.757,.559,.236,.029,.193)
    }
    room.traverse(o=>o.layers.enable(3))
    return {...f,parent,prop,handles,arms,index,time:0}
  }
  // World coordinates are converted to the unscaled actor's parent frame.
  function reach({s,a,e,p,len,fore},handle,weight=1,grip=null){
    handle.getWorldPosition(toward)
    a.getWorldPosition(from)
    goal.copy(a.parent.getWorldQuaternion(q)).invert()
    toward.sub(from).applyQuaternion(goal).divide(a.parent.getWorldScale(pole))
    const d=Math.max(.093,Math.min(len+fore-.0002,toward.length()))
    const v=(len*len+d*d-fore*fore)/(2*d)
    toward.normalize();pole.set(.48*s,-1,-.36);pole.addScaledVector(toward,-pole.dot(toward)).normalize()
    joint.copy(toward).multiplyScalar(v).addScaledVector(pole,Math.sqrt(Math.max(.00001,len*len-v*v)))
    bend.setFromUnitVectors(axis.copy(e.position).normalize(),original.copy(joint).normalize())
    a.quaternion.slerp(bend,weight)
    toward.multiplyScalar(d).sub(joint).applyQuaternion(q.copy(bend).invert())
    e.quaternion.slerp(bend.setFromUnitVectors(axis.copy(p.position).normalize(),toward.normalize()),weight)
    if(grip){
      toward.copy(grip).applyQuaternion(handle.parent.quaternion).applyQuaternion(e.getWorldQuaternion(q).invert())
      p.quaternion.slerp(bend.setFromUnitVectors(palm,toward.normalize()),weight)
    }else p.rotation.set(-.13,0,s*.16)
  }
  // The feet first stop in front of the stool. The pelvis moves back over
  // its centre while the knees bend, leaving both soles on the same tiles.
  const setback=.31
  function placeSetting(f){
    const {parent,rig}=f,part=name=>rig.getObjectByName(name)
    const stool=new T.Group(),cup=new T.Group(),rice=new T.Group(),sticks=new T.Group()
    stool.name='家人 · 木凳';cup.name='双手茶盏';rice.name='青花饭碗';sticks.name='竹筷'
    parent.add(stool,cup,rice,sticks)
    const porcelain=0xfbf1d9,blue=f.index?0x2e5362:0x385889,wood=0x854b2d
    stool.position.z=-setback;stool.position.y=-.01
    for(const s of [-1,1]){
      for(const d of [-1,1])solid(stool,cube,wood,s*.137,.206,d*.131,.043,.412,.043)
      solid(stool,cube,0x673724,0,.162,s*.131,.283,.037,.029)
      solid(stool,cube,0xa96940,s*.092,.412,0,.182,.047,.35)
    }
    for(const [vessel,r,h,fill] of [[cup,.061,.075,0x9e501c],[rice,.104,.091,0xe8d5a2]]){
      solid(vessel,new T.CylinderGeometry(r,r*.59,h,24),porcelain,0,0,0,1,1,1)
      solid(vessel,rod,blue,0,h*.46,0,r+.001,.007,r+.001)
      solid(vessel,rod,fill,0,h*.505,0,r*.91,.004,r*.91)
      solid(vessel,rod,blue,0,-h*.52,0,r*.57,.009,r*.57)
    }
    for(let k=0;k<9;k++)solid(rice,ball,[0xf3e8bf,0xb2532f,0x749146][k%3],
      .063*sin(k*2.4),.05,.063*cos(k*2.4),.02,.012,.023)
    for(const s of [-1,1])solid(sticks,rod,0x834024,.009*s,.108,0,.0046,.218,.0046).rotation.z=-s*.041
    const bite=solid(sticks,ball,0xc46937,0,-.003,0,.018,.013,.015)
    const hands=[new T.Object3D(),new T.Object3D()]
    parent.add(...hands)
    const legs=['_R','_L'].map(k=>{
      const thigh=part('Thigh'+k),shin=part('Shin'+k),foot=part('Foot'+k)
      const a=shin.position,b=foot.position
      return {thigh,shin,foot,l:hypot(a.y,a.z),m:hypot(b.y,b.z),z:a.z+b.z,
        start:atan2(-a.z,-a.y),end:atan2(-b.z,-b.y)}
    })
    const hips=part('Hips')
    // Only the apron panel bends over the knees. The jacket and the rig's
    // shared skin geometry keep their neutral vertex positions.
    const apron=profiles[f.index].apron&&f.chest.getObjectByName('Personal clothing')?.geometry
    const hem=[]
    if(apron){
      const p=apron.attributes.position
      for(let n=0;n<p.count;n++)if(p.getY(n)<.095)hem.push([n,p.getY(n)-.097,p.getZ(n)-.17])
    }
    function fold(angle){
      if(!apron||angle===fold.last)return
      const c=cos(angle),s=sin(angle),p=apron.attributes.position
      for(const [n,y,z] of hem)p.setXYZ(n,p.getX(n),.097+c*y+s*z,.17-s*y+c*z)
      p.needsUpdate=true;apron.computeVertexNormals()
      fold.last=angle
    }
    for(const group of [stool,cup,rice,sticks]){group.visible=false;group.traverse(o=>o.layers.enable(3))}
    return {stool,cup,rice,sticks,bite,hands,legs,hips,fold}
  }
  function invite(f,id,u,v,rot){
    if(!f.setting)f.setting=placeSetting(f)
    const meal=id==='eat',north=f.index===0
    const [x,y]=meal?(north?[3.04,.765]:[1.105,-.49]):north?[.52,-.71]:id==='tea'?[-.48,-1.34]:[-1.54,-.71]
    const yaw=atan2((meal?2.747:-.43)-x,y-(meal?-.422:.20))
    // The eastern aisle passes between the coal bucket and the tea table.
    // The western route stays south of the player's chair until it is clear.
    const path=[[u,v]]
    if(north&&!meal)path.push([1.405,.472],[1.22,-.61])
    if(!north&&id==='fire')path.push([-1.657,-1.736])
    path.push([x+setback*sin(yaw),y-setback*cos(yaw)])
    f.visit={id,path,yaw,rot,step:0,x:u,y:v,turn:rot,sit:0,clock:north?0:.78,leaving:false}
  }
  function gather(f,dt,time,state,called){
    const {parent,index:i,setting:a,visit:b}=f
    const {path,yaw,id}=b
    const end=path.length-1
    if(id!==called)b.leaving=true
    const back=b.leaving
    let pace=0,heading
    if(back&&b.sit>0){
      b.sit=Math.max(0,b.sit-dt/.98)
      heading=yaw
    }else if(back?b.step>0:b.step<end){
      const next=back?Math.ceil(b.step)-1:Math.floor(b.step)+1
      const [x,y]=path[next],dx=x-b.x,dy=y-b.y,d=hypot(dx,dy)
      heading=atan2(dx,-dy)
      const brake=next===0||next===end?.28+.72*S(d,0,.46):1
      const speed=(i?1.14:1.26)*(.13+.87*S(cos(heading-b.turn),-.63,.94))*brake
      const k=d<.0001?1:Math.min(1,dt*speed/d)
      b.x+=k*dx;b.y+=k*dy;b.step=k===1?next:mix(b.step,next,k)
      pace=d*k/Math.max(.001,dt)
    }else if(back){
      heading=b.rot
      if(Math.abs(wrap(heading-b.turn))<.08){
        f.visit=null
        return false
      }
    }else{
      heading=yaw
      if(Math.abs(wrap(yaw-b.turn))<.25)b.sit=Math.min(1,b.sit+dt/1.13)
      if(b.sit===1){
        // Respond to another bite or sip, with slightly different timing.
        if(state.phase+.18<b.phase)b.cued=true
        b.phase=state.phase
        b.clock=(b.clock+dt)%(id==='eat'?4.75+i*.51:6.56+i*.48)
        if(b.cued&&b.clock>3.12){b.cued=false;b.clock=i?.19:0}
      }
    }
    b.turn+=wrap(heading-b.turn)*(1-Math.exp(-dt*8))
    let u=b.x,v=b.y
    if(!b.sit&&back){
      const dx=u-(state.x-9000),dy=v-(state.y-9000),d=hypot(dx,dy)
      if(d<.67){
        const push=(.67-d)/(d||1)
        if(indoor.free(9000+u+dx*push,9000+v+dy*push,.215)){u+=dx*push;v+=dy*push}
      }
    }
    parent.position.set(u,.01,-v);parent.rotation.y=b.turn
    f.prop.visible=false
    f.pose(time+i,dt,pace,'',0,'',{hour:state.hour,cal:state.cal,busy:true})
    a.stool.visible=b.sit>0
    a.cup.visible=a.rice.visible=a.sticks.visible=false
    if(b.sit>0)seated(f,time,state)
    else a.fold(0)
    return true
  }
  function seated(f,time,state){
    const {parent,rig,index:i,setting:a,visit:b,chest,head}=f
    const {hips,legs,stool,cup,rice,sticks,hands}=a
    const k=S(b.sit,0,.82),grip=S(b.sit,.66,1),meal=b.id==='eat',tea=b.id==='tea'
    const t=time+i*2.1,cycle=b.clock
    const lift=(S(cycle,.78,1.67)-S(cycle,2.29,3.07))*grip
    const scoop=(S(cycle,.2,.64)-S(cycle,.72,1.17))*grip
    const breath=.014*sin(t*2.14)
    stool.position.z=-setback-.21*(1-S(b.sit,0,.46))
    hips.position.y=mix(hips.position.y,.543/rig.scale.y,k)
    hips.position.z=mix(hips.position.z,-setback/rig.scale.z,k)
    for(const leg of legs){
      const {thigh,shin,foot,l,m}=leg
      const forward=-leg.z-setback*k/rig.scale.z,down=hips.position.y+thigh.position.y-.086
      const knee=Math.acos(T.MathUtils.clamp((forward*forward+down*down-l*l-m*m)/(2*l*m),-1,1))
      thigh.rotation.set(atan2(forward,down)-atan2(m*sin(knee),l+m*cos(knee))-leg.start,0,0)
      shin.rotation.set(knee-leg.end+leg.start,0,0)
      foot.rotation.set(-thigh.rotation.x-shin.rotation.x,0,0)
    }
    const lean=meal?.13+.11*scoop:tea?.115-.063*lift:.263+.063*sin(t*1.92)
    chest.rotation.x+=lean*k+.46*sin(k*PI)+breath
    a.fold(k*(1.41+chest.rotation.x))
    const glance=wrap(atan2(state.x-9000-b.x,b.y-(state.y-9000))-b.yaw)
    head.rotation.y+=T.MathUtils.clamp(glance,-.62,.62)*S(sin(t*.85),.08,.89)*k*(1-lift)
    head.rotation.x+=k*(.159+.15*scoop-(tea?.238:.11)*lift+.026*sin(t*2.23))
    for(const arm of f.arms){
      arm.a.rotation.x-=.58*k+.63*sin(PI*k)
      arm.e.rotation.x-=.71*k
    }
    if(!grip)return
    // Work in the unscaled local frame. The lip target follows the actual
    // head, including gaze, breathing and each person's proportions.
    parent.worldToLocal(head.localToWorld(lip.set(.003,.081,.144)))
    function hold(j,x,y,z,dx,dy,dz){
      const handle=hands[j]
      grasp.set(dx,dy,dz).normalize().multiplyScalar(.086)
      handle.position.set(x,y,z).sub(grasp)
      reach(f.arms[j],handle,grip,grasp)
    }
    if(meal){
      rice.visible=sticks.visible=grip>.64
      const h=.871+.048*lift+breath
      rice.position.set(.113,h,.056)
      hold(1,.208,h-.018,.031,-.61,-.28,.73)
      const tip=sticks.position
      tip.set(mix(.059,lip.x,lift),mix(h+.102-.049*scoop,lip.y,lift),mix(.051,lip.z+.006,lift))
      const dir=axis.set(-1,.52-.77*lift,.21+.42*lift).normalize()
      sticks.quaternion.setFromUnitVectors(up,dir)
      a.bite.visible=cycle>.65&&cycle<1.75
      hold(0,tip.x+dir.x*.159,tip.y+dir.y*.159,tip.z+dir.z*.159,.63,-.29,.67)
    }else if(tea){
      cup.visible=grip>.64
      const tilt=.49*lift
      cup.position.set(mix(-.028,lip.x,lift),mix(.887+breath,lip.y-.04*cos(tilt)+.06*sin(tilt),lift),
        mix(.038,lip.z+.06*cos(tilt)+.04*sin(tilt),lift))
      cup.rotation.x=-tilt
      for(let j=0;j<2;j++){
        const side=j?1:-1
        hold(j,cup.position.x+side*.075,cup.position.y-(j?.03:.008),cup.position.z-.007,-side*.72,-.18,.53)
      }
    }else{
      const rub=S(sin(t*1.35),.05,.94)
      for(let j=0;j<2;j++){
        const side=j?1:-1
        hold(j,side*mix(.159,.039,rub),.817+breath+.018*side*sin(t*3.2),
          .282-.209*rub+.048*side*rub*sin(14*t),-side*.22,-.43,.89)
      }
    }
  }
  function tick(dt,time,state){
    const key=indoor.key
    if(key!=='main'&&key!=='kitchen')return
    const called=key==='main'&&state.joinSeat===state.action&&
      ['eat','tea','fire'].includes(state.joinSeat)?state.joinSeat:''
    if(!occupants.has(key))occupants.set(key,(key==='main'?[0,1]:[2]).map(i=>build(i,indoor.room)))
    for(const f of occupants.get(key)){
      const {parent,prop,index:i,head,chest,arms,handles}=f
      parent.visible=prop.visible=!!called||!!f.visit||state.hour>=(i===1?6.5:6)&&state.hour<(i===1?21:22.5)
      if(!parent.visible)continue
      const x=state.x-9000,y=state.y-9000
      const near=hypot(parent.position.x-x,-parent.position.z-y)
      const hold=near<.93||state.action==='nap'&&i===1
      const dt0=hold||called||f.visit?0:dt
      f.time+=dt0
      const t=f.time,seconds=t%16
      let u,v,rot,lean,pace
      if(i===0){
        const a=S(seconds,1.8,4.8)-S(seconds,9.4,12.5)
        u=3.241-.588*a;v=1.51-1.087*a
        rot=PI+(PI+.44)*S(seconds,.47,2.45)-.44*S(seconds,4,5.26)-PI*S(seconds,8.36,10.23)
        pace=hold?0:2*a*(1-a)
        lean=.115+.323*(S(seconds,5,6.5)-S(seconds,7.2,8.44))
      }else if(i===1){
        u=-1.241+.524*sin(t*.57);v=-2.016+.111*cos(t*.81)
        rot=3.16+.31*cos(t*1.5);pace=hold?0:.27*Math.abs(cos(t*.57))
        lean=.21+.056*cos(t*3)
      }else{
        u=-1.397;v=-.555;rot=-PI/2;pace=0;lean=.294+.128*sin(t*3.54)
      }
      // Give the player room without pushing them during an interaction.
      const clearance=.706,dist=hypot(u-x,v-y)
      if(dist<clearance){
        const otherX=u+(u-x)/(dist||1)*(clearance-dist),otherY=v+(v-y)/(dist||1)*(clearance-dist)
        if(indoor.free(9000+otherX,9000+otherY,.215)){u=otherX;v=otherY}
        else if(indoor.free(9000+u+.61,9000+v,.243))u+=.61
        else if(indoor.free(9000+u-.61,9000+v,.243))u-=.61
      }
      if(f.face.morphTargetInfluences)f.face.morphTargetInfluences[0]=Math.max(0,1-Math.abs((time+i)%4.08-.15)/.11)
      if(called&&!f.visit)invite(f,called,u,v,rot)
      if(f.visit&&gather(f,dt,time,state,called))continue
      parent.position.set(u,.01,-v);parent.rotation.y=rot
      f.pose(time+i,dt,pace,'',0,'',{hour:state.hour,cal:state.cal,busy:true})
      chest.rotation.x+=lean
      head.rotation.x+=.19-lean*.23+.04*sin(time*1.7)
      const target=atan2(x-u,v-y)-rot
      head.rotation.y+=hold?Math.max(-.71,Math.min(.71,atan2(sin(target),cos(target)))):.131*sin(time*.8)
      let dx=0,dz=.423,h=1.145
      if(i===0){h=1.133-(lean-.115)*.841;dz=.388+.256*lean}
      if(i===1){dx=.348*sin(1.63*t);dz=.687+.083*cos(3.26*t);h=.024}
      if(i===2){dz=.582+.084*sin(t*3.54);h=.838}
      prop.position.set(u+dx*cos(rot)+dz*sin(rot),h,-v+dz*cos(rot)-dx*sin(rot))
      prop.rotation.set(i===1?-.27:0,rot,i===1?dx*.565:0,'YXZ')
      parent.updateMatrixWorld(true);prop.updateMatrixWorld(true)
      arms.forEach((a,k)=>reach(a,handles[k]))
    }
  }
  return tick
}
