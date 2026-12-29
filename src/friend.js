  // One visitor, with no entry in the NPC list or in the local farm record.
  const villageFriend=(()=>{
    const directions=['北','东北','东','东南','南','西南','西','西北']
    const vehicles={ride:'驾车',raft:'划筏',air:'飞行'}
    const actions=['','harvest','feed','store','sell','rest']
    const round=n=>Math.round(n*100)/100
    const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
    const roomKey=()=>inside()?indoor.key:''
    const screen=new THREE.Vector3()
    let target=null,shown=null,remaining=0,actor=null,tag=null,helloUntil=0

    function sample(){
      const p=self(),travel=outing?.kind||(trip?'ride':'')
      const lift=outing?clamp(p.z-ground(p.x,p.y),0,400):0
      const action=!travel&&actions.includes(job?.type)?job.type:''
      return {x:round(p.x),y:round(p.y),yaw:round(wrap(p.yaw)),room:roomKey(),
        travel,lift:round(lift),action,phase:action?round(clamp(actionT,0,1)):0}
    }
    function receive(packet){
      if(!packet||typeof packet!=='object'||Array.isArray(packet))return false
      const {x,y,yaw,room,travel,lift,action,phase}=packet
      if(![x,y,yaw,lift,phase].every(Number.isFinite)||Math.abs(yaw)>Math.PI||
        phase<0||phase>1||lift<0||lift>400||!actions.includes(action))return false
      if(typeof room!=='string'||typeof travel!=='string'||(travel&&!Object.hasOwn(vehicles,travel))||
        (travel&&(room||action))||(!['air','raft'].includes(travel)&&lift!==0))return false
      // The eight interiors share a coordinate origin outside the valley.
      if(room){
        if(!Object.hasOwn(roomLabels,room)||Math.abs(x-9000)>5||Math.abs(y-9000)>3)return false
      }else if(Math.max(Math.abs(x),Math.abs(y))>land.limit)return false
      target={x,y,yaw,room,travel,lift,action,phase}
      if(!shown||shown.room!==room||shown.travel!==travel||
          Math.hypot(shown.x-x,shown.y-y)>(travel?32:4)){
        shown={...target};remaining=0
      }else{
        if(shown.action!==action||phase<shown.phase)shown.phase=phase
        shown.action=action;remaining=.15
      }
      return true
    }
    const doorway=key=>roomDoors.find(q=>q.roomKey===key)||farm.actions.find(q=>q.id==='inside')
    function locate(){
      if(!target)return '等待好友位置'
      // Between scenes give the bearing to/from the actual courtyard door.
      const here=roomKey(),apart=target.room!==here
      const from=apart&&here?doorway(here):self()
      const to=apart&&target.room?doorway(target.room):target
      const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy)
      const dir=directions[(8+Math.round(Math.atan2(dx,dy)*4/Math.PI))%8]
      const where=d<1?'就在附近':dir+'方 '+meters(d)
      if(apart&&target.room){
        const path=d<1?'门口就在附近':(here?'出门后':'')+'向'+dir+' '+meters(d)+' 到门口'
        return '在'+roomLabels[target.room]+' · '+path
      }
      const location=apart?(d<1?'就在门外':'屋外 · 从门口向'+dir+' '+meters(d)):where
      return (target.travel?vehicles[target.travel]+'中 · ':'')+location
    }
    function createActor(){
      const group=new THREE.Group()
      group.name='Visiting farmer'
      const farmer=villagers.family(group,{
        age:29,build:1,h:1,coat:0x23675e,arms:0x337d70,pants:0x363f4b,
        hair:0x302620,cap:0xe4a349,vest:0x19574f
      },7)
      const shade=contact.clone()
      shade.visible=true;shade.rotation.set(-Math.PI/2,0,0)
      shade.position.set(0,.005,0);shade.scale.set(1,1,1)
      group.add(shade);group.traverse(o=>o.layers.enable(3));scene.add(group)
      return {...farmer,group}
    }
    function marker(x,y,h,hello){
      if(!tag){
        tag=document.createElement('div')
        tag.style.cssText='position:absolute;left:0;top:0;padding:3px 11px;border-radius:14px;border:1px solid #ffdf98;background:#16483ff2;color:#fff6dc;font-size:13px;font-weight:600;white-space:nowrap;box-shadow:0 2px 8px #10282355;pointer-events:none'
        const tip=document.createElement('i')
        tip.style.cssText='position:absolute;top:100%;left:50%;transform:translateX(-50%);border:5px solid transparent;border-top:6px solid #ffdf98'
        tag.append(document.createTextNode('好友'),tip)
        $('#overlay').prepend(tag)
      }
      camera.updateMatrixWorld()
      screen.set(x,h,-y).project(camera)
      tag.hidden=screen.z>1||screen.z< -1||Math.abs(screen.x)>1||Math.abs(screen.y)>1
      if(tag.hidden)return
      const room=mode==='map'&&shown.room
      const text=hello?'好友 · 你好呀！':room?'好友 · '+roomLabels[room].split(' · ')[0]:
        shown.travel?'好友 · '+vehicles[shown.travel]:'好友'
      if(tag.firstChild.data!==text)tag.firstChild.data=text
      const left=(screen.x+1)*innerWidth/2,top=(1-screen.y)*innerHeight/2
      const bounce=hello?3*Math.sin((helloUntil-elapsed)*9):0
      tag.style.transform='translate3d('+Math.round(left)+'px,'+Math.round(top-8+bounce)+'px,0) translate(-50%,-100%)'
    }
    function hide(){
      if(actor)actor.group.visible=false
      if(tag)tag.hidden=true
    }
    function tick(dt){
      if(!shown)return
      const p=shown,f=remaining>0?Math.min(dt/remaining,1):1
      const dx=(target.x-p.x)*f,dy=(target.y-p.y)*f
      remaining=Math.max(0,remaining-dt)
      p.x+=dx;p.y+=dy;p.yaw+=wrap(target.yaw-p.yaw)*f
      p.lift+=(target.lift-p.lift)*f;p.phase+=(target.phase-p.phase)*f
      if(p.room!==roomKey()){
        hide()
        if(mode==='map'&&p.room&&!inside()){
          const door=doorway(p.room)
          marker(door.x,door.y,ground(door.x,door.y)+1.7,false)
        }
        return
      }
      const local=self(),range=Math.hypot(local.x-p.x,local.y-p.y)
      if(range>105&&mode!=='map')return hide()
      let x=p.x,y=p.y
      // Both players may start on the very same doorstep. Offset only the
      // presentation, never either player's navigation or saved coordinates.
      if(range<.65&&!p.travel&&!trip&&!outing){
        const a=range>.05?Math.atan2(y-local.y,x-local.x):0
        for(const turn of [0,Math.PI,Math.PI/2,-Math.PI/2]){
          const u=local.x+.65*Math.cos(a+turn),v=local.y+.65*Math.sin(a+turn)
          if(ok(u,v)){x=u;y=v;break}
        }
      }
      const z=ground(x,y)+.008,hello=elapsed<helloUntil
      marker(x,y,z+p.lift+(p.travel?1.2:1.88),hello)
      if(p.travel||range>56||mode==='map'){
        if(actor)actor.group.visible=false
        return
      }
      actor??=createActor()
      const {group,pose,face,arm,elbow,hand,head}=actor
      group.visible=true;group.position.set(x,z,-y);group.rotation.y=p.yaw
      const speed=Math.hypot(dx,dy)/Math.max(.001,dt)
      const grade=speed>.1&&!p.room?clamp((ground(x+.4*Math.sin(p.yaw),y-.4*Math.cos(p.yaw))-z+.008)*2.5,-.32,.42):0
      pose(elapsed,dt,speed,p.action,p.phase,'',{grade,inside:!!p.room,w,cal,hour:g.time,busy:hello})
      if(hello){
        const t=2.4-(helloUntil-elapsed),swing=Math.sin(t*8.7)
        const k=THREE.MathUtils.smoothstep(t,0,.4)*(1-THREE.MathUtils.smoothstep(t,1.91,2.4))
        arm.rotation.z+=(-1.23-arm.rotation.z)*k
        arm.rotation.x+=(-.24-arm.rotation.x)*k
        elbow.rotation.z+=(-1.72+.31*swing-elbow.rotation.z)*k
        elbow.rotation.x+=(-.32-elbow.rotation.x)*k
        hand.rotation.z+=.27*swing*k;head.rotation.z+=.08*k
      }
      if(face.morphTargetInfluences){
        face.morphTargetInfluences[0]=Math.max(0,1-Math.abs(elapsed%3.87-.51)/.11)
        face.morphTargetInfluences[1]=hello?.65:.15+.08*Math.cos(elapsed*1.36)
      }
    }
    function clear(){
      hide();shown=target=null;remaining=helloUntil=0
    }
    return {sample,receive,locate,tick,clear,wave(){helloUntil=elapsed+2.4}}
  })()
