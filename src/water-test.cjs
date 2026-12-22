// node --test src/water-test.cjs
// The default climate is exercised as well as a few paired, controlled histories.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,name+'.js'),'utf8');
const realClimate=Function(source('climate')+'\nreturn meadowClimate;')();
const compile=Function('meadowClimate',source('farm')+'\nreturn makeFarm;');
const game=compile(realClimate);
const copy=value=>JSON.parse(JSON.stringify(value));
const clear={type:'晴',low:10,high:22,mm:0,wind:2,frost:false,cost:1,travel:1};
const cold={...clear,low:-12,high:-3,frost:true,cost:1.08};
const snow={...cold,type:'大雪',mm:7,wind:3,cost:1.52,travel:.38};
const rain={...clear,type:'小雨',mm:4,travel:.85,cost:1.12};
const storm={...clear,type:'雷雨',mm:39,wind:5,cost:1.43,travel:.44};
const fog={...clear,type:'大雾',cost:1.17,travel:.44};
const option=(f,id)=>f.ops(id==='yardfeed'?'midpen':undefined).find(o=>o.id===id);
function run(f,id){
  const op=option(f,id);
  assert.ok(op,'未提供操作 '+id);
  assert.equal(op.block,'',id+' '+op.block);
  const before=f.g.energy;
  const msg=f.run(id);
  assert.ok(msg);
  assert.equal(f.g.energy,before-op.cost);
  assert.ok(f.g.energy>=0&&f.g.time<=20.01);
}
function locked(f,id){
  const before=copy(f.g),op=option(f,id);
  assert.ok(!op||op.block,'意外开放 '+id);
  if(op)assert.equal(f.run(id),op.block);
  else f.run(id);
  assert.deepEqual(f.g,before);
}
function history(){
  const schedule=new Map();
  const create=compile((...args)=>({
    ...realClimate(...args),weather:d=>schedule.get(d)||clear
  }));
  const f=create(null,11);
  const set=(offset,...days)=>days.forEach((w,i)=>schedule.set(f.g.day+offset+i,w));
  return {f,g:f.g,set,load:s=>create(copy(s),999)};
}
function fields(f){
  run(f,'sow-potato');
  run(f,'sow-corn');
}

test('旧存档补上院雪、水道和田埂状态，现有字段不可被读档重置',()=>{
  const {f,g,load}=history();
  fields(f);
  const old=copy(g);
  for(const k of ['pond','channel','banks','yardClear'])delete old[k];
  assert.deepEqual(load(old).g,g);
  Object.assign(g,{pond:39.2,channel:'corn',banks:{potato:43,corn:76},yardClear:true});
  assert.deepEqual(load(g).g,g);
  assert.deepEqual(load(g).ops(),f.ops());
});

test('清院与清车道互不代替，残雪持续期间保持效果，再次下雪后重新开放',()=>{
  const {f,g,set,load}=history();
  g.day=301;
  set(1,snow,cold,cold,snow,clear);
  f.advance(2);
  assert.ok(g.snow>=15);
  const road=f.road(),feeding=option(f,'yardfeed').cost,wood=option(f,'wood').cost;
  const opposite=load(g);
  run(f,'yard');
  assert.equal(f.road(),road);
  assert.ok(option(f,'yardfeed').cost<feeding&&option(f,'wood').cost<wood);
  assert.ok(g.yardClear);
  locked(f,'yard');
  run(opposite,'clear');
  assert.ok(opposite.road()>road);
  assert.equal(option(opposite,'yardfeed').cost,feeding);
  assert.equal(opposite.g.yardClear,false);
  run(f,'clear');
  assert.ok(f.road()>road);
  assert.equal(g.cleared,g.day);
  locked(f,'clear');
  f.advance(1);
  assert.equal(g.cleared,g.day);
  assert.equal(g.yardClear,true);
  assert.equal(f.road(),cold.travel);
  f.advance(1);
  assert.equal(g.yardClear,false);
  assert.notEqual(g.cleared,g.day);
  assert.ok(f.road()<snow.travel);
  assert.ok(option(f,'yard')&&option(f,'clear'));
  run(f,'clear');run(f,'yard');
  f.advance(2);
  assert.equal(g.snow,0);
  assert.equal(g.yardClear,false);
  assert.ok(g.pond>0,'晴天融雪应留下积水');
  locked(f,'yard');locked(f,'clear');
});

test('雨水冲坏田埂，雨中限制修埂，补好一块只消除本地后续冲刷',()=>{
  const {f,g,set,load}=history();
  fields(f);
  set(1,storm,clear,clear);
  f.advance(1);
  assert.ok(g.pond>24);
  for(const k of f.keys){
    assert.ok(g.banks[k]>=60&&g.banks[k]<=100);
    locked(f,'repair-'+k);
  }
  assert.equal(g.log.filter(s=>s.includes('冲出缺口')).length,2);
  locked(f,'channel-drain');locked(f,'ditch');
  f.advance(1);
  const before=copy(g.fields),control=load(g);
  assert.ok(before.potato.damage['冲刷']>0&&before.corn.damage['冲刷']>0);
  run(f,'repair-potato');
  assert.equal(g.banks.potato,0);
  assert.equal(g.banks.corn,control.g.banks.corn);
  assert.deepEqual(g.fields,before,'修复受损田埂不应返还此前损失');
  locked(f,'repair-potato');
  f.advance(1);control.advance(1);
  assert.equal(g.fields.potato.damage['冲刷'],before.potato.damage['冲刷']);
  assert.ok(control.g.fields.potato.loss>g.fields.potato.loss);
  assert.deepEqual(control.g.fields.corn,g.fields.corn);
  run(f,'repair-corn');
  assert.equal(g.banks.corn,0);
});

