  let testSky=null,returnCam=null
  const seasons={'春花':['春',5],'夏野':['夏',10],'秋色':['秋',15],'雪原':['冬',20]}
  const samples={'春花':[2,0,0],'夏野':[2,0,0],'秋色':[3,0,0],'雪原':[2,0,0],'晴':[1,0,0],'卷云':[3,0,0],'积云':[2,0,0],'阴':[3,0,0],'小雨':[2,2,6],'大雨':[5,38,82],'雷雨':[6,45,94],'大雾':[1,0,13],'霜冻':[2,0,0],'小雪':[2,1.6,0],'大雪':[5,13,0]}
  const sampleClouds={
    晴:{cover:.015,cirrus:.15,stratus:0,scale:1.18},
    卷云:{cover:.115,cirrus:1,stratus:0,scale:1.29},
    积云:{cover:.34,cirrus:.07,stratus:0,scale:.85},
    阴:{cover:.74,cirrus:0,stratus:.96,scale:1.22},
    小雨:{cover:.76,cirrus:0,stratus:.86,scale:1.16},
    雷雨:{cover:.98,cirrus:0,stratus:1,scale:.66}
  }
  let choices=[]
  function randomSky(){
    const previous=testSky?.name||F.current().type
    if(!choices.some(k=>k!==previous))choices=['晴','卷云','积云','阴','小雨','雷雨','大雾','大雪','晚霞']
    const available=choices.filter(k=>k!==previous)
    const name=available[Math.floor(Math.random()*available.length)]
    choices=choices.filter(k=>k!==name)
    return name
  }
  function weatherSample(type){
    const [wind,mm,pond]=samples[type],snow=type.includes('雪'),frost=type==='霜冻'||snow
    const amount=snow?['大雪','雪原'].includes(type)?94:12:0
    const climate={type:seasons[type]?'晴':type==='卷云'||type==='积云'?'多云':type,
      wind,mm,frost,low:frost?-9:11,high:frost?0:23,...sampleClouds[type]}
    const sample={...cal,w:climate,pond,snow:amount,season:snow?'冬':frost?'秋':'夏',term:snow?20:frost?17:10,offset:5,length:15,hour:12,moisture:pond?88:42}
    if(seasons[type])[sample.season,sample.term]=seasons[type]
    return sample
  }
  function applySample(sample){
    testSky=sample
    const {pond,snow}=sample
    updateBanks({...g,banks:pond>80?{corn:80,potato:100}:g.banks,pond,snow},sample.w)
    forceFrame=true
  }
  const hoursPreview={'朝阳':6.8,'白天':12,'晚霞':19.2,'星空':23.5}
  function previewWeather(type){
    if(mode==='map')return
    if(!testSky){
      returnCam={camStyle,distance,az,pitch}
      release();cancel();$('#tip').hidden=true
      body.dataset.preview='yes';$('#preview').hidden=false
      if(inside())setCam(0)
      else if(home()){setCam(0);distance=14.7;pitch=.255}
      else if(camStyle!==5){camStyle=1;distance=Math.max(5.4,distance)}
    }
    const random=type==='随机天气'
    if(random)type=randomSky()
    const h=hoursPreview[type]
    if(h!==undefined){
      const a=weatherSample('晴');a.hour=h
      if(type!=='星空')Object.assign(a.w,{type:'多云',cover:.31,cirrus:.52,scale:.89})
      applySample(a);lookUpSky(h,a.term,true)
    }else{
      applySample(weatherSample(type))
      if(!seasons[type]){
        lookUpSky(testSky.hour,testSky.term,true)
        pitch=type==='卷云'||type==='积云'||type==='晴'?-.31:-.083
        distance=9
        camFollow(1,true)
      }else if(camStyle===6){setCam(home()?0:1);pitch=.14;camFollow(1,true)}
    }
    testSky.name=type
    $('#preview span').textContent=type+'预览 · 不改变存档'
    $('#sunChoices').innerHTML=Object.keys(hoursPreview).map(name=>'<button data-sky="'+name+'" class="'+(name===type?'selected':'')+'">'+name+'</button>').join('')
    $('#skyChoices').innerHTML='<button data-sky="随机天气">随机天气</button>'+Object.keys(samples).map(name=>'<button data-sky="'+name+'" class="'+(name===type?'selected':'')+'">'+name+'</button>').join('')
    $('#endSky').textContent='返回实况'
    paintWeather()
  }
  function endPreview(){
    if(mode==='map')return setMapWeather('实况')
    if(!returnCam)return
    testSky=null;delete body.dataset.preview;$('#preview').hidden=true
    ;({camStyle,distance,az,pitch}=returnCam)
    returnCam=null
    refresh();camFollow(1,true);sync()
  }
  $('#sunChoices').onclick=$('#skyChoices').onclick=e=>{if(e.target.dataset.sky)previewWeather(e.target.dataset.sky)}
  $('#endSky').onclick=endPreview

  // Map previews share the weather simulation but never take over the camera or save.
  const mapConditions={
    '实况':'<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="9"/>',
    '晴':'<circle cx="12" cy="12" r="5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    '大雨':'<path d="M5 14a4 4 0 0 1 1-8 6 6 0 0 1 11 1 3.6 3.6 0 0 1 2 7M9 13l-2 6m6-6-3 9m7-9-2 6"/>',
    '雷雨':'<path d="M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.6 3.6 0 0 1 1 7m-6-4-4 6h6l-4 6"/>',
    '大雾':'<path d="M5 10a3 3 0 0 1 2-5 5 5 0 0 1 9 2 3 3 0 0 1 4 3M3 14h18M6 18h5m3 0h4M9 22h6"/>',
    '大雪':'<path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3-1-1-4m12 14-1-4 3-1M4 14l3 1-1 4M18 5l-1 4 3 1"/>',
    '霜冻':'<path d="M14 5a3 3 0 1 0-6 0v8a5 5 0 1 0 6 0ZM11 9v8m6-10h4m-4 4h2"/><circle cx="11" cy="17" r="1.4"/>'
  }
  const mapClimate=document.createElement('section')
  mapClimate.id='mapClimate'
  mapClimate.hidden=true
  mapClimate.setAttribute('aria-label','地图天气与四季预览，不改变存档')
  mapClimate.innerHTML=
    '<div id="mcHeader"></div><div class="mcLine"><b>四季预览</b><label class="mcSeason"><select id="mapSeason" aria-label="地图季节" title="预览四季景色"><option value="" disabled>四季</option>'+
    Object.values(seasons).map(([s],i)=>'<option value="'+s+'">'+['春花','夏野','秋色','冬雪'][i]+'</option>').join('')+
    '</select></label></div><div class="mcTabs">'+Object.entries(mapConditions).map(([type,icon])=>
      '<button type="button" data-map-sky="'+type+'" title="'+(type==='实况'?'恢复游戏天气':'预览'+type+'，不改变存档')+'">'+skyIcon(type==='实况'?w.type:type)+type+'</button>'
    ).join('')+'</div><label class="mcPicker"><select id="mapCondition" aria-label="地图天气">'+
    Object.keys(mapConditions).map(type=>'<option value="'+type+'">'+(type==='实况'?type:'预览 · '+type)+'</option>').join('')+'</select></label>'
  $('#overlay').append(mapClimate)
  const seasonPicker=$('#mapSeason'),skyPicker=$('#mapCondition')
  function setMapWeather(type,season=testSky?.season||cal.season){
    if(type==='实况'){
      testSky=null
      updateBanks(g,w);forceFrame=true
    }else{
      if(type==='大雪')season='冬'
      if(type==='霜冻'&&season!=='春')season='秋'
      if((type==='大雨'||type==='雷雨')&&season==='冬')season='夏'
      const sky=weatherSample(type)
      const [,term]=Object.values(seasons).find(([s])=>s===season)
      sky.season=season;sky.term=type==='霜冻'&&season==='秋'?17:term
      if(season==='冬'&&type!=='大雪'){
        sky.snow=53;sky.w.low=-10;sky.w.high=1
      }
      applySample(sky)
    }
    setText('#road',testSky?'预览 · '+testSky.w.type+'　不改存档':F.current().type+' · 车速 '+pct(F.road()))
    paintWeather()
    mapClimate.dataset.skyTone=currentSky().tone
    $('#mcHeader').innerHTML='<div class="mcCap">'+(testSky?'天气预览 · 不改变存档':'游戏实况 · '+hour())+'<button id="foldSky" aria-label="收起天气">×</button></div>'+skyHero(true)
    $('#foldSky').onclick=()=>showMapSky(false)
    skyPicker.value=type
    seasonPicker.value=testSky?.season||''
    mapClimate.dataset.sky=type
    for(const button of mapClimate.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.mapSky===type))
  }
  seasonPicker.onchange=()=>{
    const season=seasonPicker.value
    const current=testSky?.w.type
    const keep=current==='大雾'||(season!=='冬'&&(current==='大雨'||current==='雷雨'))
    setMapWeather(keep?current:season==='冬'?'大雪':'晴',season)
  }
  skyPicker.onchange=()=>setMapWeather(skyPicker.value)
  mapClimate.onclick=e=>{
    const button=e.target.closest('button[data-map-sky]')
    if(button)setMapWeather(button.dataset.mapSky)
  }
  mapClimate.onkeydown=e=>{
    if(e.key===' '||e.key.startsWith('Arrow')||e.key==='Enter')e.stopPropagation()
  }
  function showMapSky(open){
    mapClimate.hidden=!open
    $('#almanac').setAttribute('aria-expanded',String(open))
  }
  document.addEventListener('pointerdown',e=>{
    if(!mapClimate.hidden&&!mapClimate.contains(e.target)&&!$('#almanac').contains(e.target))showMapSky(false)
  },true)
  function enterMapWeather(){
    const b=mapClimate.querySelector('[data-map-sky="实况"]')
    b.innerHTML=skyIcon(F.current().type,g.time)+'实况';b.title='恢复游戏天气 · '+F.current().type
    setMapWeather('实况');showMapSky(false)
  }
  function leaveMapWeather(){
    if(testSky)setMapWeather('实况')
    showMapSky(false)
  }
