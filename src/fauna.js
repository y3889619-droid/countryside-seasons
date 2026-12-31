// Farm and valley wildlife. The simulation uses survey x/y, Three uses x/z=-y.
// No assets or network services are needed besides the original GLB.
function createFauna(THREE,scene,world,ground,valley){
  const T=THREE,V=T.Vector3,{sin,cos,atan2,hypot,PI,abs,min,max,sqrt,exp,floor}=Math
  const tau=2*PI,clamp=(v,a=0,b=1)=>min(b,max(a,v)),lerp=(a,b,t)=>a+(b-a)*t
  const soft=(x,a=0,b=1)=>(x=clamp((x-a)/(b-a)),x*x*(3-2*x))
  const pulse=(v,a,b,c,d)=>soft(v,a,b)*(1-soft(v,c,d))
  const angle=a=>atan2(sin(a),cos(a)),rnd=n=>{const a=sin(n*93.523+2.624)*7389.139;return a-floor(a)}
  const animals=new T.Group();animals.name='Valley wildlife';scene.add(animals)
  const wool=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,side:T.DoubleSide})
  const detail=new WeakMap()
  const tint=new T.Color(),matrix=new T.Matrix4(),rot=new T.Euler()
  // One mesh per animal with separate vertex ranges for the moving regions.
  function batch(){
    const pos=[],rgb=[],ix=[],ranges=[],rings=[]
    let region=0
    function bone(i){region=i}
    function vertex(x,y,z,c,lum=1){
      const i=pos.length/3
      pos.push(x,y,z);tint.setHex(c)
      rgb.push(tint.r*lum,tint.g*lum,tint.b*lum)
      if(region>0)(ranges[region]??=[]).push(i*3)
      return i
    }
    function band(a,b,loop=true){
      for(let i=0;i<a.length-(loop?0:1);i++){
        const j=(i+1)%a.length
        ix.push(a[i],a[j],b[j],a[i],b[j],b[i])
      }
    }
    function oval(x,y,z,w,h,l,c,tilt=0,n=10,m=6,noise=0){
      rings.push([ix.length,pos.length/3,n,m,2])
      const s=sin(tilt),u=cos(tilt)
      let a
      for(let j=0;j<=m;j++){
        const b=PI*(j/m-.5)*.996,row=[]
        for(let i=0;i<n;i++){
          const t=tau*i/n,k=1+noise*(rnd(i*7+j*17+z)-.5)
          const Y=sin(b)*h*k,Z=cos(b)*cos(t)*l*k
          row.push(vertex(x+cos(b)*sin(t)*w*k,y+Y*u-Z*s,z+Y*s+Z*u,c,.96+.055*sin(b)+noise*sin(t*4+j)))
        }
        if(a)band(a,row)
        a=row
      }
    }
    function tube(points,c,n=8){
      const P=points.map(a=>new V(...a.slice(0,3)))
      let a,basis=new V(1,0,0)
      for(let j=0;j<P.length;j++){
        const p=P[j],axis=P[min(j+1,P.length-1)].clone().sub(P[max(j-1,0)]).normalize()
        basis.addScaledVector(axis,-axis.dot(basis))
        if(basis.length()<.01)basis.set(0,1,0).cross(axis)
        basis.normalize()
        const right=axis.clone().cross(basis),row=[]
        for(let i=0;i<n;i++){
          const t=tau*i/n,U=cos(t)*points[j][3],W=sin(t)*(points[j][4]??points[j][3])
          row.push(vertex(p.x+basis.x*U+right.x*W,p.y+basis.y*U+right.y*W,
            p.z+basis.z*U+right.z*W,Array.isArray(c)?c[min(j,c.length-1)]:c,.955+.051*sin(i*4)))
        }
        if(a)band(a,row)
        a=row
      }
      ix.push(...fan(a))
      function fan(q){const out=[];for(let j=2;j<q.length;j++)out.push(q[0],q[j-1],q[j]);return out}
    }
    function sheet(lines,c){
      let prev
      for(const points of lines){
        const next=points.map(p=>vertex(p[0],p[1],p[2],c,p[3]??1))
        if(prev)band(prev,next,false)
        prev=next
      }
    }
    // Continuous short curls over the convex volume. The wool changes
    // silhouette at the shoulder and flank without floating tufts.
    function fleece(c,seed){
      rings.push([ix.length,pos.length/3,68,43,4])
      let last
      for(let j=0;j<=43;j++){
        const angle=PI*(j/43-.5)*.997,u=sin(angle),girth=cos(angle)**.746
        const row=[]
        for(let i=0;i<68;i++){
          const q=rnd(j*41+i+seed*11),a=tau*(i+.37*q)/68
          const s=sin(a),r=cos(a)
          const h=.012*sin(8*a+u*6)+.016*cos(u*14+1.3*sin(a*6))
          const curl=sin(13.3*a+seed+2.2*sin(u*15))*cos(34*u+sin(a*19))
          const w=girth*(1+h+.014*curl+.037*(q-.5))
          const y=.603+s*.299*w+.011*u+.013*u*u
          row.push(vertex(.255*r*w,y,-.027+.496*u+.013*(q-.5),c,
            .88+.105*s+.053*curl+.11*(q-.5)))
        }
        if(last)band(last,row)
        last=row
      }
    }
    function build(name){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere()
      g.boundingSphere.radius+=.46
      const o=new T.Mesh(g,wool)
      // Coarse rings reuse the exact same animated vertices. Keep all
      // horn tips, wing edges and leg joints when reducing distant meshes.
      if(rings.length){
        const thin=[]
        let cursor=0
        for(const [start,first,n,m,stride] of rings){
          while(cursor<start)thin.push(ix[cursor++])
          for(let a=0;a<m;a+=stride)for(let i=0;i<n;i+=stride){
            const l=first+a*n,k=first+min(m,a+stride)*n
            const j=i+stride>=n?0:i+stride
            thin.push(l+i,l+j,k+j,l+i,k+j,k+i)
          }
          cursor=start+n*m*6
        }
        while(cursor<ix.length)thin.push(ix[cursor++])
        detail.set(o,{high:g.index,low:new T.Uint16BufferAttribute(thin,1)})
      }
      o.name=name;o.castShadow=o.receiveShadow=true;animals.add(o)
      return o
    }
    return {bone,oval,tube,sheet,build,ranges,fleece}
  }
  // CPU skinning touches the active vertices only. It also works in the
  // existing depth pass, so the feet and their shadows move together.
  function bind(o,ranges,weight=null){
    const geo=o.geometry,P=geo.attributes.position,N=geo.attributes.normal
    const src=P.array.slice(),norm=N.array.slice(),dst=P.array,dn=N.array
    P.setUsage(T.DynamicDrawUsage);N.setUsage(T.DynamicDrawUsage)
    return function pose(id,x,y,z,pitch=0,yaw=0,roll=0,dx=0,dy=0,dz=0){
      if(!id){P.needsUpdate=N.needsUpdate=true;return}
      const range=ranges[id]
      if(!range)return
      const m=matrix.makeRotationFromEuler(rot.set(pitch,yaw,roll,'YXZ')).elements
      for(let i=0;i<range.length;i++){
        const j=range[i],w=weight?weight[j/3]:1
        let a=src[j]-x,b=src[j+1]-y,c=src[j+2]-z
        dst[j]=src[j]+w*((m[0]-1)*a+m[4]*b+m[8]*c+dx)
        dst[j+1]=src[j+1]+w*(m[1]*a+(m[5]-1)*b+m[9]*c+dy)
        dst[j+2]=src[j+2]+w*(m[2]*a+m[6]*b+(m[10]-1)*c+dz)
        a=norm[j];b=norm[j+1];c=norm[j+2]
        dn[j]=a+w*((m[0]-1)*a+m[4]*b+m[8]*c)
        dn[j+1]=b+w*(m[1]*a+(m[5]-1)*b+m[9]*c)
        dn[j+2]=c+w*(m[2]*a+m[6]*b+(m[10]-1)*c)
      }
    }
  }
  function rigImported(o,kind,size=1,lowMuzzle=false){
    const rig=[]
    o.traverse(m=>{
      if(!m.isMesh)return
      // Chickens can share buffers in the source scene.
      if(kind===2)m.geometry=m.geometry.clone()
      const geo=m.geometry,p=geo.attributes.position,ranges=[],weights=new Float32Array(p.count)
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)/size,y=p.getY(i)/size,z=p.getZ(i)/size
        let id=0,w=1
        if(kind===0){
          if(z>.64&&y>(lowMuzzle?.51:.69)){
            id=1
            const chin=lowMuzzle?soft(z,.86,1.09):0
            w=soft(z,.64,1.055)*soft(y,.69-.18*chin,.925-.245*chin)
          }
          else if(z<-.824&&y<1.265){id=2;w=soft(-z,.823,.918)*soft(1.27-y,0,.39)}
          else if(y<.67){id=(x>0?3:4)+(z<0?2:0);w=1-soft(y,.29,.665)}
          else {id=7;w=soft(y,.67,1.27)}
        }else if(kind===1){
          if(z>.107&&y>.398){id=1;w=soft(y,.39,.511)}
          else if(z<-.128&&y>.403){id=2;w=soft(y,.405,.518)}
          else if(y<.34){id=(x>0?3:4)+(z<0?2:0);w=1-soft(y,.156,.34)}
        }else{
          if(z>.02&&y>.19){id=1;w=soft(z,.018,.126)*soft(y,.193,.297)}
          else if(y<.133){id=x>0?3:4;w=1-soft(y,.059,.133)}
          else if(z<-.096&&y>.214){id=2;w=soft(-z,.096,.207)}
        }
        if(id&&w>.0001){(ranges[id]??=[]).push(i*3);weights[i]=w}
      }
      rig.push(bind(m,ranges,weights))
    })
    return function move(...v){for(const r of rig)r(...v)}
  }
  let S={},clock=0,dt=0,visible=0,meal=false,rough=false,late=false,season='春'
  const counts={dog:'守院',cows:0,sheep:9,hens:3,rabbits:0,ducks:0,geese:0,birds:0,feeding:0,drinking:0,sleeping:0,butting:0,visible:0}
  const cooldown=new Map()
  const dist=(x,y)=>hypot(x-S.x,y-S.y)
  // Give each animal its own short bouts. These only pose the joints and
  // never advance a route, push a neighbour, or delay a return to shelter.
  function bout(a,ready,length=1.8,gap=4){
    if(a.again==null)a.again=clock+.38+Math.random()*gap
    if(clock>=a.again&&ready){
      a.began=clock
      a.span=length*(.86+.29*Math.random())
      a.again=clock+a.span+gap*(.64+Math.random())
      a.flank=Math.random()<.5?-1:1
      a.variant=Math.random()<.5
    }
    if(a.began==null)return 0
    const u=(clock-a.began)/a.span
    return pulse(u,0,.24,.68,1)
  }
  function call(name,x,y,gain=1,delay=6){
    if((cooldown.get(name)??-1)>clock||dist(x,y)>70||S.mode==='map')return
    cooldown.set(name,clock+delay)
    S.sound?.(name,x,y,gain)
    return true
  }
  // Keep the timing on each actor. A neighbour may answer once after a pause,
  // but an entire flock cannot start calling on the same frame. No timers
  // survive a teleport, a pause, or a change from daylight to a quiet night.
  const answers=new Map()
  let nextVoice=0
  function voice(a,name,x,y,gain,period,ready,range,approach=0){
    if(S.mode==='map'||!S.sound||late||(S.hour??12)<5.15)return
    const d=dist(x,y)
    if(d>approach+1.4)a.greeted=false
    if(d>range)return
    if(approach&&d<approach&&!a.greeted){
      a.greeted=true
      a.greetUntil=clock+2.5
    }
    const greet=clock<a.greetUntil
    if(!ready&&!greet)return
    if(a.voiceAt===undefined){
      a.voiceAt=clock+.19+rnd(3.14*x+y+clock)*(greet?.68:2.1)
      return
    }
    if(clock<a.voiceAt||clock<nextVoice)return
    const reply=answers.get(name)
    const echo=reply&&clock<reply.until&&reply.source!==a&&hypot(reply.x-x,reply.y-y)<18
    if(!echo&&(cooldown.get(name)??-1)>clock)return
    const jitter=rnd(x*13.7+y*2.8+clock)
    if(!echo)cooldown.set(name,clock+period*(.35+.19*jitter))
    if(!echo&&jitter>.43&&name!=='whine'){
      answers.set(name,{source:a,x,y,until:clock+2.84})
    }else answers.delete(name)
    nextVoice=clock+(echo?1.72:1.08)+.64*jitter
    a.voiceAt=clock+period*(.92+.56*jitter)
    a.greetUntil=0
    S.sound(name,x,y,gain*(echo?.69:1)*(.89+.18*jitter))
  }
  function nearby(o,x,y,limit=52,shadow=17){
    const d=dist(x,y)
    o.visible=S.mode==='map'?S.range<455&&d<115:d<limit
    if(o.visible){
      visible++
      if(o.isMesh)o.castShadow=d<shadow
      const levels=detail.get(o)
      if(levels){
        const which=d>22?levels.low:d<20?levels.high:o.geometry.index
        if(o.geometry.index!==which)o.geometry.setIndex(which)
      }
    }
    return o.visible?d:Infinity
  }
  // Folding a limb changes the height of its lowest point. Recompute the
  // contact from the actual posed hooves instead of interpolating the body
  // along a straight line between a standing and a sleeping pose.
  function sole(o){
    let low=Infinity
    function read(m){
      if(!m.isMesh)return
      const p=m.geometry.attributes.position.array
      for(let i=1;i<p.length;i+=3)if(p[i]<low)low=p[i]
    }
    if(o.isMesh)read(o);else o.traverse(read)
    return Number.isFinite(low)?low:0
  }
  // The heightfield is fixed. Reuse the four slope probes while an animal
  // stands still, even when its legs fold or its grazing posture changes.
  const footing=new WeakMap()
  function site(o,x,y,yaw,tilt=false,h=0){
    let foot=footing.get(o)
    if(!foot){foot={};footing.set(o,foot)}
    if(foot.x!==x||foot.y!==y){
      foot.x=x;foot.y=y;foot.z=ground(x,y);foot.heading=null
    }
    const z=tilt?foot.z:max(.006,foot.z)
    o.position.set(x,z+h,-y)
    if(!tilt){o.rotation.y=yaw;return z}
    if(foot.heading!==yaw){
      const u=.32*sin(yaw),v=.32*cos(yaw)
      foot.pitch=-Math.atan((ground(x+u,y-v)-ground(x-u,y+v))/.64)
      foot.roll=Math.atan((ground(x+v,y+u)-ground(x-v,y-u))/.64)
      foot.heading=yaw
    }
    o.rotation.set(foot.pitch,yaw,foot.roll,'YXZ')
    return z
  }
  // A small ambient contact patch grounds feet even when the moving
  // directional shadow box is elsewhere. One instanced draw for all patches.
  const contactGeometry=new T.BufferGeometry()
  {
    const p=[0,0,0],c=[.043,.031,.022,.31],ix=[]
    for(let i=0;i<24;i++){
      p.push(sin(i*tau/24),0,cos(i*tau/24));c.push(.044,.036,.026,0.)
      ix.push(0,1+i,1+(i+1)%24)
    }
    contactGeometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    contactGeometry.setAttribute('color',new T.Float32BufferAttribute(c,4))
    contactGeometry.setIndex(ix)
  }
  const contacts=new T.InstancedMesh(contactGeometry,new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide}),72)
  contacts.count=0;contacts.frustumCulled=false;contacts.name='Contact shadows';animals.add(contacts)
  const patch=new T.Object3D()
  function shade(o,w,l,y){
    patch.position.copy(o.position);patch.position.y=y+.009+(Math.abs(o.position.x)<10&&Math.abs(o.position.z-3.3)<3.31?.012:0)
    patch.quaternion.copy(o.quaternion);patch.scale.set(w,1,l);patch.updateMatrix()
    contacts.setMatrixAt(contacts.count++,patch.matrix)
  }
  const yard=(o,speed,kind)=>({o,x:o.position.x,y:-o.position.z,yaw:o.rotation.y,
    speed,step:0,delay:0,index:0,next:0,pose:rigImported(o,kind)})
  const dogMesh=world.getObjectByName('Dog'),dog=yard(dogMesh.parent!==world?dogMesh.parent:dogMesh,.85,1)
  const hens=[0,1,2].map(i=>yard(world.getObjectByName('Hen'+i),.31+i*.043,2))
  // The four west bays and the adjoining outdoor run share one local frame.
  const westAngle=-.085,westCos=cos(westAngle),westSin=sin(westAngle)
  const westPoint=(u,v)=>[-62+westCos*u-westSin*v,6+westSin*u+westCos*v]
  // Reuse the original posed vertices from a distance. Grouping the body
  // by position preserves the outline and leaves all fine head parts intact.
  const coats=new Map()
  function distantCoat(m,id,size){
    const g=m.geometry,p=g.attributes.position
    if(p.count<3000||!g.index)return null
    if(!coats.has(id)){
      const cells=new Map(),map=[]
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)/size,y=p.getY(i)/size,z=p.getZ(i)/size
        const scale=z>.72||y<.64?21:13
        const key=scale*1048576+Math.round(x*scale)*16384+Math.round(y*scale)*128+Math.round(z*scale)
        if(!cells.has(key))cells.set(key,i)
        map.push(cells.get(key))
      }
      const idx=g.index.array,low=[]
      for(let i=0;i<idx.length;i+=3){
        const a=map[idx[i]],b=map[idx[i+1]],c=map[idx[i+2]]
        if(a!==b&&b!==c&&c!==a)low.push(a,b,c)
      }
      coats.set(id,new T.Uint16BufferAttribute(low,1))
    }
    return {g,far:coats.get(id),near:g.index}
  }
  const originals=Array.from({length:6},(_,i)=>world.getObjectByName('Cattle'+i))
  // [model, stall centre, heading, offset to second resting point].
  const cattle=[
    [0,-6.08,-9.47,.01],[1,-9.78,-9.41,.03],[2,-2.48,-9.46,-.025],
    [3,-24.05,-7.4,1.02,1.48,.86],[4,-17.9,-5.41,.01],[5,-21.14,-2.67,-.9],
    [0,2.73,-7.58,.06,.04,2.1],[2,9.1,-5.14,-1.16,-1.37,-.93],
    [4,-4.1,5.22,-1.17,-1.68,-1.15],[3,3.61,3.97,.45,1.19,1.36],
    [1,9.17,6.26,-.57,-.51,-1.73],[2,-15.44,-1.31,2.33,.26,-1.49],
    [1,-24.76,1.14,1.19,1.96,.74],[0,-17.8,4.07,.34,1.76,-.62],
    [5,-23.59,6.43,-1.15,-1.28,-.19]
  ].map(([id,u,v,heading,du=0,dv=0],i)=>{
    const o=i<6?originals[id]:originals[id].clone(true),k=id===5?.684:1,levels=[]
    if(i>=6){o.name='Cattle'+i;animals.add(o)}
    o.traverse(m=>{
      if(!m.isMesh)return
      if(i>=6){
        m.geometry=m.geometry.clone()
        const c=m.geometry.attributes.color
        if(c&&c.count>3000){
          const f=.76+.32*rnd(i+78),warm=.91+.19*rnd(i+2)
          for(let j=0;j<c.count;j++)c.setXYZ(j,c.getX(j)*f*warm,c.getY(j)*f,c.getZ(j)*f/warm)
        }
      }
      const part=distantCoat(m,id,k)
      if(part)levels.push(part)
    })
    const [x,y]=westPoint(u,v),yaw=heading+westAngle,[tx,ty]=westPoint(u+du,v+dv)
    site(o,x,y,yaw,true,.002)
    return {o,pose:rigImported(o,0,k,i===4),x,y,yaw,k,levels,bx:x,by:y,base:yaw,tx,ty,
      step:0,next:0,mood:0,drink:false,timer:0,stage:0,move:0,foot:0}
  })
  counts.cows=cattle.length
  const drinkRoute=[[-17.98,-7.45],[-17.98,-8.72],[-17.98,-9.66],[-17.98,-7.54],[-17.9,-5.41]].map(p=>westPoint(...p))
  const drinkSound=westPoint(-17.96,-11.12),coverBay=westPoint(-9.2,3.57)
  // Body capsules include the head and turn with the animal. Keep the feed
  // and watering positions clear on the outside of the rail.
  function westFree(x,y,r=.22){
    if(x< -91-r||x> -48+r||y< -6-r||y>18+r)return true
    for(const a of cattle){
      const dx=x-a.x,dy=y-a.y
      if(abs(dx)>1.9+r||abs(dy)>1.9+r)continue
      const s=sin(a.yaw),c=cos(a.yaw),t=clamp(dx*s-dy*c,-.7*a.k,1.17*a.k)
      if((dx-t*s)**2+(dy+t*c)**2<=(r+.38*a.k)**2)return false
    }
    return true
  }
  function cowHasRoom(a,d){
    const r=S.mode==='ride'?3.2:2.15
    if(S.mode!=='map'&&d<r)return false
    for(const p of S.people||[]){
      if(p.riding||abs(p.x-a.x)>2.15)continue
      if((p.x-a.x)**2+(p.y-a.y)**2<4.6225)return false
    }
    return true
  }
  function advanceAnimal(a,x,y,speed,limit=.065){
    const dx=x-a.x,dy=y-a.y,d=hypot(dx,dy)
    if(d<limit)return 0
    const t=angle(atan2(dx,-dy)-a.yaw)
    a.yaw+=clamp(t,-dt*3.58,dt*3.58)
    const amt=min(d,dt*speed*clamp(1-abs(t)*.71))
    a.x+=dx*amt/d;a.y+=dy*amt/d
    return amt
  }
  const dogRoute=[[-3.45,-2.36],[-3.29,-3.72],[-2.37,-4.46],[-1.28,-3.88],[-1.53,-2.46],[-2.84,-2.11]]
  Object.assign(dog,{x:-1.66,y:-2.28,yaw:1.61})
  const strangers=new Map()
  let barkEnd=-1,barkReady=0,barkAim=0,another=-1
  function watchDog(){
    const a=dog,o=a.o,d=nearby(o,a.x,a.y)
    if(!isFinite(d)){strangers.clear();return}
    let aim=atan2(S.x-a.x,a.y-S.y)
    function check(id,x,y,range){
      const q=hypot(x-a.x,y-a.y),was=strangers.get(id)
      if(q>range+1.3)strangers.set(id,false)
      if(q<range){
        if((was===false||was===undefined&&id!=='owner'&&(clock>1||id!=='shu'))&&clock>barkReady){
          barkEnd=clock+1.53;barkReady=clock+11.7;another=clock+.63
          barkAim=atan2(x-a.x,a.y-y);call('bark',a.x,a.y,.89,.44)
        }
        strangers.set(id,true)
      }
    }
    check('owner',S.x,S.y,3.5)
    for(const p of S.people||[])if(p.id!=='aunt')check(p.id,p.x,p.y,4.6)
    if(another>0&&clock>=another){call('bark',a.x,a.y,.73,.8);another=-1}
    const bark=clock<barkEnd,rest=late&&!bark&&d>3.6
    a.delay-=dt
    let stride=0
    if(bark||d<1.28)a.yaw+=clamp(angle((bark?barkAim:aim)-a.yaw),-dt*4.8,dt*4.8)
    else if(!rest&&a.delay<=0){
      const [x,y]=dogRoute[a.index]
      stride=advanceAnimal(a,x,y,a.speed)
      if(hypot(x-a.x,y-a.y)<.075){
        a.index=(a.index+1)%dogRoute.length;a.delay=2.5+3.47*rnd(clock)
      }
    }
    const free=!rest&&!bark&&!stride
    const curious=bout(a,free,1.64,2.85)*(free?1:0)
    const shake=rough||a.variant?curious:0,tilt=curious-shake
    if(!rest&&!bark&&clock>barkEnd+2)voice(a,'whine',a.x,a.y,.49,19,tilt>.44,5.6,1.67)
    counts.dog=bark?'吠叫':rest?'休息':stride?'散步':shake?'甩头':tilt?'歪头打量':d<2.6?'警戒':'守院'
    site(o,a.x,a.y,a.yaw,false,.002)
    shade(o,.247,.46,.006)
    a.step+=stride*11.8
    if(clock<a.next)return
    a.next=clock+(d>16?.165:.034)
    const talk=bark?sin((barkEnd-clock)*11):0
    const look=bark?.017:clamp(angle(aim-a.yaw),-.48,.48)*clamp(1-d/10)
    const wag=shake*sin(20*clock)
    a.pose(1,0,.439,.196,(rest?.63:.25)+.06*sin(2.8*clock)-talk*.161-.29*tilt,
      look+.45*wag,.08*sin(clock*1.7)+.39*tilt*(a.flank||1)+.23*wag,0,.009*talk)
    a.pose(2,0,.411,-.238,0,((bark||d<3?.65:.31)+.22*curious)*sin(clock*(bark?13:7.35)),.17)
    for(let i=0;i<4;i++){
      const t=a.step+[0,PI,PI,0][i],w=clamp(stride/max(.001,dt)*1.37)
      const paw=i===(a.flank>0?0:1)?tilt:0
      a.pose(i+3,0,.32,0,0,0,0,0,.049*max(0,cos(t))*w+.091*paw,.095*sin(t)*w+.065*paw)
    }
    a.pose(0)
  }
  // The hens and heavier domestic ducks share the open apron. Staggered
  // feeding pauses and separate lanes keep them from marching in lockstep.
  const trike=world.getObjectByName('Trike')
  const yardDucks=[[-.85,-3.55],[.12,-3.89],[.89,-4.48]].map(([x,y],n)=>{
    const {o,rig}=fowl('Farm duck '+(n+1),4,n,false)
    return {o,pose:rig,x,y,yaw:.36+n*.67,speed:.405+n*.019,step:0,next:0,duck:true}
  })
  const poultry=[...hens,...yardDucks]
  counts.farmDucks=yardDucks.length
  for(const [n,h] of poultry.entries()){
    if(!h.duck)Object.assign(h,{x:2.54+.82*n,y:n===1?-3.23:-2.52,yaw:-.6})
    h.index=h.duck?3:2;h.dir=1;h.seed=n*2.13+.31
    h.delay=n===0?.36:.9+rnd(n+.1)*3.4;h.rest=0;h.walk=0
  }
  function yardBirdStep(h,n,shelter){
    const oldX=h.x,oldY=h.y
    const lane=(n%3-1)*.91
    if(h.shelter!==shelter){
      h.shelter=shelter
      if(shelter){
        h.index=h.y< -6.8?4:h.y< -4.6?3:h.x<3.95&&h.y< -3.25?2:h.y< -1.76?1:0
        h.dir=-1;h.delay=0;h.goal=null
      }else if(h.dir<0&&h.index===0){h.dir=1;h.index=1;h.delay=rnd(n+clock);h.goal=null}
    }
    h.delay-=dt
    if(!h.goal){
      // Roost along the east eaves, then skirt the steps on the way out.
      const [x,y]=[[4.55+n*.79,-.82],[4.83+(lane+.91)*.92,-2.42],
        [2.06+1.35*lane,-3.31],[lane,-4.63],[lane,-6.79],[lane,-8.18]][h.index]
      const shift=shelter&&h.index===0?0:h.index===2?.43:.21
      h.goal={x:x+shift*(2*rnd(clock+h.seed)-1),y:y+shift*.7*(2*rnd(clock-n)-1),
        until:clock+3+hypot(x-h.x,y-h.y)/h.speed}
    }
    const goal=h.goal,returning=shelter&&h.index===0,blocked=clock>goal.until
    const settled=returning&&(hypot(h.x-goal.x,h.y-goal.y)<.16||blocked&&h.y>-.96)
    if(h.delay<=0&&!settled){
      advanceAnimal(h,goal.x,goal.y,h.speed*(shelter?1.44:1))
      if(!returning&&hypot(h.x-goal.x,h.y-goal.y)<(blocked?1.35:.16)){
        if(h.index===5)h.dir=-1
        else if(!h.index)h.dir=1
        else if(!shelter&&h.index===2&&rnd(clock+n)<.2)h.dir=-h.dir
        h.delay=shelter?0:(h.index===4?.18:1.13+(meal?4.7:3.35)*rnd(clock+n))
        h.index+=h.dir;h.goal=null
      }
    }
    let dx=0,dy=0
    function avoid(x,y,r){
      const a=h.x-x,b=h.y-y,d=hypot(a,b)
      if(d>=r)return
      const k=(r-d)/max(d,.001)
      dx+=d<.001?.3:a*k;dy+=b*k
    }
    avoid(S.x,S.y,S.mode==='ride'?1.52:.83)
    avoid(dog.x,dog.y,.83)
    for(const p of S.people||[])if(!p.riding)avoid(p.x,p.y,.66)
    for(const p of poultry)if(p!==h)avoid(p.x,p.y,h.duck||p.duck?.58:.45)
    if(trike){
      const u=sin(trike.rotation.y),v=-cos(trike.rotation.y)
      const f=clamp((h.x-trike.position.x)*u+(h.y+trike.position.z)*v,-1.2,1.18)
      avoid(trike.position.x+f*u,-trike.position.z+f*v,1.27)
    }
    if(dx||dy){
      const snap=min(1-exp(-6*dt),dt*1.44/hypot(dx,dy))
      h.x+=snap*dx;h.y+=snap*dy
      if(hypot(dx,dy)>.29)h.yaw+=clamp(angle(atan2(dx,-dy)-h.yaw),-dt*4,dt*4)
    }
    // Keep away from the steps, flower beds and trike shed. Follow the
    // gate jambs even when another bird or the player pushes across a lane.
    h.y=clamp(h.y,h.x>5.16?-4.38:-8.57,h.x<4.22?-1.86:-.63)
    const narrow=soft(-h.y,4.25,5.28)
    h.x=clamp(h.x,lerp(-3.78,-1.35,narrow),lerp(8.96,1.35,narrow))
    const stride=hypot(h.x-oldX,h.y-oldY)
    h.step+=stride*(h.duck?24:33)
    h.walk=lerp(h.walk,clamp(stride/max(.001,dt*h.speed)),1-exp(-11*dt))
    h.rest=lerp(h.rest,settled&&(late||(S.hour??12)<5.7)&&h.walk<.1?1:0,1-exp(-3*dt))
  }
  function farmBirds(){
    const shelter=rough||late||(S.hour??12)<5.7
    counts.foraging=0
    for(const [n,h] of poultry.entries()){
      const o=h.o,d=nearby(o,h.x,h.y,34)
      if(!isFinite(d))continue
      yardBirdStep(h,n,shelter)
      const floorY=max(.006,ground(h.x,h.y)),size=o.scale.y
      const t=clock+h.seed,w=h.walk,rest=h.rest
      const pause=bout(h,w<.08&&rest<.05&&h.delay>.7&&!shelter,1.62,2.25)*(1-w)*(1-rest)
      const preen=h.variant?pause:0,scratch=pause-preen
      const peck=(1-pause)*(1-rest)*(1-w)*soft(sin(t*(h.duck?4.18:5.43)+.44*sin(6*t)),.02,.93)
      if(peck>.73)counts.foraging++
      if(!shelter){
        const engaged=peck>.53||scratch>.48||h.duck&&sin(t*1.41)>.86
        voice(h,h.duck?'duck':'hen',h.x,h.y,h.duck?.56:.61,h.duck?21:13,engaged,18,2.82)
        if(h.duck&&scratch>.69&&d<6.5)call('wing',h.x,h.y,.38,5.8)
      }
      o.position.set(h.x,floorY+(h.duck?size*(.19-.074*rest):.001),-h.y)
      o.rotation.set(0,h.yaw,h.duck?.052*w*sin(h.step):0,'YXZ')
      shade(o,h.duck?.19:.163,h.duck?.31:.251,floorY)
      if(clock<h.next)continue
      h.next=clock+(d>12?.16:.036)
      if(h.duck){
        const ruffle=soft(sin(t*.77),.94,1)*.19*(1-rest)+scratch*(.42+.24*sin(14*t))
        h.pose(1,0,.076,.124,.056+.069*cos(2*h.step)*w+1.34*peck+.31*rest+preen*(.6+.19*sin(11*t)),
          .2*sin(1.5*t)+1.74*rest+2.44*preen*(h.flank||1),0,0,0,.017*w*sin(2*h.step))
        h.pose(6,0,.074,-.14,0,(.05+ruffle)*sin(11*t))
        for(let i=0;i<2;i++){
          const s=i?-1:1,f=h.step+i*PI
          h.pose(2+i,.084*s,.091,.058,0,-s*ruffle,s*ruffle)
          h.pose(4+i,0,-.04,-.041,0,0,0,0,.049*max(0,sin(f))*w+.074*rest,.068*cos(f)*w)
        }
      }else{
        h.pose(1,0,.20,.042,.23*w+1.321*peck+.28*rest+preen*(.71+.23*sin(11*t))+.54*scratch,
          .21*sin(t*2.3)+.89*rest+1.71*preen*(h.flank||1),0,0,-.019*peck)
        h.pose(2,0,.233,-.116,.18*sin(t*3)+.27*scratch*sin(13*t))
        for(let i=0;i<2;i++){
          const rake=i===(h.flank>0?0:1)?scratch:0
          h.pose(i+3,0,.1,0,0,0,0,0,.027*w*max(0,sin(h.step+i*PI))+.035*rake*max(0,cos(13*t)),
            .048*w*cos(h.step+i*PI)+.061*rake*sin(13*t))
        }
      }
      h.pose(0)
    }
  }
  // The roadside run has its own animals. Clone vertex buffers before binding
  // the joints, so that one cow lowering its head never animates another.
  // Opposite bays in the centre shed leave a clear passage between mangers.
  // Local x follows the ridge and each animal faces across it, towards hay.
  const ridge=-.16
  function bay(side){
    const u=-2.563*side,v=3.098*side
    return [10+u*cos(ridge)-v*sin(ridge),-56+v*cos(ridge)+u*sin(ridge),ridge+(side<0?PI:0)]
  }
  const roadsideHerd=[bay(1),[5.55,-66.9,1.24],[9,-72.55,0],[13.48,-67.97,Math.PI],bay(-1),[5,-73.22,.82]].map(([x,y,yaw],n)=>{
    const o=cattle[n].o.clone(true)
    o.name='Stockyard cow '+(n+1)
    o.traverse(m=>{if(m.isMesh)m.geometry=m.geometry.clone()})
    animals.add(o)
    return {o,pose:rigImported(o,0,n===5?.684:1,n===4),x,y,yaw,heading:yaw,bx:x,by:y,step:0,next:-1,drink:0,move:0}
  })
  counts.stockyardCows=roadsideHerd.length
  function centerRun(){
    const gate=S.gates?.find(p=>p.id==='center')
    let outside=0
    for(const [i,a] of roadsideHerd.entries()){
      const {o}=a,k=i===5?.684:1
      const t=clock+9.46*i,d=nearby(o,a.x,a.y,82)
      const leave=i===2&&gate?.open&&gate.passable&&!late&&!rough
      if(!isFinite(d)&&a.y> -76.35)continue
      let targetX=a.bx,targetY=a.by,aim=a.yaw
      const indoor=i===0||i===4
      const thirst=i===1&&(S.yardWater||t%40<18)
      if(indoor){
        const reach=(S.yardFed||meal?.218:.08)+.068*sin(.26*t)
        targetX+=reach*sin(a.heading);targetY-=reach*cos(a.heading)
        aim=a.heading+.082*sin(t*.29)
      }else if(i===2){
        targetX=9;targetY=leave?-81.24:a.by
        if(leave)aim=.14
        else aim=Math.PI*.83
      }else if(i===3){
        targetY=S.yardFed||meal?-67.73:-69.25
        aim=Math.PI
      }else if(thirst){
        targetX=7.66;targetY=-66.91;aim=-Math.PI
      }else{
        targetX+=.81*sin(t*.107)
        targetY+=.75*cos(t*.134)
        aim=sin(t*.067)*2.41+i
      }
      // Wait before crossing the threshold if a person is standing in it.
      const pass=i===2&&(leave||a.y<=-76.28)
      const blocked=!cowHasRoom(a,d)||pass&&S.mode!=='map'&&abs(S.x-9)<1.58&&abs(S.y-a.y)<2.38&&(targetY-a.y)*(S.y-a.y)>0
      let stride=0
      if(!blocked&&indoor){
        // Back away from the manger without turning the entire animal around.
        const dx=targetX-a.x,dy=targetY-a.y
        const k=min(1,dt*.24/max(.001,hypot(dx,dy)))
        a.x+=dx*k;a.y+=dy*k;stride=hypot(dx,dy)*k
      }else if(!blocked)stride=advanceAnimal(a,targetX,targetY,i===2?.88:.51,.118)
      if(!blocked&&hypot(targetX-a.x,targetY-a.y)<.18)a.yaw+=clamp(angle(aim-a.yaw),-dt*1.61,dt*1.61)
      if(a.y<=-76.12)outside++
      if(!isFinite(d))continue
      a.move=lerp(a.move,clamp(stride/max(.002,dt)*1.82),1-exp(-7*dt))
      a.step+=stride*5.6
      const graze=(1-a.move)*pulse(t%21,1.9,4.3,(indoor||i===3)&&S.yardFed?16:10,18)
      a.drink=lerp(a.drink,thirst&&a.x>7.38&&cos(a.yaw)<-.85?1:0,1-exp(-dt*2))
      const floorZ=site(o,a.x,a.y,a.yaw,true,.001)
      shade(o,.57*k,1.17*k,floorZ)
      const hungry=meal&&!S.yardFed
      if(a.drink<.2)voice(a,'moo',a.x,a.y,hungry?.95:.64,hungry?19:39,
        hungry&&(i===0&&sin(clock*.38)>.7||graze<.19)||!hungry&&graze<.1&&sin(.63*t)>.88,38,3.1)
      if(d<6&&graze>.75&&a.drink<.14&&!late)call('graze',a.x,a.y,.45,3.8)
      if(a.drink>.9&&S.yardWater)call('splash',a.x,a.y,.39,13)
      if(clock<a.next)continue
      a.next=clock+(d>32?.44:d>16?.146:.055)
      const idle=(1-a.move)*(1-a.drink)*(1-graze)
      const toss=bout(a,idle>.83&&!late,2.35,5.5)*idle
      const turn=toss*(a.flank||1)
      for(let j=3;j<=6;j++){
        const f=a.step+(j===3||j===6?0:PI)
        a.pose(j,0,.46*k,j>4?-.604*k:.54*k,.06*a.move*sin(f),0,0,0,
          .087*k*a.move*max(0,cos(f)),.179*k*sin(f)*a.move)
      }
      const nod=(i===4?.022:.047)*sin(t*1.74)+(i===4?.12:.38)*graze+.27*a.drink-(indoor?.08:.23)*toss
      a.pose(1,0,1.18*k,.873*k,nod,.19*sin(.73*t)+.42*turn,.006*cos(t*7)+.13*turn,0,-.029*graze-.044*a.drink,.066*graze)
      a.pose(2,0,1.219*k,-.86*k,.032*sin(t),0,.32*sin(t*2.65)+.46*toss*sin(t*7))
      a.pose(7,0,1.14*k,0,0,0,.004*sin(t*1.4),0,.005*sin(t*1.87))
      a.pose(0)
    }
    if(gate)gate.sheepOut=outside
  }

  function barn(){
    for(let i=0;i<cattle.length;i++){
      const a=cattle[i],o=a.o,d=nearby(o,a.x,a.y,105)
      if(!isFinite(d))continue
      const t=clock+13.8*i,k=a.k,front=i<3
      const far=d>27||S.mode==='map'&&S.range>78
      if(a.far!==far){
        for(const level of a.levels)level.g.setIndex(far?level.far:level.near)
        o.traverse(m=>{if(m.isMesh)m.castShadow=!far})
        a.far=far
      }
      let stride=0
      const clear=cowHasRoom(a,d)
      if(i===4){
        // The south-facing water trough is outside the covered bays.
        if(!a.stage&&clock>a.timer)a.stage=1
        if(a.stage){
          const [x,y]=drinkRoute[a.stage-1]
          if(a.drink){
            a.yaw+=clamp(angle(westAngle-a.yaw),-dt,dt)
            if(clock>a.timer){a.stage++;a.drink=false}
          }else if(clear){
            // Back away from the rim before turning around.
            if(a.stage===4){
              const l=hypot(x-a.x,y-a.y)||1
              stride=min(dt*.42,l)
              a.x+=(x-a.x)*stride/l;a.y+=(y-a.y)*stride/l
            }else stride=advanceAnimal(a,x,y,.53)
            if(hypot(x-a.x,y-a.y)<.087){
              if(a.stage===3){
                a.drink=true;a.timer=clock+6.5
                call('splash',...drinkSound,.48,8)
              }else if(a.stage===5){a.stage=0;a.timer=clock+29}
              else a.stage++
            }
          }
        }
      }else if(!front&&i!==5&&clear){
        const second=sin((clock+i*7.71)*(.143+.039*rnd(i)))>0
        const cover=i===13&&(late||rough)
        const x=cover?coverBay[0]:second?a.tx:a.bx,y=cover?coverBay[1]:second?a.ty:a.by
        stride=advanceAnimal(a,x,y,.4+.17*rnd(i+8),.09)
        if(hypot(x-a.x,y-a.y)<.14){
          const aim=cover?westAngle:second?a.base+.62:a.base
          a.yaw+=clamp(angle(aim-a.yaw),-dt,dt)
        }
      }
      a.step+=stride*6.21
      a.move=lerp(a.move,clamp(stride/max(.001,dt)*2),1-exp(-dt*8))
      const floorZ=site(o,a.x,a.y,a.yaw,true,.002-a.foot)
      shade(o,.58*k,1.19*k,floorZ)
      const doze=i===5?(late?.97:pulse(t%52,6,9,23,25)):0
      const nibble=front?pulse(t%19,1.2,3.2,meal?15:9,meal?17:11):0
      if(doze>.55)counts.sleeping++
      if(a.drink)counts.drinking++
      if(nibble>.5)counts.feeding++
      if(doze<.14&&!a.drink){
        const hungry=meal&&!S.feed
        voice(a,'moo',a.x,a.y,hungry?.98:.57,hungry?18:44,
          front&&nibble<.3&&sin(t*.87)>(hungry?.51:.93),34,3.5)
        if(d<6.5&&nibble>.71&&!late)call('graze',a.x,a.y,.53,3.8)
      }
      if(clock<a.next)continue
      a.next=clock+(far?.39:d>14?.138:.066)
      const walk=a.move
      const chew=.008*sin(t*6.37)+.004*sin(t*10.9)
      const drink=a.drink?1:0
      a.mood=lerp(a.mood,drink,.22)
      const nod=front?.308*nibble+.018*sin(t*1.4):i===4?.38*a.mood-.055:.103*sin(.86*t)+.13*doze
      const turn=(front?.094:.174)*sin(t*.808)*(1-nibble*.58)*(1-.7*a.mood)
      const idle=(1-walk)*(1-a.mood)*(1-doze)*(1-nibble)
      const alert=bout(a,idle>.93&&!a.drink&&!late,2.28,4.1)*idle
      const watch=alert*(a.flank||1)
      const stamp=a.variant?alert*soft(sin(t*6.7),-.44,.98):0
      for(const [joint,sign] of [[3,1],[4,-1],[5,1],[6,-1]]){
        const f=a.step+PI*(sign<0)+(joint>4?PI:0)
        const fold=(joint>4?-1:1)*doze
        a.pose(joint,0,.46*k,joint>4?-.604*k:.54*k,fold*.95,0,0,0,
          .062*k*walk*max(0,cos(f))+.218*k*doze+(joint<5&&sign===a.flank?.094*k*stamp:0),
          .13*k*sin(f)*walk*(i===4&&a.stage===4?-1:1)+.079*k*fold)
      }
      a.pose(1,0,1.18*k,.873*k,nod-.18*alert,turn+.36*watch,chew+.13*watch,0,-.022*nibble+chew-.088*a.mood,.115*nibble+.293*a.mood)
      a.pose(2,0,1.221*k,-.86*k,.025*sin(t),0,.37*sin(t*2.49)*soft(sin(t*.64),-.3,.8)+.49*alert*sin(7*t),0,0)
      a.pose(7,0,1.14*k,0,0,0,.004*sin(t*2),0,.006*sin(t*1.51))
      a.pose(0)
      if(i===5){a.foot=sole(o);o.position.y=floorZ+.002-a.foot}
    }
  }
  // Matching timber troughs have their own water and ground levels.
  const ranch=new T.Group();ranch.name='South pasture';scene.add(ranch)
  const waterMat=new T.MeshStandardMaterial({color:0x638e8a,roughness:.24})
  const boards=batch()
  function fold(id,x,y,seed){
    const z=ground(x,y),water=new T.Mesh(new T.BoxGeometry(3.47,.016,.493),waterMat)
    water.name='Sheep water '+id;water.position.set(x,z+.33,-y);ranch.add(water)
    for(const side of [-1,1]){
      const rail=-y+side*.28,post=x+1.76*side
      for(let i=0;i<3;i++){
        const h=z+.187+.079*i,c=[0x76563c,0x805e42,0x937052][i]
        boards.tube([[x-1.81,h,rail,.049],[x+1.81,h,rail,.049]],c,5)
      }
      boards.tube([[post,z+.156,-y,.048,.292],[post,z+.407,-y,.048,.292]],0x74523d,6)
      for(let i=0;i<5;i++){
        const u=x-1.66+.83*i,v=-y+side*.24
        boards.tube([[u,ground(u,-v)-.06,v,.057],[u,z+.417,v,.047]],0x554533,6)
        boards.tube([[u,z+.292,v,.063],[u,z+.328,v,.062]],0x4a5352,6)
      }
    }
    // A slatted hay rack beside each trough, with a separately visible refill.
    const rack=x+3.56,base=ground(rack,y),hay=batch()
    for(const side of [-1,1]){
      for(const h of [.16,.32,.47]){
        const v=-y+side*(.13+h*.38)
        boards.tube([[rack-1.1,base+h,v,.039],[rack+1.1,base+h,v,.039]],0x926446,5)
      }
      for(const end of [-1,1]){
        const q=rack+end*1.1
        boards.tube([[q,base-.08,-y+side*.15,.052],[q,base+.55,-y+side*.32,.052]],0x63523c,5)
      }
    }
    for(let j=0;j<15;j++){
      const u=rack-.91+j*.13,h=base+.43+.049*rnd(j+seed)
      hay.oval(u,h,-y,.14,.15,.254,0xbca055,.06,7,4,.18)
      for(let k=0;k<6;k++){
        const q=u+.23*(rnd(k+j*8)-.5),v=-y+.36*(rnd(k+seed+j)-.5)
        hay.tube([[q,h+.07,v,.018],[q+.21*cos(k+j),h+.16,v+.12*sin(k+j),.003]],k%2?0x92924e:0xe2c278,4)
      }
    }
    const fodder=hay.build('Sheep fodder '+id)
    ranch.add(fodder)
    // Independent tufts in each outdoor run. Leave a clear central path.
    for(let i=0;i<184;i++){
      const u=x-7.39+15.23*rnd(i+seed+.21),v=y-11.78+10.33*rnd(i+seed+.67)
      if(abs(u-x)<1.4&&y-v>9)continue
      const h0=ground(u,v)-.035
      for(let j=0;j<6;j++){
        const a=i+j*2.399,dx=cos(a),dy=sin(a),h=.11+.14*rnd(i+j*2)
        const q=u+dx*.045,r=-v+dy*.045
        boards.sheet([[[q-.018*dy,h0,r+.018*dx],[q+.018*dy,h0,r-.018*dx]],
          [[q+dx*h*.56,h0+h,r+dy*h*.58],[q+dx*h*.56+.002,h0+h,r+dy*h*.58]]],
          [0x63743c,0x7d8644,0x8a944d,0x9b9954][(i+j)%4])
      }
    }
    return {id,x,y,z,water,rack,fodder}
  }
  const west=fold('west',-11.7,-61,0),east=fold('east',30,-67,231)
  const folds=[west,east]
  ranch.add(boards.build('Water troughs and bunch grass'))
  function makeSheep(n){
    const ram=n<2,lamb=n===5||n===8,black=n===0||n===4||n===7
    const body=[0xcebfa5,0xd9c6a3,0xebdfc6,0xbda57f,0xddd1ba,0xe4d6b8,0xcfc3ae,0xbca98e,0xeee3c9][n]
    const face=black?0x403832:lamb?0xddc4a0:0xc7b291,hooves=0x3d342c
    const b=batch(),{oval,tube,bone}=b
    // Barrel, loin, brisket and loose curls laid along their surface.
    b.fleece(body,n)
    bone(2)
    oval(0,.588,-.479,.09,.17,.071,body,.37,10,7,.07)
    for(let side of [-1,1])for(let i=0;i<2;i++){
      const x=side*.132,z=i?-.315:.282
      bone(3+i*2+(side>0?1:0))
      tube([[x,.017,z,.023,.033],[x,.068,z-.016,.034,.037],[x,.148,z-.023,.033,.034],
        [x,.223,z-(i?.064:.006),.049,.041],[x,.267,z-(i?.041:.012),.041,.045],
        [x,.382,z+.015,.065,.082],[x,.52,z,.083,.109]],
        [hooves,face,face,face,body,body,body],8)
      for(const q of [-1,1])oval(x+q*.019,.025,z+.015,.018,.025,.052,hooves,.008,7,4)
    }
    bone(1)
    tube([[0,.628,.19,.137,.149],[0,.687,.291,.17,.17],[0,.763,.415,.153,.158],
      [0,.819,.5,.13,.143],[0,.846,.567,.115,.13]],body,15)
    oval(0,.848,.572,.139,.157,.172,face,-.15,15,9)
    oval(0,.943,.555,.147,.08,.131,body,-.1,13,7,.092)
    tube([[0,.865,.593,.121,.128],[0,.833,.662,.114,.113],[0,.787,.721,.087,.094],
      [0,.735,.782,.071,.062],[0,.722,.806,.057,.044]],face,15)
    oval(0,.723,.802,.068,.048,.04,black?0x332b25:0xb19578,.317,12)
    oval(0,.693,.787,.054,.016,.038,0x5b4032,-.183,10,5)
    for(const s of [-1,1]){
      oval(s*.032,.734,.834,.013,.008,.005,0x251e1b,0,8,4)
      oval(s*.105,.856,.679,.022,.016,.026,0x453120,.13,10,5)
      oval(s*.115,.856,.676,.014,.011,.017,0x171612,.12,10,5)
      oval(s*.125,.86,.682,.003,.002,.003,0xe8e1d3,0,6,3)
      tube([[s*.096,.875,.553,.022],[s*.178,.861,.54,.041,.048],
        [s*.239,.834,.489,.034,.036],[s*.276,.811,.469,.002]],face,8)
      if(ram){
        const path=[],tones=[]
        for(let j=0;j<27;j++){
          const t=j/26,u=t*5.44
          const radius=.157-.076*t
          path.push([s*(.103+.101*t),.878+radius*cos(u),.49-radius*sin(u),.048*(1-t)+.008])
          tones.push(j%3===1?0x8a7658:0xa8926e)
        }
        tube(path,tones,9)
      }
    }
    const o=b.build('Sheep '+(n+1)),size=lamb?.686:ram?1.04:.91+.078*rnd(3+n)
    o.scale.setScalar(size)
    return {o,size,n,rig:bind(o,b.ranges),timer:1.4+4*rnd(n+.2),phase:0,walk:0,graze:0,sit:0,beat:0,last:-10}
  }
  const pens=[
    [west,-5.89,-5.9],[west,-3.41,-5.9],[west,-.78,-3.7],
    [west,-1.63,-8.78,-1],[west,2.82,-7.52,1],
    [east,-4.35,-4.36],[east,.77,-4.23],[east,2.74,-8.16,1],[east,-1.29,-9.38,-1]
  ]
  const sheep=pens.map(([fold,dx,dy,lane],n)=>{
    const x=fold.x+dx,y=fold.y+dy
    return {...makeSheep(n),fold,x,y,homeX:x,homeY:y,lane,yaw:n<2?(n?-1:1)*PI/2:n*2.399}
  })
  // Two independent lanes through each moving double gate. The gate stays
  // physically open while animals are still returning through the threshold.
  function turnout(a,eating){
    const gate=a.fold.gate
    if(!gate||!a.lane)return null
    const leave=gate.open&&gate.passable!==false&&!eating&&!late&&!rough&&(S.hour??11)>5.6
    if(!leave&&!a.onRun)return null
    const {x,y}=gate,along=a.y-y,side=a.lane
    const lane=x+.68*side
    const step=(px,py)=>advanceAnimal(a,px,py,leave?.87:1.16)
    a.onRun=true
    if(leave){
      if(along>1.39)return step(lane,y+1.27)
      if(along> -2.98)return step(lane,y-3.11)
      const t=clock*.37+a.n
      return step(x+side*(1.19+.29*sin(t)),y-3.29+.16*cos(t*1.15))
    }
    if(along< -2.58)return step(lane,y-2.46)
    if(along<1.71)return step(lane,y+1.83)
    const stride=step(a.homeX,a.homeY)
    if(hypot(a.x-a.homeX,a.y-a.homeY)<.09){a.onRun=false;a.phase=0;a.timer=3}
    return stride
  }
  function pasture(){
    const limit=S.mode==='map'?(S.range<455?115:0):84
    ranch.visible=folds.some(p=>dist(p.x,p.y-6)<limit)
    for(const p of folds){
      const fed=p===east?S.eastFeed:S.sheepFeed
      if(fed&&(!p.fed||p.day!==S.day))p.mealEnd=clock+37
      p.fed=!!fed;p.day=S.day;p.fodder.visible=p.fed
      p.watered=p===east?(S.eastWater??S.watered):(S.sheepWatered??S.watered)
      p.water.position.y=p.z+(p.watered?.337:.234)
      p.gate=S.gates?.find(g=>g.id===p.id)
      if(p.gate)p.gate.sheepOut=0
    }
    counts.outsideSheep=0
    const phase=(clock+3)%36
    const clash=pulse(phase,4.9,5.63,5.69,6.64)+pulse(phase,7.11,7.88,8,8.94)
    for(const a of sheep){
      const {n,o,size,fold}=a,gate=fold.gate
      const r=nearby(o,a.x,a.y,64,20)
      // Finish a return even after the player leaves the rendering radius.
      const eating=(n===4||n===7)&&fold.fed&&clock<fold.mealEnd&&!late
      const outside=Number.isFinite(r)||a.onRun?turnout(a,eating):null
      if(gate&&a.lane&&a.y<gate.y+1.47){
        gate.sheepOut++
        if(a.y<gate.y)counts.outsideSheep++
      }
      if(!isFinite(r))continue
      let stride=0,rest=0,neck=0,drink=false,fight=false
      const t=clock+n*7.651
      if(outside!==null){
        a.atRack=false
        stride=outside
        if(a.y<gate.y-3&&stride<dt*.26)neck=1.21*soft(sin(t*.78),-.99,-.44)
      }else if(eating){
        a.atRack=true
        stride=advanceAnimal(a,fold.rack+.74,fold.y-.84*size,.92)
        if(a.y>fold.y-.84*size-.08){
          a.yaw+=clamp(angle(PI-a.yaw),-dt*2.86,dt*2.86)
          if(abs(angle(a.yaw-PI))<.25){
            neck=.36+.067*sin(t*3.81);counts.feeding++
          }
        }
      }else if(a.atRack){
        stride=advanceAnimal(a,a.homeX,a.homeY,.61)
        if(hypot(a.x-a.homeX,a.y-a.homeY)<.1)a.atRack=false
      }else if(n<2){
        const sign=n?-1:1
        fight=phase<10&&!late&&!rough
        const push=fight?clash:0
        const tx=fold.x-4.65-sign*(1.241-push*.472)
        stride=abs(tx-a.x)
        a.x=tx;a.yaw=sign*PI/2
        if(fight){
          neck=.35+.39*push
          if(push>.97)call('thud',a.x,a.y,.89,1.9)
          counts.butting++
        }else if(late||phase>27&&n===1)rest=1
        else neck=1.23*soft(sin(t*.6),-.72,.19)
      }else if(n===2||n===6){
        const phase=(clock+(n===2?1:11))%28
        if(phase<13&&fold.watered){
          stride=advanceAnimal(a,a.homeX,fold.y-.78*size,.62)
          if(a.y>fold.y-.83*size-.031){
            a.yaw+=clamp(angle(PI-a.yaw),-dt*2.86,dt*2.86)
            if(abs(angle(a.yaw-PI))<.17){
              drink=true
              const target=(fold.water.position.y-ground(a.x,a.y))/size
              neck=clamp(.70-(target-.262)*1.67,.33,.92)+.025*sin(t*3)
              counts.drinking++
              if(!a.drink)call('splash',a.x,a.y,.52,9)
            }
          }
        }else{
          stride=advanceAnimal(a,a.homeX,a.homeY,.62)
          if(abs(a.y-a.homeY)<.082)neck=1.232
        }
        a.drink=drink
      }else{
        a.timer-=dt
        if(a.timer<=0){
          a.phase=(a.phase+1)%4
          a.timer=[4.6,6.2,4.6,6.4][a.phase]+rnd(1.7*t)*4
          a.tx=a.homeX+.65*sin(t*3.8);a.ty=a.homeY+.8*cos(t*.46)
        }
        if(late||a.phase===3&&n%2||rough&&n%3===2)rest=1
        else if(a.phase===1&&a.sit<.03)stride=advanceAnimal(a,a.tx,a.ty,.48)
        else if(a.phase!==1)neck=1.236*soft(sin(t*.56),-.93,-.46)
      }
      if(rest){counts.sleeping++;neck=.51+.039*sin(t*.95)}
      if(!drink&&neck>1)counts.feeding++
      if(!rest&&!drink&&!fight){
        const hungry=meal&&!fold.fed
        voice(a,'baa',a.x,a.y,hungry?.94:fold.fed?.52:.69,hungry?13:28,
          neck<.64&&sin(1.8*t)>(hungry?.51:.92),29,2.92)
        if(r<5.6&&(neck>1||eating))call('graze',a.x,a.y,.37,3.5)
      }
      a.walk=lerp(a.walk,clamp(stride/max(dt,.001)*1.65),1-exp(-11*dt));a.beat+=stride*11.3
      a.sit=lerp(a.sit,rest,1-exp(-2.9*dt))
      a.graze=lerp(a.graze,neck,1-exp(-dt*(fight?13:5)))
      const lie=a.sit
      site(o,a.x,a.y,a.yaw,true,a.sink||0)
      if(r<26)shade(o,.44*size,.69*size,o.position.y-(a.sink||0))
      if(clock<a.last+(r>28?.24:r>14?.086:.035))continue
      a.last=clock
      const alert=bout(a,!rest&&!drink&&!fight&&!eating&&a.walk<.1,1.96,4.8)
        *(fight||drink||eating?0:(1-a.walk)*(1-lie))
      const listen=alert*(a.flank||1)
      a.rig(1,0,.636,.16,lerp(a.graze,-.086,alert)+.019*sin(t*4.63),
        fight?0:.086*sin(.95*t)+.51*listen,.021*sin(1.27*t)+listen*(.16+.09*sin(12*t)))
      a.rig(2,0,.72,-.467,0,0,alert*.69*sin(15*t))
      for(let j=0;j<4;j++){
        const f=a.beat+[0,PI,PI,0][j]
        a.rig(3+j,0,.407,j>1?-.315:.282,(j>1?1:-1)*lie*1.21+
          a.walk*.266*sin(f),0,0,0,.042*max(0,cos(f))*a.walk+.025*lie)
      }
      a.rig(0)
      const offset=-sole(o)*size
      o.position.y+=offset-(a.sink||0);a.sink=offset
    }
  }
  // Free-running brown hares, with a different takeoff and landing posture.
  function hare(n,x,y){
    const b=batch(),{oval,bone,tube}=b,c=[0x997754,0x89674b,0xb08e65][n%3],pale=0xdac6a5
    oval(0,.166,-.027,.101,.121,.196,c,.29,12,8,.094)
    oval(0,.134,.014,.085,.081,.152,pale,.34)
    oval(0,.208,-.224,.047,.051,.04,0xe4d8be,-.31)
    bone(1)
    oval(0,.279,.151,.075,.085,.089,c,.18)
    oval(0,.251,.206,.05,.038,.059,pale,.3)
    oval(0,.262,.261,.011,.007,.007,0x5c4136)
    for(let s of [-1,1]){
      oval(.064*s,.296,.189,.010,.012,.012,0x1f1d1a)
      oval(.072*s,.301,.196,.002,.002,.002,0xe7ddca)
      tube([[s*.025,.308,.139,.012],[s*.042,.378,.1,.027],[s*.054,.457,.066,.022],[s*.055,.492,.051,.003]],[c,c,0x7d6047,0x30281d],9)
      oval(.046*s,.405,.105,.016,.067,.01,0xb17d67,-.39)
    }
    for(const s of [-1,1]){
      bone(2)
      oval(.056*s,.081,.115,.027,.08,.028,c,-.26)
      oval(.057*s,.019,.135,.021,.018,.058,pale)
      bone(3)
      oval(.073*s,.129,-.106,.052,.104,.094,c,.71)
      oval(.072*s,.057,-.145,.027,.065,.035,c,-.54)
      oval(.072*s,.021,-.086,.031,.022,.106,pale)
    }
    const o=b.build('Hare '+n);o.scale.setScalar(.87+.152*rnd(n+.45))
    return {o,x,y,X:x,Y:y,yaw:2*n,rig:bind(o,b.ranges),n,next:.9+2.8*rnd(n*.84),t:0,jump:false}
  }
  const region=valley.region,landOnly=(x,y)=>!region||valley.water(x,y)==null
  // Four itinerant hares can be placed around the nearest verified upland
  // habitat. Only the two hares by the sheepfold are permanent residents.
  const hidden=[1e5,1e5]
  const rabbitHomes=region?[hidden,hidden,hidden,hidden,[west.x-5,west.y-20],[east.x+6,east.y-23]]:
    [[35,-85],[40,-91],[47,-84],[53,-93],[west.x-5,-81],[east.x+6,-90]]
  const rabbits=rabbitHomes.map(([x,y],n)=>hare(n,x,y))
  counts.rabbits=rabbits.length
  // A ring-necked cock. Separated russet coverts, long barred tail, scarlet
  // wattles and cream gorget stay readable even with the coarser body LOD.
  function pheasant(n){
    const b=batch(),{oval,tube,bone,sheet}=b,bronze=n?0xb56532:0xa34f21
    oval(0,.217,0,.102,.119,.219,bronze,.12,14,8,.077)
    oval(0,.175,.02,.088,.085,.148,0x633b27,.13)
    oval(0,.273,-.073,.089,.075,.148,0x786341,.08)
    for(let j=-2;j<=2;j++){
      const end=.704-.107*abs(j)
      for(let k=0;k<20;k++){
        const section=t=>{
          const x=j*(.014+.01*t),w=.021*sqrt(1-t),y=.248+.067*t-.016*abs(j)
          const z=-.134-(end-.134)*t
          return [[x-w,y,z],[x+w,y,z]]
        }
        sheet([section(k/20),section((k+1)/20)],k%3===1?0x49382c:0xb7925d)
      }
    }
    bone(1)
    tube([[0,.203,.093,.067],[0,.268,.136,.076],[0,.318,.149,.054],
      [0,.326,.15,.05],[0,.345,.153,.046],[0,.352,.154,.045],[0,.411,.17,.04]],
      [bronze,0xb76932,0x76402b,0xfff3d5,0xf5edd9,0x12493c,0x103635],12)
    oval(0,.409,.176,.052,.053,.066,0x164340,.02,12,8)
    tube([[0,.404,.221,.019,.013],[0,.406,.24,.015,.012],[0,.398,.27,.001]],0xe9ccb0)
    for(const s of [-1,1]){
      oval(.044*s,.403,.195,.012,.032,.044,0xba3022,-.1)
      oval(.055*s,.416,.202,.005,.009,.009,0xe6b74e,0,8,4)
      oval(.059*s,.416,.203,.003,.006,.006,0x191813,0,8,4)
      tube([[s*.026,.436,.155,.014],[s*.037,.473,.101,.001]],0x102831,5)
    }
    for(const s of [-1,1]){
      bone(0)
      oval(.071*s,.245,-.051,.042,.087,.157,0x835739,-.04)
      for(let i=0;i<13;i++){
        const a=(i%5-2)*.047,z=a-.052,h=.2+floor(i/5)*.042
        const x=.074+.04*sqrt(max(0,1-(a/.155)**2-((h-.245)/.089)**2))
        oval(s*x,h,z,.006,.022,.035,i%2?0xb28958:0x553629,.24,6,4)
      }
      bone(s>0?2:3)
      for(let j=0;j<10;j++){
        const u=j/9,v=.122-u*.254,w=.29+.10*sin(.7+u*3.12)
        sheet([[[s*.052,.259,v*.41],[s*.052,.259,v*.41-.041]],
          [[s*w*.67,.284,v-.026],[s*w*.67,.271,v-.104]],
          [[s*w,.252,v-.069],[s*(w-.011),.246,v-.114]]],
          [0x65452f,0xa88057,0x97694a,0x815436][j%4])
      }
      bone(s>0?4:5)
      const x=.045*s
      tube([[x,.165,.01,.028],[x,.08,-.033,.01],[x,.012,.002,.006]], [0x633d26,0x917359,0x957950])
      for(let j=-1;j<=1;j++)tube([[x,.012,0,.006],[x+j*.032,.005,.067-.02*abs(j),.002]],0x94765c,5)
    }
    const o=b.build('Ring-necked pheasant '+n)
    return {o,n,x:1e5,y:1e5,yaw:0,rig:bind(o,b.ranges)}
  }
  const pheasants=[pheasant(0),pheasant(1)]
  const nests=region?(region.wildlife||[]).filter(([x,y])=>Number.isFinite(x+y)&&landOnly(x,y))
    .map(([x,y],n)=>[x,y,rnd(n+1)*tau]):[[-84,101,.88],[-390,316,-.47],[-26,24,.3]]
  if(!region)for(const j of [0,5,6]){
    const path=valley.paths?.[j]||[]
    let gap=0
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i],dx=x-path[i-1][0],dy=y-path[i-1][1]
      gap+=hypot(dx,dy)
      if(gap<30||y<32||nests.some(q=>hypot(x-q[0],y-q[1])<23))continue
      nests.push([x,y,atan2(dy,dx)]);gap=-rnd(i)*14
    }
  }
  // Reuse wildlife outside the draw radius, never while in sight.
  const upland=region?rabbits.slice(0,4):[rabbits[1],rabbits[3]]
  let checkTrail=0
  function trail(){
    if(clock<checkTrail||S.mode==='map')return
    checkTrail=clock+.32
    if(!region&&S.y<0){
      for(const a of upland)if(a.nest!=null&&dist(a.x,a.y)>37){
        const [x,y]=rabbitHomes[a.n]
        Object.assign(a,{x,y,X:x,Y:y,nest:null,t:0,jump:false})
      }
      return
    }
    for(const cloud of [upland,pheasants])for(const a of cloud){
      if(dist(a.x,a.y)<38)continue
      let best=33,id=-1
      for(let i=0;i<nests.length;i++){
        const [x,y]=nests[i],d=dist(x,y)
        if(d<best&&!cloud.some(other=>other!==a&&other.nest===i)){best=d;id=i}
      }
      if(id<0)continue
      const [cx,cy,theta]=nests[id],seed=id*43+(S.day||0)*59
      const offset=(rnd(seed)>.5?1:-1)*(cloud===upland?1:-1)*(3.4+1.3*rnd(seed+.3))
      const shift=(rnd(seed+offset)-.5)*4.6
      const x=cx-sin(theta)*offset+cos(theta)*shift,y=cy+cos(theta)*offset+sin(theta)*shift
      if(!landOnly(x,y))continue
      Object.assign(a,{x,y,X:x,Y:y,nest:id,t:0,jump:false,next:clock+2*rnd(seed),yaw:theta+offset,flush:null})
    }
  }
  // Move along the shore when a planned step would take the animal into
  // water. Test the path as well as the end, even on a slow frame.
  function landStep(a,step){
    const n=Math.max(1,Math.ceil(step/.36))
    for(const turn of [0,.58,-.58,1.17,-1.17,PI]){
      const heading=a.yaw+turn,u=step*sin(heading),v=-step*cos(heading)
      let ok=true
      for(let i=1;i<=n;i++)if(!landOnly(a.x+u*i/n,a.y+v*i/n)){ok=false;break}
      if(!ok)continue
      a.yaw=heading;a.x+=u;a.y+=v
      break
    }
  }
  function flushBirds(){
    counts.pheasants=counts.flyingPheasants=0
    for(const a of pheasants){
      const d=nearby(a.o,a.x,a.y,36,14)
      if(!isFinite(d))continue
      counts.pheasants++
      let wing=0,h=0,run=0,lean=0
      if(a.flush==null&&d<(rough?4.7:6.4)&&clock>=a.next){
        a.flush=0;a.yaw=atan2(a.x-S.x,S.y-a.y)+.47*sin(a.n+clock)
      }
      if(a.flush!=null){
        const prev=a.flush
        a.flush+=dt
        if(prev<.74&&a.flush>=.74){
          call('pheasant',a.x,a.y,.92,3.2)
          call('wing',a.x,a.y,.84,1.26)
        }
        const t=clamp((a.flush-.74)/2.72)
        wing=pulse(t,0,.084,.92,1)
        run=1-wing
        h=3.15*sin(t*PI)*(.75+.25*cos(t*PI))
        if(wing>0)counts.flyingPheasants++
        lean=-.31*cos(t*PI)*wing
        const speed=2.24+wing*4.68
        a.yaw+=dt*.16*sin(5*t)
        landStep(a,dt*speed)
        if(t>=1){a.flush=null;a.next=clock+6.35}
      }else if(clock>a.next&&hypot(a.X-a.x,a.Y-a.y)>2&&d>7){
        a.yaw+=angle(atan2(a.X-a.x,a.y-a.Y)-a.yaw)*min(1,dt*3)
        run=.32
        landStep(a,dt*.66)
      }
      const beat=sin(clock*31+a.n),stride=sin(clock*(run>.5?24:10)+a.n)
      site(a.o,a.x,a.y,a.yaw,true,h+.013*run*abs(stride))
      a.o.rotation.x=a.o.rotation.x*(1-wing)+lean;a.o.rotation.z*=1-wing
      if(h<.5)shade(a.o,.124,.224,a.o.position.y-h)
      a.rig(1,0,.216,.124,wing*.93+run*.61+(1-run-wing)*.91*soft(sin(clock*2.82+a.n),.53,.96),.19*sin(clock*3))
      for(const s of [-1,1]){
        // Fold each primary fan against the body on the ground.
        a.rig(s>0?2:3,s*.065,.25,0,0,s*1.46*(1-wing),s*(wing*(.16+.89*beat)-(1-wing)*.06),0,0,0)
        a.rig(s>0?4:5,s*.045,.14,0,s*.77*run*stride+1.33*wing,0,0,0,.027*run*max(0,s*stride),0)
      }
      a.rig(0)
    }
  }
  function scrub(){
    trail();flushBirds()
    for(const a of rabbits){
      const d=nearby(a.o,a.x,a.y,34,13)
      if(!isFinite(d))continue
      if(!a.jump&&(d<4.5||clock>a.next)&&(!late||d<3.5)){
        a.jump=true;a.t=0
        if(d<4.5&&clock>=(a.stampAt??0)&&call('hare',a.x,a.y,.87,.63))a.stampAt=clock+2.84
        a.yaw=d<4.5?atan2(a.x-S.x,S.y-a.y):a.yaw+1.98*sin(clock+a.n)
        if(hypot(a.x-a.X,a.y-a.Y)>3.7)a.yaw=atan2(a.X-a.x,a.y-a.Y)
        a.len=d<4.5?1.12:.59+.27*rnd(clock)
      }
      let spring=0
      if(a.jump){
        const f=a.t
        a.t=min(1,f+dt*(d<4.5?2.35:1.87))
        landStep(a,a.len*(a.t-f))
        spring=4*a.t*(1-a.t)
        if(a.t===1){a.jump=false;a.next=clock+(rough?7:3)+3*rnd(a.y)}
      }
      site(a.o,a.x,a.y,a.yaw,true,spring*.197)
      shade(a.o,.14,.245,a.o.position.y-spring*.197)
      const listen=bout(a,!a.jump,1.44,2.6)*(1-spring)
      a.rig(1,0,.213,.116,spring*-.33+(a.jump?0:.3*soft(sin(clock*1.21+a.n)))-.37*listen,
        .17*sin(clock*1.73)+.51*listen*(a.flank||1),.14*listen*sin(14*clock))
      a.rig(2,0,.131,.124,-.92*spring);a.rig(3,0,.186,-.125,1.26*spring);a.rig(0)
    }
  }
  function fowl(name,kind,n,winged){
    const white=kind===5,goose=white||kind===1||kind===2,small=kind===3,drake=kind===0&&n%3===0
    const domestic=kind===4||white,pied=kind===4&&n===1
    const dark=0x362d23
    const body=white?0xfffcf0:domestic?(n===2?0xeeddbc:0xf9f4df):small?0x70675a:kind===2?0x817057:goose?0xe2c187:drake?0xaba598:0x846347
    const head=pied?0x493b32:drake?0x225342:kind===2?0x37342b:body
    const bill=domestic?0xf39829:small||kind===2?0x353026:0xd99231
    const b=batch(),{oval,tube,sheet,bone}=b
    oval(0,.045,0,.141,.135,.281,body,.12,14,8,.038)
    oval(0,.024,.074,.116,.109,.203,domestic?body:drake?0x733f2c:goose?0xe8d2a0:0xbaa27e,.23)
    if(domestic)bone(6)
    tube([[0,.074,-.14,.107,.076],[0,.121,-.247,.085,.048],[0,.16,-.345,.041,.012]],domestic&&!pied?0xe0d6bd:dark)
    bone(1)
    const H=goose?.51:.257,L=goose?.216:.192
    tube([[0,.076,.124,.106],[0,.163,.145,.082],[0,H*.81,.127,.055],[0,H,.169,.057]],
      [body,body,pied?body:drake?0xf5edcf:head,head],11)
    oval(0,H,L,.079,.08,.104,head,.17,12)
    tube([[0,H-.01,L+.067,.034,.025],[0,H-.019,L+.119,.043,.019],
      [0,H-.026,L+.175,.045,.014],[0,H-.032,L+.213,.026,.006]],bill,10)
    oval(0,H-.034,L+.141,.038,.007,.066,kind===2?0x282427:0x925024,.09)
    for(const s of [-1,1])oval(s*.016,H-.002,L+.128,.004,.002,.009,dark,.09,8,4)
    if(kind===1||white)oval(0,H+.008,L+.082,.035,.031,.034,white?0xf38c24:0xc87a27,.11)
    for(const s of [-1,1]){
      oval(.066*s,H+.006,L+.039,.012,.013,.013,0x171413)
      oval(.075*s,H+.011,L+.044,.003,.003,.003,0xffffff)
      if(kind===2)oval(s*.066,H-.026,L-.003,.017,.022,.038,0xe7e1d0)
    }
    if(!winged)bone(0)
    for(let k=0;k<2;k++){
      const side=k?-1:1
      if(!winged){
        const wing=white?0xedece4:domestic?(pied?0x725b4b:0xe9dfc9):goose?0xcba974:0x665345
        bone(2+k)
        oval(side*.099,.081,-.044,.059,.075,.217,wing,.228)
        for(let j=0;j<6;j++)oval(side*(.094+.011*j),.13-.01*j,-.137,.017,.013,.144,j===4&&!goose&&!domestic?0x39495c:body,.23,7,4)
        for(let i=0;i<4;i++)for(let j=0;j<3;j++){
          oval(side*(.15-.004*i),.103-.017*i,-.029-j*.046,.009,.015,.048,
            domestic?((i+j)%3?wing:body):goose?[0xb99863,0xc9a472,0xd6b377][(i+j)%3]:[0x786953,0x706047,0x948266][(i+j)%3],.28,6,4)
        }
        if(domestic){
          // Splayed toes with a single web, set underneath the folded flank.
          const x=side*.065
          bone(4+k)
          tube([[x,-.024,-.041,.023],[x,-.097,-.047,.016],[x,-.153,-.022,.012],[x,-.177,-.018,.014]],0xd77921,7)
          tube([[x,-.179,-.032,.012,.009],[x,-.181,.011,.028,.008],
            [x+side*.008,-.184,.062,.046,.005],[x+side*.011,-.185,.079,.032,.003]],0xe58a29)
          for(const s of [-1,0,1])tube([[x,-.176,-.017,.006],[x+.008*side+s*.044,-.184,.088-.017*abs(s),.005]],0xf4a43a,5)
        }
      }else{
        bone(2+k)
        sheet([[[.05*side,.076,.15],[.05*side,.068,-.167]],
          [[.25*side,.132,.18],[.25*side,.115,-.136]],[[.48*side,.139,.128],[.48*side,.095,-.16]],
          [[.62*side,.132,.047],[.62*side,.09,-.118]]],body)
        for(let j=0;j<10;j++){
          const w=.143+.041*j,l=.25+.061*sin(j*.51),x=(w+.048+.003*j*j)*side
          sheet([[[w*side,.125,.034],[(w+.057)*side,.124,.04]],
            [[x,.101,.025-l],[x+.033*side,.105,.048-l]]],j<5?body:dark)
        }
        bone(0)
      }
    }
    const o=b.build(name)
    o.scale.setScalar((white?1.194:domestic?.92:kind===2?1.44:goose?1.19:small?.415:.808)*(.95+.098*rnd(n+5)))
    return {o,rig:bind(o,b.ranges),n,kind}
  }
  // These two domestic geese graze on the verge beside the gate, separately
  // from the wild reservoir flocks. They withdraw to the wall in bad weather.
  const whitePair=[0,1].map(i=>({
    ...fowl('Yard goose '+(i+1),5,i,false),
    x:-4.52-i*.74,y:-12.61+i*.42,yaw:-1.62,step:0,next:0,walk:0
  }))
  const verge=[[-8.8,-13.78],[-9.15,-10.7],[-6.07,-9.94],[-2.75,-11.84],[-4.25,-14.29],[-6.46,-14.69]]
  let stop=0,wait=0
  counts.farmGeese=whitePair.length
  function vergeGeese(){
    const shelter=rough||late,lead=whitePair[0]
    const [u,v]=verge[stop]
    if(!shelter&&hypot(lead.x-u,lead.y-v)<.36){
      if(!wait)wait=clock+1.74+2.2*rnd(clock)
      if(clock>wait){wait=0;stop=(stop+1)%verge.length}
    }
    for(const a of whitePair){
      const {o,n,rig}=a,d=nearby(o,a.x,a.y,42)
      if(!isFinite(d))continue
      const ox=a.x,oy=a.y,dx=lead.x-ox,dy=lead.y-oy
      if(shelter)advanceAnimal(a,-5.84-n,-7.26,.77,.13)
      else if(!n)advanceAnimal(a,u,v,.602,.19)
      else if(hypot(dx,dy)>1.15)advanceAnimal(a,lead.x,lead.y,.69,.3)
      function avoid(x,y,r){
        const x0=a.x-x,y0=a.y-y,h=hypot(x0,y0)
        if(h>=r)return
        const k=min(r-h,1.67*dt)/max(.001,h)
        a.x+=k*x0;a.y+=k*y0
      }
      avoid(S.x,S.y,S.mode==='ride'?2.34:1.16)
      for(const p of S.people||[])if(!p.riding)avoid(p.x,p.y,.88)
      if(trike)avoid(trike.position.x,-trike.position.z,1.93)
      if(n)avoid(lead.x,lead.y,.84)
      a.x=clamp(a.x,-10.65,-1.44);a.y=clamp(a.y,-15.47,-7.12)
      const stride=hypot(a.x-ox,a.y-oy)
      a.step+=stride*16.5
      a.walk=lerp(a.walk,clamp(stride/max(.001,dt*.55)),1-exp(-10*dt))
      const t=clock+n*4.56,w=a.walk,h=ground(a.x,a.y)
      o.position.set(a.x,h+.191*o.scale.y,-a.y)
      o.rotation.set(0,a.yaw,.059*w*sin(a.step),'YXZ')
      shade(o,.226,.393,h)
      if(clock<a.next)continue
      a.next=clock+(d>14?.131:.049)
      const peck=(1-w)*soft(sin(t*1.72)+.18*sin(t*7),-.16,.72)
      rig(1,0,.076,.124,.072+.081*w*cos(a.step*2)+1.41*peck,.31*sin(t*1.38),0,0,-.024*peck,0)
      rig(6,0,.074,-.14,0,.114*sin(10*t)*(.3+peck))
      for(let j=0;j<2;j++){
        const k=a.step+j*PI
        rig(4+j,0,-.04,-.04,0,0,0,0,.063*w*max(0,sin(k)),.091*w*cos(k))
      }
      rig(0)
      if(!shelter)voice(a,'goose',a.x,a.y,.62,23,peck>.63||sin(1.916*t)>.94,28,3.25)
    }
  }
  const river=region?null:valley.center
  const schools=[]
  const rippleGeo=new T.RingGeometry(.93,1,31)
  const rippleMat=new T.MeshBasicMaterial({color:0xddeee7,opacity:.34,transparent:true,depthWrite:false,side:T.DoubleSide})
  const pools=region?(region.schools||[]):[{x:-17,r:6.2},{x:17.7,r:5.3},{x:57.1,r:6.6}]
  // Survey coordinates are not river stations. Each reservoir arm has its
  // own centre, verified radius and water level, and may dry independently.
  function swimRadius(x,y,r){
    if(!region)return r
    if(!Number.isFinite(x+y+r)||!Number.isFinite(valley.water(x,y)))return 0
    let reach=r
    for(let i=0;i<32;i++){
      const a=i*tau/32
      for(let d=.6;d<reach;d+=.6)if(!Number.isFinite(valley.water(x+d*cos(a),y+d*sin(a)))){
        reach=d-.6;break
      }
    }
    return reach>=2.6?min(.76*reach,reach-.83):0
  }
  for(let k=0;k<pools.length;k++){
    const {x,y}=pools[k],r=swimRadius(x,y,pools[k].r)
    if(!r)continue
    const kind=k%2,count=k===0?5:4
    const birds=[]
    for(let i=0;i<count;i++){
      const a=fowl(kind?'Buff goose':'Mallard',kind,i,false)
      a.wake=new T.Mesh(rippleGeo,rippleMat);a.wake.rotation.x=-PI/2
      animals.add(a.wake)
      birds.push(a)
    }
    schools.push({x,y,r,k,kind,birds})
  }
  let swimTime=0
  function swimming(){
    // Keep wing tips and ripples in the current as the ice shelf advances.
    const cold=valley.iceCover?.()||0
    swimTime+=dt*(rough?.53:1)*(1-.27*cold)
    for(const {x,y,r:reach,k,kind,birds} of schools){
      const r=reach*(1-.18*cold)
      const enabled=(season!=='冬'||kind||k===0)&&(!region||Number.isFinite(valley.water(x,y)))
      if(enabled)counts[kind?'geese':'ducks']+=birds.length
      if(!enabled||S.mode==='map'||region&&dist(x,y)>64+r){
        for(const a of birds)a.wake.visible=a.o.visible=false
        continue
      }
      for(const a of birds){
        const j=a.n,rate=region?(kind?.76:.93)/reach:(kind?.135:.169)
        const t=swimTime*rate+x*.53-(region?clamp(3.2/reach,.25,.92):kind?.58:.49)*j
        const width=region?r*.69:1.61
        const cx=x+r*sin(t),cy=(region?y:river(cx))+width*cos(t)
        const surface=valley.water(cx,cy)
        if(!Number.isFinite(surface)){a.wake.visible=a.o.visible=false;continue}
        const d=nearby(a.o,cx,cy,64,9)
        a.wake.visible=d<25
        if(!isFinite(d))continue
        const vx=r*cos(t),vy=(region?0:vx*(river(cx+.1)-river(cx-.1))*5)-width*sin(t)
        const yaw=atan2(vx,-vy)
        a.o.position.set(cx,surface+.012+.012*sin(clock*2.49+j),-cy)
        a.o.rotation.set(.043*cos(clock*2.34+j),yaw,.049*sin(clock*1.73+j),'YXZ')
        if(a.wake.visible){
          const grow=(clock*.78+j*.314)%1
          a.wake.position.set(cx-sin(yaw)*.21,surface+.016,-cy-cos(yaw)*.21)
          a.wake.scale.setScalar(.17+.36*grow)
        }
        if(d<33){
          const dip=pulse(((clock+3.3*j+x*2+100)%15+15)%15,3,4.2,4.5,5.24)
          const fluff=bout(a,!rough&&!late&&dip<.1,1.65,8)*(1-dip)
          if(fluff>.74&&d<11)call('wing',cx,cy,.51,5.2)
          if(dip>.91&&d<9&&!late)call('splash',cx,cy,.31,4.75)
          a.rig(1,0,.102,.116,(kind?1.55:1.47)*dip+.075*sin(clock*2.47+j)-.19*fluff,.26*sin(t*4+j))
          for(let i=0;i<2;i++){
            const side=i?-1:1,spread=side*fluff*(.54+.29*sin(14*clock+j))
            a.rig(2+i,side*.084,.091,.058,0,-spread,spread)
          }
          a.rig(0)
        }
        if(!rough)voice(a,kind?'goose':'duck',cx,cy,.72,19,sin(t*3)>.76,38,5.45)
      }
    }
  }
  const flocks=[]
  const groups=region?[
    [9,2,0,0],[7,3,-11,1],[6,3,west.x,west.y],
    ...schools.map(({kind,x,y,r},i)=>[i===0?2:3,kind,x,y,r])
  ]:[[9,2,8,-23],[7,3,-11,1],[6,3,west.x,-69],[5,0,-17,-39],[3,1,17,-41]]
  for(const [n,kind,x,y,r] of groups){
    const birds=Array.from({length:n},(_,i)=>fowl('Flying flock',kind,i,true))
    flocks.push({birds,kind,x,y,r})
  }
  let flyway=null
  function flying(){
    if(season!=='秋')flyway=null
    for(const flock of flocks){
      const {birds,kind,x,y}=flock
      const migrating=kind===2,song=kind===3
      const on=!late&&!rough&&(migrating?season==='秋':song?season==='春'||season==='夏':
        season!=='冬'&&(!region||Number.isFinite(valley.water(x,y))))
      const t=clock*(migrating?.061:song?.205:.168)+x
      const radius=song?16:flock.r?clamp(flock.r*1.45,12,26):13
      let a=x+sin(t)*radius,b=y+8*cos(t),dir=atan2(cos(t)*radius,8*sin(t))
      if(migrating&&on){
        // Survey north is +y (-Z). Start the next pass south of the draw
        // radius after the last bird has crossed the northern horizon.
        if(!flyway||dist(flyway.x,flyway.y)>247)flyway={x:S.x+6,y:S.y+28}
        if(flyway.y>S.y+201)flyway={x:S.x+sin(clock)*15,y:S.y-193}
        flyway.y+=dt*7.6
        a=flyway.x+4*sin(t);b=flyway.y;dir=PI-.032*cos(t)
      }
      const surface=flock.r?valley.water(x,y):null
      const h=(migrating&&on?max(ground(a,b),ground(a,b+16))+23:
        (surface??ground(x,y))+(song?10:6))+1.26*sin(t*2)
      for(const f of birds){
        if(!on){f.o.visible=false;continue}
        const i=f.n,r=ceilPair(i),s=i%2?-1:1
        const flank=(migrating?2.37:1.05)*r*s
        const back=(migrating?2.56:1.36)*r
        const cx=a+cos(dir)*flank-sin(dir)*back,cy=b+sin(dir)*flank+cos(dir)*back
        const d=nearby(f.o,cx,cy,migrating?185:83,0)
        counts.birds++
        if(!isFinite(d))continue
        const beat=sin(clock*(song?24:migrating?6:9)+i*3.81)
        const glide=soft(sin(t*2.8+i*.06),-.52,.19)
        f.o.position.set(cx,max(h,ground(cx,cy)+4.1)+sin(.96*clock+i)*.3,-cy)
        f.o.rotation.set(-.08+.038*beat,dir,(migrating?0:.21)+.06*sin(t+i*.16),'YXZ')
        const lift=.24+beat*.85*(1-.74*glide)
        f.rig(1,0,.102,.104,kind===1||migrating?1.22:.75)
        f.rig(2,.065,.087,0,0,0,lift);f.rig(3,-.065,.087,0,0,0,-lift);f.rig(0)
        const voiceName=migrating?'honk':song?'bird':kind===0?'duck':'goose'
        voice(f,voiceName,cx,cy,migrating?.88:song?.49:.39,migrating?16:song?14:26,
          migrating?i%3===0:sin(t*2+.71*i)>.85,migrating?62:31)
      }
    }
    function ceilPair(i){return floor((i+1)*.5)}
  }
  function tick(delta,time,state){
    S=state
    dt=clamp(delta||0,0,.24)
    clock+=dt
    rough=/大雨|雷雨|雷暴|冰雹|大雪|沙尘|大风/.test(S.w?.type||'')
    const hour=S.hour??11
    meal=hour>=7&&hour<9.8||hour>=11.5&&hour<13.2||hour>=17&&hour<19.6
    late=hour>=(S.cal?.season==='冬'?17.9:19.3)
    season=S.cal?.season||'春'
    visible=0;contacts.count=0
    for(const key of ['feeding','drinking','sleeping','butting','ducks','geese','birds'])counts[key]=0
    watchDog();farmBirds();vergeGeese();barn();centerRun();pasture();scrub();swimming();flying()
    contacts.visible=contacts.count>0;contacts.instanceMatrix.needsUpdate=true
    counts.visible=visible
  }
  function stats(){
    const troughs=folds.map(({x,y,z})=>({x,y,z}))
    return {...counts,trough:troughs[0],troughs}
  }
  return {tick,stats,westFree,trackActors:{dog,cattle,roadsideHerd,sheep}}
}
