// node src/fauna-test.cjs — original indexed geometry, no renderer or browser.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const base=__dirname
const source=f=>fs.readFileSync(path.join(base,f),'utf8')
const T=require(path.join(base,'../vendor/three/build/three.module.min.js'))
const b=require('node:zlib').gunzipSync(Buffer.concat(Array.from({length:5},(_,i)=>fs.readFileSync(path.join(base,'../assets/farm-'+i+'.bin')))))
const json=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
function attr(i){
 const a=json.accessors[i],v=json.bufferViews[a.bufferView],ctor={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
 const n={VEC2:2,VEC3:3,SCALAR:1}[a.type]
 return new T.BufferAttribute(new ctor(b.buffer,b.byteOffset+28+b.readUInt32LE(12)+(v.byteOffset||0)+(a.byteOffset||0),a.count*n),n)
}
const scene=new T.Scene(),world=new T.Group();scene.add(world)
function read(n){
 let o=new T.Group()
 if(n.mesh!=null){
  const parts=json.meshes[n.mesh].primitives
  for(const p of parts){
   const geo=new T.BufferGeometry()
   for(const [k,name] of [['POSITION','position'],['NORMAL','normal'],['TEXCOORD_0','uv']])if(p.attributes[k]!=null)geo.setAttribute(name,attr(p.attributes[k]))
   geo.setIndex(attr(p.indices))
   const mesh=new T.Mesh(geo)
   if(parts.length===1)o=mesh
   else o.add(mesh)
  }
 }
 o.name=n.name
 if(n.translation)o.position.fromArray(n.translation)
 if(n.rotation)o.quaternion.fromArray(n.rotation)
 for(const i of n.children||[])o.add(read(json.nodes[i]))
 return o
}
for(const n of json.nodes)if(/^(Cattle\d|Dog\.001|Hen\d|Loess|沟间疏林)$/.test(n.name))world.add(read(n))
const valley=Function(source('survey.js')+'\n'+source('valley.js')+'\nreturn createValley')()(T,scene,world)
const fauna=Function(source('fauna.js')+'\nreturn createFauna')()(T,scene,world,valley.ground,valley)
const sounds=[]
const westGate={id:'west',x:-11.8,y:-75,open:false},eastGate={id:'east',x:30.2,y:-81,open:false}
const state={x:-11.7,y:-64,w:{type:'晴'},cal:{season:'秋'},day:0,hour:8,mode:'play',people:[],watered:true,feed:false,sound:name=>sounds.push(name),gates:[westGate,{id:'center',x:9,y:-78,open:false},eastGate]}
let time=0
function step(t=.1){time+=t;valley.tick(t,time,state);fauna.tick(t,time,state);return fauna.stats()}
const v=new T.Vector3()
function elevation(name){
 let low=100
 const o=scene.getObjectByName(name);o.updateMatrixWorld()
 o.traverse(m=>{if(!m.geometry)return;const p=m.geometry.attributes.position
 for(let i=0;i<p.count;i++){
 v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
 const g=name.startsWith('Cattle')||name.startsWith('Sheep')?valley.ground(v.x,-v.z):.006
 low=Math.min(low,v.y-g)
 }
 })
 return Math.round(low*1000)
}
const seen={drinking:0,feeding:0,butting:0,sleeping:0}
function simulate(seconds,subjects=[]){
  for(let i=0;i<Math.round(10*seconds);i++){
    const stats=step()
    for(const k in seen)seen[k]=Math.max(seen[k],stats[k])
    if(i%5===0)for(const id of subjects){
      const err=elevation(id)
      assert(Math.abs(err)<12,id+' ground error in mm: '+err)
    }
  }
}
simulate(36,['Sheep 1','Sheep 2','Sheep 3','Sheep 6','Sheep 8'])
const stock=fauna.stats(),ram=scene.getObjectByName('Sheep 1')
const close=ram.geometry.index.count
assert.equal(stock.sheep,9)
assert.equal(stock.cows,15)
assert.equal(stock.hens,3)
assert.equal(stock.farmDucks,3)
assert.equal(stock.rabbits,6)
assert.equal(stock.geese,4)
assert.equal(stock.ducks,9)
assert.equal(stock.birds,17)
assert.deepEqual(stock.trough,{x:-11.7,y:-61,z:valley.ground(-11.7,-61)})
assert.deepEqual(stock.troughs,[stock.trough,{x:30,y:-67,z:valley.ground(30,-67)}])
for(let i=1;i<=stock.sheep;i++){
  const p=scene.getObjectByName('Sheep '+i).position
  assert(i<=5?p.x> -20&&p.x< -2&&p.z>=59&&p.z<73:p.x>20.5&&p.x<39&&p.z>=65&&p.z<79,'Sheep outside its pasture')
}
for(const k in seen)assert(seen[k]>0,'Missing behaviour '+k)
state.x=-17;state.y=-40;step()
assert(ram.visible&&ram.geometry.index.count<close,'Pasture LOD')
state.x=0;state.y=0
step()
assert(!ram.visible,'Pasture should be culled')
state.people=[{id:'visitor',x:1.7,y:-.4}]
simulate(7,['Cattle0','Cattle4','Cattle5','Dog.001','Hen0'])
assert.equal(sounds.filter(x=>x==='bark').length,2,'A single visit should trigger one pair of barks')
state.people=[]
const yardBirds=['Hen0','Hen1','Hen2','Farm duck 1','Farm duck 2','Farm duck 3']
const outside=new Set()
let feedingBirds=0
for(let i=0;i<40;i++){
  simulate(1,['Cattle0','Cattle4','Cattle5','Dog.001',...yardBirds])
  feedingBirds=Math.max(feedingBirds,fauna.stats().foraging)
  for(const name of yardBirds){
    const {x,z}=scene.getObjectByName(name).position
    if(z>5.4&&z<6.6)assert(Math.abs(x)<1.45,name+' crossed the courtyard wall')
    if(z>6.6)outside.add(name)
  }
}
assert(feedingBirds>0)
assert([...outside].some(id=>id.startsWith('Hen'))&&[...outside].some(id=>id.startsWith('Farm duck')))
state.hour=23
simulate(42)
for(const name of yardBirds)assert(scene.getObjectByName(name).position.z<1.1,name+' failed to return at night')
state.hour=8
state.cal.season='夏';state.x=-11;state.y=1;simulate(22);for(const a of valley.region.schools){state.x=a.x;state.y=a.y;simulate(14)}
simulate(13)
assert.equal(fauna.stats().birds,21)
state.cal.season='冬';state.w.type='大雪';state.snow=36
simulate(2)
assert.equal(fauna.stats().birds,0)
assert.equal(fauna.stats().ducks,5)
for(const kind of ['bark','moo','baa','splash','thud','duck','goose','bird']){
  assert(sounds.includes(kind),'Missing sound event '+kind)
}
state.mode='map'
assert.equal(step().visible,0)
console.log('PASS fauna',seen,'Near/far sheep indices',close,ram.geometry.index.count,Array.from(new Set(sounds)))
const village=Function(source('fields.js')+'\n'+source('settlements.js')+'\nreturn createSettlements')()(T,scene,world,valley.ground,valley.region)
const region=valley.region
assert.equal(region.villages.length,14)
assert.equal(region.yardAnchors.length,116)
const byres=Function(source('fields.js')+'\n'+source('byres.js')+'\nreturn createByres')()(T,scene,valley.ground,village)
const residential=village.free
village.free=(x,y,r=.22)=>residential(x,y,r)&&byres.free(x,y,r)
const planned=village.yards.filter(p=>p.main)
assert.equal(planned.length,26)
assert.equal(planned.reduce((n,p)=>n+p.wings.length,0),50)
assert(valley.gatePaths(village)>300)
for(const p of planned)for(const d of [-1,0,1]){
  const x=p.x+p.gateX*p.u+(p.hd+d)*p.v, y=p.y+p.gateX*p.v-(p.hd+d)*p.u
  assert(village.free(x,y,.32),'Gate blocked at '+p.x+' '+p.y)
}
for(const [x,y] of [[-11.7,-62.1],[-8.14,-62.2],[30,-68.1],[33.56,-68.2]])assert(village.free(x,y,.32),'Sheepfold blocked')
for(const r of region.roads)for(let j=1;j<r.points.length;j++){
  const [x,y]=r.points[j-1],[u,v]=r.points[j],n=Math.ceil(Math.hypot(u-x,v-y)*3)
  for(let k=0;k<n;k++)assert(village.free(x+(u-x)*k/n,y+(v-y)*k/n,r.width*.5-.03),'Road blocked')
}
// Simulate the real animated doors, including a close request while grazing.
{
  Object.assign(state,{gates:byres.gates,x:9,y:-77,mode:'play',hour:10,w:{type:'晴'},cal:{season:'夏'},snow:0})
  const [west,center,east]=byres.gates
  const herd=Array.from({length:9},(_,i)=>scene.getObjectByName('Sheep '+(i+1)))
  function runYards(seconds){
    for(let i=0;i<seconds*10;i++){
      byres.tick(.1,time,state)
      fauna.tick(.1,time+=.1,state)
      for(const [n,o] of herd.entries()){
        const gate=n<5?west:east,{x,z}=o.position
        assert(byres.free(x,-z,.27),'Sheep overlapped pen structure')
        if(Math.abs(-z-gate.y)<1.1)assert(gate.passable&&Math.abs(x-gate.x)<1.4,'Closed gate crossed')
      }
    }
  }
  west.open=east.open=true
  runYards(20)
  assert.deepEqual([west.sheepOut,east.sheepOut,center.sheepOut,fauna.stats().outsideSheep],[2,2,0,4])
  west.open=false;runYards(1)
  assert(west.passable&&west.sheepOut>0,'Gate closed on returning sheep')
  runYards(16)
  assert(!west.passable&&fauna.stats().outsideSheep===2)
  state.w.type='雷雨';runYards(14)
  assert.equal(fauna.stats().outsideSheep,0)
  east.open=false;state.w.type='晴'
  for(const isEast of [true,false]){
    Object.assign(state,{sheepFeed:!isEast,eastFeed:isEast,sheepWatered:isEast,eastWater:!isEast})
    runYards(14)
    for(const [i,id] of ['west','east'].entries()){
      const fed=!!i===isEast
      assert.equal(scene.getObjectByName('Sheep fodder '+id).visible,fed)
      const level=scene.getObjectByName('Sheep water '+id).position.y-stock.troughs[i].z
      assert(Math.abs(level-(fed?.234:.337))<.001)
      if(fed)assert(Math.abs(herd[i?7:4].position.z+stock.troughs[i].y)<1.1,'Sheep missed hay rack')
    }
  }
  state.x=5;state.y=-78.5
  center.open=true
  runYards(18)
  const lead=scene.getObjectByName('Stockyard cow 3')
  assert(lead&&lead.position.z>79&&center.passable&&center.sheepOut===1)
  center.open=false;runYards(1)
  assert(center.passable,'Bull still in the passage')
  runYards(18)
  assert(lead.position.z<76&&!center.passable&&center.sheepOut===0)
  for(const door of byres.gates)assert(!byres.free(door.x,door.y,.25))
  console.log('PASS independent sheepfolds, open grazing, gate return, water and fodder')
}
assert.deepEqual(village.omitted,[])
for(const {id} of region.villages){
  const p=village.landings[id]
  assert(p&&village.free(p.x,p.y,.25)&&valley.walkable(p.x,p.y),id+' arrival blocked')
}
assert(village.yards.every(p=>p.entry&&village.free(p.entry.x,p.entry.y,.2)))
assert(village.yards.length>=330)
for(const s of region.schools)assert(Number.isFinite(valley.water(s.x,s.y)))
const places=Object.fromEntries(valley.spots.map(p=>[p.id,valley.ground(p.x,p.y)+region.base]))
assert(places.peak-places.river>96&&places.peak-places.river<111)
assert(places.gully>region.level)
for(const i of region.axis)for(const j of region.axis)assert(Math.abs(valley.ground(i,j))<360)
const sun=Function(source('atmosphere.js')+'\nreturn meadowSunDirection')()
for(const t of [0,6,10,14,20]){
  assert(sun(13,t)[1]>.35&&sun(23.5,t)[1]<-.33)
  assert(sun(8,t)[0]>0&&sun(19,t)[0]<0)
}
console.log('PASS geography and sky',village.yards.length,places)

