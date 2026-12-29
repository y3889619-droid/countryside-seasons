// node --test src/farm-test.cjs
// Run the browser sources unchanged. Only the controlled-weather cases inject a forecast.
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const source = name => readFileSync(join(__dirname, name+'.js'), 'utf8');
const climate = Function(source('climate')+'\nreturn meadowClimate;')();
const compile = Function('meadowClimate',source('farm')+'\nreturn makeFarm;');
const makeFarm = compile(climate);
const copy = obj => JSON.parse(JSON.stringify(obj));
const available = (farm,id) => farm.ops().find(o=>o.id===id);
const allowed = (farm,id) => {
  const op = available(farm,id);
  return Boolean(op && !op.block);
};
function run(farm,id){
  const op = available(farm,id);
  assert.ok(op, '缺少操作 '+id+' '+farm.stamp(farm.g.day));
  assert.equal(op.block,'',id+' '+op.block);
  const result = farm.run(id);
  assert.ok(result);
  assert.ok(farm.g.energy>=0 && farm.g.energy<=100 && farm.g.coins>=0);
  return result;
}
function blocked(farm,id){
  const state=copy(farm.g), op=available(farm,id);
  assert.ok(!op || op.block, '不应开放 '+id);
  const msg=farm.run(id);
  if(op) assert.equal(msg,op.block);
  assert.deepEqual(farm.g,state,'阻止操作应保留原状态');
}
const clear={type:'晴',low:10,high:22,mm:0,wind:2,frost:false,cost:1,travel:1};
const rain={type:'大雨',low:11,high:18,mm:41,wind:4,frost:false,cost:1.47,travel:.43};
const frost={type:'霜冻',low:-6,high:9,mm:0,wind:1,frost:true,cost:1.09,travel:.92};
const snow={type:'大雪',low:-15,high:-5,mm:7,wind:3,frost:true,cost:1.52,travel:.38};
function controlled(){
  const conditions=new Map();
  const create=compile((...args)=>({
    ...climate(...args),weather:day=>conditions.get(day) || clear
  }));
  const farm=create(null,0);
  const setWeather=(offset,w)=>conditions.set(farm.g.day+offset,w);
  return {farm,setWeather};
}


test('全年全天自由作业，旧存档空库存仍可购物和播种',()=>{
  const {farm:f}=controlled(),g=f.g;
  for(const day of [0,74,75,105,112,221,352,440]){
    g.day=day;g.time=23.8;
    assert.ok(allowed(f,'sow-potato')&&allowed(f,'sow-corn'));
  }
  g.energy=1;
  const today=g.day;
  run(f,'eat');run(f,'eat');
  assert.equal(g.energy,1);
  assert.equal(g.day,today+1);
  run(f,'sleep');
  assert.equal(g.time,7.5);
  g.area='coop';
  const start=copy(g);
  run(f,'seed');run(f,'fert');run(f,'hay');
  assert.equal(g.coins,start.coins-36-28-16);
  assert.equal(g.seeds.potato,start.seeds.potato+1);
  assert.equal(g.seeds.corn,start.seeds.corn+1);
  assert.equal(g.fert,start.fert+2);
  assert.equal(g.hay,start.hay+14);
  g.coins=0;
  run(f,'seed');assert.equal(g.coins,0);
  blocked(f,'sow-corn');
});

