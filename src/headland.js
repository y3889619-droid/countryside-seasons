  // A headland is fixed at an accessible end of a real row. Pick the turnout once,
  // independent of the current car and farmer positions. Save each sack's own coordinates.
  const footReach=2.4
  function groundOK(x,y,r=.35){
    return valley.water(x,y)==null&&land.free(x,y,r)&&settlements.free(x,y,r)&&gardens.free(x,y,r)&&blossoms.free?.(x,y,r)!==false
  }
  function endOfRows(p){
    if(p.end)return p.end
    const ref=p.source==='home'?farm.actions.find(b=>b.id===p.crop):p.source==='plot'?fieldEdges.sites.find(b=>b.crop===p.crop):p.nodes[0]
    const rows=new Map()
    for(const n of p.nodes){
      if(!rows.has(n.row))rows.set(n.row,[])
      rows.get(n.row).push(n)
    }
    let best=Infinity,end
    for(const row of rows.values())for(const side of [-1,1]){
      const n=side<0?row[0]:row[row.length-1]
      const u=n.u*side,v=n.v*side
      for(const k of [1.63,2.33,3.52]){
        const x=n.x+u*k,y=n.y+v*k
        if(!groundOK(x,y,.48)||neighborsAt(x,y,.85).length)continue
        const lane=valley.lane(x,y),edge=lane?.edge??30
        if(edge<.31)continue
        const h=ground(x,y),a=lane?.road
        const turn=a?Math.atan2(a.dx,-a.dy):Math.atan2(v,u)
        const dx=Math.cos(turn)*2.37,dy=Math.sin(turn)*2.37
        let access=false
        for(const s of [-1,1]){
          const cx=x+s*dx,cy=y+s*dy
          if(Math.abs(ground(cx,cy)-h)>.76||!land.canDrive(cx,cy,turn))continue
          if([0,1.8,-1.8].every(d=>groundOK(cx+d*Math.sin(turn),cy-d*Math.cos(turn),.85)))access=true
        }
        if(!access)continue
        const score=Math.abs(edge-.88)*1.43+Math.abs(ground(n.x,n.y)-h)*4+d2(ref,{x,y})*.46+k*.28
        if(score<best){best=score;end={x,y,u:Math.sin(turn),v:-Math.cos(turn)}}
      }
    }
    return p.end=end||{x:ref.x,y:ref.y,u:1,v:0}
  }
  function leaveBag(p,weight){
    const a=endOfRows(p),other=g.haul.waiting
    let pt
    for(let i=0;i<180&&!pt;i++){
      const across=Math.floor(i/11)*.51,along=(i%11%2?1:-1)*Math.ceil((i%11)/2)*.53
      const x=a.x+a.u*along-a.v*across,y=a.y+a.v*along+a.u*across
      if(!groundOK(x,y)||Math.abs(ground(x,y)-ground(a.x,a.y))>1.42||fleet.blocked(x,y,.3))continue
      const z=other.filter(o=>Math.hypot(o.x-x,o.y-y)<.456).length
      if(!z||i>80&&z<3)pt={x,y,tier:z}
    }
    const b={crop:p.crop,weight,source:p.source,patch:p.key,...(pt||{x:a.x,y:a.y,tier:0})}
    other.push(b);return b
  }
  function tieBag(key){
    const sack=bagFor(key),p=patches.get(key)
    if(!p||!sack?.weight||inside()||trip||outing||job||!p.nodes.some(n=>d2(n,g)<4.8))return
    const b=leaveBag(p,sack.weight);delete fieldWork.open[key]
    sounds.call('tie');F.write(cropLex[b.crop]+' '+b.weight+' 斤扎袋，放在地头')
    syncBags();paintRows();save()
    navGoal={x:b.x,y:b.y,name:'地头粮袋'}
    toast('已扎口 · '+b.weight+' 斤　地头 '+meters(d2(g,b))+'，开车到袋子旁下车装货',3)
    return b
  }
  function carCanLoad(b){
    const c=transit.position(),a=c.yaw,dx=b.x-c.x,dy=b.y-c.y
    // Use the closest side or end of the parked vehicle, not a large radius from its centre.
    const w=Math.max(0,Math.abs(dx*Math.cos(a)+dy*Math.sin(a))-fleet.current.w)
    const h=Math.max(0,Math.abs(dx*Math.sin(a)-dy*Math.cos(a))-fleet.current.half)
    return Math.hypot(w,h)<=1.97&&Math.abs(c.z-ground(b.x,b.y))<1.72
  }
  function canLift(b){
    return !!b&&!trip&&!inside()&&!outing&&mode==='play'&&d2(g,b)<=footReach&&carCanLoad(b)
  }
  function loadOne(b){
    const i=g.haul.waiting.indexOf(b)
    if(i<0||!canLift(b))return false
    g.yaw=Math.atan2(b.x-g.x,g.y-b.y)
    footAction={began:elapsed+.42,type:'store',id:'load'}
    loadList().push(g.haul.waiting.splice(i,1)[0])
    if(navGoal?.name==='地头粮袋')navGoal=null
    sounds.call('dropcrop')
    syncBags();refresh();findNearby();save();sync()
    toast('装上'+modelName()+' · 共 '+loadList().length+' 袋，'+sumBag(loadList())+' 斤',1.8)
    return true
  }
  function nearestBag(p){
    // A closer sack just beyond the bumper must not hide one we can lift.
    let b=null,d=Infinity,loadable=null,reach=footReach
    for(const o of g.haul.waiting){
      const r=d2(o,p)
      if(r<d){d=r;b=o}
      if(r<=reach&&canLift(o)){loadable=o;reach=r}
    }
    return loadable||b
  }
  function goToBag(b,driveThere){
    if(!b)return
    if(depot.open)closeDepot()
    if(panel.open)closePanel()
    stopRows()
    if(inside())switchRoom(false)
    if(driveThere&&!trip){
      const seat=offSeat()
      if(!seat)return toast('车辆旁被挡住了，请先回家换车')
      onFoot(seat,transit.position().yaw);board('manual')
    }
    navigate(b,'地头粮袋')
  }
  function showBagLocation(){
    if(inside()||outing||job||chatting||testSky||harvest.active||rowSession)return void(headTag.hidden=true)
    const pos=self(),b=nearestBag(pos)
    if(!b)return void(headTag.hidden=true)
    const distance=d2(pos,b)
    if(mode!=='map'&&distance>55)return void(headTag.hidden=true)
    const pt=projectOnField({x:b.x,y:b.y,z:ground(b.x,b.y)+1+(b.tier||0)*.55})
    if(pt.back||pt.x<54||pt.x>innerWidth-53||pt.y<66||pt.y>innerHeight-22)return void(headTag.hidden=true)
    const near=distance<=footReach,ready=carCanLoad(b)
    const title=mode==='map'?'地头粮袋':trip&&ready?'停车下车装货':canLift(b)?'装车 '+b.weight+' 斤':near?'粮袋 · 车未到':'粮袋 '+meters(distance)
    if(headTag.textContent!==title)headTag.textContent=title
    headTag.classList.toggle('lift',canLift(b))
    placeHandle(headTag,pt.x,pt.y)
  }
  headTag.onclick=()=>{
    const b=nearestBag(self())
    if(!b)return
    if(mode==='map')return navigate(b,'地头粮袋')
    if(trip)return carCanLoad(b)?askExit():navigate(b,'地头粮袋')
    if(canLift(b))return loadOne(b)
    if(d2(g,b)<=footReach)return openHaul()
    const foot=standNear(b,.76)
    if(foot&&d2(foot,b)<footReach&&d2(g,b)<17)return follow(foot,false)
    navigate(b,'地头粮袋')
  }
  function openHaul(){
    if(trip||job||outing||mode!=='play')return
    const waiting=g.haul.waiting,car=transit.position(),bags=loadList()
    const origin=inside()?cellarPos:g
    let list=''
    for(const [key,sack] of Object.entries(fieldWork.open)){
      const p=patches.get(key)
      if(!p||!sack.weight)continue
      const local=p.nodes.some(n=>d2(g,n)<4.8)
      list+='<div class="loftRow"><strong>'+cropLex[p.crop]+' · 未扎口 '+sack.weight+' 斤</strong>'+actionButton('tie-'+key,local?'扎口放在地头':'导航回田','primary')+'</div>'
    }
    if(waiting.length){
      list+='<h3>地头待运 · '+waiting.length+' 袋</h3>'
      const first=nearestBag(origin)
      if(!carCanLoad(first))list+='<p>车距粮袋 '+meters(d2(first,car))+'。开到袋子旁边，停稳下车，走到袋子跟前逐袋装。</p>'+actionButton('collect-'+waiting.indexOf(first),'上车 · 导航到地头','primary')
      else if(!canLift(first))list+='<p>车已停好。走到粮袋跟前，点「装车」或按 E。</p>'
      for(const b of [...waiting].sort((a,b)=>d2(a,origin)-d2(b,origin))){
        const i=waiting.indexOf(b)
        list+='<div class="loftRow"><strong>'+cropLex[b.crop]+'　'+b.weight+' 斤 · '+meters(d2(origin,b))+'</strong>'+(canLift(b)?actionButton('load-'+i,'装上车','primary'):actionButton('find-'+i,'标记粮袋'))+'</div>'
      }
    }
    if(bags.length){
      list+='<h3>'+modelName()+' · '+bags.length+' 袋，'+sumBag(bags)+' 斤</h3>'
      if(atYard(car)&&(inside()||atYard(g)))for(const [i,b] of bags.entries())list+='<div class="loftRow"><strong>'+cropLex[b.crop]+'　'+b.weight+' 斤</strong>'+actionButton('store-'+i,'搬入地窖','primary')+'</div>'
      else list+='<div class="loftRow">'+actionButton('wheel','自己开回去','primary')+actionButton('back','人车一起回家')+'</div>'
    }
    for(const m of vehicles())if(m.id!==idCar()&&g.haul.loads[m.id]?.length)list+=actionButton('select-'+m.id,'切换到 '+m.label+' · '+g.haul.loads[m.id].length+' 袋')
    const bin=Object.keys(cropLex).map(k=>'<div><small>'+cropLex[k]+'</small><b>'+(g.stock[k]??g.grain[k]??0)+' 斤</b></div>').join('')
    showDepot('装运与地窖',modelName()+'　·　'+(atYard(car)?'家门口':meters(d2(car,origin))),list+'<div class="cellarBin">'+bin+'</div><p>袋子留在各块田的地头，雷达上的金色点是待运粮袋。装车前不会计入车内或库存。</p>'+actionButton('fields','选择一块田'))
  }
  migrateRows();seasonalRows(true);syncBags()

