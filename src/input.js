  function resize(){const a=innerWidth/innerHeight;camera.aspect=a;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.27,Math.sqrt(1550000/(innerWidth*innerHeight))));renderer.setSize(innerWidth,innerHeight)}
  addEventListener('resize',resize);resize()

  const pointer=new THREE.Vector2(),ray=new THREE.Raycaster(),floor=new THREE.Plane(new vec(0,1,0),0)
  let drag=null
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
  surface.onpointerdown=e=>{
    if(chatting||e.button!==0||!e.isPrimary){drag=null;return}
    drag={x:e.clientX,y:e.clientY,t:trip?rideLook:az,p:trip?ridePitch:pitch}
    if(mode!=='map')surface.setPointerCapture(e.pointerId)
  }
  surface.onpointermove=e=>{
    if(!drag)return
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true
    if(mode==='map')return
    if(trip){
      rideLook=drag.t-(e.clientX-drag.x)*.006
      ridePitch=clamp(drag.p+(e.clientY-drag.y)*.004,-.24,.5);return
    }
    az=drag.t-(e.clientX-drag.x)*.007
    pitch=clamp(drag.p+(e.clientY-drag.y)*.006,inside()?-.035:camStyle===6?-1.55:-.98,1.37)
  }
  surface.onpointercancel=()=>drag=null
  surface.onpointerup=e=>{
    const p=drag;drag=null
    if(p?.moved)return
    if(p&&body.classList.contains('clearFrame')&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=6){clearFrame(false);return}
    if(!p||chatting||testSky&&mode!=='map'||mode==='ride'||Math.hypot(e.clientX-p.x,e.clientY-p.y)>6)return
    if(camStyle===6&&mode==='play')return
    const q=hitGround(e)
    if(!q)return
    if(mode==='map')return navigate(q,'目标地点')
    if(d2(q,transit.position())<1.7)return getIn()
    const loc=avail().find(a=>Math.hypot(q.x-a.px,q.y-a.py)<1.05)
    if(loc)choose(loc)
    else if(d2(q,g)>160)navigate(q,'目标地点')
    else follow(q,false)
  }
  surface.addEventListener('wheel',e=>{if(mode==='play'){e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.001),camStyle===6?1.7:.88,camStyle===5?124:camStyle===6?98:36)}},{passive:false})
  const stick=$('#stick')
  let stickId
  function stickmove(e){
    if(e.pointerId!==stickId)return
    const a=stick.getBoundingClientRect(),x=e.clientX-(a.left+a.width/2),z=e.clientY-(a.top+a.height/2)
    const n=Math.max(1,Math.hypot(x,z)/(a.width*.32))
    stickX=x/n/(a.width*.32);stickZ=z/n/(a.width*.32)
    stick.firstElementChild.style.transform='translate('+stickX*34+'px,'+stickZ*34+'px)'
  }
  stick.onpointerdown=e=>{stickId=e.pointerId;stick.setPointerCapture(stickId);stickmove(e)}
  stick.onpointermove=stickmove
  stick.onpointerup=stick.onpointercancel=()=>{stickId=null;stickX=stickZ=0;stick.firstElementChild.style.transform='none'}
  addEventListener('keydown',e=>{
    if(paused||e.metaKey||e.ctrlKey||e.altKey)return
    let k=e.key.toLowerCase()
    if(k==='p'&&!chatting){if(!e.repeat)clearFrame(!body.classList.contains('clearFrame'));return}
    if(body.classList.contains('clearFrame')&&['escape','e','j','t','f','h','m','v','g'].includes(k)){
      clearFrame(false)
      if(k==='escape')return
    }
    if(k.startsWith('arrow')||k===' ')e.preventDefault()
    if(chatting){if(['escape','e'].includes(k))closeChat();return}
    if(testSky&&mode!=='map'){if(k==='escape')endPreview();return}
    if(e.repeat)return;keys.add(k)
    if(k==='h'){door();return}
    if(k==='v'&&mode!=='map'){if(trip)askExit();else getIn();return}
    if(mode==='ride'){
      if(['a','d','arrowleft','arrowright'].includes(k)&&!manualMode())takeOver()
      if(k===' '&&!manualMode())$('#brake').click()
      if(k==='c'){rideLook=0;ridePitch=0}
      if(k==='e')askExit()
      if(k==='m')toggle()
      return
    }
    if(k==='e')use()
    if(k==='g'){realSky();return}
    if(k==='t')$('#almanac').click()
    if(k==='f')openPanel('ops')
    if(k==='m')toggle()
    if(k==='c')$('#camera').click()
    if(k==='escape'){if(mode==='map'&&!mapClimate.hidden)showMapSky(false);else if(mode==='map')toggle();else{cancel();setCam(0);sync()}}
  })
  addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
  addEventListener('blur',()=>{release();if(trip)stopped=true;save()});addEventListener('pagehide',save)
  const key=(a,b)=>+(keys.has(a)||keys.has(b))