test('真实天气下跨季播种、施肥、除草、成熟、收获、入库和集市结算',()=>{
  const f=makeFarm(null,0),g=f.g;
  const oldStock=copy(g.stock);
  const growth={potato:new Set(),corn:new Set()};
  for(const k of f.keys){
    run(f,'sow-'+k);
    assert.equal(g.seeds[k],23);
    assert.equal(f.stage(k,g.fields[k]),'萌芽');
    blocked(f,'sow-'+k);
    assert.ok(allowed(f,'harvest-'+k));
  }
  const base=f.potential('potato',g.fields.potato);
  run(f,'fert-potato');
  assert.equal(f.potential('potato',g.fields.potato),Math.round(base*1.12));
  run(f,'fert-potato');assert.equal(f.potential('potato',g.fields.potato),Math.round(base*1.12));
  run(f,'fert-corn');
  const qty={};
  while(g.day<=280 && f.keys.some(k=>g.fields[k])){
    for(const k of f.keys){
      const plot=g.fields[k];
      if(!plot)continue;
      growth[k].add(f.stage(k,plot));
      if(!plot.weed&&allowed(f,'weed-'+k)) run(f,'weed-'+k);
      if(plot.progress>=1&&allowed(f,'harvest-'+k)){
        assert.equal(f.stage(k,plot),'成熟');
        assert.equal(plot.weed,true);
        assert.equal(plot.damage['草荒'],undefined);
        assert.ok(plot.ripe<=g.day);
        const losses=Object.values(plot.damage).reduce((a,b)=>a+b,0);
        assert.ok(Math.abs(losses-plot.loss)<1e-8);
        qty[k]=f.yieldOf(k,plot);
        assert.ok(qty[k]>0);
        const hay=g.hay;
        run(f,'harvest-'+k);
        assert.equal(g.fields[k],null);
        assert.equal(g.bag[k],qty[k]);
        assert.equal(g.hay,hay+(k==='corn'?14:0));
        blocked(f,'harvest-'+k);
      }
    }
    run(f,'sleep');
  }
  for(const k of f.keys){
    assert.ok(qty[k]>0, k+' 没有完成收获');
    assert.equal(growth[k].size,6);
  }
  assert.deepEqual(g.stock,oldStock);
  run(f,'store');
  blocked(f,'store');
  assert.deepEqual(g.bag,{potato:0,corn:0});
  for(const k of f.keys)assert.equal(g.stock[k],oldStock[k]+qty[k]);
  run(f,'pickle');
  assert.equal(g.stock.potato,oldStock.potato+qty.potato-6);
  assert.equal(g.jars,1);
  g.area='market';
  const cash=g.coins, price=f.quote();
  const amount=Math.round(g.stock.potato*price.potato+g.stock.corn*price.corn+12);
  assert.equal(f.income(),amount);
  run(f,'sell');
  assert.equal(g.coins,cash+amount);
  assert.equal(g.pay,amount);
  assert.equal(f.total(),0);
  run(f,'sell');assert.equal(g.pay,amount);
});

test('人工喂牛可重复，三次得肥，自动代喂不重复扣草',()=>{
  const {farm:f}=controlled(),g=f.g;
  const start=copy(g);
  for(let i=1;i<=3;i++){
    assert.equal(available(f,'feed'),undefined);
    g.area='midpen';run(f,'yardfeed');
    assert.equal(g.manure,i%3);
    assert.equal(g.fert,start.fert+Math.floor(i/3));
    assert.ok(allowed(f,'yardfeed'));g.area='home';
    run(f,'sleep');
    assert.equal(g.hay,start.hay-i);
  }
  f.advance(12);
  assert.equal(g.hay,start.hay-15);
  assert.equal(g.manure,0);
  assert.equal(g.fert,start.fert+1);
  g.area='midpen';g.hay=0;run(f,'yardfeed');run(f,'yardfeed');assert.equal(g.hay,0);
});

test('控温对照，萌芽期未出土不受霜损，出苗后受冻减产',()=>{
  const {farm:f,setWeather}=controlled(),g=f.g;
  run(f,'sow-potato');
  setWeather(0,frost);
  f.advance(1);
  const p=g.fields.potato;
  assert.equal(p.damage['霜冻'],undefined);
  f.advance(22);
  assert.ok(p.progress>.09&&p.progress<.35);
  const loss=p.loss, limit=f.potential('potato',p);
  setWeather(0,frost);
  f.advance(1);
  assert.ok(p.damage['霜冻']>0&&p.loss>loss);
  assert.ok(f.potential('potato',p)<limit);
});

test('同一农场干旱和补水对照，窖水随雨回补，暴雨仍可下地',()=>{
  const {farm:f,setWeather}=controlled(),g=f.g;
  for(const k of f.keys)run(f,'sow-'+k);
  f.advance(22);
  const p=g.fields.potato,c=g.fields.corn;
  assert.ok(p.water<18&&c.water<18);
  assert.ok(p.damage['干旱']>0&&c.damage['干旱']>0);
  const water=p.water,tank=g.tank;
  const before=[p.damage['干旱'],c.damage['干旱']];
  run(f,'water-potato');
  assert.equal(p.water,water+25);
  assert.equal(g.tank,tank-1);
  setWeather(1,rain);
  f.advance(1);
  assert.equal(p.damage['干旱'],before[0]);
  assert.ok(c.damage['干旱']>before[1]);
  assert.equal(g.tank,tank);
  assert.ok(g.pond>0&&f.road()<rain.travel&&f.road()>=rain.travel*.84);
  for(const op of ['fert-potato','weed-corn'])assert.ok(allowed(f,op));
  assert.ok(f.ops('midpen').find(t=>t.id==='yardfeed').cost===0);
  for(let d=1;d<=3;d++)setWeather(d,rain);
  f.advance(3);
  assert.ok(p.damage['积水']>0&&p.water>86);
  assert.ok(allowed(f,'drain-potato'));
  f.advance(1);
  run(f,'drain-potato');
  assert.equal(p.water,64);
  const spare=controlled();
  spare.setWeather(0,rain);
  run(spare.farm,'sow-potato');
});

