// Run with Node.js. Tests the same browser source, without a separate module build.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'climate.js'),'utf8');
const meadowClimate=Function(source+'\nreturn meadowClimate;')();
const climate=meadowClimate('乡间'), {terms,calendar,weather}=climate;
const allowed='晴 多云 阴 小雨 中雨 大雨 雷雨 小雪 大雪 雨夹雪 大风 冰雹 沙尘 霜冻 大雾'.split(' ');
const precipitation=new Set('小雨 中雨 大雨 雷雨 小雪 大雪 雨夹雪 冰雹'.split(' '));
assert.equal(terms.map(v=>v.name).join(' '),
  '立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至 小寒 大寒');
assert.ok(terms.every((v,i)=>v.season==='春夏秋冬'[Math.floor(i/6)]&&v.tip.length>=6));
assert.deepEqual(calendar(0),{year:1,month:2,date:4,term:0,offset:0,length:15,season:'春'});
assert.deepEqual(calendar(365),{...calendar(0),year:2});
assert.equal(calendar(231).term,15);
for(let i=0;i<365*4;i++){
  const a=calendar(i), b=calendar(i+1);
  const utc=new Date(Date.UTC(2001,1,4+i%365));
  assert.equal(a.month,utc.getUTCMonth()+1);
  assert.equal(a.date,utc.getUTCDate());
  assert.equal(a.year,1+Math.floor(i/365));
  assert.equal(a.season,terms[a.term].season);
  assert.ok(a.length>=14&&a.length<=16&&a.offset>=0&&a.offset<a.length);
  assert.equal(b.offset,(a.offset+1)%a.length);
  assert.equal(b.term,(a.term+(b.offset===0?1:0))%24);
}
for(const invalid of [NaN,Infinity,-1,1.25]){
  assert.throws(()=>weather(invalid),RangeError);
  assert.throws(()=>calendar(invalid),RangeError);
}
const replay=meadowClimate('乡间');
const dates=[0,1,2,15,49,62,90,121,234,275,311,358,364,365,456,999,139541,191452,2**32+3];
const saved=dates.map(weather);
for(let i=dates.length-1;i>=0;i--) assert.deepEqual(replay.weather(dates[i]),saved[i]);
assert.notDeepEqual(saved,dates.map(meadowClimate('乡间乙').weather));
assert.notDeepEqual(saved,dates.map(d=>weather(d+365)));
assert.notDeepEqual([1,2,3].map(meadowClimate(0).weather),[1,2,3].map(meadowClimate(1).weather));
weather(0).low=123;
calendar(0).year=123;
assert.deepEqual(weather(0),saved[0]);
assert.equal(calendar(0).year,1);

// Intraday forecasts can be read in any order. A 15-minute trapezoid rule
// integrates each symmetric smoothstep segment exactly, even during storms.
const skies=new Set(),clouds=new Set();
let changing=0;
for(let day=0;day<365*3;day++){
  const daily=weather(day),types=new Set();
  let total=0;
  for(let quarter=0;quarter<96;quarter++){
    const a=climate.hourly(day,quarter/4);
    assert.ok(allowed.includes(a.type));
    assert.equal(precipitation.has(a.type),a.mm>0);
    assert.ok(a.mm>=0&&a.wind>=0&&a.wind<=8);
    for(const k of ['cover','stratus','cirrus','shower','mist','dust','rime'])assert.ok(a[k]>=0&&a[k]<=1);
    types.add(a.type);skies.add(a.type);clouds.add(a.shape);
    total+=a.mm/4;
  }
  assert.ok(Math.abs(total-daily.mm)<1e-10,'降水总量不符，第 '+day+' 天');
  if(types.size>1)changing++;
  const dusk=climate.hourly(day,24),midnight=climate.hourly(day+1,0);
  for(const k of ['cover','stratus','cirrus','scale','wind','shower','mist','dust','rime']){
    assert.equal(dusk[k],midnight[k],'午夜天空突变 '+k);
  }
  const before=climate.hourly(day,15.47);
  for(let j=1;j<=5;j++)climate.hourly(day+j,9);
  assert.deepEqual(climate.hourly(day,15.47),before);
  assert.deepEqual(replay.hourly(day,15.47),before);
  assert.deepEqual(weather(day),daily);
}
assert.ok(changing>365*2);
for(const type of ['晴','多云','阴','雷雨','小雪'])assert.ok(skies.has(type));
for(const shape of ['卷云','层云','积云','雨层云'])assert.ok(clouds.has(shape));
for(const hour of [-.1,24.1,NaN,Infinity])assert.throws(()=>climate.hourly(0,hour),RangeError);
console.log('通过逐时天气变化、预报重放、跨午夜连续性和每日雨雪总量检查。');

