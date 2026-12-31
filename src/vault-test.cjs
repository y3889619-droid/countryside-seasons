// Run with node src/vault-test.cjs. No renderer, account or real save needed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const THREE=require('../vendor/three/build/three.module.min.js')
const source=fs.readFileSync(path.join(__dirname,'vault.js'),'utf8')
function fixture({wall,tree,blocked=()=>false,ground=()=>0,run=false,held=false,yaw=0}={}){
  const g={x:0,y:0,yaw,area:'wild'},farm={blocks:[]},events=[],mode='play'
  const keys=new Set(run?['s','shift']:held?['s']:[])
  const free=()=>true,settlements={nearbyObstacles:()=>wall?[wall]:[]}
  const blossoms={free,gatherable(x,y,r,visit){if(tree)visit(tree,(x-tree.x)**2+(y-tree.y)**2)}}
  const hillsides={free,gatherable(){}},transit={fleet:{blocked}}
  const ok=(x,y)=>!(blocked(x,y)||wall&&Math.abs(y-wall.y)<wall.hd+.22)
  const sounds={call:name=>events.push(name)}
  const env={g,farm,mode,keys,settlements,blossoms,hillsides,transit,ok,ground,sounds,THREE,
    clamp:(v,l,h)=>Math.max(l,Math.min(h,v)),heldFast:false,stickX:0,stickZ:0,az:0,
    boosted:()=>run,key:(a,b)=>+(keys.has(a)||keys.has(b)),walking:()=>1,boostTime:run?1:0,
    paused:false,inside:()=>false,chatting:null,testSky:null,job:null,rowSession:null,outing:null,
    trip:null,harvest:{active:false},nearbyAt:-1,camStyle:1,cancel:()=>{},elapsed:0,forceFrame:false}
  const api=Function(...Object.keys(env),source+'\nreturn {jumpAction,jumpLabel,jumpSave,jumpRise,jumpBusy,advanceJump}')(...Object.values(env))
  function simulate(dt=1/60,n=200){
    let peak=0
    while(n--&&api.jumpBusy()){
      api.advanceJump(dt)
      const q=api.jumpSave()
      assert.ok(ok(q.x,q.y),'save should never spawn inside the obstacle')
      peak=Math.max(peak,api.jumpRise())
    }
    return peak
  }
  return {...api,events,g,simulate}
}
for(const rate of [8,30,60,120]){
  const jump=fixture(),walk=fixture({held:true}),sprint=fixture({run:true})
  for(const t of [jump,walk,sprint]){
    assert.equal(t.jumpLabel(),'跳跃')
    assert.ok(t.jumpAction());assert.ok(!t.jumpAction())
    const peak=t.simulate(1/rate)
    assert.ok(peak>.52&&peak<1.05)
    assert.equal(t.jumpRise(),0);assert.ok(!t.jumpBusy())
    assert.deepEqual(t.events,['jump','land'])
  }
  assert.equal(jump.g.y,0)
  assert.ok(walk.g.y< -1&&sprint.g.y<walk.g.y-2)
}
const wall={x:0,y:-.93,u:1,v:0,hw:3,hd:.11,wall:{along:true,tops:[1.27,1.4],forward:true}}
const vault=fixture({wall})
assert.equal(vault.jumpLabel(),'翻墙');vault.jumpAction();assert.ok(vault.simulate()>1.4)
assert.ok(vault.g.y<wall.y-.5)
assert.deepEqual(vault.events,['vault','land'])
assert.equal(fixture({wall,blocked:(x,y)=>y< -1.51}).jumpLabel(),'跳跃')
assert.equal(fixture({wall,ground:(x,y)=>y< -1.38?-2:0}).jumpLabel(),'跳跃')
assert.equal(fixture({wall:{...wall,wall:null}}).jumpLabel(),'跳跃')
const tree={id:'t',x:0,y:-1,z:0,h:6,radius:.14,bole:[.15,1.18,-1,.16,2,-.91]}
const climb=fixture({tree})
assert.equal(climb.jumpLabel(),'上树');climb.jumpAction();climb.simulate(1/30,900)
assert.ok(climb.jumpBusy()&&climb.jumpRise()>1.6&&climb.g.x>.14)
assert.equal(climb.jumpLabel(),'下树');assert.equal(climb.jumpSave().y,0)
assert.ok(climb.jumpAction());assert.ok(!climb.jumpAction());climb.simulate()
assert.ok(!climb.jumpBusy());assert.equal(climb.g.y,0);assert.equal(climb.g.x,0)
assert.deepEqual(climb.events,['climb','climb','land'])
assert.equal(fixture({tree:{...tree,removed:true}}).jumpLabel(),'跳跃')
console.log('PASS stationary and running leaps, collision checks, vault, climbing, landing and safe saves')
