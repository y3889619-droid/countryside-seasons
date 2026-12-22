/*
 * 乡间农事游戏气候模型。节气采用平年常用公历近似日，不推算交节时刻。
 * 游戏年从 2 月 4 日算到次年 2 月 3 日。日最低、最高温取整，降水按液态毫米。
 * 模拟农户遇到的一段天气，不代表某村气象站的实测值或预报。
 */
function meadowClimate(seed, site = {}) {
  const {floor, round, min, max, imul, sqrt} = Math;
  const bound = (x,a,b) => min(b,max(a,x));
  const elevation = Number.isFinite(site.elevation) ? bound(site.elevation,1688,2633) : 2000;
  // 代表性农田以 2000 m 为基准。温度垂直递减率、雨量倍率是游戏参数。
  // 西北旱塬可选约 0.86，东南近山约 1.12，未给地点时使用县域基准。
  const moisture = Number.isFinite(site.moisture) ? bound(site.moisture,.75,1.25) : 1;
  const lapse = (2000-elevation)*.0057;
  const raw = [
    [2,4,'立春','地还冻着，先修农具、挑种薯。'],
    [2,19,'雨水','山里化冻慢，看看背阴地的积雪。'],
    [3,6,'惊蛰','春风容易跑墒，趁地表解冻耙地。'],
    [3,21,'春分','看墒情播春麦，留意降温和大风。'],
    [4,5,'清明','整地起垄，给洋芋备好底肥。'],
    [4,20,'谷雨','暖地趁墒种玉米、下种薯，冷坡再等等。'],
    [5,6,'立夏','高处抓紧播洋芋，低洼地防晚霜。'],
    [5,21,'小满','出苗后查缺补苗，雨少时浅锄保墒。'],
    [6,6,'芒种','乡间春麦还在长，先给洋芋中耕培土。'],
    [6,21,'夏至','初夏易旱，看看玉米叶子卷不卷。'],
    [7,7,'小暑','雷雨渐多，清理田边排水沟。'],
    [7,23,'大暑','麦子黄熟就抢晴收割，防阵雨和冰雹。'],
    [8,8,'立秋','雨后查玉米倒伏，留意洋芋晚疫病。'],
    [8,23,'处暑','山里夜凉，趁晴晒麦、备秋收。'],
    [9,8,'白露','高地可能早霜，先看早熟洋芋。'],
    [9,23,'秋分','趁土不黏锹挖洋芋，成熟的玉米及时收。'],
    [10,8,'寒露','赶在冻土前收完洋芋，挑伤薯、整理窖。'],
    [10,23,'霜降','收秸秆备草料，翻地蓄墒。'],
    [11,7,'立冬','夜里常结冰，修圈舍、查薯窖。'],
    [11,22,'小雪','雪未必来，先备柴煤和越冬饲草。'],
    [12,7,'大雪','山路易结冰，提前把冬粮运回家。'],
    [12,22,'冬至','白天短，趁午后暖和清理畜圈。'],
    [1,6,'小寒','盘点草料，看看水槽有没有冻住。'],
    [1,20,'大寒','留意寒潮，腾出地方备来年的种子。']
  ];
  const terms = raw.map(([, ,name,tip],i) => ({name,season:'春夏秋冬'[floor(i/6)],tip}));
  const lengths = [31,28,31,30,31,30,31,31,30,31,30,31];
  const starts = [0];
  lengths.forEach(n=>starts.push(starts[starts.length-1]+n));
  const origin = starts[1]+3;
  const boundaries = raw.map(([m,d])=>(starts[m-1]+d-1-origin+365)%365);
  boundaries.push(365);

  // 月降水分配参考夏寨水库流域表 2.2-1，年总量按县域平均缩放。
  // 气温、日较差、降水日数及波动幅度为月中插值锚点。
  const rain = [3.2,4.8,10.6,22.2,37.8,55.2,86.4,84.5,59.2,27.2,7.2,1.7];
  const rainyDays = [3.3,4.1,5.6,6.5,8.3,10.1,12.7,12.2,11.3,7.8,3.8,2.4];
  const means = [-8.5,-4,1.7,8.3,12.8,16.8,18.9,17.8,12.35,7.2,.6,-5.5];
  const ranges = [12.5,13.4,14.6,14.7,14.3,13.1,12.1,11.8,11.8,13.1,13,12.7];
  const deviation = [3.8,3.9,4,3.7,3.1,2.5,2.2,2.25,2.65,3.2,3.55,3.85];
  const gales = [.014,.022,.047,.065,.041,.016,.008,.006,.008,.021,.019,.013];
  const almanac = [], normals = [];
  for(let i=0,m=0,term=0;i<365;i++){
    const d=(i+origin)%365;
    if(d===0) m=0;
    while(d>=starts[m+1]) m++;
    while(i>=boundaries[term+1]) term++;
    const date=d-starts[m]+1;
    almanac.push({month:m+1,date,term,offset:i-boundaries[term],
                  length:boundaries[term+1]-boundaries[term],season:terms[term].season});
    const x=date-.5-lengths[m]/2;
    const j=(m+(x<0?11:1))%12;
    const f=2*Math.abs(x)/(lengths[m]+lengths[j]);
    const smooth=(arr,perDay=false)=>arr[m]*(1-f)/(perDay?lengths[m]:1)+arr[j]*f/(perDay?lengths[j]:1);
    const chance=smooth(rainyDays,true);
    normals.push({temp:smooth(means)+lapse,range:smooth(ranges),sigma:smooth(deviation),
                  wind:smooth(gales),chance,amount:1.03*smooth(rain,true)/chance});
  }
  function validate(day){
    if(!Number.isSafeInteger(day) || day<0) throw new RangeError('游戏日应为从 0 开始的整数');
  }
  function calendar(day){
    validate(day);
    return {year:1+floor(day/365),...almanac[day%365]};
  }

  // 日序号和用途共同决定随机值。跳读预报、读档或回看昨天都不会消耗随机序列。
  let state=2166136261;
  for(const c of String(seed ?? 0)) state=imul(state^c.codePointAt(0),16777619);
  function u(d,channel){
    let x=state+imul(d,0x9e3779b1)+imul(channel,0x6ac690c5)+imul(floor(d/4294967296),0x7f4a7c15);
    x=imul(x^(x>>>16),0x7feb352d);
    x=imul(x^(x>>>15),0x846ca68b);
    return ((x^(x>>>16))>>>0)/4294967296;
  }
  // 慢变干湿、冷暖背景叠加数日一次的冷暖空气过程，跨立春不断档。
  function wave(d,period,channel){
    const k=floor(d/period), f=d/period-k;
    return 2*((1-f)*u(k,channel)+f*u(k+1,channel))-1;
  }
  function weather(day){
    validate(day);
    const cal=almanac[day%365], m=cal.month;
    const n=normals[day%365];
    const humid=wave(day,25,1), yearRain=wave(day-180,365,2);
    const prob=n.chance*(1+.51*humid+.17*yearRain)*sqrt(moisture);
    // 同一水汽过程可延续到后一天，保持给定降水日概率的边缘分布。
    const wet=u(day,3)<1-(1-prob)**.64 || u(day-1,3)<1-(1-prob)**.36;
    const q=wet ? (-Math.log1p(-u(day,4)))**1.18/1.09 : 0;
    const mm=wet ? bound(round((.1+q*(n.amount-.1)*sqrt(moisture)*(1+.11*yearRain))*10),1,960)/10 : 0;
    const cloudIndex=.48*u(day,5)+.33*u(day-1,5)+.19*u(day-2,5)+.079*humid;
    const sky=wet ? 3 : cloudIndex>.721 ? 2 : cloudIndex>.475 ? 1 : 0;
    const air=(u(day,6)+.87*u(day-1,6)+.64*u(day-2,6)+.4*u(day-3,6)+.23*u(day-4,6)-1.57)*2.14;
    const avg=n.temp+n.sigma*air+1.35*wave(day,12,7)+1.03*wave(day-154,365,8)
             +(n.chance-(wet?1:0))*1.63;
    const span=n.range+[2.5,.05,-2.3,-4.3][sky]+(u(day,9)-.5)*4;
    const low=round(avg-span/2)||0, high=round(avg+span/2)||0;
    const storm=wet && m>=5 && m<=9 && high>=15 && mm>=.6 && u(day,10)<(m===5||m===9 ? .20 : .47);
    const hail=storm && mm>=1.4 && u(day,11)<.045;
    const gale=!wet && u(day,12)<n.wind;
    let wind=floor(1+1.9*u(day,13)+1.7*u(day-1,13));
    if(gale) wind=6+floor(u(day,14)*2.25);
    else if(storm) wind=4+floor(u(day,14)*3.35);
    // 晴静夜地表可先于百叶箱气温结霜。冬季负温仍标记 frost，避免天天显示“霜冻”。
    const frost=low<=0 || (low<=2 && sky===0 && wind<=3);
    let type=['晴','多云','阴'][sky];
    if(wet){
      if(avg<=.2) type=mm>=5?'大雪':'小雪';
      else if(avg<3.2 && low<=1) type='雨夹雪';
      else if(hail) type='冰雹';
      else if(storm) type='雷雨';
      else type=mm>=25?'大雨':mm>=10?'中雨':'小雨';
    } else if(gale){
      type=m>=3&&m<=5&&humid<.22&&u(day,15)<.39?'沙尘':'大风';
    } else if(frost && (m>=4&&m<=6 || m>=8&&m<=10) && sky<2 && high>3){
      type='霜冻';
    }
    // Calm, humid early mornings, especially after a cold night on the loess slopes.
    if(!wet&&!gale&&wind<=2&&cloudIndex>.38&&avg>-9&&avg<19&&u(day,17)<(.092+(humid>0?.035:0)))type='大雾';
    const effects=factors[type];
    const cold=low<-16 ? .16 : low<-10 ? .08 : 0;
    const heat=high>30 ? .14 : high>26 ? .07 : 0;
    const cost=round((effects[0]+cold+heat+(wind>=7 ? .06 : 0))*100)/100;
    const travel=round(effects[1]*(frost&&wet ? .85 : 1)*(mm>=25 ? .81 : 1)*100)/100;
    return {type,low,high,mm,wind,frost,cost,travel};
  }
  // 游戏中户外劳动体力消耗倍率和车辆速度倍率。
  const factors={
    '晴':[1,1], '多云':[1,1], '阴':[1.02,.98], '小雨':[1.12,.85],
    '中雨':[1.25,.67], '大雨':[1.47,.53], '雷雨':[1.43,.54], '冰雹':[1.6,.38],
    '小雪':[1.16,.73], '大雪':[1.44,.45], '雨夹雪':[1.28,.59],
    '大风':[1.26,.76], '沙尘':[1.42,.49], '霜冻':[1.09,.92], '大雾':[1.17,.44]
  };
  return {terms,weather,calendar};
}
