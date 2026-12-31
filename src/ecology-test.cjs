// node --test src/ecology-test.cjs
const fs=require('node:fs'),path=require('node:path'),test=require('node:test')
const assert=require('node:assert/strict'),T=require('../vendor/three/build/three.module.min.js')
const code=['crops','fields','valley','orchards'].map(name=>fs.readFileSync(path.join(__dirname,name+'.js'),'utf8')).join('\n')
const {createVillageCrops,orchardFlight,basinIce}=Function('navigator',code+
  ';return {createVillageCrops,orchardFlight,basinIce}')({maxTouchPoints:5,hardwareConcurrency:6})
const valley={region:{clear:()=>true},water:()=>null,lane:()=>null}
const flat=()=>0
test('A thaw continues over several terms without sealing the river after an isolated frost',()=>{
  const cold={low:-10,high:2},mild={low:1,high:10}
  assert.equal(basinIce(24,cold),basinIce(0,cold))
  const cover=[basinIce(0,cold),basinIce(1,cold),basinIce(2,mild),basinIce(4,mild)]
  assert(cover[0]>.9)
  for(let i=1;i<4;i++)assert(cover[i]<cover[i-1])
  assert.equal(cover.at(-1),0)
  assert(basinIce(10,cold)<.14)
  assert(basinIce(19,cold)<basinIce(21,cold))
})
test('Deep ice leaves open water for both swimming flocks and a persistent raft trail',()=>{
  const make=Function(fs.readFileSync(path.join(__dirname,'survey.js'),'utf8')+'\n'+code+';return createValley')()
  const scene=new T.Scene(),world=new T.Group(),base=new T.Mesh()
  base.name='Loess';world.add(base);scene.add(world)
  const lake=make(T,scene,world),mesh=scene.getObjectByName('GullyWater').geometry
  const xy=mesh.attributes.position,lead=mesh.attributes.openLead.array
  const winter={w:{low:-19,high:-6},cal:{term:22},snow:27,mode:'play'}
  lake.tick(.1,1,winter)
  assert(lake.iceCover()>.98)
  // A 2.7 m positive margin fully absorbs even the sharpest shader noise.
  for(const pool of lake.region.schools){
    let nodes=0
    for(let i=0;i<lead.length;i++)if(Math.hypot(xy.getX(i)-pool.x,-xy.getZ(i)-pool.y)<pool.r){
      assert(lead[i]>2.7);nodes++
    }
    assert(nodes>20)
  }
  const frozen=lead.slice()
  const i=lead.findIndex((v,i)=>v< -4&&mesh.attributes.basinDepth.array[i]>1)
  assert(i>=0)
  const x=xy.getX(i),y=-xy.getZ(i)
  lake.tick(.1,2,{...winter,mode:'raft',x,y})
  assert(lead[i]>8)
  lake.tick(.1,3,winter)
  assert(lead[i]>8)
  lake.tick(.1,4,{cal:{term:4},w:{low:4,high:16}})
  assert.equal(lake.iceCover(),0)
  assert.deepEqual(lead,frozen)
})
test('Wings move independently. Rain, night and snow suppress flight while windfall follows real trees',()=>{
  const scene=new T.Scene(),tree={x:1,y:2,z:.01,h:5,fruit:true,kind:0}
  const update=orchardFlight(T,scene,flat,valley,(_x,_y,_r,visit)=>visit(tree,5))
  const insects=scene.getObjectByName('Meadow butterflies')
  const falling=scene.getObjectByName('Canopy windfall'),litter=scene.getObjectByName('Fallen leaves')
  update(1,{},5)
  assert(falling.visible&&litter.visible)
  update(2,{},10)
  assert(insects.visible&&!litter.visible&&!falling.visible)
  assert(insects.count%2===0&&insects.count>0)
  const a=insects.instanceMatrix.array.slice(0,32)
  assert.deepEqual(a.slice(12,15),a.slice(28,31))
  assert.notDeepEqual(a.slice(0,3),a.slice(16,19))
  update(2.15,{},10)
  assert.notDeepEqual(a,insects.instanceMatrix.array.slice(0,32))
  for(const state of [{w:{type:'大雨'}},{hour:23},{snow:4},{mode:'map'},{w:{wind:7}}]){
    update(2.36,state,10);assert(!insects.visible)
  }
  update(3,{},15)
  assert(!insects.visible&&falling.visible&&litter.visible)
  const before=falling.instanceMatrix.array.slice()
  update(4,{},15)
  assert.notDeepEqual(before,falling.instanceMatrix.array)
  assert([...falling.instanceMatrix.array,...litter.instanceMatrix.array].every(Number.isFinite))
  tree.removed=true
  update(4.1,{},15)
  assert(!litter.visible&&!falling.visible)
  update(4.5,{},21)
  assert(!litter.visible&&!falling.visible&&!insects.visible)
})
test('Nearby pets answer one by one and leave sleep and purring undisturbed',()=>{
  const room=new T.Group(),cat=new T.Group()
  room.position.set(9000,0,-9000);room.add(cat);cat.position.set(-2.2,.69,-.93)
  const coat=new T.Mesh(),head=new T.Group()
  coat.name='橘背 · 鱼骨纹';head.name='猫脑袋'
  coat.geometry.setAttribute('color',new T.Float32BufferAttribute([.5,.3,.2],3))
  for(const label of ['瞳孔','瞳孔','耳廓','耳廓']){
    const part=new T.Group();part.name=label;head.add(part)
  }
  cat.add(coat,head)
  const pets=Function(fs.readFileSync(path.join(__dirname,'pets.js'),'utf8')+';return createRoomPets')()(T,room,cat,()=>true)
  const calls=[]
  let now=0
  const state={x:8999.3,y:9000,hour:11,sound:(name,x,y)=>calls.push({name,x,y,now})}
  function run(s){
    for(let j=0;j<s*10;j++){now+=.1;pets.tick(.1,now,state)}
  }
  run(16)
  assert(calls.some(c=>c.name==='meow'))
  for(let i=1;i<calls.length;i++)assert(calls[i].now-calls[i-1].now>=3.29)
  assert(calls.every(c=>Math.hypot(state.x-c.x,state.y-c.y)<=2.34))
  state.action='nap';calls.length=0;run(36)
  state.action='pet';run(32)
  assert.equal(calls.length,0)
  state.action='';state.x=9002.1;state.y=8998.8
  run(9)
  assert(calls.some(c=>c.name==='whine'))
})
for(const [crop,k] of [['corn',1],['potato',2]]){
  test(crop+' added plants vanish together in one slot at all distances and return upon resowing',()=>{
    const scene=new T.Scene(),api=createVillageCrops(T,scene,flat,valley,{free:()=>true})
    api.sow((s,t)=>[82+s,82+t],8.96,k,1,0,1,5)
    api.finish()
    assert.deepEqual(api.furrows.map(p=>p.id),['f5.0.0','f5.0.1','f5.0.2','f5.0.3'])
    const sample={x:82,y:82,mode:'play',cal:{term:15}}
    const count=()=>scene.children.filter(m=>m.isInstancedMesh&&m.visible&&m.name.startsWith('VillageRows_'+crop))
      .reduce((n,m)=>n+m.count,0)
    const strip=scene.getObjectByName('FieldCanopy_'+crop).geometry.index.array
    const original=strip.slice()
    api.tick(sample);assert.equal(count(),28)
    api.setPicked(new Set(['f5.0.1']));assert.equal(count(),21)
    api.tick({...sample,y:88,tier:2});assert.equal(count(),18)
    api.tick({...sample,y:165})
    assert.equal(count(),0)
    assert(strip.slice(12,24).every(n=>n===0))
    assert.deepEqual(strip.slice(24),original.slice(24))
    api.setPicked(new Set(api.furrows.map(p=>p.id)));api.tick(sample)
    assert.equal(count(),0);assert(strip.every(n=>n===0))
    api.setPicked(new Set());assert.equal(count(),28)
    assert.deepEqual(strip,original)
  })
}