const round=n=>Math.round(n*100)/100;
function stats(model,years,full=false){
  let sum=0,mm=0,summer=0,winter=0,wet=0,pairs=0,square=0;
  let spring=0,autumn=0,lastWet=false,span=0;
  const count={};
  for(let y=0;y<years;y++){
    let total=0,last=-1,first=-1;
    for(let d=0;d<365;d++){
      const day=y*365+d;
      const {month:m}=model.calendar(day);
      const w=model.weather(day);
      if(full){
        assert.ok(allowed.includes(w.type));
        assert.ok(w.low<w.high&&w.low>=-37&&w.high<=39);
        assert.ok(Number.isInteger(w.wind)&&w.wind>=0&&w.wind<=10);
        assert.ok(w.mm>=0&&w.mm<=96&&round(w.mm*10)===Math.round(w.mm*10));
        assert.equal(precipitation.has(w.type),w.mm>0);
        assert.ok(typeof w.frost==='boolean'&&(w.low>0||w.frost)&&(!w.frost||w.low<=2));
        assert.ok(w.cost>=1&&w.cost<2&&w.travel>0&&w.travel<=1);
        if(w.type==='霜冻') assert.ok(w.frost);
        if(w.type==='大雨') assert.ok(w.mm>=25);
        if(w.type==='中雨') assert.ok(w.mm>=10&&w.mm<25);
        if(w.type==='小雨') assert.ok(w.mm>0&&w.mm<10);
        if(w.type==='大雪') assert.ok(w.mm>=5&&w.low<0);
        if(w.type==='冰雹') assert.ok(m>=5&&m<=9);
      }
      count[w.type]=(count[w.type]||0)+1;
      sum+=(w.low+w.high)/2;
      total+=w.mm;
      if(m>=6&&m<=8) summer+=w.mm;
      if(m===12||m<=2) winter+=w.mm;
      if(w.frost&&d<148) last=d;
      if(w.frost&&d>=148&&first===-1) first=d;
      if(w.mm>0){wet++; if(lastWet)pairs++;}
      lastWet=w.mm>0;
    }
    assert.ok(last>=0&&first>last);
    spring+=last;
    autumn+=first;
    span+=first-last-1;
    square+=total*total;
    mm+=total;
  }
  const dt=sum=>{const c=model.calendar(Math.round(sum/years));return c.month+'月'+c.date+'日';};
  return {years,mean:round(sum/(years*365)),rain:round(mm/years),
          summerPct:round(100*summer/mm),winterPct:round(100*winter/mm),
          rainCV:round(Math.sqrt(square/years-(mm/years)**2)/(mm/years)),
          wetDays:round(wet/years),wetFollowingWet:round(pairs/wet),
          lastSpring:dt(spring),firstAutumn:dt(autumn),frostFree:round(span/years),count};
}
const base=stats(climate,1000,true);
assert.ok(base.mean>6.3&&base.mean<6.8&&base.rain>400&&base.rain<425);
assert.ok(base.summerPct>53&&base.summerPct<58&&base.winterPct>1.8&&base.winterPct<3.2);
assert.ok(base.rainCV>.18&&base.rainCV<.32&&base.wetFollowingWet>.35);
assert.ok(base.frostFree>120&&base.frostFree<140);
assert.deepEqual(Object.keys(base.count).sort(),allowed.sort());
const valley=stats(meadowClimate('乡间',{elevation:1800}),200);
const upland=stats(meadowClimate('乡间',{elevation:2300}),200);
assert.ok(valley.mean>upland.mean+2&&valley.frostFree>upland.frostFree+15);
assert.equal(valley.rain,upland.rain);
const dry=stats(meadowClimate('乡间',{moisture:.86}),100);
const damp=stats(meadowClimate('乡间',{moisture:1.12}),100);
assert.ok(damp.rain>dry.rain*1.2);
console.log('通过节气日历、跳日重放、天气一致性与长期气候校准。',base);
console.log('海拔 1800 m / 2300 m 无霜天数',valley.frostFree,upland.frostFree);
