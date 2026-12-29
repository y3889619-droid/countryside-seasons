// Family members have independent rigs and chore cycles. The working hand
// follows the prop with a two-bone shoulder and elbow solve in house space.
function householdLife(T,villagers,indoor){
  const {sin,cos,PI,atan2,hypot}=Math,S=T.MathUtils.smoothstep
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const occupants=new Map(),axis=V(),joint=V(),from=V(),original=V(),toward=V(),pole=V()
  const q=new T.Quaternion(),goal=new T.Quaternion()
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
  function reach({s,a,e,p,len,fore},handle){
    handle.getWorldPosition(toward)
    a.getWorldPosition(from)
    goal.copy(a.parent.getWorldQuaternion(q)).invert()
    toward.sub(from).applyQuaternion(goal).divide(a.parent.getWorldScale(pole))
    const d=Math.max(.093,Math.min(len+fore-.0002,toward.length()))
    const v=(len*len+d*d-fore*fore)/(2*d)
    toward.normalize();pole.set(.48*s,-1,-.36);pole.addScaledVector(toward,-pole.dot(toward)).normalize()
    joint.copy(toward).multiplyScalar(v).addScaledVector(pole,Math.sqrt(Math.max(.00001,len*len-v*v)))
    a.quaternion.setFromUnitVectors(axis.copy(e.position).normalize(),original.copy(joint).normalize())
    toward.multiplyScalar(d).sub(joint).applyQuaternion(q.copy(a.quaternion).invert())
    e.quaternion.setFromUnitVectors(axis.copy(p.position).normalize(),toward.normalize())
    p.rotation.set(-.13,0,s*.16)
  }
  function tick(dt,time,state){
    const key=indoor.key
    if(key!=='main'&&key!=='kitchen')return
    if(!occupants.has(key))occupants.set(key,(key==='main'?[0,1]:[2]).map(i=>build(i,indoor.room)))
    for(const f of occupants.get(key)){
      const {parent,prop,index:i,head,chest,arms,handles}=f
      parent.visible=prop.visible=state.hour>=(i===1?6.5:6)&&state.hour<(i===1?21:22.5)
      if(!parent.visible)continue
      const x=state.x-9000,y=state.y-9000
      const near=hypot(parent.position.x-x,-parent.position.z-y)
      const hold=near<.93||state.action==='nap'&&i===1
      const dt0=hold?0:dt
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
      parent.position.set(u,.01,-v);parent.rotation.y=rot
      f.pose(time+i,dt,pace,'',0,'',{hour:state.hour,cal:state.cal,busy:true})
      chest.rotation.x+=lean
      head.rotation.x+=.19-lean*.23+.04*sin(time*1.7)
      const target=atan2(x-u,v-y)-rot
      head.rotation.y+=hold?Math.max(-.71,Math.min(.71,atan2(sin(target),cos(target)))):.131*sin(time*.8)
      if(f.face.morphTargetInfluences)f.face.morphTargetInfluences[0]=Math.max(0,1-Math.abs((time+i)%4.08-.15)/.11)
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
