  // Field tools always operate on the same terrain, camera and clock as walking.
  const fieldWork=g.fieldWork??={patches:{},open:{}}
  const isRowCrop=crop=>crop==='corn'||crop==='potato'
  const furrowIndex=new Map(),patches=new Map(),cropCells=new Map(),pickedIds=new Set()
  const rowEffects=createGlean(THREE,scene,ground)
  const rowLayer=$('#rowLayer'),rowStrip=$('#rowStrip'),rowGrip=$('#rowGrip'),headTag=$('#headTag')
  const clusterKey=(x,y)=>Math.floor(x/4)*65536+Math.floor(y/4)
  const fieldKey=n=>n.source+'-'+n.crop+(n.source==='wild'?'-'+n.parcel:'')
  const fullMask=n=>n.crop==='corn'?1:7
  const pickedMask=n=>fieldWork.patches[n.key]?.marks[n.id]??-1
  const bagFor=k=>fieldWork.open[k]
  const fieldSeason=()=>Math.floor(g.day/365)

  let rowAim=null,rowSession=null,rowDrag=null,footAction=null,lastFieldDay=-1
  const pickers=Array.from(rowLayer.querySelectorAll('.rowPick'))
  for(const n of fieldEdges.furrows){
    const key=fieldKey(n),cell=clusterKey(n.x,n.y)
    n.key=key
    if(!patches.has(key))patches.set(key,{key,crop:n.crop,source:n.source,nodes:[],rows:new Map()})
    const patch=patches.get(key)
    if(!patch.rows.has(n.row))patch.rows.set(n.row,patch.rows.size+1)
    n.rowNo=patch.rows.get(n.row);n.ord=patch.nodes.length
    patch.nodes.push(n);furrowIndex.set(n.id,n)
    if(!cropCells.has(cell))cropCells.set(cell,[])
    cropCells.get(cell).push(n)
  }
  function sizedPick(n,mask=pickedMask(n)){
    const a=Math.abs(Math.floor(151*n.x+73*n.y+g.seed+n.ord*7))
    return {...n,mask,sizes:[4+a%3,9+Math.floor(a/3)%5,6+Math.floor(a/7)%3]}
  }
  function patchStage(n){
    if(n.source==='home'){
      const f=g.fields[n.crop]
      return {stage:F.stage(n.crop,f),harvest:!!F.ready(f),label:cropLex[n.crop]}
    }
    return meadowCropStage(n.crop,(n.source==='plot'&&currentPlotStages[n.crop])||cal)
  }
  function recordFor(n){
    const patch=patches.get(n.key)
    return fieldWork.patches[n.key]??={
      marks:{},year:fieldSeason(),sown:g.fields[n.crop]?.day,day:g.day,
      total:n.source==='home'?F.yieldOf(n.crop,g.fields[n.crop]):Math.round(Math.max(readyWeight[n.crop],patch.nodes.length*(n.crop==='corn'?4:8))*(n.source==='plot'?cropFactor(g.plots[n.crop]):1))}
  }
  function markOutdoors(){
    const changed=[]
    pickedIds.clear()
    for(const patch of Object.values(fieldWork.patches)){
      for(const [id,m] of Object.entries(patch.marks)){
        const n=furrowIndex.get(id)??furrowIndex.get(+id)
        if(n){pickedIds.add(n.id);changed.push(sizedPick(n,m))}
      }
    }
    fieldEdges.setPicked(pickedIds)
    rowEffects.sync(changed)
    forceFrame=true
  }
  function seasonalRows(force=false){
    if(!force&&lastFieldDay===g.day)return
    lastFieldDay=g.day
    let dirty=force
    for(const [key,state] of Object.entries(fieldWork.patches)){
      const p=patches.get(key)
      if(!p)continue
      const f=g.fields[p.crop]
      if(p.source==='home'?f&&state.sown!==f.day:p.source==='wild'?state.year!==fieldSeason():g.day-state.day>=365){
        delete fieldWork.patches[key];dirty=true
      }
    }
    if(dirty)markOutdoors()
  }
  // Translate unfinished rows from 0.16 once. Sealed sacks already credited by that version
  // stay in their existing locations. Remaining loose items keep their pickup mask.
  function migrateRows(){
    for(const [key,old] of Object.entries(g.handRows||{})){
      const p=patches.get(key)
      if(!p||p.source==='wild'||!old?.sites)continue
      const first=p.source==='home'?farm.actions.find(a=>a.id===p.crop):fieldEdges.sites.find(a=>a.crop===p.crop)
      const nodes=p.nodes.slice().sort((a,b)=>d2(a,first)-d2(b,first))
      const state=recordFor(nodes[0])
      for(let j=old.credited||0;j<old.sealed;j++){
        const weight=Math.round(old.total*(j+1)/3)-Math.round(old.total*j/3)
        if(weight>0)leaveBag(p,weight)
      }
      const count=Math.round(nodes.length*old.sealed/3)
      for(let i=0;i<count;i++)state.marks[nodes[i].id]=fullMask(nodes[i])
      if(old.row===old.sealed)old.sites.forEach((mask,i)=>{
        if(mask>=0&&nodes[count+i]){
          const n=nodes[count+i];state.marks[n.id]=mask
          if(mask===fullMask(n))addHarvest(n)
        }
      })
      if(old.sealed===3&&p.source==='home')g.fields[p.crop]=null
      delete g.handRows[key]
    }
  }
  function neighborsAt(x,y,r=2.15){
    const out=[]
    for(let i=Math.floor((x-r)/4);i<=Math.floor((x+r)/4);i++)for(let j=Math.floor((y-r)/4);j<=Math.floor((y+r)/4);j++){
      const list=cropCells.get(i*65536+j)
      if(!list)continue
      for(const n of list)if(Math.hypot(n.x-x,n.y-y)<=r)out.push(n)
    }
    return out
  }
  function closestRow(crop,source,reach=2.18,allowDone=false,patchKey=null){
    if(inside()||trip||outing)return null
    let best=null,low=Infinity,hasLoose=false
    for(const n of neighborsAt(g.x,g.y,reach)){
      if(crop&&n.crop!==crop||source&&n.source!==source||patchKey&&n.key!==patchKey)continue
      if(n.source==='home'&&!g.fields[n.crop]&&pickedMask(n)<0)continue
      const mask=pickedMask(n),done=mask===fullMask(n)
      if(!allowDone&&done)continue
      const dx=n.x-g.x,dy=n.y-g.y,d=Math.hypot(dx,dy)
      const fwd=dy*Math.cos(az)-dx*Math.sin(az)
      // Prioritise the ridge under foot; a loose ear or potato still has to be picked.
      const cross=Math.abs(dx*n.v-dy*n.u)
      const score=d+.53*cross-.24*fwd+(fwd<-.42?.46:0)+(done?3:0)
      // A crop already on the ground stays collectible after the harvest season.
      const loose=mask>=0&&!done
      if(loose===hasLoose?score<low:loose){best=n;low=score;hasLoose=loose}
    }
    return best
  }
  function readyAt(n){
    return !!n&&(pickedMask(n)>=0&&pickedMask(n)!==fullMask(n)||pickedMask(n)===-1&&patchStage(n).harvest)
  }
  function mapCropNear(){
    if(inside()||trip||outing)return
    const n=closestRow()
    if(!n)return
    if(!readyAt(n)&&n.source!=='plot')return
    const active=readyAt(n)
    const label=active?(pickedMask(n)>=0?'捡起装袋':n.crop==='potato'?'挖土豆':'掰玉米'):cropLex[n.crop]+' · '+patchStage(n).stage
    return {id:'ridge-'+n.key+'-'+label,label,ridge:n}
  }
  function workHere(crop,source,node){
    if(trip||outing||job||mode!=='play')return
    if(panel.open)closePanel()
    if(depot.open)closeDepot()
    const n=node||closestRow(crop,source,2.35)
    if(!n||d2(n,g)>2.36){
      const p=patches.get(source+'-'+crop)
      const target=p&&p.nodes.filter(o=>pickedMask(o)!==fullMask(o)).sort((a,b)=>d2(a,g)-d2(b,g))[0]
      if(target)navigate(target,cropLex[crop]+'田垄')
      return toast(target?'沿标记走到田垄旁，再按 E 收获':'附近没有可收的田垄')
    }
    if(!readyAt(n)){
      const q=patchStage(n)
      if(n.source==='wild'||n.source==='home'&&!g.fields[crop])return toast(cropLex[crop]+' · '+q.stage+'，等成熟后再收')
      return showDepot(cropLex[crop]+' · '+q.stage,'田间管理','<p>'+(q.tip||'可以等作物自然成熟，或只调整这块地的长势。')+'</p>'+actionButton('ripe-'+source+'-'+crop,'调至成熟，原地收获','primary'))
    }
    release();cancel()
    if(!rowSession){
      const old=az
      rowSession={key:n.key,original:{az,pitch,distance,camStyle}}
      setCam(1)
      const side=Math.atan2(n.x-g.x,g.y-n.y)+Math.PI*.5
      az=d2(n,g)<.12?old:side+(Math.cos(side-old)<0?Math.PI:0)
      pitch=n.crop==='corn'?.87:1.02;distance=n.crop==='corn'?3.3:2.91
      body.dataset.rows='1'
    }
    rowSession.key=n.key;rowSession.lock=g.x+','+g.y
    pointAtRow(n)
    pin.hidden=true;rowStrip.hidden=false
    if(navGoal?.name.endsWith('田垄'))navGoal=null
    $('#tip').hidden=true
    forceFrame=true
  }
  function pointAtRow(n){
    rowAim=n
    if(n&&rowSession)rowSession.rest=null
    fieldEdges.focusRow?.(n?.crop==='corn'?n:null)
    if(n&&d2(n,g)>.075&&moveSpeed<.1)g.yaw=Math.atan2(n.x-g.x,g.y-n.y)
    rowEffects.focus(n&&pickedMask(n)<0?n:null,0)
  }
  function stopRows(restore=true){
    if(!rowSession)return
    if(rowDrag)cancelPull()
    const was=rowSession.original
    rowSession=null;rowDrag=null;footAction=null
    pointAtRow(null)
    rowStrip.hidden=rowLayer.hidden=true;delete body.dataset.rows
    if(restore&&mode==='play'&&!inside()){
      if(was.camStyle===1){az=was.az;pitch=was.pitch;distance=was.distance}
      else {const a=az;setCam(1);az=a;pitch=.2;distance=5.1}
    }
    forceFrame=true
  }
  function chooseWalkingRow(){
    if(!rowSession)return
    if(mode!=='play'||inside()||trip||outing||chatting||job||testSky||camStyle!==1){stopRows(false);return}
    if(rowDrag&&d2(g,rowDrag.n)>.001+2.35)cancelPull()
    if(rowDrag)return
    if(rowSession.rest&&d2(g,rowSession.rest)<.27)return
    rowSession.rest=null
    if(rowAim&&rowSession.lock===g.x+','+g.y&&readyAt(rowAim))return
    rowSession.lock=null
    const p=patches.get(rowSession.key)
    const next=closestRow(p.crop,p.source,2.32,false,p.key)
    const selected=next&&readyAt(next)?next:null
    if(!selected&&!closestRow(p.crop,p.source,4.2,true,p.key)){stopRows();return}
    if(rowAim!==selected)pointAtRow(selected)
    else if(selected&&moveSpeed<.1&&d2(g,selected)>.075)g.yaw=Math.atan2(selected.x-g.x,g.y-selected.y)
  }
  function addHarvest(n){
    const patch=patches.get(n.key),state=recordFor(n)
    const count=patch.nodes.length
    const amount=Math.round((n.ord+1)*state.total/count)-Math.round(n.ord*state.total/count)
    if(amount<=0)return
    const sack=fieldWork.open[n.key]??={weight:0,count:0,crop:n.crop}
    sack.weight+=amount;sack.count++
  }
  function addToSack(n,i){
    if(!rowSession||paused||!n||d2(g,n)>2.35)return
    const state=fieldWork.patches[n.key],m=pickedMask(n)
    if(m<0||m&(1<<i)||i<0||i>=(n.crop==='corn'?1:3))return
    const mask=state.marks[n.id]=m|(1<<i)
    sounds.call('dropcrop')
    footAction={began:elapsed,type:'store',id:'pick'}
    if(mask===fullMask(n)){
      addHarvest(n)
      if(isSpent(n.key)){
        rowSession.complete=true
        if(n.source==='home'){
          if(n.crop==='corn')g.hay+=Math.round(14*(g.fields.corn?.progress||0))
          g.fields[n.crop]=null
        }
        F.write(cropLex[n.crop]+'整块田已收完')
        refresh()
      }
      rowSession.lock=null;rowSession.rest={x:g.x,y:g.y};pointAtRow(null)
    }
    markOutdoors();save();paintRows()
  }
  function cancelPull(){
    rowDrag=null;rowGrip.classList.remove('pulling')
    rowGrip.style.removeProperty('--extent')
    if(rowAim&&pickedMask(rowAim)<0)rowEffects.focus(rowAim,0)
  }
  rowGrip.onpointerdown=e=>{
    if(!rowSession||paused||!rowAim||!readyAt(rowAim)||pickedMask(rowAim)>=0||rowDrag||e.button!==0)return
    e.preventDefault();e.stopPropagation()
    rowDrag={id:e.pointerId,n:rowAim,x:e.clientX,y:e.clientY,p:0,sign:rowAim.crop==='corn'?1:-1}
    rowGrip.setPointerCapture(e.pointerId);rowGrip.classList.add('pulling')
    g.yaw=Math.atan2(rowAim.x-g.x,g.y-rowAim.y)
  }
  rowGrip.onpointermove=e=>{
    const r=rowDrag
    if(!r||r.id!==e.pointerId)return
    r.p=clamp(r.sign*(e.clientY-r.y)/clamp(innerHeight*.124,34,86),0,1)
    rowGrip.style.setProperty('--extent',r.p*360+'deg')
    rowEffects.focus(r.n,r.p)
  }
  rowGrip.onpointerup=e=>{
    const r=rowDrag
    if(!r||r.id!==e.pointerId)return
    rowGrip.onpointermove(e);cancelPull()
    if(r.p>=.995)pullCrop(r.n)
  }
  function pullCrop(n){
    if(!rowSession||n!==rowAim||paused||d2(n,g)>2.35||!readyAt(n)||pickedMask(n)>=0)return
    recordFor(n).marks[n.id]=0
    markOutdoors();rowEffects.focus(null)
    sounds.call(n.crop==='corn'?'husk':'dig')
    rowSession.lock=g.x+','+g.y
    footAction={began:elapsed,type:'harvest',id:n.crop==='potato'?'dig':'snap'}
    save();paintRows()
  }
  function rowKey(){
    if(!rowSession||rowDrag||paused||job||mode!=='play')return
    const p=patches.get(rowSession.key)
    if(!readyAt(rowAim)){
      const next=closestRow(p.crop,p.source,2.32,false,p.key)
      if(!readyAt(next))return toast(isSpent(p.key)?'这块田已收完':'走近下一段田垄')
      pointAtRow(next)
    }
    const mask=pickedMask(rowAim)
    if(mask<0)return pullCrop(rowAim)
    const i=pickers.findIndex((_,i)=>!(mask&(1<<i)))
    if(i>=0)addToSack(rowAim,i)
  }
  rowGrip.onpointercancel=rowGrip.onlostpointercapture=e=>{if(rowDrag?.id===e.pointerId)cancelPull()}
  function farmerMotion(){
    if(rowDrag)return {type:'harvest',id:rowDrag.sign===1?'snap':'dig',p:.12+.36*rowDrag.p}
    if(footAction&&elapsed-footAction.began<.52)return {...footAction,p:.48+(elapsed-footAction.began)}
    footAction=null
    return null
  }
  function projectOnField(point){
    const v=new vec(point.x,point.z,-point.y).project(camera)
    return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,back:v.z>1||v.z<0}
  }
  function placeHandle(el,x,y){
    el.style.left=Math.round(x)+'px';el.style.top=Math.round(y)+'px';if(el.hidden)el.hidden=false
  }
  function paintRows(){
    if(!rowSession)return
    const p=patches.get(rowSession.key),bag=bagFor(p.key),n=rowAim
    const qty=bag?.weight||0
    setText('#rowName',cropLex[p.crop]+(n?' · 第 '+n.rowNo+' 垄':' · 田间'))
    setText('#rowAmount',qty?'袋中 '+qty+' 斤':'空袋')
    $('#tieHere').hidden=!qty
    const mask=n?pickedMask(n):-1
    const restHint=rowSession.complete?(qty?'收完了，扎口放到地头':'收完了，可以收手'):'往下一段走'
    setText('#rowHint',!n?restHint:mask>=0?'点收成或按 E 装袋':n.crop==='corn'?'向下掰穗或按 E':'向上撬土或按 E')
    rowLayer.hidden=!n
    rowGrip.hidden=mask>=0||!n
    pickers.forEach((el,i)=>{const hide=!n||mask<0||!!(mask&(1<<i))||n.crop==='corn'&&i!==0;if(el.hidden!==hide)el.hidden=hide})
    if(!n)return
    camera.updateMatrixWorld()
    if(mask<0){
      const pt=projectOnField(rowEffects.grip(n))
      const delta=pt.x<innerWidth*.5?-56:56
      const x=clamp(pt.x+delta,74,innerWidth-88),y=clamp(pt.y,78,innerHeight-74)
      if(!rowDrag){
        placeHandle(rowGrip,x,y)
        rowGrip.style.setProperty('--gx',(pt.x-x)+'px')
        rowGrip.style.setProperty('--gy',(pt.y-y)+'px')
      }
      const up=n.crop==='potato'
      rowGrip.dataset.verb=up?'dig':'snap'
      rowGrip.setAttribute('aria-label',up?'向上撬土豆':'向下掰玉米')
      rowGrip.firstElementChild.style.transform=up?'rotate(180deg)':''
    }else{
      const a=rowEffects.points(sizedPick(n))
      const spots=a.map((q,i)=>({...projectOnField(q),i})).sort((a,b)=>a.x-b.x)
      const gap=innerHeight<520?57:64
      const center=clamp(spots.reduce((s,b)=>s+b.x,0)/spots.length,112,innerWidth-116)
      for(let j=0;j<spots.length;j++){
        const pt=spots[j],i=pt.i
        if(mask&(1<<i))continue
        const el=pickers[i]
        const x=spots.length===1?center+(center<innerWidth/2?-52:52):center+gap*(j-1)
        const y=clamp(pt.y+(spots.length===1?-29:j===1?43:-46),79,innerHeight-92)
        placeHandle(el,x,y)
        const label=n.crop==='corn'?'拾穗':sizedPick(n).sizes[i]+' cm'
        if(el.textContent!==label)el.textContent=label
        el.dataset.cell=n.id
        const dx=pt.x-x,dy=pt.y-y
        el.style.setProperty('--ray',Math.max(0,Math.hypot(dx,dy)-24)+'px')
        el.style.setProperty('--angle',Math.atan2(dy,dx)+'rad')
      }
    }
  }
  pickers.forEach((el,i)=>el.onclick=()=>{if(String(rowAim?.id)===el.dataset.cell)addToSack(rowAim,i)})
  $('#stopRows').onclick=()=>stopRows()
  $('#tieHere').onclick=()=>tieBag(rowSession?.key)
  function tickField(dt){
    seasonalRows();rowEffects.tick(dt,self().x,self().y)
    if(rowSession)paintRows()
    showBagLocation()
  }


  function aimUnderPointer(e){
    if(rowDrag)return true
    if(rowAim&&pickedMask(rowAim)>=0){
      let fruit=-1,dist=23
      rowEffects.points(sizedPick(rowAim)).forEach((q,i)=>{const pt=projectOnField(q),d=Math.hypot(e.clientX-pt.x,e.clientY-pt.y);if(!(pickedMask(rowAim)&(1<<i))&&d<dist){fruit=i;dist=d}})
      if(fruit>=0){addToSack(rowAim,fruit);return true}
    }
    let match=null,best=innerHeight<510?26:37
    for(const n of neighborsAt(g.x,g.y,2.32)){
      if(n.key!==rowSession.key||!readyAt(n))continue
      const p=projectOnField({x:n.x,y:n.y,z:ground(n.x,n.y)+(n.crop==='corn'?.8:.25)})
      const d=Math.hypot(p.x-e.clientX,p.y-e.clientY)
      if(!p.back&&d<best){match=n;best=d}
    }
    if(!match)return false
    rowSession.lock=g.x+','+g.y;pointAtRow(match);return true
  }