test('成熟后秋雨损耗、雨中可收割、过冬留田',()=>{
  const {farm:f,setWeather}=controlled(),g=f.g;
  run(f,'sow-corn');
  for(let i=1;i<=169;i+=5)setWeather(i,{...clear,type:'小雨',mm:9});
  f.advance(170);
  const p=g.fields.corn;
  assert.equal(p.progress,1);
  setWeather(0,rain);
  assert.ok(allowed(f,'harvest-corn'));
  f.advance(1);
  assert.ok(p.damage['秋雨']>0);
  assert.ok(allowed(f,'harvest-corn'));
  f.advance(281-g.day);
  assert.ok(g.fields.corn);run(f,'harvest-corn');assert.ok(g.bag.corn>0);
});

test('严寒缺柴时可自动补给，积雪降速，清道只解除当天额外减速',()=>{
  const {farm:f,setWeather}=controlled(),g=f.g;
  f.advance(300-g.day);
  g.wood=1;
  setWeather(1,snow);setWeather(2,snow);
  f.advance(1);
  assert.equal(g.wood,0);
  assert.equal(g.energy,100);
  assert.ok(g.snow>=15&&f.road()<snow.travel);
  run(f,'clear');
  assert.equal(f.road(),snow.travel);
  blocked(f,'clear');
  run(f,'sleep');
  assert.equal(g.energy,100);
  assert.ok(f.road()<snow.travel);
  f.advance(1);
  run(f,'wood');
  assert.equal(g.wood,8);
  run(f,'wood');assert.equal(g.wood,16);
});

test('节气跳转与逐天睡眠的世界状态一致，覆盖两次跨年和中途存档',()=>{
  const jump=makeFarm(null,0);
  run(jump,'sow-corn');run(jump,'sow-potato');jump.run('yardfeed','midpen');
  const daily=makeFarm(copy(jump.g),12345);
  const state=f=>{const {log,...data}=f.g;return data;};
  let loaded=makeFarm(copy(jump.g),98765);
  for(let i=0;i<54;i++){
    const n=jump.next(), nextTerm=(jump.cal().term+1)%24;
    assert.equal(jump.until(nextTerm),n);
    jump.advance(n);
    for(let d=0;d<n;d++)daily.run('sleep');
    loaded.advance(n);
    assert.deepEqual(state(jump),state(daily));
    assert.deepEqual(loaded.g,jump.g);
    assert.deepEqual(loaded.forecast(),daily.forecast());
    assert.deepEqual(loaded.ops(),daily.ops());
    assert.equal(jump.cal().term,nextTerm);
    assert.equal(jump.cal().offset,0);
    assert.equal(jump.until(nextTerm),365);
    assert.ok(daily.g.log.length<=16);
    loaded=makeFarm(copy(loaded.g),0);
  }
  assert.equal(jump.cal().year,3);
});

test('跨季抽样，正常开局与晚播均能在入冬前实际完成收获',t=>{
  const count=400;
  for(const late of [false,true]){
    const waiting=[],missed=[],failed=[],early={corn:0,potato:0};
    for(let seed=0;seed<count;seed++){
      const f=makeFarm(null,seed),g=f.g;
      if(late) f.advance(100-g.day);
      if(!f.keys.every(k=>allowed(f,'sow-'+k))) waiting.push(seed);
      while(g.day<=112){
        for(const k of f.keys) if(!g.fields[k]&&allowed(f,'sow-'+k)) run(f,'sow-'+k);
        if(f.keys.every(k=>g.fields[k]))break;
        f.advance(1);
      }
      for(const k of f.keys) if(!g.fields[k]) missed.push([seed,k]);
      // The earliest possible maturity is later than day 195. No manual care in this trial.
      f.advance(195-g.day);
      while(g.day<=280 && f.keys.some(k=>g.fields[k])){
        for(const k of f.keys) if(f.ready(g.fields[k])&&allowed(f,'harvest-'+k)){
          if(g.fields[k].progress<1)early[k]++;
          run(f,'harvest-'+k);
          assert.ok(g.bag[k]>0);
        }
        if(f.keys.some(k=>g.fields[k]))f.advance(1);
      }
      for(const k of f.keys)if(!g.bag[k])failed.push([seed,k]);
    }
    t.diagnostic(JSON.stringify({late,count,waitForWeather:waiting.length,
      examples:waiting.slice(0,8),missed:missed.length,failed:failed.length,early}));
    assert.deepEqual(missed,[]);
    assert.deepEqual(failed,[]);
  }
});
test('没有存货和余钱时仍可在合作社帮工攒够种钱',()=>{
  const F=makeFarm(null,27),g=F.g
  g.coins=0;g.stock.potato=0;g.stock.corn=0;g.area='coop'
  assert.ok(allowed(F,'seed'))
  run(F,'work');assert.equal(g.coins,24);assert.ok(allowed(F,'work'))
  F.advance(1)
  run(F,'work');assert.equal(g.coins,48)
  run(F,'seed');assert.equal(g.coins,12);assert.equal(g.supplies,2)
})

