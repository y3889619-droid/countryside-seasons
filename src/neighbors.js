  const hints={
    shu:['地里的墒情你看了吗？今年我留了些种薯，匀你一份。','领一份种薯','种薯 +1',()=>g.seeds.potato++],
    aunt:['忙了一早上，先垫垫肚子吧。我刚烙了些馍，路上带着。','收下干粮','干粮 +1',()=>g.meals++],
    vendor:['我这儿要点洋芋，给摊上补个货。给我十斤，给你十五块，成不？','卖 10 斤洋芋','洋芋 −10 斤 · 收入 15 元',()=>{g.stock.potato-=10;g.coins+=15;g.pay+=15},()=>g.stock.potato>=10?'':'仓里还不够十斤洋芋。'],
    trader:['今年的玉米晒干了没？我收点回去做饲料，你有就先过十斤。','卖 10 斤玉米','玉米 −10 斤 · 收入 14 元',()=>{g.stock.corn-=10;g.coins+=14;g.pay+=14},()=>g.stock.corn>=10?'':'仓里还不够十斤玉米。'],
    tech:['你看，雨天得先管好地头的沟。再给你留一袋试用肥，等雨停了再下地。','领一袋农肥','肥料 +1',()=>g.fert++],
    porter:['这几袋料得赶紧码起来。你帮着搭把手，给你算工钱。','搭把手 · 12 体力','体力 −12 · 工钱 16 元',()=>{g.energy-=12;g.coins+=16;g.time+=.7},()=>g.energy<12||g.time>18.2?'今天先歇着，明早再来吧。':''],
    elder:['这坡底下就是咱们的村子。喝碗热茶，歇歇脚再走。','坐下喝茶','体力恢复 20 点',()=>g.energy=Math.min(100,g.energy+20),()=>g.energy===100?'你精神头挺足，累了再来歇脚。':''],
    walker:['村里的新路修到了合作社。你去买农资的话，我帮你标在地图上。','打听合作社','已标记村合作社',()=>navigate(lookup('coop'),'村合作社')],
    herder:['天一冷，牛就得多喂点草。刚拉回来一车，给你分两槽。','接过草料','草料 +2',()=>g.hay+=2],
    worker:['我正要去集上。头一趟路不好认，给你指个方向吧。','打听集市','已标记农贸集市',()=>navigate(lookup('market'),'农贸集市')],
    orchard:['剪下来的干树枝正好烧火用，顺路带回去吧。','捎一捆柴','柴火 +1',()=>g.wood++]
  }
  function residentHint(n){
    const local=villageSpots.find(v=>d2(v,n)<32)||n.village
    const next=villageSpots.filter(v=>v.id!==local.id).sort((a,b)=>d2(a,n)-d2(b,n))[0]
    const sides=[[1,0,'东'],[-1,0,'西'],[0,1,'北'],[0,-1,'南']]
      .map(([x,y,dir])=>({dir,dz:Math.round(ground(n.x+80*x,n.y+80*y)-n.z)})).sort((a,b)=>a.dz-b.dz)
    const low=sides[0],high=sides[3]
    const terrain=low.dz<-4?'往'+low.dir+'看，八十米外的地势低了约'+(-low.dz)+'米。':
      high.dz>4?'往'+high.dir+'看，八十米外的坡上比这儿高约'+high.dz+'米。':'这段路四周高差不大，往远处看就能认出山梁。'
    const tip=/雪/.test(w.type)||g.snow>2?'有积雪，开三轮下坡慢着点。':w.type==='大雾'?'雾里看不远，沿路走，别抄近道。':
      /雨|雹/.test(w.type)?'沟底容易存水，雨停了再去看田埂。':w.frost?'地里有霜，先去看看苗子。':F.c.terms[cal.term].tip
    return ['今儿'+w.type+'。'+terrain+tip,'问去'+next.name+'的路','已标记'+next.name,()=>navigate(next,next.name)]
  }
  const friend=n=>g.friends[n.id]||0
  const marks=new Map(people.map(n=>{
    const b=document.createElement('button');b.className='call';b.dataset.npc=n.id;b.hidden=true
    b.textContent=n.name+' · 交谈';b.onclick=()=>visit(n);$('#calls').append(b);return [n,b]
  }))
  function visit(n){
    if(job||mode!=='play'||chatting)return
    if(d2(g,n)<2.6&&clear(g,n))return converse(n)
    let candidates=[]
    for(let j=0;j<12;j++){
      const a=Math.PI*j/6,x=n.x+1.24*Math.cos(a),y=n.y+1.24*Math.sin(a)
      if(ok(x,y)&&clear({x,y},n))candidates.push({x,y})
    }
    if(!candidates.length)return toast('走到跟前再打个招呼吧')
    candidates.sort((a,b)=>d2(a,g)-d2(b,g))
    follow({...candidates[0],npc:n,id:n.id,label:n.name})
  }
  let oldCam=null
  function converse(n){
    if(d2(g,n)>3.3){focus=null;return toast(n.name+'走远了，跟上去再聊聊')}
    release();cancel();chatting=n;focus=n.id;near=null;moveSpeed=0
    oldCam={camStyle,distance,az,pitch}
    body.dataset.talking=n.id
    g.yaw=Math.atan2(n.x-g.x,g.y-n.y)
    root.rotation.y=g.yaw
    $('#tip').hidden=true;$('#talk').hidden=false
    setText('#speaker',n.name+'　·　'+n.role)
    const hint=n.village?residentHint(n):hints[n.id]
    setText('#speech',hint[0])
    $('#responses').innerHTML='<button id="ask">聊聊农事</button><button id="favor"></button><button id="lift">捎一程</button><button id="bye">回头见</button>'
    const update=()=>{
      setText('#bond','交情 '+friend(n))
      const used=g.favors[n.id]===g.day
      setText('#favor',used?'今日已办':hint[1])
      $('#favor').disabled=used
    }
    update()
    $('#ask').onclick=()=>{
      const a=F.forecast()[1]
      let line=g.pond>18?'地头还存着水，先通排水沟，再去看看田埂缺口。':g.snow>2?'院里那层雪得扫了。再把出车道清出来，赶集好走。':g.banks.potato>40||g.banks.corn>40?'你家田埂冲得厉害，等雨小了赶紧拿锹堵上。':F.c.terms[cal.term].tip
      setText('#speech',line+' 明天'+a.type+'，'+a.low+' 到 '+a.high+' 度。')
      if(g.favors['talk'+n.id]!==g.day){g.favors['talk'+n.id]=g.day;g.friends[n.id]=friend(n)+1;update();save()}
    }
    $('#favor').onclick=()=>{
      if(g.favors[n.id]===g.day)return
      const a=hint,blocked=a[4]?.()
      if(blocked)return setText('#speech',blocked)
      a[3]();g.friends[n.id]=friend(n)+2;g.favors[n.id]=g.day
      F.write(n.name+' · '+a[2]);refresh();save();sync();update()
      setText('#speech',a[2]+'。明天有空再来串门。')
    }
    $('#lift').onclick=()=>{
      if(d2(g,transit.position())>60)return setText('#speech','车停得有点远，把三轮开到跟前来吧。')
      closeChat();getIn('manual',n)
    }
    $('#bye').onclick=closeChat
    lastTask='';sync()
  }
  function closeChat(){
    if(!chatting)return
    release();chatting=null;focus=null;delete body.dataset.talking
    $('#talk').hidden=true
    ;({camStyle,distance,az,pitch}=oldCam)
    refresh();sync()
  }
  $('#closeTalk').onclick=closeChat
  function neighborFrame(dt){
    const p=self()
    if(inside()){$('#calls').hidden=true;return}
    villagers.tick(dt,elapsed,{x:p.x,y:p.y,focus,car:transit.position(),w:testSky?.w||w,cal:testSky||cal,hour:testSky?.hour??g.time,mode})
    if(testSky||mode!=='play'||chatting||job||route.length||camStyle===2){
      $('#calls').hidden=true;return
    }
    $('#calls').hidden=false;const used=[]
    camera.updateMatrixWorld()
    for(const n of people){
      const b=marks.get(n)
      if(b.dataset.npc!==n.id){b.dataset.npc=n.id;b.textContent=n.name+' · 交谈'}
      if(n.riding||d2(n,g)>12||!n.group.visible){b.hidden=true;continue}
      const v=V(n.x,n.y,n.z+1.99).project(camera),x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2
      b.hidden=v.z<0||v.z>1||x<55||x>innerWidth-55||y<90||y>innerHeight-89||used.some(a=>Math.abs(a.x-x)<113&&Math.abs(a.y-y)<42)||used.length>2
      if(!b.hidden){used.push({x,y});b.style.left=x+'px';b.style.top=y+'px'}
    }
  }
  function talkCamera(dt){
    const n=chatting
    const yaw=Math.atan2(g.x-n.x,n.y-g.y)+.67,lens=innerWidth<630?3.65:2.84
    const aim=V(n.x*.88+g.x*.12,n.y*.88+g.y*.12,n.z+1.21)
    const eye=V(n.x+Math.sin(yaw)*lens,n.y-Math.cos(yaw)*lens,n.z+1.69)
    const a=1-Math.exp(-8*dt)
    at.lerp(aim,a);camera.position.lerp(eye,a);camera.lookAt(at);camera.fov+=(39-camera.fov)*a;camera.updateProjectionMatrix()
    pin.hidden=true
  }
