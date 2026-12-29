  const panel=$('#panel'),page=$('#page'),termName=()=>F.c.terms[cal.term].name
  const pct=x=>Math.round(100*x)+'%',pad=n=>String(n).padStart(2,'0'),short=d=>{const a=F.c.calendar(d);return a.month+'/'+a.date}
  const hour=()=>pad(Math.floor(g.time))+':'+pad(Math.floor((g.time%1)*60+1e-8)%60)
  const dateLine=()=>cal.season+' · '+termName()+'　'+F.stamp(g.day)
  const arrow='<svg viewBox="0 0 24 24"><path d="m20 4-6 16-3-7-7-3Z"/></svg>'
  const box='<svg viewBox="0 0 24 24"><path d="m3 7 9-4 9 4v10l-9 4-9-4ZM3 7l9 4 9-4m-9 4v10M8 5l9 4"/></svg>'
  const setText=(s,v)=>{const el=$(s);if(el.textContent!==v)el.textContent=v}
  function sync(){
    const t=nextTask(),busy=!!(job||autoDest||route.length)
    const attrs={mode,day:g.day,area:g.area,term:cal.term,season:cal.season,weather:testSky?.w.type||F.current().type,stock:F.sum(g.stock),coins:g.coins,busy:+busy,x:g.x.toFixed(2),y:g.y.toFixed(2)}
    for(const k in attrs)if(body.dataset[k]!==String(attrs[k]))body.dataset[k]=attrs[k]
    const sig=[job?.id,autoDest?.id,near?.id,+busy,mode,camStyle].join('|')
    if(sig===lastTask)return
    lastTask=sig
    setText('#sub',mode==='map'?'Briar Valley':trip?'Country Road':home()?'Willowbank   /   Homestead':site().name)
    setText('#house',inside()?'出门':home()?'进屋':'回家')
    setText('#coins',g.coins.toLocaleString('zh-CN'))
    paintWeather()
    if(!$('#inventory').childElementCount)$('#inventory').innerHTML=box+'<span>家底</span>'
    
    setText('#interact span',job?job.label:autoDest?'停止前往':near?.cropPlot?near.cropPlot.label:near?near.label:'互动')
    setText('#map .caption',mode==='map'?'收起地图':'出行')
    $('.journey').hidden=mode!=='map';$('#driveMap').hidden=$('#ridebar').hidden=mode!=='ride';$('#marks').hidden=mode!=='map'
    if(pin.dataset.label!==t.label){pin.dataset.label=t.label;pin.innerHTML=arrow+t.label}
    if(mode!=='play')pin.hidden=true
  }
  function advice(){
    if(F.heavy(w))return w.type+'，田间行走会慢些，留意积水。'
    if(w.mm>=10||g.snow>6)return '雨雪未退，等地表干些再下田。'

    if(w.type==='大雾')return '雾重，村道视野有限，留意慢行。'
    if(w.frost)return '夜里可能结霜，幼苗怕冻，成熟后及时收。'
    if(w.wind>=5)return '风大失墒快，留意玉米倒伏。'
    return F.c.terms[cal.term].tip
  }
  function fieldCard(k){
    const f=g.fields[k],val=f?f.water:g.soil
    const damage=f?Object.entries(f.damage).filter(e=>e[1]>.00001).map(([a,v])=>a+' −'+(v*100).toFixed(1)+'%').join('　'):''
    return '<div class="field"><div class="row"><strong>'+F.cropNames[k]+'</strong><small>'+F.stage(k,f)+(f?' '+Math.floor(f.progress*100)+'%':'')+'</small></div><i class="track"><b style="width:'+pct(f?.progress||0)+'"></b></i><p>墒情 '+Math.round(val)+'% · '+F.waterName(val)+'</p>'+
      (f?'<p>播后 '+(g.day-f.day)+' 天 · '+(F.ready(f)?'可收 '+F.yieldOf(k,f):'预估 '+F.potential(k,f))+' 斤</p><p>'+(f.fert?'已施肥':'未施肥')+' · '+(f.weed?'已除草':'未除草')+'</p>'+(damage?'<p class="warn">'+damage+'</p>':''):'<p>种子 '+g.seeds[k]+' 份 · 谷雨前后播种</p>')+'</div>'
  }
  const fields=()=>'<div class="fields">'+F.keys.map(fieldCard).join('')+'</div>'
  function waterway(){return {natural:'自然流向',drain:'外排',cistern:'蓄水窖',potato:'洋芋地',corn:'玉米地'}[g.channel]}
  function stockPage(){
    const inventory=obj=>'洋芋 '+obj.potato+' 斤　玉米 '+obj.corn+' 斤'
    return fields()+'<h3>粮仓和家用</h3><p>'+forageInventory()+'</p><p>背包　'+inventory(g.bag)+'<br>仓库　'+inventory(g.stock)+'　小麦 '+g.grain.wheat+' 斤　荞麦 '+g.grain.buckwheat+' 斤　腌菜 '+g.jars+' 坛<br>农资　肥料 '+g.fert+' 袋　窖水 '+g.tank+' / 6　草料 '+g.hay+' 槽<br>家用　干粮 '+g.meals+' 份　柴火 '+g.wood+' 捆　煤 '+g.coal+' 块　鲜菜 '+g.veg+' 份　余额 '+g.coins+' 元</p><div class="spread"><button class="solid" data-tab="ops">查看可做的事</button><button class="soft" data-go="map">出行 · 赶集</button></div><h3>农事记录　<small>累计卖货 '+g.pay+' 元</small></h3><ul class="journal">'+g.log.map(line=>'<li>'+line.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</li>').join('')+'</ul>'
  }
  function preview(n){
    panel.classList.remove('skySheet')
    const b=F.c.calendar(g.day+n),t=F.c.terms[b.term],warn=Object.values(g.fields).some(Boolean)&&n>12
    page.innerHTML='<h3>第 '+b.year+' 年 · '+F.stamp(g.day+n)+' · '+t.name+'</h3><p>'+t.tip+'</p><div class="brief"><p>将过去 '+n+' 天，自动结算雨雪、旱涝、积温和霜冻。家人会帮忙喂牛。</p>'+(warn?'<p class="warn">田里还有庄稼，跨过秋收可能会减产。入冬未收的庄稼会冻坏。</p>':'')+'</div>'+fields()+'<div class="spread"><button class="solid" id="advance">确认度过 '+n+' 天</button><button class="soft" data-tab="calendar">返回节气</button></div>'
    $('#advance').onclick=()=>passDays(n)
    page.scrollTop=0
  }
  function passDays(n){
    if(mode!=='play'||job)return
    closePanel();cancel()
    const msg=F.advance(n)
    skyClock=g.time;flash=.31
    refresh();save();sync();toast(msg,4.8)
    root.rotation.y=g.yaw;camFollow(1,true)
  }
  function closePanel(){if(panel.open)panel.close();paused=false;last=0}
  function openPanel(tab){
    if(mode!=='play'||job||chatting||testSky)return
    keys.clear();stick.onpointerup();cancel();sync()
    panel.classList.toggle('skySheet',tab==='calendar')
    panel.dataset.skyTone=currentSky().tone
    $('#almanac').setAttribute('aria-expanded',String(tab==='calendar'))
    const action='菜单'
    setText('#place','第 '+cal.year+' 年 · '+dateLine()+'　'+hour())
    setText('#ptitle',({ops:site().name,calendar:'节气与天气',stock:'庄稼与家底',help:'乡间四季'})[tab])
    setText('nav [data-tab="ops"]',action)
    for(const b of panel.querySelectorAll('nav button'))b.classList.toggle('on',b.dataset.tab===tab)
    page.innerHTML=({ops:hubPage,calendar:calendarPage,stock:stockPage,help:()=>$('#guide').innerHTML})[tab]()
    if(tab==='help')setText('#saveInfo',storage?'进度自动保存在当前浏览器。换文件路径、换浏览器或清理数据可能导致存档不可用。行车中退出，下次从停车处继续。':'此浏览器无法保存进度。')
    const strip=page.querySelector('.skyHours')
    if(strip)strip.onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){const left=strip.scrollLeft;strip.scrollLeft+=e.deltaY;if(left!==strip.scrollLeft)e.preventDefault()}}
    page.scrollTop=0;paused=true
    if(!panel.open)panel.showModal()
  }
  panel.onclick=e=>{
    const b=e.target.closest('button');if(!b)return
    const d=b.dataset
    if(d.phase){closePanel();return previewWeather(d.phase)}
    if(d.hub)return hubAction(d.hub)
    if(d.extra)return extraAction(d.extra)
    if(d.home)return homeAction(d.home)
    if(d.plot)return plotAction(d.plot)
    if(d.rate){
      g.rate=Number(d.rate);save()
      for(const a of page.querySelectorAll('[data-rate]'))a.setAttribute('aria-pressed',String(+a.dataset.rate===g.rate))
      setText('#rateHint','自然昼夜 · 一天约 '+(24/g.rate)+' 分钟')
      return
    }
    if(d.wait){
      const h=Number(d.wait)
      if(h<=g.time||h>23.95)return
      panel.classList.remove('skySheet')
      page.innerHTML='<h3>等到今天 '+pad(Math.floor(h))+':'+pad(Math.round(h%1*60))+'</h3><p>时间会写进存档，天黑后也可以继续活动。</p><div class="spread"><button id="waitUntil" class="solid">确认等待</button><button class="soft" data-tab="calendar">返回天气</button></div>'
      page.scrollTop=0
      $('#waitUntil').onclick=()=>{closePanel();g.time=h;skyClock=h;refresh();sync();save();forceFrame=true;toast(hour()+' · '+F.current().type)}
    }
    else if(b.id==='lookSky'){closePanel();realSky()}
    else if(b.id==='jumpTerms')$('#solarTerms').scrollIntoView({block:'start',behavior:'smooth'})
    else if(b.id==='waterJump')page.querySelector('[data-op^="channel-"]')?.scrollIntoView({block:'center'})
    else if(b.id==='seeSky'){closePanel();previewWeather('晚霞')}
    else if(b.id==='randomSky'){closePanel();applySky('随机')}
    else if(d.tab)openPanel(d.tab)
    else if(d.go){closePanel();if(inside())door();else toggle()}
    else if(d.op)requestOp(d.op)
    else if(d.term!==undefined)preview(F.until(+d.term))
    else if(d.day!==undefined&&+d.day>0){const n=+d.day;if(b.classList.contains('feastDate')||b.classList.contains('skyRow')||n!==1||!home())preview(n);else passDays(n)}
  }
  panel.onclose=()=>{if(!panel.open&&!document.querySelector('dialog[open]')){$('#almanac').setAttribute('aria-expanded','false');paused=false;last=0}}
  $('#close').onclick=closePanel
  $('#info').onclick=()=>openPanel('help')
  $('#almanac').onclick=()=>toggleSkyMenu()
  panel.addEventListener('click',e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel()}})
  $('#work').onclick=()=>openPanel('ops')
  $('#inventory').onclick=()=>openPanel('stock')
  function quickTask(){
    if(job)return
    if(autoDest||route.length){cancel();sync();return}
    const a=nextTask()
    if(a.penDoor)handleGate(a.penDoor)
    else if(a.id==='scenery')$('#camera').click()
    else if(a.id==='ride')getIn()
    else if(a.price||a.id==='sell')openPanel('ops')
    else requestOp(a.id)
  }
  pin.onclick=quickTask
  interact.onclick=()=>autoDest?quickTask():use()
