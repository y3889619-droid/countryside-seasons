// Daily water balance and crop response. All yields, prices and field sizes are gameplay units.
function makeFarm(saved,seed){
  const cropNames={potato:'洋芋',corn:'玉米'},keys=Object.keys(cropNames)
  const g=saved||{version:4,seed,day:80,time:8,area:'home',x:.05,y:-1.69,yaw:.26,energy:100,coins:168,
    stock:{potato:24,corn:12},bag:{potato:0,corn:0},fields:{potato:null,corn:null},soil:53,snow:0,
    seeds:{potato:1,corn:1},fert:1,hay:6,tank:3,meals:1,wood:4,jars:0,feed:-1,
    log:[],cleared:-1,woodDay:-1,rest:-1,manure:0,pay:0}
  g.coal??=7;g.heat??=0;g.kang??=0;g.veg??=3;g.watered??=-1;g.warmDay??=-1;g.pickedDay??=-1;g.sheepFeed??=-1;g.hotMeal??=-1
  g.channel??='natural';g.yardClear??=false;g.pond??=0;g.banks??={potato:0,corn:0}
  // Former saves tracked both a house pen and the roadside herd. Keep the
  // most recent care dates for the single family herd without taking more hay.
  g.feed=g.yardFeed=Math.max(g.feed??-1,g.yardFeed??-1)
  g.watered=g.yardWater=Math.max(g.watered??-1,g.yardWater??-1)
  const c=meadowClimate(g.seed,{elevation:1815}),cal=()=>c.calendar(g.day),weather=()=>c.weather(g.day)
  // Instantaneous conditions are derived, never written to the save or applied twice to fields.
  let observedDay,observedHour,observation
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
  const sum=a=>a.potato+a.corn
  const forecast=()=>Array.from({length:7},(_,i)=>({d:g.day+i,...c.weather(g.day+i)}))
  const starts=Array.from({length:365},(_,d)=>d).filter(d=>c.calendar(d).offset===0)
  const until=term=>((starts[term]-g.day%365+364)%365)+1
  const next=()=>cal().length-cal().offset
  const road=()=>weather().travel*(1-g.pond*.0016)*(g.snow>=15&&g.cleared!==g.day?.68:1)
  const heavy=w=>/雷雨|冰雹|大雨|大雪|沙尘/.test(w.type)||w.wind>=7
  const windowFor=k=>{const d=g.day%365;return d>=75&&d<=(k==='corn'?105:112)}
  const waterName=w=>w<25?'干旱':w<40?'偏干':w>84?'过湿':'适宜'
  const stage=(k,f)=>!f?'待播':f.progress>=1?'成熟':f.progress<.1?'萌芽':f.progress<.35?'苗期':f.progress<.58?(k==='corn'?'拔节':'现蕾'):f.progress<.8?(k==='corn'?'抽穗':'结薯'):(k==='corn'?'灌浆':'膨大')
  const potential=(k,f)=>!f?0:round((k==='potato'?405:148)*(f.fert?1.12:1)*(1-f.loss))
  const ready=f=>f&&(f.progress>=1||g.day%365>=246&&f.progress>=.64)
  const yieldOf=(k,f)=>round(potential(k,f)*Math.min(1,f.progress**1.6))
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
    f.progress=Math.min(1,(age+1)/(corn?132:127),p+rate/(corn?139:135))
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
        if(g.day%365>=280){write('已入冬，未收的'+cropNames[k]+'冻坏了');g.fields[k]=null}
      }
      if(g.feed!==g.day&&g.hay>0){g.hay--;fed++}
      g.day++;g.time=7.5;g.energy=100
      const a=weather()
      morning(a);rain+=a.mm;ice+=+(a.type==='冰雹');frost+=+a.frost
      const housed=g.heat>=35||g.kang>=25
      g.heat=clip(g.heat-56);g.kang=clip(g.kang-49)
      if(a.low<=-6&&!housed){
        if(g.wood>0){g.wood--;used++}else g.energy=83
      }
    }
    let report=n+' 天 · 降水 '+(+rain.toFixed(1))+' mm'+(frost?' · 霜冻 '+frost+' 天':'')+(ice?' · 冰雹 '+ice+' 天':'')
    write(report+(fed?' · 代喂 '+fed+' 槽':'')+(used?' · 用柴 '+used+' 捆':''))
    return report
  }
  const quote=()=>{const peak=[14,15,16].includes(cal().term);return {potato:peak?.85:1.05,corn:peak?1.06:1.2}}
  const income=()=>round(g.stock.potato*quote().potato+g.stock.corn*quote().corn+g.jars*12)
  const total=()=>sum(g.stock)+g.jars
  function ops(place=g.area){
    const w=weather(),a=cal(),list=[],mud=g.snow>6||w.mm>=10,curfew=a.season==='冬'?17.8:a.season==='夏'?20:19
    function add(id,label,target,energy,hrs,note,reason='',price=0,inside=false){
      const cost=Math.ceil(energy*(inside?1:w.cost)*(g.snow>=2&&!g.yardClear&&['yardfeed','store','wood'].includes(target)?1.22:1)),time=Math.round(hrs*(inside?1:1+(w.cost-1)*.54)*10)/10
      const block=reason||(price>g.coins?'钱不够':cost>g.energy?'体力不足，吃干粮或休息':time&&g.time<5.5&&place!=='room'?'天还没亮，稍后再下地':time&&g.time+time>(place==='room'?22:curfew)?'天快黑了，回家休息吧':'')
      list.push({id,label,target,cost,time,note,block,price})
    }
    if(place==='home'){
      add('inside','进屋','inside',0,0,'点炉、做饭、烧炕，进屋歇一歇')
      if(g.pickedDay!==g.day&&a.term>=7&&a.term<=16)add('garden','摘菜','garden',5,.4,'菜园收鲜菜 3 份，进屋能做饭',heavy(w)?'等风雨小些':'')
      for(const k of keys){
        const f=g.fields[k],name=cropNames[k],corn=k==='corn',water=f?f.water:g.soil
        const lock=heavy(w)?w.type+'，暂停下地':mud?'雨雪未退，等地面干些':water>88?(f?'土太黏，先排水':'地太湿，等土干些'):''
        if(g.banks[k]>=1)add('repair-'+k,'修补'+name+'田埂','bank'+k,10+Math.ceil(g.banks[k]/10),1.3,'冲损 '+round(g.banks[k])+'% · 堵住缺口，减少雨水冲刷',heavy(w)||w.mm>=10?'雨雪停后再修':g.snow>6||w.high<2?'等积雪融化、土壤解冻':'')
        if(!f){
          const fail=!windowFor(k)?(corn?'4 月 20 日至 5 月 20 日':'4 月 20 日至 5 月 27 日')+'可播':!g.seeds[k]?'去村合作社买种子':lock||((w.low+w.high)/2<(corn?7:5)?'气温低，等回暖':'')
          add('sow-'+k,'种'+name,k,20,2.2,'用种 1 份 · '+waterName(water)+'，墒情 '+round(water)+'%',fail)
        }else{
          if(ready(f))add('harvest-'+k,(corn?'掰玉米':'挖洋芋'),k,29,3,'可收 '+yieldOf(k,f)+' 斤'+(f.progress<1?' · 提前抢收':''),lock)
          if(water>84)add('drain-'+k,name+'地排水',k,10,1,'排出积水，减少涝害',heavy(w)?'天气恶劣，暂停下地':'')
          if(f.progress<1){
            if(!f.fert&&f.progress<.66)add('fert-'+k,'给'+name+'施肥',k,10,1,'用肥 1 袋 · 产量上限提高 12%',lock||(!g.fert?'去合作社买肥或喂牛攒肥':''))
            if(!f.weed&&g.day-f.day>=14&&f.progress<.75)add('weed-'+k,name+'地除草',k,14,1.5,'避免草荒继续减产',lock)
            if(water<51)add('water-'+k,'给'+name+'补水',k,12,1.2,'用窖水 1 份 · 墒情提高 25 点',lock||(!g.tank?'水窖见底，等雨水回补':''))
          }
        }
      }
      if(g.pond>=14)add('ditch','疏通排水沟','sluice',13,1.1,'排掉院子和田边的积水，降低冲刷风险',heavy(w)?'等风雨小些再去':g.snow>6?'等化雪后再清理':'')
      if(g.snow>=2&&!g.yardClear)add('yard','清扫院内积雪','yard',11,.8,'清出屋门到车棚的路，降低院里干活消耗')
      if(sum(g.bag))add('store','收成入库','store',7,.5,'搬运 '+sum(g.bag)+' 斤，入库后去集市卖')
      if(g.snow>=2&&g.cleared!==g.day)add('clear','清扫积雪','gate',12,.9,'清理出车道，减轻积雪带来的额外减速')
      if(a.season==='冬'||a.season==='秋'){
        if(g.woodDay!==g.day)add('wood','劈柴备冬','wood',15,1.3,'得 8 捆 · 严寒夜缺柴，体力少 17 点',heavy(w)?'风雪天先歇一歇':'')
        add('pickle','腌一坛菜','store',5,.7,'用 6 斤库存洋芋换菜腌制 · 集市卖 12 元',g.stock.potato<6?'库里洋芋不足':'',0,true)
      }
      for(const [dest,title,desc] of [['drain','向外排涝','分流雨水，减少积水和冲刷'],['cistern','往水窖蓄水','小雨也能补窖，满窖后溢流'],['potato','引向洋芋地','来水补墒，连雨时当心涝害'],['corn','引向玉米地','来水补墒，连雨时当心涝害'],['natural','恢复自然流向','撤去分水闸，让雨水顺坡流动']]){
        if(dest!==g.channel)add('channel-'+dest,'改水道 · '+title,'sluice',15,1.4,desc,
          heavy(w)?'等风雨小些再动土':g.snow>6||w.high<2?'等土解冻再动工':'')
      }
    }else if(place==='room'){
      const fire=g.heat>=8
      add('light','点燃火炉','light',1,.25,'用一捆柴点炉取暖',fire?'炉火还旺':g.wood?'':'缺柴，秋冬到院里劈柴或去集市买',0,true)
      add('coal','给炉子添煤','coal',1,.16,'煤块 −1 · 炉温提高，夜里能保暖',!fire?'先把炉火点着':!g.coal?'集市有煤卖':g.heat>=92?'炉火已经很旺':'',0,true)
      add('cook','做洋芋烩菜','cook',2,.65,'用 2 斤洋芋和 1 份菜 · 恢复 30 体力，另留干粮一份',!fire?'先点火':g.hotMeal===g.day?'今天做过了':g.stock.potato<2?'库里洋芋不足':!g.veg?'缺菜，去集市或菜园':'',0,true)
      add('kang','烧热土炕','kang',2,.48,'消耗一块煤 · 暖炕过夜，减轻严寒影响',!fire?'先点火':g.kang>=72?'炕已经热了':g.coal?'':'缺煤，去集市买',0,true)
      add('warm','上炕歇脚','warm',0,.7,'歇一歇，恢复 32 体力',g.kang<18?'先烧炕':g.warmDay===g.day?'今天歇过了':'',0,true)
      add('night','在炕上睡到明早','warm',0,0,'炉火和炕会逐渐冷下来','',0,true)
      add('out','出门','out',0,0,'回到院里','',0,true)
    }else if(place==='floor'){
      add('bale','翻晒捆草','bale',6,.6,'晒好一捆草料，带回去喂牛羊',g.baledDay===g.day?'今天的草捆好了':w.mm>0||g.snow>0||w.frost||w.type.includes('雾')?'场地潮湿或有霜雪':w.wind>=5?'风太大，等风小再捆草':'')
    }else if(place==='pasture'){
      add('flock','给西棚的羊添草','flock',5,.35,'草料 −1 · 五只羊',g.sheepFeed===g.day?'今天喂过了':g.hay?'':'到合作社买草料')
      add('trough','给西棚的羊加水','trough',3,.23,'给西棚水槽加满水',g.sheepWater===g.day?'已经加过水':'')
    }else if(place==='eastpen'){
      add('eastfeed','给东棚的羊添草','eastfeed',5,.35,'草料 −1 · 四只羊',g.eastFeed===g.day?'今天喂过了':g.hay?'':'到合作社买草料')
      add('eastwater','给东棚的羊加水','eastwater',3,.23,'给东棚水槽加满水',g.eastWater===g.day?'已经加过水':'')
    }else if(place==='midpen'){
      add('yardfeed','给自家牛添草','yardfeed',7,.5,'下坡中棚 · 六头牛 · 喂三次得一袋农肥',g.yardFeed===g.day?'今天喂过了':g.hay?'':'到合作社买草料')
      add('yardwater','给自家牛加水','yardwater',4,.25,'给中棚水槽加满水',g.yardWater===g.day?'已经加过水':'')
    }else if(place==='coop'){
      add('seed','买种薯和玉米种','seed',1,.2,'两种各 1 份','',36,true)
      add('fert','买肥料','fert',1,.2,'肥料 2 袋','',28,true)
      add('hay','买草料','hay',1,.2,'草料 14 槽','',16,true)
      add('work','帮合作社码草料','hay',25,2.4,'挣 24 元工钱 · 每日一次',g.workDay===g.day?'今天已经帮过工':heavy(w)?'天气恶劣，暂停搬运':'')
    }else if(place==='market'){
      add('sell','卖出全部库存','sell',2,.4,'粮食 '+sum(g.stock)+' 斤、腌菜 '+g.jars+' 坛 · 收入 '+income()+' 元',total()?'':'仓库空着，收获后先在家入库',0,true)
      add('fuel','买煤和柴','buy',1,.2,'煤 8 块 · 柴 4 捆','',18,true)
      add('groceries','买菜备饭','buy',1,.2,'鲜菜 5 份 · 洋芋 10 斤','',16,true)
      add('buy','买干粮','buy',1,.2,'干粮 3 份 · 每份恢复 25 体力','',15,true)
    }else if(place==='lookout'){
      add('view','看群山','view',0,0,'从山坡俯瞰村路与农院')
      add('rest','在长凳旁歇脚','rest',0,.7,'恢复 35 体力 · 每日一次',g.rest===g.day?'今天已歇过脚':'')
    }
    if(g.energy<100)add('eat','吃干粮',null,0,0,'恢复 25 体力',g.meals?'':'去农贸集市买干粮',0,true)
    if(place==='home')add('sleep','休息到明早','sleep',0,0,'结算一天的气温、降水和长势')
    return list
  }
  function run(id,place=g.area){
    const t=ops(place).find(v=>v.id===id)
    if(!t||t.block)return t?.block||'这项农活已完成'
    if((id==='sleep'||id==='night')&&g.time<7.5){g.time=7.5;return '天亮了，新的一天开始了'}
    g.energy-=t.cost;g.time+=t.time;g.coins-=t.price
    const [verb,k]=id.split('-'),f=g.fields[k]
    let msg=t.label+(t.price?' · 花费 '+t.price+' 元':t.cost?' · 体力 −'+t.cost:'')
    if(g.heat>0)g.heat=clip(g.heat-t.time*4)
    if(g.kang>0)g.kang=clip(g.kang-t.time*2.2)
    switch(verb){
      case 'night':return advance(1)
      case 'light':g.wood--;g.heat=36;break
      case 'coal':g.coal--;g.heat=clip(g.heat+58);break
      case 'kang':g.coal--;g.kang=93;break
      case 'cook':g.veg--;g.stock.potato-=2;g.hotMeal=g.day;g.energy=clip(g.energy+30);g.meals++;msg='洋芋烩菜出锅了 · 体力恢复，另留一份干粮';break
      case 'warm':g.energy=clip(g.energy+32);g.warmDay=g.day;break
      case 'groceries':g.veg+=5;g.stock.potato+=10;break
      case 'fuel':g.coal+=8;g.wood+=4;break
      case 'garden':g.veg+=3;g.pickedDay=g.day;break
      case 'eastfeed':g.eastFeed=g.day;g.hay--;break
      case 'eastwater':g.eastWater=g.day;break
      case 'bale':g.baledDay=g.day;g.hay++;msg='晒好的草料已捆好，草料 +1';break
      case 'yardfeed':g.feed=g.yardFeed=g.day;g.hay--;if(++g.manure>=3){g.fert++;g.manure=0;msg+=' · 得农肥 1 袋'}break
      case 'yardwater':g.watered=g.yardWater=g.day;break
      case 'flock':g.sheepFeed=g.day;g.hay--;break
      case 'trough':g.sheepWater=g.day;break
      case 'sleep':return advance(1)
      case 'sow':g.seeds[k]--;g.fields[k]={day:g.day,water:g.soil,progress:0,loss:0,damage:{},weed:false,fert:false};msg=cropNames[k]+'已播种，留意墒情和晚霜';break
      case 'fert':if(k){g.fert--;f.fert=true}else g.fert+=2;break
      case 'weed':f.weed=true;break
      case 'yard':g.yardClear=true;break
      case 'channel':g.channel=k;if(k==='drain')g.pond*=.42;break
      case 'repair':g.banks[k]=0;break
      case 'ditch':g.pond=3;g.soil=Math.min(70,g.soil);for(const a of keys)if(g.fields[a])g.fields[a].water=Math.min(72,g.fields[a].water);break
      case 'drain':f.water=64;break
      case 'water':g.tank--;f.water+=25;break
      case 'harvest':{
        const qty=yieldOf(k,f);g.bag[k]+=qty;g.fields[k]=null
        msg=cropNames[k]+'收了 '+qty+' 斤 · 记得入库'
        if(k==='corn'){g.hay+=14;msg+=' · 秸秆备草 14 槽'}
        break
      }
      case 'store':for(const k of keys){g.stock[k]+=g.bag[k];g.bag[k]=0}break
      case 'clear':g.cleared=g.day;break
      case 'wood':g.woodDay=g.day;g.wood+=8;break
      case 'pickle':g.stock.potato-=6;g.jars++;break
      case 'seed':g.seeds.potato++;g.seeds.corn++;break
      case 'hay':g.hay+=14;break
      case 'work':g.workDay=g.day;g.coins+=24;msg='帮忙码完草料，拿到 24 元工钱';break
      case 'sell':{const gain=income();msg='卖出库存 · 收入 '+gain+' 元';g.coins+=gain;g.pay+=gain;g.stock={potato:0,corn:0};g.jars=0;break}
      case 'buy':g.meals+=3;break
      case 'rest':g.energy=clip(g.energy+35);g.rest=g.day;break
      case 'eat':g.meals--;g.energy=clip(g.energy+25);break
    }
    if(t.price)g.supplies=(g.supplies||0)+2
    write(msg);return msg
  }
  if(!saved){
    // Start in a mild, workable part of Grain Rain. The following days are not rerolled.
    const start=Array.from({length:14},(_,i)=>76+i).find(day=>{const w=c.weather(day);return !heavy(w)&&w.low>=2&&w.wind<6&&!w.mm&&w.high+w.low>=16})
    g.day=start??80;write('谷雨开局 · 赠种两份，仓库有往年余粮')
  }
  return {g,c,cal,weather,current,road,ops,run,advance,stamp,keys,cropNames,waterName,stage,potential,ready,yieldOf,forecast,next,until,sum,write,income,total,quote,heavy}
}