test('正房做饭自动生火，空库存也可重复用餐、煮茶、烤火、休息、撸猫',()=>{
  const f=makeFarm(null,12),g=f.g
  g.area='room';g.wood=0;g.veg=0;g.stock.potato=0;g.meals=0;g.coal=0
  run(f,'cook');run(f,'cook');assert.ok(g.heat>0);assert.equal(g.meals,2)
  assert.equal(g.veg,0);assert.equal(g.stock.potato,0);assert.equal(g.wood,0)
  for(const id of ['eat','eat','eat','tea','tea','fire','sit','pet','light','coal','kang','warm','warm'])run(f,id)
  assert.equal(g.meals,0);assert.equal(g.coal,0);assert.equal(g.cups,2);assert.equal(g.catPats||0,0)
  const warm=g.kang,d=g.day;run(f,'nap');assert.equal(g.catPats||0,0)
  assert.equal(g.day,d+1);assert.equal(g.area,'room');assert(g.kang<warm)
  const reload=makeFarm(copy(g));assert.equal(reload.g.kang,g.kang);assert(allowed(reload,'warm'))
})
test('羊场和牛圈各自记录喂养，草料按次计数',()=>{
  const f=makeFarm(null,8),g=f.g
  f.run('flock','pasture');f.run('flock','pasture')
  assert.equal(g.sheepFeed,g.day);assert.equal(g.hay,97)
  f.run('yardfeed','midpen');assert.equal(g.hay,96)
  f.run('trough','pasture');assert.equal(g.sheepWater,g.day)
  f.advance(1);assert.equal(g.hay,96)
  assert(!f.ops('pasture').find(a=>a.id==='trough').block)
})

test('路边三棚分别喂养，重复操作按次使用草料',()=>{
 const f=makeFarm(null,37),g=f.g
 g.time=9;g.energy=100;g.hay=6
 for(const [place,id,drink,foodKey,waterKey] of [['midpen','yardfeed','yardwater','yardFeed','yardWater'],['eastpen','eastfeed','eastwater','eastFeed','eastWater'],['pasture','flock','trough','sheepFeed','sheepWater']]){
   f.run(id,place);f.run(id,place);f.run(drink,place)
   assert.equal(g[foodKey],g.day);assert.equal(g[waterKey],g.day)
 }
 assert.equal(g.hay,0)
})

test('谷场捆草全天开放，可重复，进度可保存',()=>{
  const {farm:f,setWeather}=controlled(),g=f.g
  g.area='floor'
  const n=g.hay
  for(const w of [rain,snow,frost,{...clear,wind:5},{...clear,type:'大雾'}]){
    setWeather(0,w)
    run(f,'bale')
  }
  setWeather(0,clear)
  g.snow=1;run(f,'bale');g.snow=0
  run(f,'bale');assert.equal(g.hay,n+7)
  run(f,'bale')
  assert.equal(makeFarm(copy(g),0).g.baledDay,g.day)
  g.day++;assert.equal(allowed(f,'bale'),true)
})

test('新摘鲜菜带到东厨，读档后到堂屋吃饭只记一回',()=>{
  const farm=makeFarm(null,0)
  farm.run('garden','home')
  farm.run('cook','room')
  const current=makeFarm(copy(farm.g),1)
  assert.equal(current.g.supper.fresh,true)
  current.run('eat','home')
  assert.ok(current.g.supper)
  current.run('eat','room')
  current.run('eat','room')
  assert.equal(current.g.familyMeals,1)
  assert.equal(current.g.gardenMeals,1)
  assert.equal(current.g.supper,undefined)
  current.run('cook','room')
  current.advance(1)
  current.run('eat','room')
  assert.equal(current.g.familyMeals,1)
})

test('中棚先喂后饮或先饮后喂都能完成，重复读档不多记一天',()=>{
  const load=Function('F','g','save','locationId',source('daywork')+'\nreturn daywork')
  for(const pair of [['yardfeed','yardwater'],['yardwater','yardfeed']]){
    const f=makeFarm(null,0)
    const book=load(f,f.g,()=>{},'')
    book.tick()
    assert.ok(!f.g.cattleCare)
    f.run(pair[0],'midpen')
    book.tick()
    assert.match(book.summary(),/1\/2/)
    f.run(pair[1],'midpen')
    book.tick()
    assert.equal(f.g.cattleCare.days,1)
    const restored=makeFarm(copy(f.g),1)
    const next=load(restored,restored.g,()=>{},'')
    next.tick()
    assert.equal(restored.g.cattleCare.days,1)
    assert.match(next.summary(),/今日已照料/)
  }
})
