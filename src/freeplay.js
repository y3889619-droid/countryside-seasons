  // A selected weather system belongs to the save. Daily totals drive the land,
  // while the current hour determines the appearance and the sound of this system.
  const skyTypes=['晴','多云','阴','大风','大雾','小雨','中雨','大雨','雷雨','冰雹','小雪','大雪','雨夹雪','霜冻','沙尘','薄雾','雾凇','阵雨','暴雪','彩虹']
  const skyLabel=t=>t==='沙尘'?'沙尘暴':t
  const effectBase={雾凇:'大雾',薄雾:'大雾',暴雪:'大雪',阵雨:'小雨',彩虹:'多云'}
  const currentEffect=a=>a.effect||a.type
  const baseDaily=F.c.weather,baseHourly=F.c.hourly
  if(!skyTypes.includes(g.skyPin?.type)||!Number.isSafeInteger(g.skyPin.seed)||!Number.isSafeInteger(g.skyPin.day))delete g.skyPin
  const pinnedDay=day=>{
    const base=baseDaily(day),p=g.skyPin
    if(!p)return base
    const baseType=effectBase[p.type]||p.type
    const a=weatherVariant(baseType,Math.abs(p.seed+(day-(p.day??g.day))*4231))
    a.effect=p.type
    if(p.type==='彩虹')Object.assign(a,{bow:true,shape:'雨过天晴',mm:1.3,cover:.285,shower:.23,cirrus:.22,stratus:.056,system:'小雨',tint:.74,clarity:.92})
    if(p.type==='薄雾')Object.assign(a,{mist:.22,shape:'谷间轻雾',cover:.29,stratus:.09})
    if(p.type==='雾凇')Object.assign(a,{glaze:true,frost:true,rime:.82,mist:.26,shape:'树挂',cover:.34,stratus:.15})
    if(p.type==='阵雨')Object.assign(a,{system:'中雨',shape:'阵雨',mm:9.6,cover:.59,shower:.6,stratus:.24})
    if(p.type==='暴雪')Object.assign(a,{blizzard:true,shape:'风卷雪',wind:7,cover:.98,shower:1,mm:24,clarity:.07})
    if(p.type==='沙尘')Object.assign(a,{wind:7,dust:.95,shape:'沙墙',cover:.67})
    if(p.type==='大风')a.wind=Math.max(6,a.wind)
    const wet=a.mm>0
    const low=a.frost?Math.min(-3,base.low):wet?Math.max(3,base.low):base.low
    const high=a.frost?(a.type==='霜冻'?7:0):Math.max(low+5,base.high-(wet?3:0))
    const speed={'晴':1,'多云':1,'阴':.98,'大风':.76,'大雾':.44,'小雨':.85,'中雨':.67,'大雨':.53,'雷雨':.54,'冰雹':.38,'小雪':.73,'大雪':.45,'雨夹雪':.59,'霜冻':.92,'沙尘':.49}
    return {...a,pinned:true,low,high,travel:p.type==='暴雪'?.29:p.type==='薄雾'?.86:p.type==='雾凇'?.71:speed[baseType],cost:1}
  }
  F.c.weather=pinnedDay
  F.c.hourly=(day,h)=>{
    if(!g.skyPin){
      const a=baseHourly(day,h)
      if(a.mist>.22&&a.low<=-3&&h<10){a.glaze=true;a.rime=Math.max(a.rime,.65);a.frost=true;a.effect='雾凇'}
      if(a.type==='大雪'&&a.wind>=5){a.blizzard=true;a.effect='暴雪'}
      return a
    }
    const a=pinnedDay(day)
    // Smooth the transition to tomorrow's wind and cloud deck at the date boundary.
    if(h>21.5){
      const b=pinnedDay(day+1),k=(h-21.5)/2.5,s=k*k*(3-2*k)
      for(const key of ['wind','bearing','skyPhase','shower','cover','cirrus','stratus','scale','clarity','tint','gust','mist']){
        a[key]+=((b[key]??a[key])-a[key])*s
      }
    }
    const theta=h*Math.PI/12+(g.skyPin.seed%41)*.36
    const surge=a.effect==='阵雨'?.96*Math.sin(12*theta):Math.sin(3*theta)*.22+Math.cos(theta)*.26
    return {...a,mm:a.mm*(1+surge)/24,shower:clamp(a.shower*(1+surge),0,1),
      wind:clamp(a.wind+surge*1.9,1,8),bearing:a.bearing+.19*Math.sin(theta),
      cover:clamp(a.cover+.06*Math.cos(2*theta),0,1),skyPhase:a.skyPhase+.19*Math.sin(h*Math.PI/12)}
  }
  const skyMenu=document.createElement('dialog')
  skyMenu.id='instant';skyMenu.setAttribute('aria-label','切换天气')
  $('#overlay').append(skyMenu)
  function closeInstant(){
    if(!skyMenu.open)return
    skyMenu.close();paused=false;last=0
    $('#almanac').setAttribute('aria-expanded','false')
    $('#almanac').blur()
  }
  function toggleSkyMenu(){
    if(outing)liftKey=0
    if(skyMenu.open)return closeInstant()
    if(paused)return
    if(mode==='map')showMapSky(false)
    release();drag=null;paused=true
    const a=F.current(),sel=g.skyPin?.type,luna=valleyLunar(g.day,g.time,cal.term)
    skyMenu.dataset.skyTone=skyToneName(a,g.time)
    skyMenu.innerHTML='<div class="instantHead"><div><strong>'+skyLabel(currentEffect(a))+'　'+skyTemp(g.day,g.time)+'°</strong><small>'+dateLine()+'　'+hour()+'　农历'+luna.text+' · '+luna.phase+'</small></div><button id="skyDone" aria-label="关闭">×</button></div>'+
      '<div class="skyPick">'+skyTypes.map(t=>'<button data-live="'+t+'" aria-pressed="'+(t===sel)+'">'+skyIcon(t,g.time)+skyLabel(t)+'</button>').join('')+'</div>'+
      '<div class="skyMode"><button aria-pressed="'+!sel+'" data-live="自动">随节气变化</button><button data-live="随机">随机天气</button>'+
      (mode==='map'?'<button id="forecastNow">四季预览</button>':mode==='play'&&!job&&!chatting?'<button id="forecastNow">预报与节气</button>':'')+'</div>'+
      '<small>'+(sel?'已选 '+skyLabel(sel)+' · '+a.shape+'，再次点选可变换云层与风势。':'点选天气后就地继续，选择随节气变化可恢复自动天气。')+'</small>'
    $('#almanac').setAttribute('aria-expanded','true')
    skyMenu.showModal()
    skyMenu.scrollTop=0
  }
  function applySky(t){
    closeInstant()
    if(testSky)endPreview()
    if(mode==='map')showMapSky(false)
    if(t==='随机'){
      const list=skyTypes.filter(k=>k!==F.current().type)
      t=list[Math.floor(Math.random()*list.length)]
    }
    if(t==='自动')delete g.skyPin
    else if(skyTypes.includes(t)){
      const last=g.skyPin,seed=last?.type===t?last.seed+4231*(g.day-last.day)+1:Math.floor(Math.random()*10000000)
      g.skyPin={type:t,seed,day:g.day}
      // Start a new event with visible surface conditions for footsteps and yard work.
      const s=pinnedDay(g.day),impact=s.mm*(.44+.77*s.shower)
      if(/雪/.test(t)){
        g.snow=Math.round(t==='暴雪'?46:t==='大雪'?clamp(impact*1.91+.12*g.snow,17,40):t==='小雪'?clamp(impact*2.8,3,8):clamp(impact*.57,2,6))
        g.cleared=-1;g.yardClear=false;g.pond=0
      }else{
        g.snow=0
        g.pond=impact?Math.round(clamp(impact*1.56+.16*g.pond+.07*g.soil,3,97)):0
      }
    }
    F.invalidateWeather()
    if(trip)trip.factor=F.road()
    refresh();sync();paintWeather();save();forceFrame=true
    const a=F.current()
    if(mode==='map')setText('#road',skyLabel(currentEffect(a))+' · 车速 '+pct(F.road()))
    if(t==='彩虹'&&mode==='play'&&!inside()&&!job&&!chatting&&!route.length){lookUpSky(g.time,cal.term)}
    toast((g.skyPin?skyLabel(currentEffect(a))+' · '+a.shape:'随节气变化 · '+a.type),1.8)
  }
  skyMenu.oncancel=e=>{e.preventDefault();closeInstant()}
  skyMenu.onclick=e=>{
    const b=e.target.closest('button')
    if(b?.dataset.live)return applySky(b.dataset.live)
    if(b?.id==='forecastNow'){
      closeInstant()
      if(mode==='map')return showMapSky(true)
      if(testSky)endPreview()
      return openPanel('calendar')
    }
    const r=skyMenu.getBoundingClientRect()
    if(b?.id==='skyDone'||e.target===skyMenu&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))closeInstant()
  }
  function homeAction(id){
    if(inside()||id==='wood')return requestOp(id)
    if(!home()||job)return
    closePanel()
    follow({...id==='cook'?kitchenEntry:findSpot('inside'),id:'inside',label:'进屋',nextRoomOp:id})
  }

  // Local plots can follow the calendar or be worked independently.
  const cropTerms={wheat:[4,7,8,11,13],corn:[6,9,11,15,17],potato:[6,8,10,14,17],buckwheat:[8,9,11,14,16]}
  g.plots??={};g.grain??={wheat:0,buckwheat:0}
  const termDay=(n,offset=6)=>{for(let i=0;i<365;i++){const t=F.c.calendar(i);if(t.term===n&&t.offset===offset)return i}return 0}
  const currentPlotStages={}
  let appliedDay=-1
  function syncPlots(){
    if(appliedDay===g.day)return
    appliedDay=g.day
    for(const [crop,terms] of Object.entries(cropTerms)){
      const plot=g.plots[crop]
      if(!plot){delete currentPlotStages[crop];continue}
      const age=g.day-plot.day
      if(age>=365){delete g.plots[crop];delete currentPlotStages[crop];fieldEdges.setStage(crop,null);continue}
      const growAge=plot.phase==='sow'?Math.floor(age*(plot.strain===0?1.12:plot.strain===2?.90:1)):age
      const d=(plot.phase==='sow'?termDay(terms[0])-9:termDay(terms[plot.index],crop==='buckwheat'&&plot.index===1?1:6))+growAge
      const c=F.c.calendar((d+365)%365)
      if(plot.phase==='sow'&&age<9||plot.phase==='harvest'&&age<20)c.cropPhase=plot.phase
      currentPlotStages[crop]=c;fieldEdges.setStage(crop,c)
    }
  }
  function observeCrop(){
    if(inside()||trip)return null
    const seen=fieldEdges.observe(g.x,g.y,cal,2.48)
    if(seen?.demo)return seen
    const focus=closestRow(null,'plot',2.4,true)
    if(focus)return {...patchStage(focus),crop:focus.crop,distance:d2(g,focus),x:focus.x,y:focus.y}
    const p=fieldEdges.sites?.find(s=>d2(s,g)<2.6)
    if(!p)return null
    const q=fieldEdges.observe(g.x,g.y,cal,2.6)
    return q&&q.crop===p.crop?q:null
  }
  function plotCard(){
    const q=observeCrop()
    if(!q)return ''
    return '<div class="plot"><strong>'+q.label+' · '+q.stage+'</strong><p>'+q.tip+'</p><div class="homeGrid">'+
      [['inspect','近看植株'],['auto','随节气生长'],['0','出苗'],['1','茂盛'],['2',q.crop==='wheat'?'抽穗':'花期'],['3','成熟']].map(([i,label])=>'<button data-plot="'+i+'">'+label+'</button>').join('')+'</div></div>'
  }
  function plotAction(action){
    const q=observeCrop()
    if(!q)return
    closePanel();cancel()
    const s=fieldEdges.sites.find(s=>s.crop===q.crop)
    if(action==='manual'||action==='harvest'&&isRowCrop(q.crop))return startHand(q.crop,'plot')
    if(action==='sow'&&fieldWork.patches['plot-'+q.crop]){
      const key='plot-'+q.crop
      if(bagFor(key)||Object.values(fieldWork.patches[key].marks).some(m=>m!==fullMask(q)))return toast('先把这块地的收成捡起并扎口，再播种')
      delete fieldWork.patches[key];markOutdoors()
    }
    if(action!=='inspect'&&g.handRows?.['plot-'+q.crop])return toast('这块地已开始手收，先收完剩下的垄')
    if(action==='sow'||action==='harvest'){
      begin({id:'plot-'+action,label:action==='sow'?'播种':'收获',type:'harvest',cropPlot:q,dir:Math.PI+s.az})
      return
    }
    if(action==='auto'){delete g.plots[q.crop];fieldEdges.setStage(q.crop,null)}
    else if(action!=='inspect'){g.plots[q.crop]={index:+action,day:g.day};appliedDay=-1;syncPlots()}
    setCam(1);az=s.az;camStyle=7;distance=.05;pitch=q.crop==='corn'?.185:q.crop==='potato'?.29:.19
    camFollow(1,true);forceFrame=true;save()
    toast(q.label+' · '+observeCrop().stage,1.65)
  }
  function finishCrop(act){
    const q=act.cropPlot,crop=q.crop,cut=act.id==='plot-harvest'
    g.plots[crop]={index:cut?4:0,day:g.day,phase:cut?'harvest':'sow'}
    appliedDay=-1;syncPlots()
    let msg='种下了'+q.label
    if(cut){
      const n=Math.max(0,Math.round(({potato:405,corn:148,wheat:108,buckwheat:69})[crop]*(q.harvest?1:q.index<2||q.index===7?0:clamp(q.progress||0,.01,1)**1.6)))
      const bin=crop in g.stock?g.stock:g.grain
      bin[crop]=(bin[crop]||0)+n
      msg=n?q.label+'入仓 '+n+' 斤':'已整理田垄，地里没有可收的粮食'
    }
    F.write(msg);return msg
  }
  F.invalidateWeather();refresh();syncPlots()

  const fullButton=$('#expand')
  fullButton.hidden=!document.fullscreenEnabled||navigator.userAgent.includes('; wv)')
  fullButton.onclick=async()=>{
    if(document.fullscreenElement)return document.exitFullscreen()
    try{await document.documentElement.requestFullscreen({navigationUI:'hide'})}
    catch{toast('请横向握持手机，或在浏览器菜单中选择全屏');return}
    try{await screen.orientation.lock('landscape')}catch{}
  }
  $('#fieldBack').onclick=()=>{const a=az;setCam(1);az=a;pitch=.26;distance=4.6;camFollow(1,true)}
  window.seasonsSave=save
  window.seasonsBack=()=>{
    if(harvest.active)harvest.close()
    else if(skyMenu.open)closeInstant()
    else if(body.classList.contains('clearFrame'))clearFrame(false)
    else if(job?.seat)leaveSeat()
    else if(job?.type==='personal')leavePose()
    else if(depot.open)closeDepot()
    else if(rowSession&&!panel.open)stopRows()

    else if(outing)endOuting()
    else if(catPlaying())endCat(false)
    else if(panel.open)closePanel()
    else if($('#expressPanel').open)$('#expressClose').click()
    else if(chatting)closeChat()
    else if(testSky)endPreview()
    else if(mode==='map')toggle()
    else if(camStyle===7||camStyle===6)setCam(1)
    else if(inside()&&!job)door()
    else {save();return false}
    return true
  }
  // Keep touch pointers independent of the weather menu and Android's Back gesture.
  addEventListener('contextmenu',e=>e.preventDefault())
  addEventListener('blur',()=>{drag=pinch=null;fingers.clear()})
