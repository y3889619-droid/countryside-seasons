  // Harvest only a nearby, rendered plant. Save local plant keys, never drawing indices.
  const wildGoods=(()=>{
    const T=THREE,{sin,cos,PI,max,min,abs,hypot,floor}=Math
    const stock=g.forage??={sites:{},fruit:{apricot:0,peach:0,apple:0}}
    const sites=stock.sites,fruit=stock.fruit
    const varieties={
      0:{name:'杏子',tree:'杏树',key:'apricot',tint:0xff9a26,first:9.55,end:11.94,r:.057},
      1:{name:'桃子',tree:'桃树',key:'peach',tint:0xf5865e,first:11.47,end:14.2,r:.072},
      7:{name:'苹果',tree:'苹果树',key:'apple',tint:0xdf3820,first:13.6,end:16.4,r:.069}
    }
    const kindOf=p=>p.fruit?varieties[p.kind]?.tree:({4:'杨树',5:'榆树',6:'柳树'})[p.kind]
    const season=()=>cal.term+cal.offset/cal.length
    const grassTime=()=>g.snow<5&&season()>3&&season()<18
    function fruitPhase(p){
      const v=varieties[p.kind]
      if(!v)return -1
      const a=season()+.21*sin(.49*p.x-.72*p.y)
      return a>=v.end?-1:a-v.first
    }
    function gather(x,y,r,visit){
      blossoms.gatherable(x,y,r,visit);hillsides.gatherable(x,y,r,visit)
    }
    // Mutate a pair of existing geometry buffers, or remove the corresponding
    // instanced root. No detached copy of the whole orchard or hill.
    function apply(s,reset=false){
      if(s.hill)hillsides.setPlant(s,!reset)
      else {
        const p=blossoms.findPlant(s.x,s.y,s.id)
        if(p&&s.cut)blossoms.setPlant(p,!reset)
      }
      dirty=true
    }
    let day=-1,dirty=true
    const cutSites=new Set()
    function seasonChange(){
      const first=day<0
      if(day===g.day)return
      day=g.day;dirty=true
      for(const [id,s] of Object.entries(sites)){
        if(s.expires<=day){apply(s,true);delete sites[id];cutSites.delete(s)}
        else if(first){
          if(s.cut||s.picks>=3&&!s.hill)apply(s)
          if(s.r)cutSites.add(s)
        }
      }
    }
    seasonChange()
    const here=()=>mode==='play'&&!inside()&&!trip&&!outing&&!job&&!testSky&&!chatting&&!rowSession
    function reachable(p){
      const dx=p.x-g.x,dy=p.y-g.y
      for(const k of [.29,.57,.82]){
        const x=g.x+dx*k,y=g.y+dy*k
        if(!land.free(x,y,.12)||!settlements.free(x,y,.12)||transit.fleet.blocked(x,y,.12))return false
      }
      return true
    }
    function details(){
      if(!here())return []
      seasonChange()
      const best={},dist={}
      function consider(type,p,d){
        if(d>=dist[type])return
        best[type]=p;dist[type]=d
      }
      gather(g.x,g.y,2.18,(p,d)=>{
        const state=sites[p.id]
        if(state?.cut||abs(ground(g.x,g.y)-p.z)>1.18||!reachable(p))return
        if(p.herb){
          if(d<=1.63*1.63&&grassTime())consider('grass',p,d)
        }else{
          if(d<=1.96*1.96)consider('cut',p,d)
          if(p.fruit&&!(state?.picks>=3)&&fruitPhase(p)>=0)consider('pick',p,d)
        }
      })
      for(const s of cutSites){
        if(!s.wood)continue
        const d=(s.x-g.x)**2+(s.y-g.y)**2
        if(d<2.42**2&&reachable(s))consider('wood',s,d)
      }
      const keys=['wood','pick','grass','cut'].filter(k=>best[k])
      const phrase=(k,p)=>{
        if(k==='pick')return '摘'+varieties[p.kind].name
        if(k==='grass')return '除草'
        if(k==='wood')return '捡柴'
        return '砍树 · '+kindOf(p)
      }
      return keys.slice(0,3).map(k=>{
        const p=best[k],label=phrase(k,p)
        return {id:'forage-'+k,label,plant:p.id,point:p,run:()=>act(k,p,label)}
      })
    }
    function location(p){
      return {id:p.id,x:p.x,y:p.y,z:p.z,hill:!!p.hill}
    }
    function fell(p){
      const wood=clamp(Math.round(p.h*.77),2,10)
      const s=sites[p.id]={...location(p),cut:true,wood,r:clamp(p.radius,.088,.33),expires:g.day+365}
      // Keep the firewood on the same side of a garden wall as the player.
      let score=Infinity
      for(let j=0;j<12;j++){
        const a=j*PI/6,dx=cos(a),dy=sin(a),x=p.x+.76*dx,y=p.y+.76*dy
        if(!ok(x,y)||!ok(x+.45*dy,y-.45*dx)||!ok(x-.45*dy,y+.45*dx))continue
        const cost=Math.abs(ground(x,y)-p.z)+.21*Math.abs(hypot(g.x-x,g.y-y)-1.29)
        if(cost<score){s.angle=a;score=cost}
      }
      cutSites.add(s);apply(s)
      burst(p,false);sounds.call('split')
      return kindOf(p)+'已伐下，树桩旁有 '+wood+' 捆柴可捡'
    }
    function pick(p){
      const v=varieties[p.kind],s=sites[p.id]??={...location(p),picks:0,expires:(floor(g.day/365)+1)*365}
      const n=p.anchors.length
      s.picks++;fruit[v.key]+=n
      if(!p.hill&&s.picks===3)apply(s)
      sounds.call('dropcrop')
      return v.name+'入篮 +'+n+' 个 · '+(s.picks===3?'这棵摘完了':'树上还有 '+(3-s.picks)*n+' 个')
    }
    function clear(p){
      let n=0
      gather(p.x,p.y,1.12,r=>{
        if(!r.herb||sites[r.id]?.cut||hypot(r.x-g.x,r.y-g.y)>2.22||!reachable(r))return
        const s=sites[r.id]={...location(r),cut:true,herb:true,expires:g.day+(g.soil>49?8:13)}
        apply(s);n++
      })
      g.hay+=1;burst(p,true);sounds.call('sickle')
      return '割下 '+n+' 丛草 · 草料 +1'
    }
    function wood(s){
      const n=s.wood;s.wood=0;g.wood+=n;sounds.call('thump')
      return '柴火 +'+n+' 捆 · 家里现有 '+g.wood+' 捆'
    }
    function act(k,p,label){
      if(paused||!details().some(a=>a.id==='forage-'+k&&a.plant===p.id))return
      release();cancel()
      const heading=Math.atan2(p.x-g.x,g.y-p.y)
      if(camStyle===0||camStyle===7)setCam(1)
      const id={grass:'dig',cut:'wood',pick:'snap',wood:'pick'}[k]
      begin({id,type:k==='wood'?'store':'harvest',label,dir:heading,forageDone(){
        const info=({cut:fell,grass:clear,pick,wood})[k](p)
        F.write(info);dirty=forceFrame=true
        refresh();findNearby();sync();save();toast(info,2.7)
      }})
    }
    const group=new T.Group()
    group.name='Seasonal fruit and split wood';group.userData.weather=false;scene.add(group)
    const mtx=new T.Matrix4(),q=new T.Quaternion(),scale=new T.Vector3(),pos=new T.Vector3()
    const up=new T.Vector3(0,1,0),axis=new T.Vector3(),tint=new T.Color()
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    const pools=[]
    function pool(geometry,name,count){
      const m=new T.InstancedMesh(geometry,mat,count)
      m.count=0;m.visible=false;m.frustumCulled=false;m.receiveShadow=true;m.userData.weather=false
      m.name=name;m.setColorAt(0,tint);pools.push(m);group.add(m)
      return m
    }
    function add(m,x,y,z,a,h,tintValue,bright=1,dir=up){
      if(m.count>=m.instanceMatrix.count)return
      mtx.compose(pos.set(x,y,z),q.setFromUnitVectors(up,dir),scale.set(a,h,a))
      m.setMatrixAt(m.count,mtx)
      m.setColorAt(m.count++,tint.setHex(tintValue).multiplyScalar(bright))
    }
    function paint(geo,func){
      const attr=geo.attributes.position,c=[]
      for(let i=0;i<attr.count;i++){
        const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i)
        const rgb=func(x,y,z,i,attr)
        c.push(rgb.r,rgb.g,rgb.b)
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals()
      return geo
    }
    // One tiny burst for a cut. Both chips and stems use the same instance pool.
    const debris=pool(paint(new T.BoxGeometry(1,1,1),()=>tint.setHex(0xffffff)),'Cuttings',19)
    pools.pop()
    let cutEffect=null
    function burst(p,grass){cutEffect={x:p.x,z:p.z,y:p.y,grass,start:elapsed}}
    function tickCut(){
      if(!cutEffect)return
      const {x,y,z,grass,start}=cutEffect
      const t=elapsed-start
      if(t>.71){debris.visible=false;cutEffect=null;return}
      debris.count=0
      for(let j=0;j<19;j++){
        const a=2.4*j,drift=(.13+t*(.52+.38*sin(j*.89)))
        const lift=(grass?.08:.38)+(.71+.33*cos(j*4.12))*t-2.96*t*t
        if(lift<0)continue
        axis.set(cos(a+3*t),.21+sin(a-4*t),sin(a)).normalize()
        add(debris,x+cos(a)*drift,z+lift,-y+sin(a)*drift,.011,grass?.13:.068,
          grass?0x9ba84e:j%2?0xce8651:0x865435,1+.24*sin(a),axis)
      }
      debris.visible=!!debris.count
      if(debris.visible)debris.instanceMatrix.needsUpdate=debris.instanceColor.needsUpdate=true
    }
    const pomes=pool(paint(new T.SphereGeometry(1,10,7),(x,y,z,i,a)=>{
      const k=(1+.032*sin(5*Math.atan2(z,x))*(y*y))*(1+.12*y)
      a.setXYZ(i,x*k,y>0?y-.21*y**8:y+.077*y**6,z*k)
      const blush=.48+.19*sin(3.6*x+1.7*z+.93*y)+max(0,y)*.35
      return tint.setRGB(1,.5+.83*blush,.37+.78*blush).multiplyScalar(.83+.31*y+.12*x)
    }),'Ripe fruit',360)
    pomes.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.4})
    pomes.material.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 peel;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npeel=position;')
      s.fragmentShader='varying vec3 peel;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float mottling=sin(11.*peel.x+5.*peel.z+2.1*sin(5.*peel.y));
        float freckles=step(.977,fract(sin(dot(floor(peel*28.),vec3(7.1,43.7,15.93)))*723.62));
        diffuseColor.rgb*=.99+.055*mottling;
        diffuseColor.rgb+=vec3(.124,.063,.013)*(max(0.,peel.y+.41*mottling)+freckles*.49);
      `)
    }
    const stalks=pool(paint(new T.CylinderGeometry(.58,1,1,4,1,true),()=>tint.setHex(0xffffff)),'Fruit stems',360)
    const fruitRoots=new T.InstancedBufferAttribute(new Float32Array(pomes.instanceMatrix.count*4),4)
    const fruitTips=new T.InstancedBufferAttribute(new Float32Array(pomes.instanceMatrix.count*3),3)
    stalks.material=mat.clone()
    for(const mesh of [stalks,pomes]){
      mesh.geometry.setAttribute('rootStem',fruitRoots)
      mesh.geometry.setAttribute('bearingPoint',fruitTips)
      blossoms.attachFruit(mesh.material)
    }
    function timber(){
      // One mesh for tapered bark, split end grain and several rings.
      const v=[],c=[],idx=[],n=14
      function ring(h,r,color,variation){
        const start=v.length/3
        for(let i=0;i<n;i++){
          const a=2*PI*i/n,w=r*(1+.052*sin(i*4.8)+.047*cos(i*1.6))
          v.push(w*cos(a),h,w*sin(a))
          tint.setHex(color).multiplyScalar(1+variation*cos(7.4*i))
          c.push(tint.r,tint.g,tint.b)
        }
        return start
      }
      function join(a,b){
        for(let i=0;i<n;i++){
          const j=(i+1)%n
          idx.push(a+i,b+i,a+j,a+j,b+i,b+j)
        }
      }
      join(ring(-.5,1.09,0x493021,.32),ring(.5,.95,0x806042,.42))
      for(const side of [1,-1]){
        let prev=ring(.5*side,side>0?.95:1.09,0x6a482b,.12)
        for(const [r,color] of [[.84,0xd59c60],[.59,0xebc37f],[.55,0xbd844c],[.29,0xe8b979],[.24,0xab703d],[0,0xd8a96f]]){
          const next=ring(.5*side,r,color,.048)
          side>0?join(prev,next):join(next,prev);prev=next
        }
      }
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(v,3))
      geom.setAttribute('color',new T.Float32BufferAttribute(c,3))
      geom.setIndex(idx);geom.computeVertexNormals()
      return geom
    }
    const logs=pool(timber(),'Stumps and firewood',192)
    function fruitClusters(p){
      if(!p.fruit||sites[p.id]?.cut)return
      const phase=fruitPhase(p)
      if(phase<-.9)return
      const v=varieties[p.kind],picks=sites[p.id]?.picks||0
      const green=phase<0,c=green?0x9ba84e:v.tint
      for(const [x,y,z,X,Y,Z] of p.anchors){
        for(let i=picks;i<3;i++){
          const t=.18+i*.316+.101*sin(x*2.91+y+i*4.74),s=sin(x*5+y+t*4)
          const a=x+(X-x)*t,b=y+(Y-y)*t,d=z+(Z-z)*t
          const r=v.r*(.749+.154*s)*(green?.67:1),stem=.049+.026*s
          const bottom=b-stem-r
          if(pomes.count>=pomes.instanceMatrix.count)return
          fruitRoots.setXYZW(pomes.count,p.x,p.z,-p.y,p.hill?0:p.h)
          fruitTips.setXYZ(pomes.count,a,b,d)
          add(pomes,a,bottom,d,r,r*(p.kind===1?1.06:.99),c,1+s*.22)
          add(stalks,a,b-stem*.5,d,.006,stem+.055,0x775433)
        }
      }
    }
    function timberPile(s){
      const h=.33+s.r*.45
      add(logs,s.x,s.z+.5*h-.16,-s.y,s.r,h+.16,0xffffff)
      if(!s.wood)return
      const a=s.angle??sin(s.x)*PI,dx=cos(a),dy=sin(a)
      const x=s.x+.76*dx,y=s.y+.76*dy
      const z=ground(x,y)
      const slope=ground(x+.45*dy,y-.45*dx)-ground(x-.45*dy,y+.45*dx)
      for(let i=0;i<min(6,s.wood+1);i++){
        const level=i<3?0:i<5?1:2,w=i<3?i-1:i<5?i-3.5:0
        const l=.84+.16*sin(3*i+1.8*s.x),r=.081+.013*cos(i*6.7+s.y)
        axis.set(dy,slope/.9+.054*sin(i*9),dx).normalize()
        add(logs,x+w*.166*dx,z+.097+level*.137,-y-w*.166*dy,r,l,0xffffff,1+.13*sin(i),axis)
      }
    }
    let oldX=Infinity,oldY=Infinity
    function tick(){
      seasonChange()
      group.visible=!inside()&&mode!=='map'&&!outing
      if(!group.visible){dirty=true;return}
      tickCut()
      const focus=self(),x=focus.x,y=focus.y
      if(!dirty&&hypot(oldX-x,oldY-y)<1.63)return
      oldX=x;oldY=y;dirty=false
      for(const m of pools)m.count=0
      for(const s of cutSites)if((s.x-x)**2+(s.y-y)**2<42**2)timberPile(s)
      if(season()>=8&&season()<17)gather(x,y,13.6,fruitClusters)
      if(pomes.count)fruitRoots.needsUpdate=fruitTips.needsUpdate=true
      for(const m of pools){
        m.visible=m.count>0
        if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
      }
    }
    return {tick,details,inventory:()=> '杏子 '+fruit.apricot+' 个　桃子 '+fruit.peach+' 个　苹果 '+fruit.apple+' 个'}
  })()
  function forageActions(){return wildGoods.details()}
  function forageTick(dt){wildGoods.tick()}
  function forageInventory(){return wildGoods.inventory()}

