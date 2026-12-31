  // One persistent walk/ride preference, with temporary framing for map,
  // wardrobe and weather previews. Walking keeps the normal azimuth and controls.
  const viewKey=$('#viewMode'),eyeMarker=$('#eyeMarker')
  const eyeHead=root.getObjectByName('Head'),eyePoint=new vec(),eyeAnchor=new vec()
  let eyeZoom=1,eyeChosen=false,eyeArea='',eyeJob='',eyeFov=76,eyeHeight=0,eyeStamp='',flightDeck=null
  try{eyeChosen=localStorage.getItem('seasons.eyes')==='yes'}catch{}
  function firstPersonOn(){
    return eyeChosen&&!testSky&&!chatting&&!harvest.active&&job?.id!=='style'&&
      (mode==='play'&&camStyle!==6&&camStyle!==7||mode==='air'||mode==='raft')
  }
  function storeEyes(value){
    eyeChosen=value
    try{localStorage.setItem('seasons.eyes',value?'yes':'no')}catch{}
    eyeStamp='';forceFrame=true
  }
  function switchEyes(){
    if(paused||chatting||testSky||mode==='map'||job?.id==='style'||doorBusy())return
    if(trip){toggleCabin();return}
    const enable=!firstPersonOn()
    storeEyes(enable);eyeArea='';eyeJob='';eyeHeight=0
    const a=az,p=pitch
    if(outing){
      const s=outing
      if(enable){s.chase={az,pitch,distance};az=0;pitch=s.kind==='air'?.19:s.resting?.34:.115}
      else if(s.chase)({az,pitch,distance}=s.chase)
      else{az=.42;pitch=.24;distance=s.kind==='air'?15:5.65}
    }else{
      if(!rowSession){setCam(1);az=a;pitch=enable?clamp(p*.35,-.28,.26):clamp(p,.155,.51)}
      if(!enable&&job&&inside()&&roomView(job.id)){
        const [,,,x,y,z]=roomView(job.id)
        distance=Math.hypot(x,y,z);az=Math.atan2(x,-y);pitch=Math.asin(z/distance)
      }
      camFollow(.016,true)
    }
    sounds.pulse('light');eyeHUD()
  }
  viewKey.onclick=switchEyes
  function eyeHUD(){
    const hide=mode==='map'||mode==='ride'||!!chatting||!!testSky||job?.id==='style'||doorBusy()||harvest.active
    const active=firstPersonOn()
    const next=hide+'|'+active+'|'+!!job+'|'+!!outing+'|'+!!rowSession
    if(next===eyeStamp)return
    eyeStamp=next;viewKey.hidden=hide
    viewKey.setAttribute('aria-pressed',String(active))
    const label=active?'第三人称':'第一人称'
    viewKey.querySelector('span').textContent=label
    viewKey.setAttribute('aria-label','切换到'+label)
    eyeMarker.hidden=hide||!active||!!job||!!outing||!!rowSession
  }
  function aimEyes(x,z,y,heading,dip,roll=0,fov=76){
    fov=clamp(fov*eyeZoom,42,93)
    camera.position.set(x,z,y)
    camera.rotation.set(-dip,heading,roll,'YXZ')
    if(camera.near!==.034||camera.fov!==fov){
      camera.near=.034;camera.fov=fov;camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    pin.hidden=true
  }
  function walkEyes(dt,instant){
    const area=g.area==='room'?'room'+g.roomKey:'land'
    const change=eyeArea!==area
    if(change&&eyeArea!=='') {az=g.yaw+Math.PI;pitch=inside()?.105:.078}
    else if(change&&camStyle===0&&inside()){az=g.yaw+Math.PI;pitch=.1}
    if(camStyle!==1){
      const h=az,v=pitch
      setCam(1);az=h;pitch=clamp(v,-1.33,1.34)
    }
    eyeArea=area
    const id=job?.id||''
    if(id!==eyeJob){
      if(id){
        az=g.yaw+Math.PI
        pitch=({sit:.06,tea:.42,fire:.58,eat:.45,nap:.23,pet:.52,cook:.36,wood:.46,warm:.43,lie:-.6})[id]??.17
      }else pitch=inside()?.14:.08
      eyeJob=id
    }
    const floor=ground(g.x,g.y)
    const still=!!job||!!rowSession
    const fast=!still&&!jumpBusy()&&boosted()&&moveSpeed>2.2
    const blend=instant||change||!eyeHeight?1:1-Math.exp(-dt*17)
    const bob=still||jumpBusy()||moveSpeed<.18||matchMedia('(prefers-reduced-motion: reduce)').matches?0:
      .013*Math.min(1,moveSpeed*.5)*Math.sin(elapsed*(fast?17:11.2))
    const x=g.x,y=-g.y
    eyePoint.set(x,floor+1.635+jumpRise()+bob,y)
    if(job){
      // Track the actual head when kneeling, sitting down or lying back.
      eyeHead.getWorldPosition(eyeAnchor)
      if(eyeAnchor.distanceToSquared(root.position)<6.2){
        eyePoint.set(eyeAnchor.x,Math.max(floor+.29,eyeAnchor.y+.093),eyeAnchor.z)
      }
    }
    if(rowSession&&rowAim&&!drag){
      const dx=rowAim.x-x,dy=rowAim.y+y,gap=Math.hypot(dx,dy)
      const target=Math.atan2(-dx,dy)
      if(gap>.18)az+=Math.atan2(Math.sin(target-az),Math.cos(target-az))*blend
      pitch+=(Math.atan2(rowAim.crop==='corn'?.63:1.5,Math.max(.29,gap))-pitch)*blend
    }
    const slide=job?.id==='nap'||job?.id==='lie'?.015:job?.seat?.086:.045
    eyePoint.x-=Math.sin(az)*slide;eyePoint.z-=Math.cos(az)*slide
    if(inside()){
      const big=indoor.key==='main',w=big?4.65:2.49,d=big?2.7:1.83
      eyePoint.x=clamp(eyePoint.x,9000-w,9000+w)
      eyePoint.z=clamp(eyePoint.z,-9000-d,-9000+d)
    }
    eyeHeight+= (eyePoint.y-eyeHeight)*(jumpBusy()?1:blend)
    eyeFov+=((inside()?80:fast?80:75)-eyeFov)*blend
    aimEyes(eyePoint.x,eyeHeight,eyePoint.z,az,pitch,0,Math.round(eyeFov*10)/10)
    wall.visible=get('SideWall').visible=true
    updateCrops(g.fields,g.day,false)
  }
  function eyesDuringTrip(s,air){
    if(flightDeck)flightDeck.group.visible=false
    if(air)craft.chopper.visible=!firstPersonOn()
    if(!firstPersonOn())return
    eyeArea='craft'
    if(air){
      flightDeck??=buildFlightDeck()
      flightDeck.tick(s)
      eyePoint.set(0,2.04,-2.08).applyQuaternion(craft.chopper.quaternion).add(craft.chopper.position)
      aimEyes(eyePoint.x,eyePoint.y,eyePoint.z,s.yaw+az,pitch,craft.chopper.rotation.z*.52,80)
    }else{
      eyeHead.getWorldPosition(eyePoint)
      const angle=s.yaw+az
      aimEyes(eyePoint.x-.064*Math.sin(angle),eyePoint.y+.093,eyePoint.z-.064*Math.cos(angle),angle,pitch,craft.boat.rotation.z*.55,78)
    }
  }
  function buildFlightDeck(){
    // Local cockpit, windscreen frames and moving flight instruments. The
    // opaque exterior shell is only drawn by the chase camera.
    const group=new THREE.Group(),frame=new THREE.MeshStandardMaterial({color:0x263337,roughness:.8}),trim=new THREE.MeshStandardMaterial({color:0x677876,roughness:.46})
    const cube=new THREE.BoxGeometry()
    function box(x,y,z,w,h,d,m,a=0){
      const o=new THREE.Mesh(cube,m)
      o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.z=a
      group.add(o);return o
    }
    const panel=document.createElement('canvas');panel.width=768;panel.height=166
    const ctx=panel.getContext('2d'),map=new THREE.CanvasTexture(panel)
    map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=THREE.LinearFilter
    const display=new THREE.Mesh(new THREE.PlaneGeometry(1.52,.33),new THREE.MeshBasicMaterial({map,toneMapped:false}))
    display.position.set(0,-.598,-.902);display.rotation.x=-.24;group.add(display)
    box(0,-.694,-1.07,1.71,.6,.25,frame)
    box(0,-.389,-1.024,1.74,.041,.32,trim)
    for(const sign of [-1,1]){
      box(sign*.923,-.56,0,.14,.5,2.62,frame)
      box(sign*.89,.19,-.94,.055,1.45,.075,frame,sign*-.23)
      box(sign*.99,.18,.075,.09,1.58,.11,trim)
      box(sign*.724,-.406,-.924,.09,.037,.06,frame)
    }
    box(0,.71,-.83,1.74,.068,.086,frame)
    box(0,.79,0,2.05,.081,1.97,frame)
    scene.add(group);let last=-10
    return {group,tick(s){
      group.visible=true;group.quaternion.copy(craft.chopper.quaternion)
      group.position.set(0,2.04,-2.08).applyQuaternion(group.quaternion).add(craft.chopper.position)
      if(elapsed-last<.105)return
      last=elapsed
      ctx.fillStyle='#0c171b';ctx.fillRect(0,0,768,166)
      ctx.lineWidth=2;ctx.strokeStyle='#707e77';ctx.textAlign='center'
      for(const [x,title,value] of [[100,'KM/H',Math.round(Math.abs(s.speed)*3.6)],[270,'AGL M',Math.round(s.z-ground(s.x,s.y))],[500,'HDG',(Math.round(-s.yaw*180/Math.PI)%360+360)%360],[672,'V/S',s.vs.toFixed(1)]]){
        ctx.strokeRect(x-76,12,152,142)
        ctx.font='21px monospace';ctx.fillStyle='#75ad97';ctx.fillText(title,x,48)
        ctx.font='bold 42px monospace';ctx.fillStyle='#c1f5c8';ctx.fillText(value,x,103)
        for(let j=0;j<9;j++)ctx.fillRect(x-56+j*14,133,2,6)
      }
      map.needsUpdate=true
    }}
  }
