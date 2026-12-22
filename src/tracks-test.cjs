const path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
const src=__dirname
const fn=Function(fs.readFileSync(path.resolve(src,'tracks.js'),'utf8')+';return createTracks')()
require('node:test')('雪泥足迹、轮印、落叶声与扫雪',async()=>{
 const T=await import('data:text/javascript;base64,'+fs.readFileSync(path.resolve(src,'../vendor/three/build/three.module.min.js')).toString('base64'))
 const scene=new T.Scene(),floor=(x,y)=>x*.115-y*.089
 let allow=true,under=false,wet=false,paved=false,noise=0
 const valley={water:()=>wet?1:null,lane:()=>paved?{edge:-1,road:{surface:'concrete'}}:null,ground:floor}
 const land={free:()=>allow},trees={free:()=>!under},settles={free:()=>allow}
 const actor=(x,y)=>({x,y,o:{visible:true},size:1})
 const dog=actor(8,4),cow=actor(3,10),sheep=actor(-5,3),npc={x:9,y:9,group:{visible:true}}
 const sim=fn(T,scene,floor,valley,land,settles,trees,{dog,cattle:[cow],roadsideHerd:[],sheep:[sheep]})
 const s={day:0,mode:'play',w:{type:'晴'},x:0,y:0,cal:{term:4,season:'春'},snow:64,moisture:42,people:[npc],sound:key=>{assert.equal(key,'leaves');noise++}}
 const batch=scene.children.at(-1),g=batch.geometry
 function marks(){
  const {color:c,position:p,uv}=g.attributes,arr=[]
  if(!batch.visible)return arr
  for(let i=0;i<g.drawRange.count/6;i++){
    const j=i*4
    if(c.getW(j)<=.001)continue
    const m=[0,1,2,3].map(k=>[p.getX(j+k),-p.getZ(j+k),p.getY(j+k)])
    for(const [x,y,h] of m)assert(Math.abs(h-floor(x,y)-(paved?.031:0)-.006)<.0002)
    arr.push({k:Math.floor(uv.getX(j)*4),x:(m[0][0]+m[2][0])/2,y:(m[0][1]+m[2][1])/2,a:c.getW(j)})
  }
  return arr
 }
 function run(n,v=0,move=false,block=false,angle=0,clear=false,dt=.04){
  for(let i=0;i<n;i++){
   s.y+=v*dt
   if(move){dog.x+=dt*.75;cow.x+=dt*.51;sheep.y+=dt*.54;npc.y+=dt}
   sim.tick(dt,s,angle,block,clear,clear)
  }
 }
 run(60,2.72,true)
 const trail=marks()
 assert(trail.some(q=>q.k===0&&q.x>8)&&trail.some(q=>q.k===0&&Math.abs(q.x)<.2))
 assert(trail.some(q=>q.k===1)&&trail.some(q=>q.k===2&&q.x>2)&&trail.some(q=>q.k===2&&q.x<0))
 console.log('snow footprints, people, dog, cows and sheep',trail.length)
 s.y=64;run(1);assert.equal(marks().length,trail.length)
 run(200,0,true,true);assert(!batch.visible)
 run(1);assert.equal(marks().length,trail.length)
 s.mode='map';run(1);assert(!batch.visible)
 s.mode='ride';s.x=0;run(110,-7)
 const t=marks().filter(q=>q.k===3)
 assert.equal(new Set(t.map(q=>q.x.toFixed(2))).size,3)
 assert(!t.some(q=>q.y>67||q.y<30))
 const m=new Map()
 for(const a of t){const x=a.x.toFixed(2);if(m.has(x))assert(Math.abs((m.get(x)-a.y)-.26)<.0002);m.set(x,a.y)}
 console.log('continuous wheel tracks',t.length)
 run(200,0);assert.equal(marks().length,t.length+trail.length)
 run(1150,0);assert(!batch.visible)
 s.mode='play';s.snow=0;s.moisture=83;s.y=0;run(60,2)
 assert(marks().length>=4)
 run(400,0);assert(marks()[0].a<.58)
 s.moisture=41;run(6);assert(!batch.visible)
 s.cal={season:'秋',term:15};run(30,2);assert.equal(noise,0)
 under=true;run(40,2);assert(noise>0)
 const count=noise;run(30);run(40,2,false,true);assert.equal(noise,count)
 s.w={type:'大雨'};run(50,2);assert(marks().length);assert.equal(noise,count)
 s.day++;wet=true;run(50,2);assert(!batch.visible)
 wet=false;allow=false;run(60,3);assert(!batch.visible)
 allow=true;s.w={type:'大雪'};s.x=0;s.y=-2;run(50,1);assert(marks().length)
 run(40,-1,false,false,0,true);assert(!batch.visible)
 paved=true;run(100,-2);assert(marks().length)
 s.mode='ride';s.x=0;s.y=0
 const t0=performance.now();run(9000,-10)
 console.log('9000 driving frames',Math.round(performance.now()-t0),'ms, visible marks',marks().length)
 assert(marks().length<=768)
 console.log('OK snow, mud, clearing, visibility, slopes, footsteps, fade and bounded batch')
})
