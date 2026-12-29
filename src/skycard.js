  // Temperatures are interpolated between the daily extrema of the game's weather simulation.
  const skyNight=h=>meadowSunDirection(h,cal.term)[1]<-.03
  function skyIcon(type,h=12){
    const sun='<circle cx="16" cy="16" r="8" fill="#ffcf48"/><path d="M16 2v3m0 22v3M2 16h3m22 0h3M6 6l2.2 2.2m15.6 15.6L26 26M6 26l2.2-2.2M23.8 8.2 26 6" stroke="#ffdc6a" stroke-width="2.5"/>'
    const disc=skyNight(h)?'<path d="M24 23A12 12 0 0 1 12 4a12.65 12.65 0 1 0 15.6 18Z" fill="#f9f4d6"/><path d="m22 3 1.5 4L28 8l-4.5 1.3L22 14l-1.5-4.7L16 8l4.5-1Z" fill="#fdfaff"/>':sun
    const cloud='<path d="M7 20a5.5 5.5 0 1 1 .8-11A8.5 8.5 0 0 1 24 11a4.6 4.6 0 1 1 .7 9Z" fill="#f6fbff"/>'
    const lines='<path d="m9 23-1.8 3.9M16 23l-2.6 6m9.8-6-1.8 3.9" stroke="#77dcff" stroke-width="2.4"/>'
    const snow='<path d="m8 23v6m-2.6-4.5 5.2 3m0-3-5.2 3M23 23v6m-2.6-4.5 5.2 3m0-3-5.2 3" stroke="#def5ff" stroke-width="1.6"/>'
    let art=cloud
    if(type==='彩虹')art='<path d="M2 24a14 14 0 0 1 28 0" stroke="#fa9970" stroke-width="3"/><path d="M5 24a11 11 0 0 1 22 0" stroke="#ffdc79" stroke-width="3"/><path d="M8 24a8 8 0 0 1 16 0" stroke="#90ecc7" stroke-width="3"/><path d="M11 24a5 5 0 0 1 10 0" stroke="#afc7ff" stroke-width="3"/>'
    else if(type==='晴')art=disc
    else if(type==='多云')art='<g transform="translate(-1 -1) scale(.79)">'+disc+'</g><g transform="translate(2 7) scale(.97)">'+cloud+'</g>'
    else if(type==='阴')art='<g opacity=".59" transform="translate(10 0) scale(.72)">'+cloud+'</g><g transform="translate(0 5)">'+cloud+'</g>'
    else if(type==='大风'||type==='沙尘')art='<path stroke="'+(type==='沙尘'?'#ffe2a7':'#f2fcff')+'" stroke-width="2.8" d="M3 12h13a4 4 0 1 0-4-4m-6 9h19a3.5 3.5 0 1 0-3-5.4M3 22h13a3.5 3.5 0 1 1-3.5 3.5"/>'
    else if(type==='大雾'||type==='薄雾')art+='<path d="M3 23h25M7 27h17" stroke="#f5faff" stroke-width="2"/>'
    else if(type==='雷雨')art+='<path fill="#ffd549" d="M14 17h7l-5 6h4l-9 9 2-7h-3Z"/><path d="M7 23l-2 4m20-4-2 4" stroke="#87dcff" stroke-width="2.5"/>'
    else if(type==='霜冻'||type==='雾凇')art='<path d="M16 2v28M4 9l24 14M4 23 28 9M12 5l4 4 4-4m-8 22 4-4 4 4M4 14l6-1-2-6m16 18-2-6 6-1m-20 7 2-6-6-1m24-4-6-1 2-6" stroke="#dbf5ff" stroke-width="2.2"/>'
    else if(type.includes('雪'))art+=snow+(type==='雨夹雪'?'<path d="m16 23-2 5" stroke="#69d4ff" stroke-width="2"/>':'<circle cx="15.5" cy="28" r="1.6" fill="white"/>')
    else if(type==='冰雹')art+='<g fill="#caf1ff"><circle cx="8" cy="25" r="2"/><circle cx="16" cy="28" r="2"/><circle cx="24" cy="25" r="2"/></g>'
    else art+=lines+(type==='大雨'?'<path d="m11 28-1 2m10-6-2.5 6" stroke="#91e2ff" stroke-width="1.9"/>':'')
    return '<svg class="skyIcon" viewBox="0 0 32 32" stroke="none" aria-hidden="true">'+art+'</svg>'
  }
  function skyTemp(d,h){
    const {low,high}=F.c.weather(d)
    const ramp=(a,b,v)=>Math.round(a+(b-a)*(.5-.5*Math.cos(Math.PI*clamp(v,0,1))))
    if(h<6)return ramp(F.c.weather(Math.max(0,d-1)).high,low,(h+9)/15)
    if(h<=15)return ramp(low,high,(h-6)/9)
    return ramp(high,F.c.weather(d+1).low,(h-15)/15)
  }
  function skyName(){
    if(g.area==='wild'&&nowSpot())return nowSpot().name
    const p=self()
    return villageSpots.reduce((a,b)=>d2(a,p)<d2(b,p)?a:b).name
  }
  function skyToneName(a,h){
    return skyNight(h)?'moon':/雪|霜/.test(a.type)?'snow':a.mm||/雾|阴|沙尘/.test(a.type)?'rain':a.type==='晴'?'clear':'cloud'
  }
  function currentSky(){
    const a=testSky?.w||F.current(),h=testSky?.hour??g.time
    const t=testSky?Math.round((a.high+a.low)/2):skyTemp(g.day,h)
    return {a,h,t,tone:skyToneName(a,h),label:(testSky?'预览 · ':'')+skyLabel(currentEffect(a))+' '+t+'°'}
  }
  function paintWeather(){
    const {a,h,t,tone,label}=currentSky(),b=$('#almanac')
    b.dataset.skyTone=tone
    b.setAttribute('aria-label',label+'，展开天气与节气')
    b.title=label+'　点击查看天气'
    b.innerHTML=skyIcon(currentEffect(a),h)+'<span>'+(testSky?'预览 ':'')+t+'°</span><i></i>'
    body.dataset.weather=a.type
    setText('#weather',a.type+' '+a.low+'~'+a.high+'° ›')
  }
  function skyHero(compact=false){
    const {a,h,t,label}=currentSky()
    const shape=!compact&&a.shape&&!a.mm&&a.type!=='大雾'?' · '+a.shape:''
    return '<div class="skyHero"><div class="skyPlace">'+skyName()+'</div><div class="skyTemp">'+skyIcon(a.type,h)+'<span>'+t+'°</span></div><div class="skyState">'+(testSky?'预览 · ':'')+skyLabel(currentEffect(a))+shape+'　最高 '+a.high+'°　最低 '+a.low+'°</div></div>'
  }
  function skyHours(){
    const cells=Array.from({length:24},(_,i)=>{
      const k=Math.floor(g.time)+i,d=g.day+Math.floor(k/24),h=k%24
      const a=F.c.hourly(d,i?h:g.time),t=skyTemp(d,i?h:g.time)
      return '<div aria-label="'+h+' 时 '+a.type+' '+t+' 度" title="'+a.type+'"><span>'+(i?pad(h)+'时':'现在')+'</span>'+skyIcon(currentEffect(a),h)+'<strong>'+t+'°</strong></div>'
    })
    return '<div class="skyCard"><div class="skyNote">全天预报 · '+skyLabel(currentEffect(w))+'　'+advice()+'</div><div tabindex="0" aria-label="逐小时天气和气温，左右滚动" class="skyHours">'+cells.join('')+'</div></div>'
  }
  function skyDays(){
    const days=Array.from({length:10},(_,i)=>({d:g.day+i,...F.c.weather(g.day+i)}))
    const minT=Math.min(...days.map(a=>a.low)),maxT=Math.max(...days.map(a=>a.high))
    const mark=t=>100*(t-minT)/(maxT-minT||1)
    const rows=days.map((a,i)=>{
      const l=mark(a.low),r=mark(a.high),t=mark(skyTemp(g.day,g.time))
      const bar='<i><b style="left:'+l+'%;right:'+(100-r)+'%;background:linear-gradient(90deg,hsl('+clamp(186-4.7*a.low,18,208)+' 86% 68%),hsl('+clamp(162-4.7*a.high,18,208)+' 99% 62%))"></b>'+(!i?'<em style="left:'+t+'%"></em>':'')+'</i>'
      return '<button class="skyRow" data-day="'+i+'" title="'+(i?'选择这一天':'今天')+'"><span>'+(i===0?'今天':i===1?'明天':short(a.d))+'</span>'+skyIcon(currentEffect(a))+'<span>'+skyLabel(currentEffect(a))+'</span><small>'+(a.mm?a.mm+' mm':a.frost?'有霜':a.wind+' 级')+'</small><span>'+a.low+'°</span>'+bar+'<span>'+a.high+'°</span></button>'
    })
    return '<div class="skyCard"><div class="skyTitle">10 日天气预报</div>'+rows.join('')+'</div>'
  }
  function calendarPage(){
    const luna=valleyLunar(g.day,g.time,cal.term)
    const moonBlock='<section class="skyCard lunar"><div class="skyTitle">农历'+luna.text+' · '+luna.phase+'　亮面 '+Math.round(luna.illum*100)+'%</div><div>约 '+luna.rise+' 月升　'+luna.set+' 月落</div>'+(!inside()?'<div class="skyLinks">'+['上弦月','满月','下弦月','晚霞'].map(t=>'<button data-phase="'+t+'">'+t+'</button>').join('')+'</div><small>点选预览，不改变日期和存档</small>':'')+'</section>'
    const terms=F.c.terms.map((v,i)=>(i%6?'':'<b>'+v.season+'</b>')+'<button data-term="'+i+'" class="'+(cal.term===i?'active':'')+'">'+v.name+'</button>').join('')
    const metrics=[['当前风力',Math.round(F.current().wind)+' 级'],['今日降水',w.mm+' mm'],['地面积雪',Math.round(g.snow)+' mm'],['车速',pct(F.road())]]
    const stats='<div class="skyMetrics">'+metrics.map(([a,b])=>'<div><span>'+a+'</span><strong>'+b+'</strong></div>').join('')+'</div>'
    const timeChoices=(inside()?'':[[6.8,'清晨'],[12,'正午'],[cal.season==='冬'?17.3:cal.season==='夏'?19.2:18.5,'傍晚'],[23.5,'深夜']].filter(([h])=>h>g.time).map(([h,n])=>'<button data-wait="'+h+'">等到'+n+'</button>').join(''))
    const rateBar='<section class="skyCard rateBox"><span id="rateHint">自然昼夜 · 一天约 '+(24/g.rate)+' 分钟</span><div>'+[1,3,6,12].map(n=>'<button data-rate="'+n+'" aria-pressed="'+(n===g.rate)+'">'+n+'×</button>').join('')+'</div></section>'
    const later=timeChoices?'<div class="skyLinks later">'+timeChoices+'</div>':''
    const skyButtons=inside()?'<button data-go="map">出门看天</button>':'<button id="lookSky">抬头看天</button><button id="randomSky" title="就地切换并保存天气">随机天气</button><button id="seeSky">昼夜和四季</button>'
    return skyHero()+'<div class="skyLinks">'+skyButtons+'<button id="jumpTerms">二十四节气 ↓</button></div>'+moonBlock+holidayCalendar()+skyHours()+stats+rateBar+later+skyDays()+
      '<div class="skyCard" id="solarTerms"><div class="skyTitle">二十四节气　·　'+termName()+'第 '+(cal.offset+1)+' 天</div><div class="terms">'+terms+'</div><div class="skyNote">点日期或节气可随时快进。庄稼按天生长，雨雪和霜冻会影响收成。</div>'+
      '<div class="spread"><button class="solid" data-day="1">到明早</button><button class="soft" data-day="'+F.next()+'">'+F.next()+' 天后 · '+F.c.terms[(cal.term+1)%24].name+'</button></div></div><div class="skyFoot">农事和路况按全天预报结算。</div>'
  }
