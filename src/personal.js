  // Personal actions are in-place poses. They never consume time, inventory or a farm turn.
  const personBar=$('#personBar')
  const poseLabels={style:'换装',groundSit:'坐地上',squat:'蹲下',lie:'躺下',pee:'小便',wc:'大便'}
  const qualityLabels={auto:'自动',smooth:'流畅',detail:'精细'}
  const comfortLabels={ask:'提醒我',off:'关闭',auto:'空闲时自动'}
  let stillFor=0,need='',noticeSince=0
  const nowFarm=()=>g.day*24+g.time
  function nextNeed(later=false){
    g.comfortAt=nowFarm()+(later?.62:2.5+Math.random()*3.5)
    need='';noticeSince=-1
  }
  g.comfort??='ask'
  if(!Number.isFinite(g.comfortAt))nextNeed()
  function personalMenu(){
    const line=(option,obj)=>'<div class="loftRow">'+Object.entries(obj).map(([k,v])=>actionButton(option+'-'+k,v,g[option]===k?'primary':'')).join('')+'</div>'
    showDepot('人物与动作','随身设置','<div class="loftRow">'+Object.keys(poseLabels).map(id=>actionButton('do-'+id,poseLabels[id],id==='style'?'primary':'')).join('')+'</div><p>随时随地按 I 换装、X 坐地、Z 蹲下、L 躺下。移动或按 E 起身。</p><h3>随机如厕</h3>'+line('comfort',comfortLabels)+'<p>只在步行停下后触发。原地完成，地上留下的痕迹可以冲洗或铲净。</p><h3>画面质量</h3>'+line('quality',qualityLabels)+'<p>自动模式根据运行速度调整阴影和远景细节。想优先保证操作顺畅，可以选流畅。</p>')
  }
  function wardrobeView(step=0){
    const list=wardrobe.outfits
    let index=Math.max(0,list.findIndex(x=>x.id===wardrobe.current))
    if(step){
      index=(index+step+list.length)%list.length
      wardrobe.select(list[index].id)
      if(inside())root.traverse(c=>c.layers.enable(3))
      forceFrame=true;save()
    }
    const style=list[index]
    setText('#outfitName',style.label)
    setText('#outfitDetail',style.desc)
    setText('#outfitNumber',String(index+1).padStart(2,'0')+'  /  '+String(list.length).padStart(2,'0'))
    setText('#faceZoom',job.close?'看全身':'看面部')
  }
  function restingYaw(yaw){
    // Find a flat direction on the same spot, including the head and toes.
    // A single high porch step must not tilt both legs into the courtyard.
    const h=ground(g.x,g.y)
    let best=yaw,score=Infinity
    for(const turn of [0,-1,1,-2,2,-3,3,4]){
      const a=yaw+turn*Math.PI/4,ux=Math.sin(a),uy=-Math.cos(a)
      const rise=t=>ground(g.x+ux*t,g.y+uy*t)-h
      const grade=(rise(.42)-rise(-.42))/.84
      let cost=.018*Math.abs(turn)+.23*Math.abs(grade)
      for(const t of [-.86,-.55,.61,.96]){
        cost+=Math.abs(rise(t)-grade*t)
        if(!ok(g.x+ux*t,g.y+uy*t))cost+=1.3
      }
      if(cost<score){best=a;score=cost}
    }
    return best
  }
  function clearViewAngle(a,len){
    for(const turn of [0,1,-1,2,-2,3,-3,4]){
      const b=a+turn*Math.PI/4
      if([.37,.7,.97].every(t=>ok(g.x+len*t*Math.sin(b),g.y-len*t*Math.cos(b))))return b
    }
    return a
  }
  // Sweep the footprint of the pose about the current feet. The head and
  // heels can extend farther than the standing capsule. Never move the actor.
  function floorHeading(id,yaw){
    if(id==='style')return yaw
    const bounds=id==='lie'?[-.98,1.12,.261]:id==='groundSit'?[-.45,.82,.25]:id==='pee'?[-.28,.73,.21]:[-.48,.55,.243]
    for(const d of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8]){
      const a=yaw+Math.PI*d/8,dx=Math.sin(a),dy=-Math.cos(a)
      let valid=true
      for(let j=0;j<=12;j++){
        const len=bounds[0]+(bounds[1]-bounds[0])*j/12
        if(!indoor.free(g.x+dx*len,g.y+dy*len,bounds[2])){valid=false;break}
      }
      if(valid)return a
    }
    return null
  }
  function takePose(id){
    if(!poseLabels[id]||job||mode!=='play'||trip||outing||testSky||chatting)return
    if(panel.open)closePanel()
    if(depot.open)closeDepot()
    if(paused)return
    const allowed=inside()?floorHeading(id,g.yaw):g.yaw
    if(allowed==null&&id!=='pee'&&id!=='wc')return toast('身边有家具，到旁边空地更方便',1.6)
    stopRows();release();cancel();clearFrame(false)
    const privacy=id==='pee'||id==='wc',style=id==='style'
    const view={camStyle,pitch,distance,az,yaw:g.yaw}
    job={type:'personal',id,label:poseLabels[id],view,clock:0,privacy,close:false}
    actionT=0;moveSpeed=0;stillFor=0
    const old=az
    setCam(1)
    az=old
    if(inside())g.yaw=allowed??g.yaw
    else if(id==='lie'||id==='groundSit')g.yaw=restingYaw(g.yaw)
    if(style){az=clearViewAngle(az,2.05);g.yaw=az;distance=2.05;pitch=.062;wardrobeView()}
    else if(privacy){
      distance=id==='wc'?2.55:2.93;pitch=id==='wc'?.41:.34
      const base=g.yaw+(id==='pee'?1.71:1.235)
      az=inside()?base:clearViewAngle(base,2.34)
    }
    else {distance=id==='lie'?2.95:3.13;pitch=id==='lie'?.71:.34;az=clearViewAngle(g.yaw+1.09,distance*Math.cos(pitch))}
    const dx=.46*Math.sin(g.yaw),dy=-.46*Math.cos(g.yaw)
    const tilt=(x,y)=>clamp(Math.atan2(ground(g.x+x,g.y+y)-ground(g.x-x,g.y-y),.92),-.59,.59)
    job.incline=-tilt(dx,dy);job.bank=-tilt(-dy,dx)
    root.rotation.y=g.yaw
    noticeSince=-1
    body.dataset.personal=id
    personBar.hidden=false
    setText('#poseState',privacy?(id==='pee'?'原地小便':'原地蹲下'):id==='lie'?'躺下休息':id==='groundSit'?'坐地歇脚':'蹲下歇脚')
    setText('#poseEnd',style?'穿好了':privacy?'取消':'起身')
    forceFrame=true;sync();camFollow(1,true)
  }
  function leavePose(fast=false){
    if(job?.type!=='personal')return
    if(!fast&&job.id!=='style'&&actionT>.04){job.rising=true;return}
    const {view,privacy}=job
    if(privacy){if(job.mark)toast(job.id==='pee'?'留下了水迹，靠近可冲洗':'记得把地面铲干净',1.85);nextNeed(!job.mark)}
    job=null;actionT=0;personBar.hidden=true;delete body.dataset.personal
    ;({camStyle,pitch,distance,az}=view)
    if(view.camStyle===7)setCam(1)
    g.yaw=view.yaw;root.rotation.y=g.yaw;forceFrame=true;sync();save()
  }
  function animatePose(dt){
    job.clock+=dt
    if(job.id!=='style'&&(Math.hypot(stickX,stickZ)>.14||key('w','arrowup')||key('a','arrowleft')||key('d','arrowright')||key('s','arrowdown')))job.rising=true
    const wc=job.id==='wc'
    if(job.privacy&&!job.rising){
      if(!job.mark&&job.clock>=(wc?2.22:1.19)){
        job.mark=leaveTrace(job.id)
        setText('#poseState',wc?'再蹲一会儿…':'舒坦了…')
        setText('#poseEnd','收尾')
      }
      if(job.clock>=(wc?4.46:3.24))job.rising=true
    }
    const lower=job.privacy?(wc?1.27:.98):job.id==='lie'?1.43:.71
    const getUp=job.privacy?(wc?1.18:.89):job.id==='lie'?1.4:.68
    actionT=clamp(actionT+(job.rising?-dt/getUp:dt/lower),0,1)
    if(job.rising&&!actionT)leavePose(true)
  }
  function poseCamera(){
    if(job.id==='style')return job.close?1.542:.895
    if(job.id==='lie')return .96-.73*actionT
    if(job.id==='groundSit')return .96-.5*actionT
    return job.id==='squat'||job.id==='wc'?.96-.405*actionT:job.id==='pee'?.86:.95
  }
  function comfortTick(dt){
    const idle=g.comfort!=='off'&&!job&&mode==='play'&&!testSky&&!outing&&!rowSession&&!chatting&&!route.length&&!autoDest&&!trip&&!drag&&moveSpeed<.04&&!body.classList.contains('clearFrame')&&camStyle<4
    stillFor=idle?stillFor+dt:0
    if(!idle||nowFarm()<g.comfortAt){noticeSince=-1;return}
    if(stillFor<3.2)return
    need||=Math.random()<.73?'pee':'wc'
    if(g.comfort==='auto')return takePose(need)
    if(noticeSince<0)noticeSince=elapsed
    else if(elapsed-noticeSince>12)nextNeed(true)
  }
  $('#poseEnd').onclick=()=>leavePose()
  $('#prevStyle').onclick=()=>wardrobeView(-1)
  $('#nextStyle').onclick=()=>wardrobeView(1)
  $('#faceZoom').onclick=()=>{
    job.close=!job.close;pitch=job.close?.018:.062;distance=job.close?.61:2.05
    wardrobeView();camFollow(1,true)
  }
  function poseKey(k){
    if(['escape','i','z','l','x','e'].includes(k))return leavePose()
    if(job.id==='style'){
      if(k==='arrowleft'||k==='a')wardrobeView(-1)
      if(k==='arrowright'||k==='d')wardrobeView(1)
      if(k===' ')$('#faceZoom').click()
    }
  }

