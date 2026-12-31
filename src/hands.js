  // The left thumb owns steering. A captured right thumb can sweep from run
  // to jump, even if the game is inside the rotated phone viewport.
  const leap=$('#leap'),wheelPad=$('#wheelPad'),wheelFace=wheelPad.querySelector('svg')
  const gasButtons=[...document.querySelectorAll('#pedals [data-gas],#pedals [data-stop]')]
  const brakingFingers=new Set()
  const footBrake=()=>keys.has(' ')||brakingFingers.size>0
  let runFinger=null,runLeap=false,wheelFinger=null,leapFinger=null,steerVisual=0
  let lastRunTap=-1000,runLock=false,pressTime=0
  const runText=boot.querySelector('span')
  if(phoneGraphics){
    $('#exitCar').textContent='下车'
    $('#driveMap').textContent='地图'
  }
  const handPrefs={look:100,size:100}
  try{
    const prev=JSON.parse(localStorage.getItem('seasons.hands.v1'))
    for(const k of ['look','size'])if(Number.isFinite(prev?.[k]))handPrefs[k]=clamp(prev[k],k==='size'?85:45,k==='size'?118:170)
  }catch{}
  function sizeButtons(){body.style.setProperty('--padScale',String(handPrefs.size/100))}
  sizeButtons()
  function clearHands(){
    runFinger=wheelFinger=leapFinger=null;heldFast=runLeap=runLock=false;lastRunTap=-1000
    brakingFingers.clear()
    steerVisual=0
    wheelFace.style.transform='none'
    wheelPad.classList.remove('held')
    leap.classList.remove('held')
    boot.classList.remove('pressed')
  }
  const validFinger=e=>e.button===0&&!paused&&!document.hidden
  const grab=(e,el)=>{e.preventDefault();el.setPointerCapture(e.pointerId)}
  function withinDisc(e,el,pad=0){
    const a=el.getBoundingClientRect()
    return a.width&&Math.hypot(e.clientX-a.left-a.width*.5,e.clientY-a.top-a.height*.5)<=a.width*.5+pad
  }
  boot.onpointerdown=e=>{
    if(!validFinger(e)||runFinger!==null||!jumpAllowed())return
    grab(e,boot);runFinger=e.pointerId;runLeap=false
    pressTime=performance.now()
    const double=pressTime-lastRunTap<350
    if(runLock){runLock=heldFast=false;lastRunTap=-1000}
    else{
      runLock=double&&Math.hypot(stickX,stickZ)>.12
      heldFast=true
    }
    sounds.pulse('light')
  }
  boot.onpointermove=e=>{
    if(e.pointerId!==runFinger||runLeap||leap.hidden)return
    if(withinDisc(e,leap,5)){runLeap=true;jumpAction()}
  }
  boot.onlostpointercapture=boot.onpointercancel=boot.onpointerup=e=>{
    if(runFinger!==e.pointerId)return
    lastRunTap=!runLock&&!runLeap&&heldFast&&e.type==='pointerup'&&performance.now()-pressTime<260?performance.now():-1000
    runFinger=null;heldFast=runLock;runLeap=false
  }
  leap.onpointerdown=e=>{
    if(!validFinger(e)||leapFinger!==null)return
    grab(e,leap);leapFinger=e.pointerId;leap.classList.add('held');jumpAction()
  }
  leap.onlostpointercapture=leap.onpointercancel=leap.onpointerup=e=>{
    if(leapFinger===e.pointerId){leapFinger=null;leap.classList.remove('held')}
  }
  leap.onclick=e=>{if(e.detail===0&&!paused)jumpAction()}
  function turnFinger(e){
    if(e.pointerId!==wheelFinger)return
    const r=wheelPad.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(.38*r.width)
    const amount=Math.sign(dx)*clamp((Math.abs(dx)-.09)/.91,0,1)
    touchTurn.set(e.pointerId,amount)
  }
  wheelPad.onpointerdown=e=>{
    if(!validFinger(e)||wheelFinger!==null||!manualMode())return
    grab(e,wheelPad);wheelFinger=e.pointerId;wheelPad.classList.add('held');turnFinger(e)
  }
  wheelPad.onpointermove=turnFinger
  wheelPad.onlostpointercapture=wheelPad.onpointerup=wheelPad.onpointercancel=e=>{
    if(wheelFinger===e.pointerId){
      touchTurn.delete(e.pointerId);wheelFinger=null;wheelPad.classList.remove('held')
    }
  }
  function pedalInput(id,b){
    if(!b){touchGas.delete(id);brakingFingers.delete(id);return}
    if(b.hasAttribute('data-stop')){
      if(!brakingFingers.has(id))sounds.pulse('medium')
      touchGas.delete(id);brakingFingers.add(id)
    }else{
      const val=+b.dataset.gas
      if(touchGas.get(id)!==val)sounds.pulse('light')
      brakingFingers.delete(id);touchGas.set(id,val)
    }
  }
  for(const b of gasButtons){
    b.onpointerdown=e=>{
      if(!validFinger(e)||!manualMode())return
      grab(e,b);pedalInput(e.pointerId,b)
    }
    b.onpointermove=e=>{
      if(!b.hasPointerCapture(e.pointerId)||!manualMode()||paused)return
      const hit=gasButtons.find(c=>withinDisc(e,c,4))
      if(hit||!gasButtons.some(c=>withinDisc(e,c,23)))pedalInput(e.pointerId,hit)
    }
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>pedalInput(e.pointerId,null)
  }
  for(const b of [...gasButtons,boot,leap,wheelPad,stick])b.oncontextmenu=e=>e.preventDefault()
  const jumpText=leap.querySelector('span'),throttleText=gasButtons[2].querySelector('span')
  function updateHands(){
    const label=jumpLabel(),feet=!!label&&!body.hasAttribute('data-eve')
    if(leap.hidden===feet)leap.hidden=!feet
    if(feet&&jumpText.textContent!==label){
      jumpText.textContent=label;leap.setAttribute('aria-label',label);leap.dataset.action=label
    }
    const sprint=feet&&label!=='下树'
    if(boot.hidden===sprint)boot.hidden=!sprint
    if(!sprint){runFinger=null;heldFast=runLock=false}
    if(runLock&&Math.hypot(stickX,stickZ)<.08){runLock=false;heldFast=runFinger!==null}
    const speedText=runLock?'持续跑':'奔跑'
    if(runText.textContent!==speedText)runText.textContent=speedText
    boot.classList.toggle('pressed',sprint&&boosted())
    if(body.hasAttribute('data-footpad')!==feet)body.toggleAttribute('data-footpad',feet)
    if(!manualMode())return
    const steer=clamp(key('d','arrowright')-key('a','arrowleft')+(touchTurn.get(wheelFinger)||0),-1,1)
    if(Math.abs(steerVisual-steer)>.001){
      steerVisual=steer
      wheelFace.style.transform='rotate('+Math.round(126*steer)+'deg)'
    }
    const press=footBrake()||stopped||trip.exit
    let fwd=key('w','arrowup'),back=key('s','arrowdown')
    for(const v of touchGas.values()){if(v>0)fwd=1;else back=1}
    gasButtons[0].classList.toggle('held',!!back&&!press)
    gasButtons[1].classList.toggle('held',!!press)
    gasButtons[2].classList.toggle('held',!!fwd&&!press)
    const labelGas=fwd&&!press&&(boosted()||gasSince>0&&elapsed-gasSince>.86)?'提速':'油门'
    if(throttleText.textContent!==labelGas)throttleText.textContent=labelGas
  }
  // Do not leave a held pedal or an active touch behind a modal.
  new MutationObserver(records=>{
    if(records.some(r=>r.target.open))release()
  }).observe(body,{subtree:true,attributes:true,attributeFilter:['open']})
  function controlSettings(){
    const sliders=[['music','背景音乐',0,100],['effects','环境与音效',0,100],['look','镜头灵敏度',45,170],['size','按键大小',85,118]]
    const values={...sounds.options,...handPrefs}
    page.innerHTML='<section id="mixPanel"><h3>声音与操作</h3><div class="switches"><button id="mixMute"></button><button id="mixVibrate"></button></div>'+
      sliders.map(([key,title,min,max])=>'<label>'+title+'<input aria-label="'+title+'" type="range" data-range="'+key+'" min="'+min+'" max="'+max+'" value="'+values[key]+'"><output>'+values[key]+'%</output></label>').join('')+
      '<p id="pulseInfo"></p><p>左手推摇杆，右手按住奔跑，滑到跳跃键跑跳。移动中双击奔跑可腾出右手转镜头，松开摇杆就停止。靠近合适的矮墙或树干时，跳跃键会自动变化。开车时左右拖动方向盘，油门可以直接滑向刹车。</p><div class="switches"><button id="mixReset">恢复默认</button><button data-tab="ops">返回菜单</button></div></section>'
    page.scrollTop=0
    function labels(){
      const mute=$('#mixMute'),pulse=$('#mixVibrate')
      mute.textContent=sounds.muted?'声音已关':'声音已开';mute.setAttribute('aria-pressed',String(!sounds.muted))
      pulse.textContent=sounds.options.vibration?'反馈已开':'反馈已关';pulse.setAttribute('aria-pressed',String(sounds.options.vibration))
      $('#pulseInfo').textContent=sounds.canVibrate()?'支持触感时，起跳、落地、收获和碰撞会有轻重不同的震动。':'当前设备未提供震动接口，落地和碰撞时使用画面反馈。'
    }
    const apply=(key,n)=>{
      if(key in handPrefs){
        handPrefs[key]=n;sizeButtons()
        try{localStorage.setItem('seasons.hands.v1',JSON.stringify(handPrefs))}catch{}
      }else sounds.adjust(key,n)
    }
    $('#mixMute').onclick=()=>{$('#audio').click();labels()}
    $('#mixVibrate').onclick=()=>{sounds.adjust('vibration',!sounds.options.vibration);sounds.pulse('medium');labels()}
    for(const slider of page.querySelectorAll('input[data-range]')){
      slider.oninput=()=>{slider.nextElementSibling.textContent=slider.value+'%';apply(slider.dataset.range,Number(slider.value))}
    }
    $('#mixReset').onclick=()=>{for(const [key,v] of Object.entries({look:100,size:100,music:42,effects:85,vibration:true}))apply(key,v);if(sounds.muted)$('#audio').click();controlSettings()}
    labels()
  }