test('持续暴雨时冲损、田间水量和积水封顶，每次跨过决口阈值只记一次',()=>{
  const {f,g,set}=history();
  fields(f);
  set(1,storm,storm,storm,storm,storm,clear);
  f.advance(5);
  assert.equal(g.pond,100);
  assert.equal(g.tank,6);
  assert.equal(g.log.filter(s=>s.includes('冲出缺口')).length,2);
  for(const k of f.keys){
    assert.equal(g.banks[k],100);
    assert.ok(g.fields[k].water<=100);
    assert.ok(g.fields[k].damage['积水']>0);
  }
  f.advance(1);
  const before=f.road(),damage=copy(g.banks);
  run(f,'ditch');
  assert.ok(g.pond<14&&f.road()>before&&g.soil<=70);
  assert.ok(f.keys.every(k=>g.fields[k].water<=72));
  assert.deepEqual(g.banks,damage);
  locked(f,'ditch');
});

test('相同雨量下，提前改外排比天然径流减轻积水、冲损和田间过湿',()=>{
  const {f,g,set,load}=history();
  fields(f);
  const diverted=load(g);
  set(1,storm);
  run(diverted,'channel-drain');
  assert.equal(diverted.g.channel,'drain');
  locked(diverted,'channel-drain');
  f.advance(1);diverted.advance(1);
  assert.ok(diverted.g.pond<g.pond);
  assert.ok(diverted.road()>f.road());
  for(const k of f.keys){
    assert.ok(diverted.g.banks[k]<g.banks[k]);
    assert.ok(diverted.g.fields[k].water<g.fields[k].water);
  }
  f.advance(1);
  const pond=g.pond;
  run(f,'channel-drain');
  assert.ok(g.pond<pond,'切换外排后现有积水也应下降');
});

test('小雨入窖比自然汇流补水更快，满窖后溢流，不凭空增水',()=>{
  const {f,g,set,load}=history();
  g.tank=3;
  const cistern=load(g),full=load({...g,tank:6});
  set(1,rain,rain,rain);
  for(const branch of [cistern,full])run(branch,'channel-cistern');
  f.advance(1);cistern.advance(1);full.advance(1);
  assert.equal(g.tank,3);
  assert.equal(cistern.g.tank,5);
  assert.equal(full.g.tank,6);
  assert.equal(full.g.pond,g.pond);
  assert.ok(cistern.g.pond<g.pond);
  cistern.advance(3);
  assert.equal(cistern.g.tank,6);
  assert.equal(cistern.g.channel,'cistern');
});

test('引水只增加指定作物的墒情，连续晴天无额外灌溉',()=>{
  const {f,g,set,load}=history();
  fields(f);
  const a=load(g),b=load(g);
  run(a,'channel-potato');run(b,'channel-corn');
  set(1,clear,rain,clear);
  for(const h of [f,a,b])h.advance(1);
  assert.deepEqual(a.g.fields,b.g.fields);
  assert.deepEqual(a.g.fields,g.fields);
  for(const h of [f,a,b])h.advance(1);
  assert.ok(a.g.fields.potato.water>g.fields.potato.water);
  assert.equal(a.g.fields.corn.water,g.fields.corn.water);
  assert.ok(b.g.fields.corn.water>g.fields.corn.water);
  assert.equal(b.g.fields.potato.water,g.fields.potato.water);
  run(a,'channel-corn');
  assert.equal(a.g.channel,'corn');
  locked(a,'channel-corn');
});

test('深雪和冻土限制水利施工，体力不足或离家不执行',()=>{
  const {f,g,set}=history();
  g.banks.potato=45;g.pond=38;
  set(0,cold);
  locked(f,'repair-potato');locked(f,'channel-cistern');
  set(0,clear);
  g.snow=25;
  for(const id of ['ditch','repair-potato','channel-potato'])locked(f,id);
  g.snow=0;
  g.energy=1;
  for(const id of ['ditch','repair-potato','channel-potato'])locked(f,id);
  g.energy=100;
  g.area='coop';
  for(const id of ['ditch','repair-potato','channel-potato'])locked(f,id);
});

test('气候引擎生成的大雾降低车速，积水和积雪在雾天叠加影响',()=>{
  const f=game(null,1107),g=f.g;
  const day=Array.from({length:3650},(_,i)=>i).find(i=>f.c.weather(i).type==='大雾');
  assert.ok(day!==undefined);
  g.day=day;
  const speed=f.road();
  assert.equal(speed,f.weather().travel);
  assert.ok(speed>0&&speed<.65);
  g.pond=68;
  const puddles=f.road();
  assert.ok(puddles>0&&puddles<speed);
  g.snow=19;
  assert.ok(f.road()>0&&f.road()<puddles);
  run(f,'clear');
  assert.equal(f.road(),puddles);
  const ordinary=history();
  const sunny=option(ordinary.f,'yardfeed').cost;
  ordinary.set(0,fog);
  assert.ok(option(ordinary.f,'yardfeed').cost>sunny);
});

test('跨节气快进、逐日结算与中途读档得到相同水文状态',()=>{
  const {f,g,set,load}=history();
  fields(f);
  run(f,'channel-potato');
  set(1,rain,storm,storm,clear,fog,rain,cold,snow,cold,clear,rain,storm);
  const daily=load(g);
  const days=f.next()+17;
  f.advance(days);
  let reload=daily;
  for(let i=0;i<days;i++){
    reload.run('sleep');
    if(i%4===0)reload=load(reload.g);
  }
  const withoutLog=({log,...data})=>data;
  assert.deepEqual(withoutLog(g),withoutLog(reload.g));
  assert.deepEqual(f.ops(),reload.ops());
  assert.equal(f.road(),reload.road());
});
