const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test')
const {valleyLunar,meadowClimate,weatherVariant,makeFarm,meadowCropStage}=Function(['climate','lunar','farm','crops'].map(n=>fs.readFileSync(path.resolve(__dirname,n+'.js'),'utf8')).join('\n')+';return {valleyLunar,meadowClimate,weatherVariant,makeFarm,meadowCropStage}')()
test('daylight, calendar month boundaries and lunar quarters advance continuously',()=>{
 let last=valleyLunar(0)
 for(let day=1;day<=730;day++){
   const a=valleyLunar(day,12,meadowClimate(7).calendar(day).term)
   assert.equal(a.date,last.date===last.len?1:last.date+1)
   assert.ok(a.len===29||a.len===30)
   assert.ok(Math.abs(Math.hypot(...a.dir)-1)<1e-9)
   if(a.date===1){assert.equal(a.phase,'新月');assert.ok(a.illum<.005)}
   if(a.date===8)assert.equal(a.phase,'上弦月')
   if(a.date===15){assert.equal(a.phase,'满月');assert.ok(a.illum>.98)}
   if(a.date===23)assert.equal(a.phase,'下弦月')
   last=a
 }
})
test('four seasonal plots produce seedlings, flowers, ripe heads and cut stalks',()=>{
 for(const [kind,terms] of Object.entries({corn:[6,9,11,15,17],potato:[6,8,10,14,17],wheat:[4,7,8,11,13],buckwheat:[8,9,11,14,16]})){
   assert.deepEqual(terms.map((term,i)=>meadowCropStage(kind,{term,offset:kind==='buckwheat'&&i===1?1:6,length:15}).index),[2,3,4,6,7])
 }
})
test('a market sale pays for wheat and buckwheat exactly once',()=>{
 const f=makeFarm(null,316);f.g.area='market';f.g.stock={potato:0,corn:0};f.g.grain={wheat:72,buckwheat:34}
 const before=f.g.coins,pay=f.income()
 assert.ok(pay>90);assert.equal(f.total(),106);f.run('sell')
 assert.equal(f.g.coins,before+pay);assert.equal(f.income(),0);assert.equal(f.total(),0)
})
test('sunshine and showers have several reproducible sky appearances',()=>{
 for(const name of ['晴','多云','小雨','中雨','大雨','大雪','小雪','霜冻']){
  const variants=new Set()
  for(let seed=12;seed<16;seed++){
    const a=weatherVariant(name,seed)
    assert.deepEqual(a,weatherVariant(name,seed));variants.add(a.shape)
    assert.ok(a.cover>=0&&a.cover<=1)
  }
  assert.equal(variants.size,4)
 }
})

