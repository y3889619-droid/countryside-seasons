  // The visible buttons and E key both use the same fresh set of interactions.
  const handMenu=$('#work'),herePad=$('#herePad'),hereMain=$('#hereMain')
  $('#overlay').append(handMenu)

  let hereAt=-1,hereStamp='',hereList=[],menuList=[],hereDay='',todayHint=''
  const activeWorld=()=>mode==='play'&&!job&&!chatting&&!testSky&&!outing&&!trip&&!harvest.active&&!jumpBusy()
  const byDistance=(a,b)=>d2(a,g)-d2(b,g)
  function nearbyChoices(){
    if(!activeWorld()||rowSession)return []
    const result=[]
    const add=(id,label,run,point=null)=>{if(id&&label&&!result.some(o=>o.id===id))result.push({id,label,run,point})}
    const append=rows=>{for(const q of rows)add(q.id,q.label,q.run,q.point)}
    if(autoDest||route.length)add('halt','停止前往',()=>{cancel();sync()})
    append(cleanupActions())
    if(!inside()){
      const b=nearestBag(g)
      if(b&&d2(g,b)<=footReach)add('sack',canLift(b)?'装车 · '+b.weight+' 斤':'地头粮袋',()=>canLift(b)?loadOne(b):openHaul(),b)
      const p=penStops.find(a=>d2(a.door,g)<2.52)
      if(p)add('pen-'+p.id,p.door.open?'关圈门':'开圈门',()=>handleGate(p),p.door)
      append(cultivationActions())
    }
    // Offer the next leg of the meal where the previous step actually finished.
    // Walking never consumes ingredients or starts the next job.
    if(!route.length&&!autoDest){
      const guide=(id,label,to,run)=>{if(to)add('guide-'+id,label,run||(()=>follow(to,false)),to)}
      if(home()){
        const garden=findSpot('garden'),main=findSpot('inside')
        if(g.pickedDay===g.day&&!supperReady()&&g.lastSupper!==g.day&&garden&&d2(g,garden)<2.1)
          guide('kitchen','带菜去东厨',kitchenEntry,()=>choose(kitchenEntry))
        if(supperReady()&&d2(g,kitchenEntry)<2.6)
          guide('hall','端菜回堂屋',main,()=>requestOp('inside'))
      }else if(inside()){
        const stove=findSpot('cook'),doorway=findSpot('out'),table=findSpot('eat')
        if(stove&&supperReady()&&d2(g,stove)<1.58)
          guide('serve','端菜出门',doorway,()=>requestOp('out'))
        if(stove&&!supperReady()&&d2(g,stove)>=1.58&&d2(g,doorway)<.9&&g.lastSupper!==g.day)
          guide('stove','走到灶台',stove)
        if(table&&supperReady()&&d2(g,table)>=1.58&&d2(g,doorway)<1.35)
          guide('table','去茶几旁',table)
      }
    }
    const holiday=festivalActions()
    append(holiday)
    if(!inside()){
      const ride=fleet.nearest(g.x,g.y,3.62)
      if(ride||d2(g,transit.position())<2.9)add('ride','上车',()=>getIn(),ride?.position||transit.position())
      if(home()&&d2(g,cellarPos)<2.18)add('cellar','地窖 · 装运',openHaul,cellarPos)
      const n=people.filter(n=>!n.riding&&d2(g,n)<2.48).sort(byDistance)[0]
      if(n)add('talk-'+n.id,'和'+n.name+'说话',()=>visit(n),n)
    }
    const spots=localSpots.filter(a=>!['ride','potato','corn','sleep'].includes(a.id)&&d2(g,a)<(inside()?1.58:a.id==='inside'?2.62:a.id==='yardfeed'?2.4:1.94)).sort(byDistance)
    for(const s of spots){
      if(s.roomKey){add(s.id,s.label,()=>choose(s),s);continue}
      for(const op of operations){
        if(op.target!==s.id||op.block)continue
        if(op.id==='garden'&&g.pickedDay===g.day)continue
        if(['yardfeed','flock','eastfeed','yardwater','trough','eastwater'].includes(op.id)&&
           g[({yardfeed:'yardFeed',flock:'sheepFeed',eastfeed:'eastFeed',yardwater:'yardWater',trough:'sheepWater',eastwater:'eastWater'})[op.id]]===g.day)continue
        const title=op.id==='inside'?'进堂屋':op.id==='out'?'回到院子':op.id==='eat'&&g.supper?.day===g.day?'吃热烩菜':op.id==='cook'&&g.pickedDay===g.day?'用鲜菜做烩菜':op.label+(op.price?' ¥'+op.price:'')
        add('act-'+op.id,title,()=>requestOp(op.id),s)
      }
    }
    if(inside()&&['tools','grain','parlor'].includes(g.roomKey)){
      const msg={tools:'柴火 '+g.wood+' · 煤炭 '+g.coal+' · 草料 '+g.hay+' · 肥料 '+g.fert,grain:'玉米 '+g.stock.corn+' 斤 · 小麦 '+g.grain.wheat+' 斤 · 荞麦 '+g.grain.buckwheat+' 斤',parlor:'洋芋 '+g.stock.potato+' 斤 · 蔬菜 '+g.veg+' · 腌菜 '+g.jars+' 坛'}
      add('inventory','查看存量',()=>toast(msg[g.roomKey]))
    }
    if(!inside())append(forageActions())
    if(need&&g.comfort==='ask'&&stillFor>=3.2&&elapsed-noticeSince<12){
      add('restroom','想'+poseLabels[need],()=>takePose(need))
      add('later','稍后',()=>nextNeed(true))
    }
    return rankHere(result)
  }
  // One decision per frame for both tap and keyboard. Resolve again on release to
  // avoid executing a stale action after the player has moved to another object.
  const hereTitle=hereMain.querySelector('strong'),hereSub=hereMain.querySelector('small')
  const approach=$('#approachHere'),aimHere=$('#aimHere'),pinPoint=new THREE.Vector3()
  const coarseHere=matchMedia('(pointer:coarse)')
  let focusHere=null,approachTarget=null,lastHere='',holdHere=null,blockClick=false,nextCare=0
  const roomNameFor=id=>({inside:'堂屋',out:'院门',nap:'床边',pet:'炕沿',light:'火炉',tea:'茶壶',coal:'煤炉',
    fire:'炉边',sit:g.roomKey==='main'?'沙发':'椅子',warm:'炕沿',kang:'火炕',eat:'茶几',cook:'灶台',wood:'柴堆',
    garden:'菜园',corn:'玉米地',potato:'洋芋地',yardfeed:'草槽',yardwater:'水槽',store:'仓房',yard:'积雪',sluice:'水沟'})[id]
  const supperReady=()=>g.supper?.day===g.day
  function rankHere(list){
    const night=g.time>=21||g.time<6
    const score=a=>{
      const id=a.id
      if(id==='halt')return -100
      if(id.startsWith('guide-'))return -2
      if(id.startsWith('tidy-')||id==='sack'&&a.label.startsWith('装车'))return -20
      if(/^(pull|reap|seed|weed|drain|seal|water|fert)-/.test(id))return -9+(id.startsWith('seal-')?1:0)
      if(id.startsWith('fest-'))return -.15
      if(id.startsWith('see-'))return 5
      if(id==='inventory')return 1.05
      if(id==='restroom'||id==='later')return 6
      const p=a.point,d=p&&Number.isFinite(p.x+p.y)?d2(g,p):1.6
      if(id==='ride')return .68+d*.65
      if(id.startsWith('talk-'))return .55+d*.8
      if(id.startsWith('forage-'))return d*.65+(id==='forage-pick'?-.42:id==='forage-cut'?.75:0)
      if(id==='act-out')return d+(d>.65?.66:0)
      if(id==='act-eat'&&supperReady())return d-.76
      if(id==='act-cook'&&!supperReady())return d-.32
      if(id==='act-pet')return d+(night?.14:-.2)
      if(id==='act-nap')return d+(night?-.32:indoor.bed?-.12:.15)
      if(id==='act-light')return d+(g.heat>=38?.38:-.55)
      if(id==='act-coal'&&g.heat>40)return d+.47
      if(id==='act-fire')return d+(g.heat<8?.25:0)
      if(id==='act-yard'||id==='act-ditch')return d-.5
      if(id==='act-yardfeed'||id==='act-yardwater')return d-.8
      if(id.startsWith('pen-')&&a.point?.open)return d+.35
      return d
    }
    for(const o of list)o.order=score(o)
    list.sort((a,b)=>a.order-b.order)
    const current=list.find(o=>o.id===lastHere)
    if(current&&current!==list[0]&&current.order<list[0].order+.115){
      list.splice(list.indexOf(current),1);list.unshift(current)
    }
    return list
  }
  function performHere(id){
    if(panel.open)closePanel()
    if(depot.open)closeDepot()
    if(paused)return
    const pick=nearbyChoices().find(a=>a.id===id)
    hereAt=-1
    if(!pick)return toast('走近一点再试',1.3)
    pick.run()
  }
  function showNearby(){
    menuList=nearbyChoices()
    if(!menuList.length)return
    showDepot('这里还能做什么',site().name+'   /   '+hour(),'<div class="localGrid">'+menuList.map((o,i)=>actionButton('local-'+i,o.label)).join('')+'</div>')
  }
  function stopHold(){clearTimeout(holdHere);holdHere=null}
  let pressedHere=''
  hereMain.onpointerdown=e=>{
    if(e.button!==0)return
    stopHold()
    blockClick=false;pressedHere=hereMain.dataset.choice
    if(hereList.length<2)return
    holdHere=setTimeout(()=>{
      if(herePad.hidden||paused||!activeWorld()||hereMain.dataset.choice!==pressedHere)return
      blockClick=true;showNearby()
    },420)
  }
  hereMain.onpointerleave=hereMain.onpointerup=hereMain.onpointercancel=stopHold
  hereMain.oncontextmenu=e=>e.preventDefault()
  hereMain.onclick=e=>{
    stopHold()
    const skip=blockClick||(e.detail>0&&pressedHere&&pressedHere!==hereMain.dataset.choice)
    pressedHere='';blockClick=false
    if(!skip&&!herePad.hidden)performHere(hereMain.dataset.choice)
  }
  function nextSpot(){
    if(route.length||autoDest)return null
    let best=null,dist=inside()?4.4:8.6
    for(const s of localSpots){
      if(['ride','sleep','gate'].includes(s.id))continue
      const d=d2(s,g)
      if(d<.6||d>dist)continue
      const title=s.roomKey?s.label.replace(/^进/,''):roomNameFor(s.id)
      if(!title||!s.roomKey&&!operations.some(t=>t.target===s.id&&!t.block))continue
      if(s.id==='garden'&&g.pickedDay===g.day)continue
      if(!ok(s.x,s.y))continue
      best={point:s,title,d};dist=d
    }
    return best
  }
  const projectHere=(el,p,lift)=>{
    const x=p.px??p.x,y=p.py??p.y
    if(!Number.isFinite(x+y)){el.hidden=true;return}
    pinPoint.set(x,ground(x,y)+lift,-y).project(camera)
    const sx=innerWidth*(pinPoint.x+1)/2,sy=innerHeight*(1-pinPoint.y)/2
    const off=pinPoint.z>1||pinPoint.z< -1||sx<52||sx>innerWidth-52||sy<72||sy>innerHeight-54
    if(el.hidden!==off)el.hidden=off
    if(!off)el.style.transform='translate3d('+Math.round(sx)+'px,'+Math.round(sy)+'px,0) translate(-50%,-100%)'
  }
  approach.onclick=()=>{
    if(!approachTarget||paused||!activeWorld()||rowSession||approach.hidden)return
    const t=approachTarget.point
    if(!localSpots.includes(t)||d2(g,t)>9)return
    follow(t,false);hereAt=-1
  }
  function contextFrame(dt){
    groundTick()
    if(elapsed>=nextCare){daywork.tick();nextCare=elapsed+.45}
    const enabled=activeWorld()&&!rowSession&&!body.classList.contains('clearFrame')
    const hideMenu=!enabled&&!(rowSession&&activeWorld()&&!body.classList.contains('clearFrame'))
    if(handMenu.hidden!==hideMenu)handMenu.hidden=hideMenu
    if(!enabled){
      if(!herePad.hidden)herePad.hidden=true
      if(!aimHere.hidden)aimHere.hidden=true
      if(!approach.hidden)approach.hidden=true
      if(holdHere)stopHold()
      hereAt=-1;hereStamp='';lastHere='';return
    }
    if(elapsed>=hereAt){
      hereAt=elapsed+(moveSpeed>2?.065:.135)
      hereList=nearbyChoices()
      const first=hereList[0]
      const stamp=(first?first.id+'|'+first.label:'')+'|'+hereList.length
      lastHere=first?.id||''
      focusHere=first?.point||null
      if(!focusHere&&first&&/^(pull|reap|seed|weed|drain|seal|water|fert|see)-/.test(first.id))focusHere=fieldAtFeet()
      approachTarget=!first&&moveSpeed<2.45?nextSpot():null
      if(approachTarget){
        const text=approachTarget.title+' · '+Math.ceil(approachTarget.d)+' 米'
        if(approach.textContent!==text)approach.textContent=text
        approach.title='走近'+approachTarget.title
      }else if(!approach.hidden)approach.hidden=true
      if(stamp!==hereStamp||herePad.hidden!==!first){
        hereStamp=stamp
        herePad.hidden=!first
        if(first){
          hereMain.dataset.choice=first.id
          hereTitle.textContent=first.label
          hereSub.textContent=hereList.length>1?(coarseHere.matches?'长按另选':'Q 另选')+' · 共 '+hereList.length+' 项':''
          hereMain.title=first.label+'  E'
          hereMain.setAttribute('aria-label',first.label+(hereList.length>1?'，长按查看其他操作':''))
        }else delete hereMain.dataset.choice
      }
      const today=g.day+'-'+Math.floor(g.time*12)+'-'+g.area
      if(hereDay!==today){
        hereDay=today;todayHint=festivalHint()||''
        const note=$('#todayNote')
        note.textContent=todayHint;note.hidden=!todayHint
      }
    }
    if(approachTarget)projectHere(approach,approachTarget.point,Math.min(1.9,approachTarget.point.h||.6)+.25)
    const inField=!!focusHere&&/^(pull|reap|seed|weed|drain|seal|water|fert|see)-/.test(lastHere)
    if(aimHere.classList.contains('soilRing')!==inField)aimHere.classList.toggle('soilRing',inField)
    if(focusHere&&lastHere!=='ride'&&!lastHere.startsWith('talk-')&&Number.isFinite(focusHere.x+focusHere.y))
      projectHere(aimHere,focusHere,inField?.035:Math.min(1.82,focusHere.h||.42)+.12)
    else if(!aimHere.hidden)aimHere.hidden=true
  }
  function nearbyKey(){
    if(rowSession)return rowKey()
    if(!activeWorld())return
    if(!herePad.hidden&&hereMain.dataset.choice)return performHere(hereMain.dataset.choice)
    const list=nearbyChoices()
    if(list.length)return performHere(list[0].id)
    if(!approach.hidden)return approach.click()
    toast(daywork.advice()||'走到人、作物或物件旁，就能动手',2.5)
  }
  const menuPaths={
    express:'M17 9c0 5-5 10-5 10S7 14 7 9a5 5 0 1 1 10 0 M12 9v.1 M5 17c-6 4 3 5 7 5s13-1 7-5',
    map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16',
    garage:'M4 11l2-6h12l2 6 M3 11h18v7H3z M6 14h2 M16 14h2 M5 18v2 M19 18v2',
    person:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21a8 8 0 0 1 16 0',
    style:'M9 4a3 3 0 0 0 6 0l6 3-2 5-3-1v10H8V11l-3 1-2-5z',
    haul:'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10 M7 5l9 4',
    camera:'M3 7h5l2-3h4l2 3h5v12H3z M15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
    sky:'M13 3a9 9 0 1 0 8 10 8 8 0 0 1-8-10 M18 3v6 M15 6h6',
    home:'M2 11l10-8 10 8 M5 9v12h5v-6h4v6h5V9',
    audio:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q6 7 0 14',
    hideHUD:'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4M8 12h8',
    expand:'M3 10V3h7m4 0h7v7m0 4v7h-7m-4 0H3v-7',
    eat:'M3 11h18a9 9 0 0 1-18 0 M8 8V3 M12 8V5 M16 8V3',
    holiday:'M5 6h14l2 6-2 6H5l-2-6z M9 3h6 M9 21h6 M12 6v12'
  }
  function hubPage(){
    menuList=nearbyChoices()
    const nav=[['person','人物与动作'],['style','换装'],['garage','车库与出游'],['haul','装运与地窖'],['express','一键传送'],['map','地图'],['home',inside()?'出门':home()?'进屋':'导航回家'],['holiday','节日历'],['camera','切换镜头'],['sky','抬头看天'],['audio','声音与操作'],['hideHUD','清屏'],['expand','全屏'],['eat','吃干粮']]
    const days=festivalDates()
    const next=days[0]
    const today=festivalHint()
    const meal=g.supper?.day===g.day?'热菜已上桌，去堂屋茶几边吃饭':g.lastSupper===g.day?'今天已吃过热饭 · 鲜菜上桌 '+(g.gardenMeals||0)+' 回':g.pickedDay===g.day?'带上摘的菜，到东厨做烩菜':'去菜园摘菜，到东厨做饭，再回堂屋吃'
    let html=today?'<div class="festivalIntro">'+today+'</div>':''
    if(menuList.length)html+='<section class="hubContext"><div class="localGrid">'+menuList.map((o,i)=>actionButton('local-'+i,o.label,i?'':'primary')).join('')+'</div></section>'
    html+='<div class="hubTiles">'+nav.filter(([id])=>!(id==='home'&&menuList.some(o=>['act-inside','act-out','kitchen'].includes(o.id)))&&(!inside()||!['map','sky','eat'].includes(id))).map(([id,label])=>'<button data-hub="'+id+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+menuPaths[id]+'"/></svg>'+label+'</button>').join('')+'</div>'
    html+='<div class="kitchenStory">家常饭 · '+(g.familyMeals||0)+' 回　'+meal+'</div>'+daywork.summary()
    if(!today&&next)html+='<div class="hubNext">'+next.name+'　·　还有 '+next.days+' 天</div>'
    const q=observeCrop()
    if(q)html+='<button data-hub="plot" class="hubEdit">'+q.label+' · '+q.stage+'　调整田块生长阶段 ›</button>'
    return html
  }
  function hubAction(id){
    if(id==='audio')return controlSettings()
    if(id==='plot'){page.innerHTML=plotCard();return}
    if(id==='holiday'){openPanel('calendar');$('#feastCalendar')?.scrollIntoView({block:'start'});return}
    closePanel()

    if(id==='person')return personalMenu()
    if(id==='style')return takePose('style')
    if(id==='garage')return openGarage()
    if(id==='haul')return openHaul()
    if(id==='home')return door()
    if(id==='eat')return requestOp('eat')
    if(id==='sky')return realSky()
    $('#'+id)?.click()
  }
  function holidayCalendar(){
    return '<section id="feastCalendar" class="skyCard"><div class="skyTitle">节日历</div><small>可以等节日自然到来，也可以选日期快进。到场后才会出现习俗按钮。</small>'+festivalDates().slice(0,11).map(f=>'<button class="feastDate" '+(f.days>0?'data-day="'+f.days+'"':'disabled')+'><b>'+f.name+'</b><span>'+f.hint+'</span><em>'+(f.days?F.stamp(g.day+f.days)+' ›':'今天')+'</em></button>').join('')+'</section>'
  }

