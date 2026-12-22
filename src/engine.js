  // One game minute per real second at normal speed. Simulation is local and
  // suspended while browsing a menu, preview, map or a background tab.
  let printedMinute='',printedWeather='',skyClock=g.time
  function advanceClock(seconds,skip=false){
    if(!skip&&(document.hidden||paused||mode==='map'||testSky||chatting||job))return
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
      setText('#clock',m);setText('#localHour',F.stamp(g.day)+'  '+m)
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
    distance=[home()?16.9:11.8,home()?5.45:5.1,1.55,9,18.8][v]
    az=v===0?facing()+(home()?-.225:.135):v===2?g.yaw+.166:v===3?-1.05:v===4?.22:facing()
    if(inside()){distance=v===0?9.22:v===2?1.61:3.68;az=v===2?g.yaw+.22:.045;pitch=v===0?.538:v===2?.094:.43;return}
    if(v===5){distance=locationId==='peak'?86:locationId==='gully'?72:54;az=g.yaw+Math.PI;pitch=locationId==='peak'?.43:locationId==='gully'?.27:.38;return}
    pitch=v===0?(home()?.244:.11):v===2?.021:v===3?.25:v===4?.66:.034
  }
  function lookUpSky(h,term,preview=false){
    const v=meadowSunDirection(h,term),sign=v[1]<-.075?-1:1
    camStyle=6;az=Math.atan2(-sign*v[0],-sign*v[2])
    pitch=-clamp(Math.asin(clamp(sign*v[1],-1,1))*.75+.037,.13,1.18)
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
    if(camStyle===6){
      const z=ground(g.x,g.y)+distance
      camera.position.set(g.x,z,-g.y)
      camera.lookAt(g.x-Math.sin(az)*Math.cos(pitch),z-Math.sin(pitch),-g.y-Math.cos(az)*Math.cos(pitch))
      camera.fov=68;camera.updateProjectionMatrix();pin.hidden=true
      wall.visible=true;get('SideWall').visible=true
      return
    }
    const ar=camera.aspect,extra=ar<.97?Math.min(1.65,Math.sqrt(1/ar)):1
    const zoom=distance*(camStyle===4?Math.max(1,1.54/ar):extra),whole=camStyle===0,s=site()
    if(inside()&&whole)aimAt.set(9000,.78,-9000.18)
    else if(camStyle===5){
      const x=g.x-18*Math.sin(az),y=g.y+18*Math.cos(az)
      aimAt.set(x,Math.max(ground(g.x,g.y),ground(x,y))+1.75,-y)
    }
    else if(camStyle===4)aimAt.set(1,homeBeds.z+.76,10.1-homeBeds.y)
    else if(whole)aimAt.set(home()?1.95:s.x,home()?1.59:s.z+1.94,home()?.04:-s.y)
    else aimAt.set(g.x,ground(g.x,g.y)+(camStyle===2?1.458:camStyle===3?1.53:1.52),-g.y)
    const f=instant?1:1-Math.exp(-8*dt)
    at.lerp(aimAt,f)
    offset.set(Math.sin(az)*Math.cos(pitch),Math.sin(pitch),Math.cos(az)*Math.cos(pitch)).multiplyScalar(zoom)
    dest.copy(at).add(offset)
    if(!inside()&&pitch<.075){
      const lift=Math.max(0,ground(dest.x,-dest.z)+1.13-dest.y)
      dest.y+=lift;at.y+=lift
    }
    let closeView=false
    // Keep the farmer visible in the passage, under the carport and in the small north yard.
    if(home()&&!whole&&camStyle!==4&&g.x>=-18&&g.y>-5.61&&g.y<11.65){
      const hits=(x,y)=>farm.blocks.some(([l,r,b,t])=>x>l-.08&&x<r+.08&&y>b-.08&&y<t+.08)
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
    camera.fov+=((closeView?76:inside()&&whole?50:camStyle===5?54:whole?56:camStyle===2?27:camStyle===3?60:inside()?48:61)-camera.fov)*f;camera.updateProjectionMatrix()
    wall.visible=!home()||whole||camStyle===4||!((g.y>-5.5&&camera.position.z>5.74)||(g.y<-6.1&&camera.position.z<6.1))
    get('SideWall').visible=!home()||whole||camera.position.x>=-10.1&&camera.position.x<=15.3
    updateCrops(g.fields,g.day,home()&&!whole&&camStyle!==4&&g.y>homeBeds.y-12.97&&camera.position.z>6.82-homeBeds.y&&camera.position.x>1.68&&camera.position.x<15)
    if(mode!=='play')return
    const t=nextTask()
    camera.updateMatrixWorld()
    const pos=V(t.px,t.py,(t.elevation??(g.area==='wild'?ground(t.x,t.y):s.z))+t.h+.11*Math.sin(elapsed*2.46)).project(camera)
    const x=innerWidth*(pos.x*.5+.5),y=innerHeight*(.5-pos.y*.5)
    pin.hidden=(t.id==='ride'&&d2(t,g)>22)||t.id==='scenery'||!!testSky||!!job||!!autoDest||camStyle>1||pos.z>1||pos.z<0||x<59||x>innerWidth-55||y<98||y>innerHeight-53||(innerWidth>700?x<360&&y>innerHeight-210:x<305&&y<249)
    if(!pin.hidden){pin.style.left=x+'px';pin.style.top=y+'px'}
  }
  const carport=get('HouseCarport')
  function atmosphere(dt){
    if(!inside()&&(forceFrame||elapsed-lastHud>.23)){
      lastHud=elapsed;const s=self()
      const state=testSky||{...cal,w:F.current(),snow:g.snow,moisture:g.soil,pond:g.pond,hour:skyClock,cleared:g.cleared===g.day,yardClear:g.yardClear}
      sun.target.position.set(s.x,s.z,-s.y)
      skyFX.update({...state,rumble:()=>sounds.call("thunder"),high:camStyle===5||camStyle===6,range:mode==='map'?camera.position.distanceTo(controls.target):null,mode,x:s.x,y:s.y})
    }
    if(!inside())skyFX.tick(dt,elapsed)
    // Lift the canopy only while looking down on the parked vehicle from above it.
    if(carport)carport.visible=!(mode==='ride'&&camera.position.y>2.25&&Math.abs(transit.position().x+6.87)<3.3&&Math.abs(transit.position().y+1.6)<3.36)
    lifeFrame(dt)
    if(flash>0){flash=Math.max(0,flash-dt*.93);surface.style.opacity=1-flash}
    if(elapsed>toastUntil)$('#tip').hidden=true
  }
  renderer.shadowMap.autoUpdate=false
  function frame(now){
    const real=last?clamp((now-last)/1000,0,1.5):0,dt=clamp(real,.001,.29);last=now
    if(!paused&&!document.hidden){
      advanceClock(real)
      elapsed+=dt;frameNo++
      if(mode==='map')mapPins()
      else if(mode==='ride')drive(dt)
      else if(chatting){locomote(dt);talkCamera(dt)}
      else {locomote(dt);if(mode==='play')camFollow(dt)}
      const skyView=camStyle===6&&mode==='play'&&!testSky&&!chatting
      if(skyView!==body.hasAttribute('data-skyview'))body.toggleAttribute('data-skyview',skyView)
      clockHUD(dt);neighborFrame(dt);compass();atmosphere(dt)
      renderer.shadowMap.needsUpdate=forceFrame||mode==='ride'||(mode==='play'&&(frameNo%5===0||job!=null||moveSpeed>.03))
      renderer.render(scene,camera);forceFrame=false
    }
    requestAnimationFrame(frame)
  }
  detectArea();setCam(home()&&(g.y<-4||g.y>0||g.x<-4.8||g.x>6)?1:0)
  root.rotation.y=g.yaw
  clockHUD(.016);save();locomote(.016);camFollow(.016,true);neighborFrame(.016);atmosphere(.016)
  renderer.shadowMap.needsUpdate=true
  renderer.render(scene,camera)
  meter.value=100;notice.hidden=true
  requestAnimationFrame(frame)
}
main().catch(err=>{console.error(err);notice.querySelector('span').textContent='加载失败，请检查网络后刷新，或用最新版 Edge / Chrome 开启硬件加速后重试';notice.querySelector('meter').hidden=true})
