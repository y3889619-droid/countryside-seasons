  // Adapt only after sustained slow frames. Avoid resizing while a finger owns a gesture.
  // WebKit can drop the composited WebGL layer on a mid-frame buffer resize
  // even with a live context. Keep its buffer stable until the viewport changes.
  const stableBuffer=/AppleWebKit/.test(navigator.userAgent)&&(!/Chrome|Chromium|Edg\//.test(navigator.userAgent)||/iP(hone|ad|od)/.test(navigator.userAgent))
  let webkitSized=false
  let renderTier=0,sampleTime=0,sampleN=0,fastSamples=0
  if(!['auto','smooth','detail'].includes(g.quality))g.quality='auto'
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    const touch=matchMedia('(pointer:coarse)').matches
    const cap=stableBuffer&&touch?(safeStart?320000:583000):touch?880000:1550000
    const native=Math.min(window.devicePixelRatio||1,touch?1.33:1.27,Math.sqrt(cap/(innerWidth*innerHeight)))
    if(stableBuffer){
      // Size once for landscape play. Only the CSS box and camera aspect change on rotation.
      if(!webkitSized){
        const a=touch?Math.max(innerWidth,innerHeight):innerWidth,b=touch?Math.min(innerWidth,innerHeight):innerHeight
        renderer.setPixelRatio(native);renderer.setSize(a,b,false)
        renderer.domElement.style.width=renderer.domElement.style.height='100%'
        webkitSized=true
      }
    }else{
      renderer.setPixelRatio(native*[1,.88,.77][renderTier]);renderer.setSize(innerWidth,innerHeight)
    }
    forceFrame=true
  }
  function setQuality(tier=0){
    sampleTime=sampleN=fastSamples=0
    renderTier=g.quality==='auto'?tier:g.quality==='smooth'?2:0
    if(!stableBuffer)resize()
    forceFrame=true
  }
  function checkPerformance(dt){
    if(g.quality!=='auto'||frameNo<20||dt<=0||dt>1||mode==='map'||job?.id==='style')return
    sampleTime+=dt;sampleN++
    if(sampleN<26||sampleTime<1.4||drag||rowDrag||stickId!=null)return
    const fps=sampleN/sampleTime
    sampleTime=sampleN=0
    fastSamples=fps>47?fastSamples+1:0
    if(fps<26&&renderTier<2)setQuality(fps<19?2:renderTier+1)
    else if(fastSamples>=3&&renderTier>0)setQuality(renderTier-1)
  }
  addEventListener('resize',resize);setQuality(matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<=6?2:1);if(stableBuffer)resize()

  const pointer=new THREE.Vector2(),ray=new THREE.Raycaster(),floor=new THREE.Plane(new vec(0,1,0),0)
  let drag=null,pinch=null
  const fingers=new Map()
  const surface=renderer.domElement
  // A short tap only restores the controls. Dragging still moves the camera.
  function clearFrame(value){
    if(value&&(paused||chatting||document.querySelector('dialog[open]')))return
    body.classList.toggle('clearFrame',value)
    if(value){
      $('#hideHUD').blur()
      releaseTouch()
    }
    forceFrame=true
  }
  $('#hideHUD').onclick=()=>clearFrame(true)
  const hudWatch=new MutationObserver(()=>{
    if(body.classList.contains('clearFrame')&&(body.hasAttribute('data-talking')||document.querySelector('dialog[open]')))clearFrame(false)
  })
  hudWatch.observe(body,{attributes:true,subtree:true,attributeFilter:['open','data-talking']})
  function hitGround(e){
    pointer.set(e.clientX/innerWidth*2-1,1-2*e.clientY/innerHeight)
    ray.setFromCamera(pointer,camera)
    const v=ray.ray.origin,r=ray.ray.direction
    const gap=d=>v.y+r.y*d-ground(v.x+r.x*d,-v.z-r.z*d)
    let low=0
    for(let high=.07;high<17000;high=high*1.035+.12){
      if(gap(high)<=0){
        for(let i=0;i<17;i++){const mid=(low+high)*.5;if(gap(mid)>0)low=mid;else high=mid}
        const x=v.x+r.x*high,y=-v.z-r.z*high
        if(inside())return Math.abs(x-9000)<4.85&&Math.abs(y-9000)<2.91?{x,y}:null
        if(Math.max(Math.abs(x),Math.abs(y))>land.limit)return null
        return {x,y}
      }
      low=high
    }
    return null
  }
  // Casting to the floor misses a raised bed or a table by over a metre.
  function tapFurniture(e){
    pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
    ray.setFromCamera(pointer,camera)
    const r=ray.ray.direction,v=ray.ray.origin
    if(r.y>=-.025)return ''
    const plane=h=>{
      const d=(h-v.y)/r.y
      return [v.x+d*r.x-9000,-v.z-d*r.z-9000]
    }
    const b=indoor.bed
    if(b){
      const [x,y]=plane(b.h),dx=x-b.x,dy=y-b.y,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
      const u=c*dx+s*dy,z=c*dy-s*dx
      if(Math.abs(u)<b.width*.5&&z>.58&&z<2.75)return 'nap'
    }
    if(indoor.key!=='main')return ''
    const [x,y]=plane(.685)
    if(x>=-4.8&&x<=-1.91&&y>.53&&y<2.8)return x< -3.2?'warm':'nap'
    const [a,d]=plane(.61)
    if(a>=1.85&&a<=3.62&&d>-.92&&d<.06)return 'eat'
    const [u,z]=plane(.49)
    if(u>=1.81&&u<=3.74&&z>=-2.75&&z< -1.94)return 'sit'
    const [j,k]=plane(1.06)
    if(Math.hypot(j+.42,k-.17)<.31)return 'tea'
    const [m,n]=plane(.42)
    if(Math.abs(m+.43)<.39&&Math.abs(n-.06)<.39)return 'fire'
    return ''
  }
  surface.onpointerdown=e=>{
    if(chatting||e.button!==0||paused||doorBusy())return
    if(mode!=='map'&&!trip&&e.pointerType==='touch'){
      fingers.set(e.pointerId,e);surface.setPointerCapture(e.pointerId)
      if(fingers.size>1){const [a,b]=fingers.values();pinch={span:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),distance,field:eyeZoom};drag=null;return}
    }
    if(drag)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:trip?rideLook:az,p:trip?ridePitch:pitch}
    if(mode!=='map')surface.setPointerCapture(e.pointerId)
  }
  surface.onpointermove=e=>{
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,e)
    if(pinch&&fingers.size>1){const [a,b]=fingers.values();if(firstPersonOn()){eyeZoom=clamp(pinch.field*pinch.span/Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),.63,1.12);return}distance=clamp(pinch.distance*pinch.span/Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),.88,camStyle===5?124:36);return}
    if(!drag||drag.id!==e.pointerId)return
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true
    if(mode==='map')return
    if(trip){
      rideLook=drag.t-(e.clientX-drag.x)*.006*handPrefs.look/100
      ridePitch=clamp(drag.p+(e.clientY-drag.y)*.004*handPrefs.look/100,-.24,.5);return
    }
    az=drag.t-(e.clientX-drag.x)*.007*handPrefs.look/100
    pitch=clamp(drag.p+(e.clientY-drag.y)*.006*handPrefs.look/100,firstPersonOn()?-1.41:inside()?-.035:camStyle===6?-1.55:-.98,1.37)
  }
  function endFinger(e){fingers.delete(e.pointerId);if(fingers.size<2)pinch=null}
  surface.onpointercancel=surface.onlostpointercapture=e=>{endFinger(e);if(drag?.id===e.pointerId)drag=null}
  surface.onpointerup=e=>{
    endFinger(e);if(drag?.id!==e.pointerId)return
    const p=drag;drag=null
    if(p?.moved||outing)return
    if(p&&body.classList.contains('clearFrame')&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=6){clearFrame(false);return}
    if(!p||chatting||testSky&&mode!=='map'||mode==='ride'||Math.hypot(e.clientX-p.x,e.clientY-p.y)>6)return
    if(job||jumpBusy())return
    if(rowSession&&aimUnderPointer(e))return
    if(inside()&&petHouseHit(e))return
    if(inside()&&indoor.catTarget&&catHit(e))return requestOp('pet')
    if(inside()){
      const id=tapFurniture(e)
      if(id)return requestOp(id)
    }
    if(camStyle===6&&mode==='play')return
    const q=hitGround(e)
    if(!q)return
    if(mode==='map')return navigate(q,'目标地点')
    if(transit.fleet.nearest(q.x,q.y,2.18)&&transit.fleet.nearest(g.x,g.y,4))return getIn()
    const loc=avail().find(a=>Math.hypot(q.x-a.px,q.y-a.py)<1.05)
    if(loc)choose(loc)
    else if(d2(q,g)>160)navigate(q,'目标地点')
    else follow(q,false)
  }
  surface.addEventListener('wheel',e=>{if(firstPersonOn()){e.preventDefault();eyeZoom=clamp(eyeZoom*Math.exp(e.deltaY*.00087),.63,1.12)}else if(mode==='play'){e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.001),camStyle===6?1.7:.88,camStyle===5?124:camStyle===6?98:36)}},{passive:false})
  const stick=$('#stick')
  let stickId
  function stickmove(e){
    if(e.pointerId!==stickId)return
    const a=stick.getBoundingClientRect(),x=e.clientX-(a.left+a.width/2),z=e.clientY-(a.top+a.height/2)
    const n=Math.max(1,Math.hypot(x,z)/(a.width*.32))
    stickX=x/n/(a.width*.32);stickZ=z/n/(a.width*.32)
    stick.firstElementChild.style.transform='translate('+stickX*a.width*.3+'px,'+stickZ*a.width*.3+'px)'
  }
  stick.onpointerdown=e=>{if(stickId!=null||e.button!==0||paused)return;e.preventDefault();stick.classList.add('held');stickId=e.pointerId;stick.setPointerCapture(stickId);stickmove(e)}
  stick.onpointermove=stickmove
  stick.onpointerup=stick.onlostpointercapture=stick.onpointercancel=e=>{if(e&&e.pointerId!==stickId)return;stick.classList.remove('held');stickId=null;stickX=stickZ=0;stick.firstElementChild.style.transform='none'}
  addEventListener('keydown',e=>{
    if((job?.type==='personal'||doorBusy())&&e.key.toLowerCase()==='t'&&!skyMenu.open)return
    if(e.key.toLowerCase()==='t'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&(!paused||skyMenu.open)){toggleSkyMenu();return}
    if(paused||e.metaKey||e.ctrlKey||e.altKey)return
    let k=e.key.toLowerCase()
    if(doorBusy()){if(['a','s','w','d','arrowleft','arrowright','arrowup','arrowdown'].includes(k))keys.add(k);return}
    if(k==='p'&&!chatting){if(!e.repeat)clearFrame(!body.classList.contains('clearFrame'));return}
    if(body.classList.contains('clearFrame')&&['escape','e','j','t','f','h','m','v','g'].includes(k)){
      clearFrame(false)
      if(k==='escape')return
    }
    if(k.startsWith('arrow')||k===' ')e.preventDefault()
    if(chatting){if(['escape','e'].includes(k))closeChat();return}
    if(testSky&&mode!=='map'){if(k==='escape')endPreview();return}
    if(e.repeat)return;keys.add(k)

    if(k==='c'&&mode!=='map')return switchEyes()
    if(outing){
      if(outing.kind==='raft'&&(k==='e'||k==='escape'&&outing.resting))togglePicnic()
      else if(k==='v'||k==='escape')endOuting()
      return
    }
    if(job?.seat){
      if(k==='e'||k==='escape')leaveSeat()
      else if(k===' ')seatAction()
      return
    }
    if(catPlaying()){if(k==='e'){if(catEnd==='sleeping')wakeCat(false);else if(job.id==='pet')patCat()}if(k==='escape')endCat(false);return}
    if(job?.type==='personal')return poseKey(k)
    if(k===' '&&jumpAllowed())return jumpAction()
    if(jumpBusy()){if(k==='escape'&&jumpLabel()==='下树')jumpAction();return}
    if(['i','z','l','x'].includes(k)&&!job&&mode==='play')return takePose(({i:'style',z:'squat',l:'lie',x:'groundSit'})[k])
    if(rowSession&&k==='escape'){stopRows();return}
    if(k==='b')return openGarage()
    if(k==='h'){door();return}
    if(k==='v'&&mode!=='map'){if(trip)askExit();else getIn();return}
    if(mode==='ride'){
      if(['a','d','arrowleft','arrowright'].includes(k)&&!manualMode())takeOver()
      if(k===' '&&!manualMode())$('#brake').click()

      if(k==='e')askExit()
      if(k==='m')toggle()
      return
    }
    if(k==='q'&&mode==='play'&&!rowSession){showNearby();return}
    if(k==='e')nearbyKey()
    if(k==='g'){realSky();return}

    if(k==='f')openPanel('ops')
    if(k==='m')toggle()

    if(k==='escape'){if(mode==='play'&&camStyle===7)return $('#fieldBack').click();if(mode==='map'&&!mapClimate.hidden)showMapSky(false);else if(mode==='map')toggle();else{cancel();setCam(0);sync()}}
  })
  addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
  addEventListener('blur',()=>{release();if(trip)stopped=true;save()});addEventListener('pagehide',save)
  const key=(a,b)=>+(keys.has(a)||keys.has(b))
