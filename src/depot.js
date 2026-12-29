  const depot=$('#depot'),loft=$('#loftPage'),cellarPos={x:-7.38,y:4.56}
  const fleet=transit.fleet,boosted=()=>heldFast||keys.has('shift')
  const boot=$('#boost'),idCar=()=>fleet.id,loadList=()=>g.haul.loads[idCar()]??=[]
  const vehicles=()=>fleet.models,modelName=()=>vehicles().find(m=>m.id===idCar())?.label||'车辆'
  boot.onpointerdown=e=>{e.preventDefault();boot.setPointerCapture(e.pointerId);heldFast=true}
  boot.onpointerup=boot.onlostpointercapture=boot.onpointercancel=()=>heldFast=false
  function closeDepot(){depot.close();paused=false;last=0;release();forceFrame=true}
  function showDepot(title,sub,html){
    if(panel.open)closePanel()
    if(!depot.open){release();cancel();paused=true;depot.showModal()}
    $('#loftTitle').textContent=title;$('#loftSub').textContent=sub
    loft.innerHTML=html;depot.scrollTop=0
  }
  depot.oncancel=e=>{e.preventDefault();closeDepot()}
  $('#closeLoft').onclick=closeDepot
  const actionButton=(k,label,style='')=>'<button class="'+style+'" data-extra="'+k+'">'+label+'</button>'
  const cropLex={corn:'玉米',potato:'马铃薯',wheat:'小麦',buckwheat:'荞麦'}
  const readyWeight={potato:405,corn:148,wheat:108,buckwheat:69}
  const atYard=p=>p.x>=-25&&p.x<=25&&p.y>=-24&&p.y<=14
  function startHand(crop,source){
    if(job||trip||outing||harvest.active)return
    if(isRowCrop(crop))return workHere(crop,source)
    const local=source==='home',q=local?g.fields[crop]:observeCrop()
    if(!q||!local&&q.crop!==crop)return
    const carry=g.handRows?.[source+'-'+crop]
    const total=carry?.total??(local?F.yieldOf(crop,q):Math.round(readyWeight[crop]*cropFactor(g.plots[crop])))
    if(!carry&&!local&&!q.harvest){
      return showDepot(cropLex[crop]+' · '+q.stage,'田间管理','<p>'+q.tip+'</p><p>可以等它自然成熟，也可以只调整这块田的长势。</p>'+actionButton('grow-'+crop,'调至成熟，开始手收','primary'))
    }
    if(total<3){closePanel();return toast('刚种下，还没有长出可收的果实')}
    closePanel();release();cancel();clearFrame(false)
    harvest.open(crop,source,total)
  }
  const harvest=createHarvest(THREE,g,save,({crop,source,done,bags,total})=>{
    const local=source==='home',point=local?farm.actions.find(a=>a.id===crop):fieldEdges.sites.find(a=>a.crop===crop)
    for(const b of bags){
      const i=g.haul.waiting.filter(t=>t.crop===crop&&t.source===source).length
      g.haul.waiting.push({...b,x:point.x+(i%5)*.48,y:point.y+.48*Math.floor(i/5),source})
    }
    if(done){
      if(local){
        if(crop==='corn')g.hay+=Math.round(14*(g.fields[crop]?.progress||0))
        g.fields[crop]=null
      }else{
        g.plots[crop]={index:4,phase:'harvest',day:g.day}
        appliedDay=-1;syncPlots()
      }
      F.write('收完'+cropLex[crop]+' '+total+' 斤')
    }
    if(!inside()&&(d2(g,point)>7||camStyle===7)){
      const target=ok(point.x,point.y)?point:standNear(point)
      if(target)onFoot(target,Math.PI+(point.az||0))
    }
    refresh();sync();syncBags();forceFrame=true;last=0;save()
    if(bags.length||done)openHaul()
    else toast('已记住这一垄，下次从这里接着收。')
  },name=>sounds.call(name),()=>({hour:g.time,cover:F.current().cover||0}))
  // Sacks stay at the field, on the selected vehicle or in the cellar, never in two places.
  const sacks=new THREE.Group();scene.add(sacks)
  const sackForm=new THREE.LatheGeometry([[0,.01],[.168,.018],[.225,.09],[.218,.31],[.174,.47],[.065,.545],[.053,.578],[.099,.621],[0,.612]].map(([x,y])=>new THREE.Vector2(x,y)),14)
  const bindings=new THREE.TorusGeometry(.068,.012,6,12),twine=new THREE.MeshStandardMaterial({color:0x914522})
  const bagMats=Object.fromEntries(Object.entries({potato:0xc6a478,corn:0xd7b954,wheat:0xe4d7b5,buckwheat:0xa77e72}).map(([k,color])=>[k,new THREE.MeshStandardMaterial({color,roughness:1})]))
  function syncBags(){
    sacks.clear()
    for(const b of g.haul.waiting){
      const {x,y}=b
      const o=new THREE.Mesh(sackForm,bagMats[b.crop])
      o.castShadow=true;o.position.set(x,ground(x,y)+.015+(b.tier||0)*.552,-y);o.rotation.z=.06*Math.sin(19*x+14*y)
      const tie=new THREE.Mesh(bindings,twine);tie.rotation.x=1.57;tie.position.y=.565;o.add(tie);sacks.add(o)
    }
    fleet.load(loadList().length)
  }
  // Hinged two-leaf cellar hatch next to the store room.
  const hatch=new THREE.Group();scene.add(hatch)
  hatch.position.set(-7.31,ground(-7.31,4.55)+.019,-4.55)
  for(let i=0;i<9;i++){
    const b=new THREE.Mesh(new THREE.BoxGeometry(.144,.045,1.26),new THREE.MeshStandardMaterial({color:i%2?0x8a6040:0x956e49}))
    b.position.x=(i-4)*.148;b.receiveShadow=true;hatch.add(b)
  }
  const iron=new THREE.MeshStandardMaterial({color:0x3b4040,metalness:.44})
  for(const k of [-1,1]){
    const b=new THREE.Mesh(new THREE.BoxGeometry(1.38,.023,.065),iron);b.position.set(0,.03,.46*k);hatch.add(b)
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.084,.015,6,16),iron);ring.position.set(k*.134,.054,0);ring.rotation.x=1.29;hatch.add(ring)
  }
  const sumBag=a=>a.reduce((n,b)=>n+b.weight,0)
  function openGarage(){
    if(job||chatting||mode!=='play'||outing||testSky||paused&&!depot.open&&!panel.open)return
    const car=transit.position(),canFix=(inside()||atYard(g))&&atYard(car)
    let grid='<div class="garageList">'
    for(const m of vehicles()){
      const selected=m.id===idCar(),wear=Math.ceil(g.damage[m.id]||0),bags=g.haul.loads[m.id]?.length||0
      grid+='<button data-extra="select-'+m.id+'" aria-pressed="'+selected+'"><strong>'+m.label+'</strong><small>'+(selected?'当前 · ':'')+(wear?'损伤 '+wear+'%':'车况良好')+(bags?' · '+bags+' 袋':'')+'</small></button>'
    }
    grid+='</div><div class="loftRow">'+actionButton('wheel','上车自驾','primary')+actionButton('back','人车回家')+actionButton('haul','装运')+'</div>'
    if(g.damage[idCar()]>0)grid+=canFix?actionButton('fix','打开工具箱 · 自己修车','primary'):'<p>车身受损，把车开回家门口就能维修。</p>'
    grid+='<h3>山谷出游</h3><div class="loftRow">'+actionButton('air','武装直升机 · 起飞')+actionButton('raft','木筏 · 下水')+'</div><p>按 V 就近上车。长按前进或按住 Shift 提速，空格刹车。驶出山路坠坡会损伤车辆。</p>'
    showDepot('车库与出游','HOMESTEAD   /   '+vehicles().length+' 辆车',grid)
  }
  function repairBay(){
    const k=idCar(),parts=['校正前桥','紧固轮毂','修复车身'],next=g.workshop??= {}
    const step=next[k]||0
    showDepot('自家修车棚',modelName()+' · 损伤 '+Math.ceil(g.damage[k])+'%', '<p>按顺序点击车架上的部件。工具和备件已经备齐。</p><div class="fixSpace"><div class="chassis"></div>'+parts.map((label,i)=>'<button '+(i===step?'class="primary" data-extra="bolt"':'disabled')+'>'+(i<step?'✓ ':i+1+' ')+label+'</button>').join('')+'</div>')
  }
  function extraAction(id){
    if(panel.open)closePanel()
    const [op,k]=id.split('-'),waiting=g.haul.waiting,load=loadList()
    if(op==='local')return performHere(menuList[+k]?.id)
    if(op==='seedpick'){const [,source,crop,seed]=id.split('-');return plantAtFeet(source,crop,+seed)}
    if(op==='person')return personalMenu()
    if(op==='do')return takePose(k)
    if(op==='quality'||op==='comfort'){
      g[op]=k
      if(op==='quality')setQuality()
      else nextNeed()
      save();return personalMenu()
    }
    if(op==='ripe'){
      const crop=id.split('-')[2]
      closeDepot()
      if(k==='home'){
        const f=g.fields[crop];if(!f)return
        f.progress=1;f.ripe=g.day
      }else if(k==='plot'){
        g.plots[crop]={index:3,day:g.day};appliedDay=-1;syncPlots()
      }else return
      refresh();save();return workHere(crop,k)
    }
    if(op==='tie'){
      closeDepot()
      const key=id.slice(4),p=patches.get(key)
      if(!p)return
      const point=p.nodes.slice().sort((a,b)=>d2(g,a)-d2(g,b))[0]
      if(inside()||d2(point,g)>=4.8){if(inside())switchRoom(false);return navigate(point,cropLex[p.crop]+'田垄')}
      return tieBag(key)
    }
    if(op==='collect'||op==='find')return goToBag(waiting[+k],op==='collect')
    if(op==='field')return startHand(k,'home')
    if(op==='grow'){
      closeDepot();g.plots[k]={index:3,day:g.day};appliedDay=-1;syncPlots();return startHand(k,'plot')
    }
    if(op==='garage')return openGarage()
    if(op==='haul')return openHaul()
    if(op==='select'){
      if(k!==idCar()){fleet.select(k);g.dock='home';if(!inside()&&!ok(g.x,g.y)){const pt=offSeat()||standNear(g);if(pt)onFoot(pt,g.yaw)}syncBags();refresh();save()}
      return openGarage()
    }
    if(op==='fix'&&atYard(transit.position())&&(inside()||atYard(g)))return repairBay()
    if(op==='bolt'){
      sounds.call('clink')
      const key=idCar(),n=g.workshop[key]=(g.workshop[key]||0)+1
      if(n>=3){g.damage[key]=0;delete g.workshop[key];save();closeDepot();return toast(modelName()+' 已修好，可以出发了')}
      save();return repairBay()
    }
    if(op==='load'||op==='store'){
      const b=op==='load'?waiting[+k]:load[+k]
      if(!b)return
      if(op==='load'){
        loadOne(b);return openHaul()
      }else{
        if(!atYard(transit.position())||!(inside()||atYard(g)))return
        const bin=b.crop in g.stock?g.stock:g.grain
        bin[b.crop]=(bin[b.crop]||0)+b.weight;load.splice(+k,1);F.write(cropLex[b.crop]+'入窖 '+b.weight+' 斤')
      }
      sounds.call('thump');syncBags();refresh();save();return openHaul()
    }
    if(depot.open)closeDepot()
    if(inside())switchRoom(false)
    if(op==='air'||op==='raft')return beginOuting(op)

    if(op==='fields')return $('#express').click()
    if(op==='wheel'){
      const pt=offSeat()
      if(!pt)return toast('车辆被挡住，可从车库选人车回家')
      onFoot(pt,transit.position().yaw)
      if(load.length)navigate({x:0,y:-11},'家门口 · 卸货入窖')
      return board('manual')
    }
    if(op==='back'){returnHome();if(load.length)openHaul()}
  }
  depot.addEventListener('click',e=>{
    const b=e.target.closest('button[data-extra]')
    if(b)extraAction(b.dataset.extra)
    else if(e.target===depot){const r=depot.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDepot()}
  })
  syncBags()
  function updateExtras(dt){
    fleet.tick(dt,elapsed,g)
    const running=mode==='play'&&!job&&!inside()&&!testSky&&!chatting
    boot.hidden=!running||!!rowSession||moveSpeed<.1&&!heldFast
    const txt=mode==='play'?'奔跑':'提速'
    if(boot.textContent!==txt)boot.textContent=txt
    boot.classList.toggle('pressed',boosted()||!!gasSince&&elapsed-gasSince>.86)
    updateCat();eveTick(dt);tickField(dt);comfortTick(dt)
  }

