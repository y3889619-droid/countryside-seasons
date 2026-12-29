  // The visible buttons and E key both use the same fresh set of interactions.
  const handMenu=$('#work'),herePad=$('#herePad'),hereMain=$('#hereMain')
  $('#overlay').append(handMenu)
  const buttonsHere=[$('#hereMain'),$('#hereOther'),$('#hereList')]
  let hereAt=-1,hereStamp='',hereList=[],menuList=[],hereDay='',todayHint=''
  const activeWorld=()=>mode==='play'&&!job&&!chatting&&!testSky&&!outing&&!trip&&!harvest.active
  const byDistance=(a,b)=>d2(a,g)-d2(b,g)
  function nearbyChoices(){
    if(!activeWorld()||rowSession)return []
    const result=[]
    const add=(id,label,run)=>{if(id&&label&&!result.some(o=>o.id===id))result.push({id,label,run})}
    const append=rows=>{for(const q of rows)add(q.id,q.label,q.run)}
    if(autoDest||route.length)add('halt','停止前往',()=>{cancel();sync()})
    append(cleanupActions())
    if(!inside()){
      const b=nearestBag(g)
      if(b&&d2(g,b)<=footReach)add('sack',canLift(b)?'装车 · '+b.weight+' 斤':'地头粮袋',()=>canLift(b)?loadOne(b):openHaul())
      const p=penStops.find(a=>d2(a.door,g)<2.52)
      if(p)add('pen-'+p.id,p.door.open?'关圈门':'开圈门',()=>handleGate(p))
      append(cultivationActions())
    }
    const holiday=festivalActions()
    append(holiday)
    if(!inside()){
      const ride=fleet.nearest(g.x,g.y,3.62)
      if(ride||d2(g,transit.position())<2.9)add('ride','上车',()=>getIn())
      if(home()&&d2(g,cellarPos)<2.18)add('cellar','地窖 · 装运',openHaul)
      const n=people.filter(n=>!n.riding&&d2(g,n)<2.48).sort(byDistance)[0]
      if(n)add('talk-'+n.id,'和'+n.name+'说话',()=>visit(n))
    }
    const spots=localSpots.filter(a=>!['ride','potato','corn','sleep'].includes(a.id)&&d2(g,a)<(inside()?1.58:a.id==='inside'?2.62:a.id==='yardfeed'?2.4:1.94)).sort(byDistance)
    for(const s of spots){
      if(s.roomKey){add(s.id,s.label,()=>choose(s));continue}
      for(const op of operations){
        if(op.target!==s.id||op.block)continue
        if(op.id==='garden'&&g.pickedDay===g.day)continue
        if(['yardfeed','flock','eastfeed','yardwater','trough','eastwater'].includes(op.id)&&
           g[({yardfeed:'yardFeed',flock:'sheepFeed',eastfeed:'eastFeed',yardwater:'yardWater',trough:'sheepWater',eastwater:'eastWater'})[op.id]]===g.day)continue
        const title=op.id==='inside'?'进屋':op.id==='out'?'出门':op.label+(op.price?' ¥'+op.price:'')
        add('act-'+op.id,title,()=>requestOp(op.id))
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
    return result
  }
  function performHere(id){
    if(panel.open)closePanel()
    if(depot.open)closeDepot()
    if(paused)return
    const pick=nearbyChoices().find(a=>a.id===id)
    hereAt=-1
    if(!pick)return toast('已经离开了可操作的位置，或时机已过',1.6)
    pick.run()
  }
  function showNearby(){
    menuList=nearbyChoices()
    if(!menuList.length)return
    showDepot('身边的事',site().name+'   /   '+hour(),'<div class="localGrid">'+menuList.map((o,i)=>actionButton('local-'+i,o.label)).join('')+'</div>')
  }
  for(const b of buttonsHere)b.onclick=()=>b.id==='hereList'?showNearby():performHere(b.dataset.choice)
  function contextFrame(dt){
    groundTick()
    const enabled=activeWorld()&&!rowSession&&!body.classList.contains('clearFrame')
    if(handMenu.hidden!==(!enabled&&!(rowSession&&activeWorld())))handMenu.hidden=!enabled&&!(rowSession&&activeWorld())
    if(!enabled){
      if(!herePad.hidden)herePad.hidden=true
      hereAt=-1;hereStamp='';return
    }
    if(elapsed<hereAt)return
    hereAt=elapsed+(moveSpeed>2?.085:.145)
    hereList=nearbyChoices()
    const stamp=hereList.map(t=>t.id+'|'+t.label).join(';')
    if(stamp!==hereStamp||herePad.hidden!==!hereList.length){
      hereStamp=stamp
      herePad.hidden=!hereList.length
      buttonsHere.forEach((b,i)=>{
        b.hidden=hereList.length<=i
        if(b.hidden)return
        if(i===2)b.textContent='更多  '+(hereList.length-2)
        else{
          const o=hereList[i]
          b.dataset.choice=o.id
          b.textContent=o.label
          if(!i)b.title=o.label+'  E'
        }
      })
    }
    const today=g.day+'-'+Math.floor(g.time*12)+'-'+g.area
    if(hereDay!==today){
      hereDay=today;todayHint=festivalHint()||''
      const note=$('#todayNote')
      note.textContent=todayHint;note.hidden=!todayHint
    }
  }
  function nearbyKey(){
    if(rowSession)return use()
    const list=nearbyChoices()
    if(!list.length)return openPanel('ops')
    const shown=hereMain.dataset.choice
    performHere(!herePad.hidden&&shown?shown:list[0].id)
  }
  const menuPaths={
    friends:'M7 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M1 20a6 6 0 0 1 12 0 M15 4a4 4 0 1 1 0 8 M16 14a6 6 0 0 1 6 6',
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
    const nav=[['friends',villageRoom.label()],['person','人物与动作'],['style','换装'],['garage','车库与出游'],['haul','装运与地窖'],['express','一键传送'],['map','地图'],['home',inside()?'出门':home()?'进屋':'导航回家'],['holiday','节日历'],['camera','切换镜头'],['sky','抬头看天'],['audio','声音'],['hideHUD','清屏'],['expand','全屏'],['eat','吃干粮']]
    const days=festivalDates()
    const next=days[0]
    const today=festivalHint()
    let html=today?'<div class="festivalIntro">'+today+'</div>':''
    if(menuList.length)html+='<section class="hubContext"><div class="localGrid">'+menuList.map((o,i)=>actionButton('local-'+i,o.label,i?'':'primary')).join('')+'</div></section>'
    html+='<div class="hubTiles">'+nav.filter(([id])=>!(id==='home'&&menuList.some(o=>['act-inside','act-out','kitchen'].includes(o.id)))&&(!inside()||!['map','sky','eat'].includes(id))).map(([id,label])=>'<button data-hub="'+id+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+menuPaths[id]+'"/></svg>'+label+'</button>').join('')+'</div>'
    if(!today&&next)html+='<div class="hubNext">'+next.name+'　·　还有 '+next.days+' 天</div>'
    const q=observeCrop()
    if(q)html+='<button data-hub="plot" class="hubEdit">'+q.label+' · '+q.stage+'　调整田块生长阶段 ›</button>'
    return html
  }
  function hubAction(id){
    if(id==='plot'){page.innerHTML=plotCard();return}
    if(id==='holiday'){openPanel('calendar');$('#feastCalendar')?.scrollIntoView({block:'start'});return}
    closePanel()
    if(id==='friends')return villageRoom.open()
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

