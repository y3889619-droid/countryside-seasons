// Daily water balance and crop response. All yields, prices and field sizes are gameplay units.
function makeFarm(saved,seed){
  const cropNames={potato:'洋芋',corn:'玉米'},keys=Object.keys(cropNames)
  const g=saved||{version:4,seed,day:80,time:8,area:'home',x:.05,y:-1.69,yaw:.26,energy:100,coins:168,
    stock:{potato:24,corn:12},bag:{potato:0,corn:0},fields:{potato:null,corn:null},soil:53,snow:0,
    seeds:{potato:24,corn:24},fert:24,hay:99,tank:3,meals:12,wood:30,coal:30,veg:18,jars:0,feed:-1,
    log:[],cleared:-1,woodDay:-1,rest:-1,manure:0,pay:0}
  g.coal??=7;g.heat??=0;g.kang??=0;g.veg??=3;g.watered??=-1;g.warmDay??=-1;g.pickedDay??=-1;g.sheepFeed??=-1;g.hotMeal??=-1
  g.channel??='natural';g.yardClear??=false;g.pond??=0;g.banks??={potato:0,corn:0}
  // Former saves tracked both a house pen and the roadside herd. Keep the
  // most recent care dates for the single family herd without taking more hay.
  g.feed=g.yardFeed=Math.max(g.feed??-1,g.yardFeed??-1)
  g.watered=g.yardWater=Math.max(g.watered??-1,g.yardWater??-1)
  // Keep the legacy save key inert. A separate household reserve covers shortfalls;
  // market inventory, earnings, field moisture and cistern levels still reflect actual changes.
  g.energy=100
  const use=(key,n=1,store=g)=>{store[key]=Math.max(0,(store[key]||0)-n)}
  const c=meadowClimate(g.seed,{elevation:1815}),cal=()=>c.calendar(g.day),weather=()=>c.weather(g.day)
  // Instantaneous conditions are derived, never written to the save or applied twice to fields.
  let observedDay,observedHour,observation
  function invalidateWeather(){observedDay=undefined}
  function current(){
    if(observedDay!==g.day||observedHour!==g.time){
      observation=c.hourly(g.day,g.time)
      observedDay=g.day;observedHour=g.time
    }
    return observation
  }
  const clip=(n,a=0,b=100)=>Math.min(b,Math.max(a,n)),round=Math.round
  const stamp=day=>{const a=c.calendar(day);return a.month+'月'+a.date+'日'}
  const write=(txt,day=g.day)=>{g.log.unshift(stamp(day)+'　'+txt);g.log.length=Math.min(16,g.log.length)}
  g.grain??={wheat:0,buckwheat:0}
  const sum=a=>a.potato+a.corn+(a===g.stock?g.grain.wheat+g.grain.buckwheat:0)
  const forecast=()=>Array.from({length:7},(_,i)=>({d:g.day+i,...c.weather(g.day+i)}))
  const starts=Array.from({length:365},(_,d)=>d).filter(d=>c.calendar(d).offset===0)
  const until=term=>((starts[term]-g.day%365+364)%365)+1
  const next=()=>cal().length-cal().offset
  const road=()=>weather().travel*(1-g.pond*.0016)*(g.snow>=15&&g.cleared!==g.day?.68:1)
  const heavy=w=>/雷雨|冰雹|大雨|大雪|沙尘/.test(w.type)||w.wind>=7
  const waterName=w=>w<25?'干旱':w<40?'偏干':w>84?'过湿':'适宜'
  const stage=(k,f)=>!f?'待播':f.progress>=1?'成熟':f.progress<.1?'萌芽':f.progress<.35?'苗期':f.progress<.58?(k==='corn'?'拔节':'现蕾'):f.progress<.8?(k==='corn'?'抽穗':'结薯'):(k==='corn'?'灌浆':'膨大')
  const potential=(k,f)=>!f?0:round((k==='potato'?405:148)*(f.fert?1.12:1)*(1-f.loss)*(f.strain===0?.91:f.strain===2?1.16:1))
  const ready=f=>f&&(f.progress>=1||g.day%365>=246&&f.progress>=.64)
  const yieldOf=(k,f)=>!f?0:Math.max(1,round(potential(k,f)*Math.min(1,f.progress**1.6)))
  function hurt(f,reason,n){
    const actual=clip(n,0,.96-f.loss)
    f.damage[reason]=(f.damage[reason]||0)+actual;f.loss+=actual
  }
  function grow(w,k,f){
    const age=g.day-f.day,avg=(w.low+w.high)/2,p=f.progress,corn=k==='corn'
    if(p>=1){
      if(w.mm>=13)hurt(f,'秋雨',.018)
      if(g.day-f.ripe>16)hurt(f,'过熟',.006)
      if(w.low< -3)hurt(f,'冻害',.025)
      return
    }
    const exposed=p>.09,critical=corn?p>.53&&p<.84:p>.38&&p<.91
    if(f.water<28)hurt(f,'干旱',(28-f.water)/28*(critical?.006:.0024))
    if(g.banks[k]>28&&g.pond>24)hurt(f,'冲刷',g.banks[k]*g.pond*.00000155)
    if(f.water>86)hurt(f,'积水',(f.water-86)/14*(corn?.004:.009))
    if(exposed&&w.frost)hurt(f,'霜冻',clip((2-w.low)*.009,.006,.082)*(p>.9?.48:1))
    if(exposed&&w.type==='冰雹')hurt(f,'冰雹',critical?.135:.075)
    if(exposed&&w.wind>=6)hurt(f,'风害',.006*(corn&&p>.5?2.2:1))
    if(w.high>=(corn?33:29))hurt(f,'热害',critical?.009:.003)
    if(age>30&&!f.weed&&p<.75)hurt(f,'草荒',.00125)
    // Early varieties. Accumulated effective heat plus a day-length baseline, capped by age.
    const heat=clip((avg-(corn?6:4))/(corn?10:12),0,1.32)
    const rate=(.31+.69*heat)*(f.water<18?.79:f.water>90?.87:1)
    const pace=f.strain===0?1.12:f.strain===2?.90:1
    f.progress=Math.min(1,pace*(age+1)/(corn?132:127),p+pace*rate/(corn?139:135))
    if(f.progress>=1){f.ripe=g.day+1;write(cropNames[k]+'成熟，趁晴收获',f.ripe)}
  }
  function morning(w){
    const t=(w.low+w.high)/2,solid=w.type==='雨夹雪'?w.mm*.46:/雪/.test(w.type)?w.mm:0
    const melt=Math.min(g.snow/9,Math.max(0,t*.63+w.high*.08))
    g.snow=clip(g.snow+9*(solid-melt)-.25,0,180)
    if(solid>0||g.snow<2){g.yardClear=false;g.cleared=-1}
    else if(g.cleared===g.day-1)g.cleared=g.day
    const wet=(w.mm-solid+melt)*.90,evap=Math.max(.07,(t+3)*.089+w.wind*.104)*(w.mm?.53:w.type==='晴'?1.16:.93)
    const balance=(water,crop)=>clip(water+wet-evap*crop-Math.max(0,water-76)*.24,4,100)
    // Runoff after saturation. Thaw can leave puddles even on a clear day.
    const diverted=g.channel==='drain'?.38:g.channel==='cistern'&&g.tank<6?.61:keys.includes(g.channel)?.88:1
    const runoff=(wet*(.73+g.soil/170)+Math.max(0,wet+g.soil-80)*.36)*diverted
    const pond0=g.pond
    g.pond=clip(g.pond*(t<=0?.77:.64)+Math.max(0,runoff-.45)*2.25-evap*1.3)
    if(wet>=10&&runoff+pond0*.21>15){
      for(const k of keys){
        const old=g.banks[k]
        const n=clip((runoff+pond0*.21-14)*(k==='potato'?2.95:2.33)*(w.type==='雷雨'?1.18:1),2,100)
        g.banks[k]=clip(old+n)
        if(old<60&&g.banks[k]>=60)write(cropNames[k]+'田埂被冲出缺口，雨后尽快修复')
      }
    }
    g.soil=balance(g.soil,.73)
    if(wet>=6||g.channel==='cistern'&&wet>=2)g.tank=Math.min(6,g.tank+(g.channel==='cistern'?2:1))
    for(const k of keys){const f=g.fields[k];if(f){const extra=g.channel===k?Math.min(20,wet*.64):g.channel==='drain'?-Math.min(9,wet*.22):0
        f.water=clip(balance(f.water,f.progress<.16?.76:f.progress<.89?1.04:.85)+extra,4,100)}}
  }
  function advance(n){
    let rain=0,ice=0,frost=0,fed=0,used=0
    for(let i=0;i<n;i++){
      const w=weather()
      for(const k of keys){
        const f=g.fields[k];if(!f)continue
        grow(w,k,f)
      }
      if(g.feed!==g.day){use('hay');fed++}
      g.day++;g.time=7.5
      const a=weather()
      morning(a);rain+=a.mm;ice+=+(a.type==='冰雹');frost+=+a.frost
      const housed=g.heat>=35||g.kang>=25
      g.heat=clip(g.heat-56);g.kang=clip(g.kang-49)
      if(a.low<=-6&&!housed){
        use('wood');used++
      }
    }
    let report=n+' 天 · 降水 '+(+rain.toFixed(1))+' mm'+(frost?' · 霜冻 '+frost+' 天':'')+(ice?' · 冰雹 '+ice+' 天':'')
    write(report+(fed?' · 代喂 '+fed+' 槽':'')+(used?' · 用柴 '+used+' 捆':''))
    return report
  }
  const quote=()=>{const peak=[14,15,16].includes(cal().term);return {potato:peak?.85:1.05,corn:peak?1.06:1.2,wheat:peak?1.21:1.34,buckwheat:peak?1.94:2.18}}
  const income=()=>round(g.stock.potato*quote().potato+g.stock.corn*quote().corn+g.grain.wheat*quote().wheat+g.grain.buckwheat*quote().buckwheat+g.jars*12)
  const total=()=>sum(g.stock)+g.jars
  function ops(place=g.area){
    const list=[]
    function add(id,label,target,time,note,price=0){
      list.push({id,label,target,cost:0,time,note,block:'',price})
    }
    if(place==='home'){
      add('inside','进屋','inside',0,'做饭、围炉、上炕陪猫歇一歇')
      add('garden','摘菜','garden',.4,'菜园收鲜菜 3 份')
      for(const k of keys){
        const f=g.fields[k],name=cropNames[k],corn=k==='corn',water=f?f.water:g.soil
        if(g.banks[k]>=1)add('repair-'+k,'修补'+name+'田埂','bank'+k,1.3,'冲损 '+round(g.banks[k])+'% · 堵住缺口，减少雨水冲刷')
        if(!f){
          add('sow-'+k,'种'+name,k,2.2,waterName(water)+'，墒情 '+round(water)+'% · 低温会减慢生长')
        }else{
          if(water>64)add('drain-'+k,name+'地排水',k,1,'排出积水，减少涝害')
          if(f.progress<1){
            add('fert-'+k,'给'+name+'施肥',k,1,f.fert?'已施肥 · 补施不叠加增产':'产量上限提高 12%')
            add('weed-'+k,name+'地除草',k,1.5,'清理杂草，避免草荒减产')
            add('water-'+k,'给'+name+'补水',k,1.2,'墒情 '+round(water)+'% · 过湿会引起涝害')
          }
          add('harvest-'+k,(f.progress<1?'提前':'')+(corn?'掰玉米':'挖洋芋'),k,3,'可收 '+yieldOf(k,f)+' 斤'+(f.progress<1?' · 抢收后可重新播种':''))
        }
      }
      if(g.pond>3)add('ditch','疏通排水沟','sluice',1.1,'排掉院子和田边的积水，降低冲刷风险')
      if(g.snow>=2&&!g.yardClear)add('yard','清扫院内积雪','yard',.8,'清出屋门到车棚的路')
      if(sum(g.bag))add('store','收成入库','store',.5,'搬运 '+sum(g.bag)+' 斤，入库后去集市卖')
      if(g.snow>=2&&g.cleared!==g.day)add('clear','清扫积雪','gate',.9,'清理车道，减轻积雪带来的减速')
      add('wood','劈柴','wood',1.3,'劈开木段，备下 8 捆炉柴')
      add('pickle','腌一坛菜','store',.7,'用洋芋换菜腌制 · 集市卖 12 元')
      for(const [dest,title,desc] of [['drain','向外排涝','分流雨水，减少积水和冲刷'],['cistern','往水窖蓄水','小雨也能补窖，满窖后溢流'],['potato','引向洋芋地','来水补墒，连雨时当心涝害'],['corn','引向玉米地','来水补墒，连雨时当心涝害'],['natural','恢复自然流向','撤去分水闸，让雨水顺坡流动']]){
        if(dest!==g.channel)add('channel-'+dest,'改水道 · '+title,'sluice',1.4,desc)
      }
    }else if(place==='room'){
      add('cook','做洋芋烩菜','cook',.65,'生火、翻炒，留一份热饭')
      add('eat','吃饭','eat',.32,'坐下来吃碗热饭')
      add('tea','围炉煮茶','tea',.55,'水壶烧开，捧杯喝口热茶')
      add('fire','烤火','fire',.4,'坐在炉旁，伸手烤火')
      add('sit',!g.roomKey||g.roomKey==='main'?'坐沙发看电视':'坐下歇脚','sit',0,'坐稳后可按 E 或点起身离开')
      add('pet','撸猫','pet',.28,'坐到炕沿，摸摸猫脑袋')
      add('nap','上炕睡觉','nap',0,'自动上炕盖好被子，醒来或睡到明早由你决定')
      add('light',g.heat>=8?'添柴':'点燃火炉','light',.25,'添一捆柴，暖暖屋子')
      add('coal','给炉子添煤','coal',.16,'炉温提高，夜里能保暖')
      add('kang','烧热土炕','kang',.48,'添煤烧火，暖炕过夜')
      add('warm','上炕歇脚','warm',.7,'烧暖土炕，歇一歇')
      add('out','出门','out',0,'回到院里')
    }else if(place==='floor'){
      add('bale','翻晒捆草','bale',.6,'捆一捆草料，带回去喂牛羊')
    }else if(place==='pasture'){
      add('flock','给西棚的羊添草','flock',.35,'五只羊')
      add('trough','给西棚的羊加水','trough',.23,'给西棚水槽加满水')
    }else if(place==='eastpen'){
      add('eastfeed','给东棚的羊添草','eastfeed',.35,'四只羊')
      add('eastwater','给东棚的羊加水','eastwater',.23,'给东棚水槽加满水')
    }else if(place==='midpen'){
      add('yardfeed','给自家牛添草','yardfeed',.5,'下坡中棚 · 六头牛 · 喂三次得一袋农肥')
      add('yardwater','给自家牛加水','yardwater',.25,'给中棚水槽加满水')
    }else if(place==='coop'){
      add('seed','买种薯和玉米种','seed',.2,'两种各 1 份',36)
      add('fert','买肥料','fert',.2,'肥料 2 袋',28)
      add('hay','买草料','hay',.2,'草料 14 槽',16)
      add('work','帮合作社码草料','hay',2.4,'挣 24 元工钱')
    }else if(place==='market'){
      add('sell','卖出全部库存','sell',.4,'粮食 '+sum(g.stock)+' 斤、腌菜 '+g.jars+' 坛 · 收入 '+income()+' 元')
      add('fuel','买煤和柴','buy',.2,'煤 8 块 · 柴 4 捆',18)
      add('groceries','买菜备饭','buy',.2,'鲜菜 5 份 · 洋芋 10 斤',16)
      add('buy','买干粮','buy',.2,'干粮 3 份',15)
    }else if(place==='lookout'){
      add('view','看群山','view',0,'从山坡俯瞰村路与农院')
      add('rest','坐长凳歇脚','rest',0,'坐着听风看云，想走再起身')
    }
    if(place!=='room')add('eat','吃干粮',null,.1,'随身带着的干粮')
    if(place==='home')add('sleep','回屋睡觉','sleep',0,'躺下后可选择睡到明早')
    return list
  }
  function run(id,place=g.area,liveTime=false){
    if(id==='night')id='nap' // old queued sleep action
    const t=ops(place).find(v=>v.id===id)
    if(!t)return '这里没有这项活动'
    if(id==='sleep'||id==='nap'){
      if(id==='nap')write('蜷在暖炕上，一觉睡到清晨')
      if(g.time<7.5){g.time=7.5;return '天亮了，新的一天开始了'}
      return advance(1)
    }
    if(liveTime)t.time=0
    const paid=Math.min(g.coins,t.price)
    use('coins',t.price)
    const [verb,k]=id.split('-'),f=g.fields[k]
    let msg=t.label+(paid?' · 花费 '+paid+' 元':'')+(paid<t.price?' · 余款已补足':'')
    if(g.heat>0)g.heat=clip(g.heat-t.time*4)
    if(g.kang>0)g.kang=clip(g.kang-t.time*2.2)
    if(['coal','kang','cook','warm','tea','fire'].includes(id)&&g.heat<8){use('wood');g.heat=46}
    switch(verb){
      case 'light':use('wood');g.heat=clip(g.heat+46);break
      case 'coal':use('coal');g.heat=clip(g.heat+58);break
      case 'kang':use('coal');g.kang=93;break
      case 'cook':use('veg');use('potato',2,g.stock);g.hotMeal=g.day;g.meals++;g.supper={day:g.day,fresh:g.pickedDay===g.day};msg='烩菜出锅了，回堂屋茶几边趁热吃';break
      case 'warm':g.kang=Math.max(60,g.kang);g.warmDay=g.day;break
      case 'tea':g.cups=(g.cups||0)+1;g.heat=Math.max(44,g.heat);msg='壶里的水开了，喝一口热茶';break
      case 'fire':g.heat=Math.max(58,g.heat);msg='炉火噼啪响，手心烤暖了';break
      case 'sit':g.rest=g.day;break
      case 'pet':msg='从炕沿站起身';break
      case 'groceries':g.veg+=5;g.stock.potato+=10;break
      case 'fuel':g.coal+=8;g.wood+=4;break
      case 'garden':g.veg+=3;g.pickedDay=g.day;break
      case 'eastfeed':g.eastFeed=g.day;use('hay');break
      case 'eastwater':g.eastWater=g.day;break
      case 'bale':g.baledDay=g.day;g.hay++;msg='晒好的草料已捆好，草料 +1';break
      case 'yardfeed':g.feed=g.yardFeed=g.day;use('hay');if(++g.manure>=3){g.fert++;g.manure=0;msg+=' · 得农肥 1 袋'}break
      case 'yardwater':g.watered=g.yardWater=g.day;break
      case 'flock':g.sheepFeed=g.day;use('hay');break
      case 'trough':g.sheepWater=g.day;break
      case 'sow':use(k,1,g.seeds);g.fields[k]={day:g.day,water:g.soil,progress:0,loss:0,damage:{},weed:false,fert:false};msg=cropNames[k]+'已播种，留意墒情和晚霜';break
      case 'fert':if(k){use('fert');f.fert=true}else g.fert+=2;break
      case 'weed':f.weed=true;break
      case 'yard':g.yardClear=true;break
      case 'channel':g.channel=k;if(k==='drain')g.pond*=.42;break
      case 'repair':g.banks[k]=0;break
      case 'ditch':g.pond=3;g.soil=Math.min(70,g.soil);for(const a of keys)if(g.fields[a])g.fields[a].water=Math.min(72,g.fields[a].water);break
      case 'drain':f.water=64;break
      case 'water':use('tank');f.water=clip(f.water+25);break
      case 'harvest':{
        const qty=yieldOf(k,f);g.bag[k]+=qty;g.fields[k]=null
        msg=cropNames[k]+'收了 '+qty+' 斤 · 记得入库'
        if(k==='corn'&&f.progress>.18){const hay=round(14*f.progress);g.hay+=hay;msg+=' · 秸秆备草 '+hay+' 槽'}
        break
      }
      case 'store':for(const k of keys){g.stock[k]+=g.bag[k];g.bag[k]=0}break
      case 'clear':g.cleared=g.day;break
      case 'wood':g.woodDay=g.day;g.wood+=8;break
      case 'pickle':use('potato',6,g.stock);g.jars++;break
      case 'seed':g.seeds.potato++;g.seeds.corn++;break
      case 'hay':g.hay+=14;break
      case 'work':g.workDay=g.day;g.coins+=24;msg='帮忙码完草料，拿到 24 元工钱';break
      case 'sell':{const gain=income();msg='卖出库存 · 收入 '+gain+' 元';g.coins+=gain;g.pay+=gain;g.stock={potato:0,corn:0};g.grain={wheat:0,buckwheat:0};g.jars=0;break}
      case 'buy':g.meals+=3;break
      case 'rest':g.rest=g.day;break
      case 'eat':
        use('meals')
        if(place==='room'){
          msg='一碗热饭吃完了'
          if(g.supper?.day===g.day){
            const fresh=g.supper.fresh
            g.familyMeals=(g.familyMeals||0)+1
            if(fresh)g.gardenMeals=(g.gardenMeals||0)+1
            msg=(fresh?'自家摘的菜格外鲜':'一锅热烩菜端上桌')+' · 围桌吃饭第 '+g.familyMeals+' 回'
            g.lastSupper=g.day;delete g.supper
          }
        }
        break
    }
    if(t.price)g.supplies=(g.supplies||0)+2
    g.time+=t.time
    if(g.time>=24){const hour=g.time-24;advance(1);g.time=hour}
    write(msg);return msg
  }
  if(!saved){
    // Start in a mild, workable part of Grain Rain. The following days are not rerolled.
    const start=Array.from({length:14},(_,i)=>76+i).find(day=>{const w=c.weather(day);return !heavy(w)&&w.low>=2&&w.wind<6&&!w.mm&&w.high+w.low>=16})
    g.day=start??80;write('谷雨开局 · 农资齐备，随时可以下地')
  }
  return {g,c,cal,weather,current,invalidateWeather,road,ops,run,advance,stamp,keys,cropNames,waterName,stage,potential,ready,yieldOf,forecast,next,until,sum,write,income,total,quote,heavy}
}


