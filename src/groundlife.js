  // Save only world coordinates and the game hour. Visuals grow on the
  // underlying floor, steps or road and are reconstructed when loading a save.
  const traces=g.groundMarks??=[]
  const sameRoom=t=>t.room===inside()&&(!t.room||(t.roomKey||'main')===(g.roomKey||'main'))
  const traceGroup=new THREE.Group(),traceBall=new THREE.IcosahedronGeometry(1,1)
  traceGroup.name='Ground traces';scene.add(traceGroup)
  const wetPatch=new THREE.CircleGeometry(1,42)
  {
    const p=wetPatch.attributes.position
    for(let i=1;i<p.count;i++){
      const a=Math.atan2(p.getY(i),p.getX(i)),r=.908+.104*Math.sin(3*a+.14)+.063*Math.cos(5*a)+.047*Math.cos(9*a+.7)+.03*Math.sin(18*a)
      p.setXYZ(i,p.getX(i)*r,p.getY(i)*r,0)
    }
    wetPatch.rotateX(-Math.PI/2)
  }
  const damp=new THREE.MeshStandardMaterial({color:0x66522a,roughness:.26,transparent:true,opacity:.64,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
  const sheen=new THREE.MeshStandardMaterial({color:0xa09551,roughness:.16,transparent:true,opacity:.36,depthWrite:false})
  const soilMark=new THREE.MeshStandardMaterial({color:0x654023,roughness:.96})
  const soilShade=new THREE.MeshStandardMaterial({color:0x382517,roughness:1})
  const traceVisuals=new Map()
  function traceHeight(x,y){
    const h=ground(x,y)
    if(x>8000)return (!g.roomKey||g.roomKey==='main')&&Math.abs(x-9001.075)<.815&&Math.abs(y-8997.693)<.419?.011:.002
    const r=valley.lane(x,y)
    if(!r||r.edge>.16)return h
    return Math.max(h,valley.ground(x,y)+(r.road.surface==='concrete'?.031:r.road.surface==='asphalt'?.041:.021))
  }
  function traceMesh(t){
    const group=new THREE.Group()
    function dot(mat,x,y,z,a,b,c){
      const m=new THREE.Mesh(traceBall,mat)
      if(t.room)m.layers.enable(3)
      m.scale.set(a,b,c);m.position.set(x,y,z);m.receiveShadow=true
      group.add(m);return m
    }
    const h=traceHeight(t.x,t.y),dir=t.angle||0
    if(t.kind==='wc'){
      dot(soilShade,.01,.013,.01,.156,.02,.125)
      for(let i=0;i<6;i++){
        const a=dir+i*2.27,r=.081-.011*i
        const part=dot(soilMark,r*Math.cos(a),.031+.018*i,r*Math.sin(a),.086-.004*i,.044,.064-.004*i)
        part.rotation.y=a
      }
    }else{
      const patch=dot(damp,0,.005,0,.205,1,.267);patch.geometry=wetPatch;patch.rotation.y=dir
      const gleam=dot(sheen,.008,.007,0,.164,1,.215);gleam.geometry=wetPatch;gleam.rotation.y=dir+.086
      dot(sheen,.041,.009,.019,.045,.006,.013)
      for(let i=0;i<9;i++){
        const a=i*2.4+dir,r=.23+.037*(i%3),s=.012+.006*(i%4)
        dot(damp,Math.sin(a)*r,.004,Math.cos(a)*r,s,.005,s*.85)
      }
    }
    const rise=(x,y)=>clamp(Math.atan2(traceHeight(t.x+x,t.y+y)-traceHeight(t.x-x,t.y-y),.28),-.49,.49)
    group.position.set(t.x,h+.004,-t.y)
    group.rotation.set(rise(0,.14),0,rise(.14,0))
    traceGroup.add(group)
    return group
  }
  function syncTraces(){
    for(const [t,o] of traceVisuals)if(!traces.includes(t)){o.removeFromParent();traceVisuals.delete(t)}
    for(const t of traces)if(!traceVisuals.has(t))traceVisuals.set(t,traceMesh(t))
  }
  function leaveTrace(id){
    const dx=Math.sin(g.yaw),dy=-Math.cos(g.yaw),off=id==='pee'?.585:-.347
    const t={kind:id,room:inside(),roomKey:g.roomKey,angle:g.yaw,at:nowFarm(),x:g.x,y:g.y}
    const h=traceHeight(g.x,g.y)
    for(const k of [1,.83,.59,.4]){
      const x=g.x+dx*off*k,y=g.y+dy*off*k
      if((inside()?indoor.free(x,y,.21):ok(x,y))&&Math.abs(traceHeight(x,y)-h)<.167){
        t.x=x;t.y=y;break
      }
    }
    traces.push(t);syncTraces()
    const o=traceVisuals.get(t);o.userData.born=elapsed;save()
    return t
  }
  function cleanupActions(){
    const t=traces.filter(t=>sameRoom(t)&&d2(t,g)<1.97).sort(byDistance)[0]
    if(!t)return []
    const label=t.kind==='pee'?'冲洗地面':'铲净排泄物'
    return [{id:'tidy-'+t.at,label,run(){
      if(job||d2(t,g)>=1.97||!traces.includes(t))return
      const id=t.kind==='pee'?'rinse':'scrape'
      begin({id,mark:t,type:'harvest',label,dir:Math.atan2(t.x-g.x,g.y-t.y),resolved(){
        const i=traces.indexOf(t)
        if(i<0)return
        traces.splice(i,1);syncTraces()
        g.cleaned=(g.cleaned||0)+1
        sounds.call('dig');toast('收拾干净了',1.7)
      }})
    }}]
  }
  let lastTraceTime=-1
  function groundTick(){
    if(!traces.length)return
    const now=nowFarm()
    if(now-lastTraceTime>.24||now<lastTraceTime){
      lastTraceTime=now
      for(let i=traces.length-1;i>=0;i--){
        const t=traces[i],age=now-t.at
        if(t.kind==='pee'&&(age>7||!t.room&&age>.35&&F.current().mm>2))traces.splice(i,1)
      }
      syncTraces()
    }
    for(const [t,o] of traceVisuals){
      o.visible=sameRoom(t)&&d2(t,g)<20
      if(!o.visible)continue
      const age=elapsed-(o.userData.born??-4)
      const wet=t.kind==='pee'
      const growth=THREE.MathUtils.smoothstep(age,0,wet?1.83:.63)
      const clear=job?.mark===t&&['rinse','scrape'].includes(job.id)?THREE.MathUtils.smoothstep(actionT,.18,.96):0
      const r=.12+.88*growth
      o.scale.set(r*(1-clear),wet?1:r*(1-clear),r*(1-clear))
      o.position.y=traceHeight(t.x,t.y)+.004+(!wet?.132*(1-growth):0)
      if(wet&&age<1.86)o.children[2].position.y=.01+.006*Math.sin(age*23)
    }
  }
  syncTraces()

