  // One game minute per real second at normal speed. Simulation is local and
  // suspended while browsing a menu, preview, map or a background tab.
  let printedMinute='',printedWeather='',skyClock=g.time
  function advanceClock(seconds,skip=false){
    if(!skip&&(document.hidden ||paused||mode==='map'||testSky||chatting||job&&!job.seat&&!(job.type==='personal'&&!job.privacy&&job.id!=='style')&&catEnd!=='sleeping'))return
    const old=g.time,day=g.day
    const end=old+seconds*(skip?1:g.rate)/60
    if(end>=24){
      F.advance(Math.floor(end/24))
      g.time=end%24
      refresh();save()
      toast(F.stamp(g.day)+' · '+termName()+' · '+F.current().type)
    }else g.time=end
    if(day===g.day&&Math.floor(old*6)!==Math.floor(g.time*6)&&mode==='play')refresh()
    if(trip)trip.factor=F.road()
  }
  function clockHUD(dt){
    const m=hour(),stamp=g.day+'-'+m
    if(printedMinute!==stamp){
      printedMinute=stamp
      setText('#localHour',F.stamp(g.day)+'  '+m)
    }
    const skyStamp=[g.day,F.current().type,Math.floor(g.time*12),testSky?.w?.type].join('/')
    if(skyStamp!==printedWeather){printedWeather=skyStamp;paintWeather()}
    // Regular motion follows solar time. Large time skips ease through twilight.
    const gap=(g.time-skyClock+36)%24-12
    skyClock=Math.abs(gap)<.055?g.time:(skyClock+Math.sign(gap)*Math.min(Math.abs(gap),Math.max(.08,Math.abs(gap)*1.9)*dt)+24)%24
  }
  document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){release();save()}})
  const aimAt=new vec(),dest=new vec(),at=new vec(),offset=new vec()
  const facing=()=>g.area==='market'?Math.PI:0
  function setCam(v){
    if(v===0&&g.area==="wild")v=1
    camStyle=v
    distance=[home()?16.9:11.8,home()?3.02:3.16,1.55,9,18.8][v]
    az=v===0?facing()+(home()?-.225:.135):v===2?g.yaw+.166:v===3?-1.05:v===4?.22:facing()
    if(inside()){distance=v===0?(indoor.key==='main'?9.22:5.96):v===2?1.61:3.68;az=v===2?g.yaw+.22:.045;pitch=v===0?.538:v===2?.094:.43;return}
    if(v===5){distance=locationId==='peak'?86:locationId==='gully'?72:54;az=g.yaw+Math.PI;pitch=locationId==='peak'?.43:locationId==='gully'?.27:.38;return}
    pitch=v===0?(home()?.244:.11):v===2?.021:v===3?.25:v===4?.66:.157
  }
  function lookUpSky(h,term,preview=false){
    const daySun=meadowSunDirection(h,term),moon=valleyLunar(g.day,h,term,testSky?.moonPhase)
    if(!preview&&F.current().bow){
      camStyle=6;distance=13;az=Math.atan2(daySun[0],daySun[2]);pitch=-.242
      forceFrame=true;camFollow(1,true);return
    }
    const v=daySun[1]<-.035&&moon.dir[1]>.08&&moon.illum>.02?moon.dir:daySun,sign=v[1]<-.075?-1:1
    camStyle=6;az=Math.atan2(-sign*v[0],-sign*v[2])
    pitch=-clamp(Math.asin(clamp(sign*v[1],-1,1))*(v===moon.dir?1:.77)+.026,.105,1.47)
    distance=preview?14:5.8
    forceFrame=true;camFollow(1,true)
  }
  function realSky(){
    if(job||testSky||mode!=='play'||chatting)return
    if(inside())return toast('先按 H 出门看天空')
    if(camStyle===6){setCam(home()?0:1);camFollow(1,true);return}
    release();cancel();lookUpSky(g.time,cal.term);toast('拖动环顾 · 滚轮升降 · G 返回',2.6)
  }
  $('#skyBack').onclick=realSky
  function camFollow(dt,instant=false){
    if(doorCamera(dt,instant)){
      eyeArea=inside()?'room'+g.roomKey:'land';eyeJob='';eyeHeight=camera.position.y
      return
    }
    if(firstPersonOn()&&mode==='play'){walkEyes(dt,instant);return}
    if(camStyle===7){
      if(job){setCam(1);az=g.yaw-Math.PI;pitch=.25;distance=3.7;return camFollow(dt,true)}
      const eye=observeCrop()?.crop==='corn'?1.76:1.2
      const z=ground(g.x,g.y)+eye
      camera.position.set(g.x,z,-g.y)
      camera.lookAt(g.x-Math.sin(az)*Math.cos(pitch),z-Math.sin(pitch),-g.y-Math.cos(az)*Math.cos(pitch))
      camera.fov=62;camera.near=.06;camera.updateProjectionMatrix();pin.hidden=true;return
    }

    if(camStyle===6){
      const z=ground(g.x,g.y)+distance
      camera.position.set(g.x,z,-g.y)
      camera.lookAt(g.x-Math.sin(az)*Math.cos(pitch),z-Math.sin(pitch),-g.y-Math.cos(az)*Math.cos(pitch))
      camera.fov=68;camera.updateProjectionMatrix();pin.hidden=true
      wall.visible=true;get('SideWall').visible=true
      return
    }
    if(camStyle===0&&mode==='play'&&home()&&!job&&!rowSession&&(g.y< -5.3||g.y>4.95||g.x< -5.4||g.x>7.4))setCam(1)
    const ar=camera.aspect,extra=ar<.97?Math.min(1.65,Math.sqrt(1/ar)):1
    const zoom=distance*(camStyle===4?Math.max(1,1.54/ar):extra),whole=camStyle===0,s=site()
    if(rowSession&&mode==='play'){
      const n=rowAim||g,span=rowAim?.crop==='corn'?.61:.46
      aimAt.set(g.x*.44+n.x*.56,ground(n.x,n.y)+span,-(g.y*.44+n.y*.56))
    }
    else if(job?.type==='personal')aimAt.set(g.x,ground(g.x,g.y)+poseCamera(),-g.y)
    else if(inside()&&whole)aimAt.set(9000,.78,-9000.18)
    else if(inside()&&job){
      const sceneFocus=roomView(job.id)
      if(catPlaying()){
        const k=THREE.MathUtils.smoothstep(actionT,.255,.646)*(1-THREE.MathUtils.smoothstep(actionT,.687,.925))
        if(indoor.bed){
          const b=indoor.bed,r=.688+.876*k
          aimAt.set(9000+b.x-r*Math.sin(b.yaw),b.h+.37-.123*k,-9000-b.y-r*Math.cos(b.yaw))
        }else aimAt.set(8997.285+.106*k,1.045-.123*k,-9000.49-.915*k)
      }
      else if(sceneFocus){const [x,y,z]=sceneFocus;aimAt.set(9000+x,z,-9000-y)}
      else aimAt.set(g.x,1.1,-g.y)
    }
    else if(camStyle===5){
      const x=g.x-18*Math.sin(az),y=g.y+18*Math.cos(az)
      aimAt.set(x,Math.max(ground(g.x,g.y),ground(x,y))+1.75,-y)
    }
    else if(camStyle===4)aimAt.set(1,homeBeds.z+.76,10.1-homeBeds.y)
    else if(whole)aimAt.set(home()?1.95:s.x,home()?1.59:s.z+1.94,home()?.04:-s.y)
    else aimAt.set(g.x,ground(g.x,g.y)+jumpViewLift()+(camStyle===2?1.458:camStyle===3?1.53:1.52),-g.y)
    // Aim past the right shoulder so a standing player never covers a gate or
    // the next row. Keep the old centre for close work, photo mode and interiors.
    const shoulder=camStyle===1&&!inside()&&!job&&!rowSession&&!chatting&&!testSky&&mode==='play'&&jumpMove?.kind!=='tree'
    if(shoulder){
      const side=.47*clamp((zoom-1.38)/1.3,0,1)*clamp(2-Math.abs(pitch)*2,0,1)
      const x=Math.cos(az)*side,y=Math.sin(az)*side
      if(!home()||!farm.blocks.some(([l,r,b,t])=>g.x+x>l-.14&&g.x+x<r+.14&&g.y+y>b-.14&&g.y+y<t+.14)){
        aimAt.x+=x;aimAt.z-=y
      }
      aimAt.y-=.156
    }
    const f=instant?1:1-Math.exp(-(shoulder?15:8)*dt)
    at.lerp(aimAt,f)
    // Lift the ordinary follow view above the tops at close range. Keep the crop
    // visible even when the camera crosses the southern edge of the home bed.
    const inCorn=camStyle===1&&!job&&!rowSession&&!inside()&&homeBeds.contains(g.x,g.y,2.1)&&g.x>-.45&&g.fields.corn?.progress>.36
    const elevation=inCorn?Math.max(pitch,.52):pitch
    offset.set(Math.sin(az)*Math.cos(elevation),Math.sin(elevation),Math.cos(az)*Math.cos(elevation)).multiplyScalar(zoom)
    dest.copy(at).add(offset)
    if(!inside()&&pitch<.075&&job?.type!=='personal'){
      const lift=Math.max(0,ground(dest.x,-dest.z)+1.13-dest.y)
      dest.y+=lift;at.y+=lift
    }
    let closeView=false
    // Keep the farmer visible in the passage, under the carport and in the small north yard.
    if(home()&&job?.type!=='personal'&&!whole&&camStyle!==4&&g.x>=-18&&g.y>-5.61&&g.y<11.65){
      const hits=(x,y)=>farm.blocks.some(([l,r,b,t],i)=>(i>=9||!jumpBusy())&&x>l-.08&&x<r+.08&&y>b-.08&&y<t+.08)
      const roof=(x,y)=>x> -9.64&&x< -4.1&&y>-4.31&&y<1.1||x>5.92&&x<8.05&&y>-.44&&y<2.95
      for(let i=1;i<=48;i++){
        const t=i/48,x=at.x+(dest.x-at.x)*t,y=-(at.z+(dest.z-at.z)*t)
        if(hits(x,y)||roof(x,y)&&at.y+(dest.y-at.y)*t>2.27){
          const fraction=Math.max(.026,(i-1.6)/48)
          closeView=dest.distanceTo(at)*fraction<1.46
          dest.lerpVectors(at,dest,closeView?.028:fraction)
          break
        }
      }
    }
    dest.y=Math.max(dest.y,ground(dest.x,-dest.z)+.47)
    camera.position.lerp(dest,closeView?1:f);camera.lookAt(at)
    camera.near=closeView?.53:.065
    camera.fov+=((closeView?76:job?.id==='style'?(job.close?47:55):inside()&&whole?50:camStyle===5?54:whole?56:camStyle===2?27:camStyle===3?60:inside()?48:shoulder?62+3*boostTime:61)-camera.fov)*f;camera.updateProjectionMatrix()
    wall.visible=jumpBusy()||!home()||whole||camStyle===4||!((g.y>-5.5&&camera.position.z>5.74)||(g.y<-6.1&&camera.position.z<6.1))
    get('SideWall').visible=jumpBusy()||!home()||whole||camera.position.x>=-10.1&&camera.position.x<=15.3
    updateCrops(g.fields,g.day,false)
    if(mode!=='play')return
    const t=nextTask()
    camera.updateMatrixWorld()
    const pos=V(t.px,t.py,(t.elevation??(g.area==='wild'?ground(t.x,t.y):s.z))+t.h+.11*Math.sin(elapsed*2.46)).project(camera)
    const x=innerWidth*(pos.x*.5+.5),y=innerHeight*(.5-pos.y*.5)
    pin.hidden=!!rowSession||(t.id==='ride'&&d2(t,g)>22)||t.id==='scenery'||!!testSky||!!job||!!autoDest||camStyle>1||pos.z>1||pos.z<0||x<59||x>innerWidth-55||y<98||y>innerHeight-53||(innerWidth>700?x<360&&y>innerHeight-210:x<305&&y<249)
    if(!pin.hidden){pin.style.left=x+'px';pin.style.top=y+'px'}
  }
  const carport=get('HouseCarport')
  function atmosphere(dt){
    if(!inside()&&(forceFrame||elapsed-lastHud>.23)){
      lastHud=elapsed;const s=self()
      const state=testSky||{...cal,w:F.current(),snow:g.snow,moisture:g.soil,pond:g.pond,hour:skyClock,cleared:g.cleared===g.day,yardClear:g.yardClear}
      sun.target.position.set(s.x,s.z,-s.y)
      skyFX.update({...state,day:g.day,rumble:()=>sounds.call("thunder"),high:!!outing||camStyle===5||camStyle===6,range:mode==='map'?camera.position.distanceTo(controls.target):null,mode,x:s.x,y:s.y})
      if(Math.abs(s.x)<420&&Math.abs(s.y)<420)skyFX.crowns.redraw(skyFX.beam,g.forage?.sites)
    }
    if(!inside())skyFX.tick(dt,elapsed)
    // Lift the canopy only while looking down on the parked vehicle from above it.
    if(carport)carport.visible=!(mode==='ride'&&camera.position.y>2.25&&Math.abs(transit.position().x+6.87)<3.3&&Math.abs(transit.position().y+1.6)<3.36)
    skyFX.economy.value=renderTier===2?1:0
    edgeDetail(camera,renderTier,g.snow)
    refreshVerge(camera,renderTier)
    lifeFrame(dt)
    if(flash>0){flash=Math.max(0,flash-dt*.93);surface.style.opacity=1-flash}
    if(elapsed>toastUntil)$('#tip').hidden=true
  }
  renderer.shadowMap.autoUpdate=false
  let shadowTime=-1
  function frame(now){
    const real=last?clamp((now-last)/1000,0,1.5):0,dt=clamp(real,.001,.29);last=now
    if(harvest.active){if(!document.hidden)harvest.tick(dt,renderer);requestAnimationFrame(frame);return}
    if(!paused&&!document.hidden){
      if(rowSession&&mode!=='play')stopRows(false)
      advanceClock(real);syncPlots()
      elapsed+=dt;frameNo++;checkPerformance(real)
      if(mode==='map')mapPins()
      else if(outing)travelOuting(dt)
      else if(mode==='ride')drive(dt)
      else if(chatting){locomote(dt);talkCamera(dt)}
      else {locomote(dt);if(mode==='play')camFollow(dt)}
      $('#fieldBack').hidden=camStyle!==7||mode!=='play'||!!chatting
      const skyView=camStyle===6&&mode==='play'&&!testSky&&!chatting
      if(skyView!==body.hasAttribute('data-skyview'))body.toggleAttribute('data-skyview',skyView)
      clockHUD(dt);neighborFrame(dt);compass();atmosphere(dt);updateExtras(dt);forageTick(dt);contextFrame(dt);eyeHUD()
      const activeMotion=jumpBusy()||!!root.userData.idleGesture||mode==='ride'||!!outing||!!job||moveSpeed>.03||!!rowDrag
      const shadowGap=activeMotion?[.034,.081,.13][renderTier]:[.14,.235,.37][renderTier]
      renderer.shadowMap.needsUpdate=forceFrame||mode!=='map'&&elapsed-shadowTime>=shadowGap&&(!renderTier||frameNo%2===0)
      if(renderer.shadowMap.needsUpdate)shadowTime=elapsed
      const firstPerson=(camStyle===7||camStyle===6&&distance<2.05)&&mode==='play'&&!chatting,shown=root.visible
      if(firstPerson)root.visible=false
      const fp=firstPersonOn(),headVisible=eyeHead.visible
      if(fp){
        if(!job&&mode==='play'||doorBusy()||job?.id==='nap'||job?.id==='lie')root.visible=false
        else eyeHead.visible=false
      }
      renderValley();root.visible=shown;eyeHead.visible=headVisible;forceFrame=false
    }
    requestAnimationFrame(frame)
  }
  await loadingStep(96,'正在准备光照和阴影')
  detectArea();setCam(home()&&(g.y<-4||g.y>0||g.x<-4.8||g.x>6)?1:0)
  root.rotation.y=g.yaw;restoreSleep();restoreSeat()
  clockHUD(.016);save();locomote(.016);camFollow(.016,true);neighborFrame(.016);atmosphere(.016)
  await loadingStep(98,'正在绘制第一帧，首次启动可能需要几十秒')
  renderer.shadowMap.needsUpdate=true
  const initialShown=root.visible
  if(firstPersonOn())root.visible=false
  renderer.render(scene,camera);root.visible=initialShown;eyeHUD()
  if(!renderer.getContext().isContextLost()){meter.value=100;notice.hidden=true}
  if(safeStart)toast('兼容模式 · 本次不读写存档',5)
  requestAnimationFrame(frame)
}
main().catch(reportStartFailure)
