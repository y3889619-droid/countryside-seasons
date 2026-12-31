  // The fast-travel menu owns no save state. Commit a trip through the normal
  // vehicle, passenger, onFoot and save paths, even when opened from the map.
  ;(()=>{
    const launch=document.createElement('button')
    launch.id='express';launch.type='button';launch.className='frame'
    launch.title='一键传送 J';launch.setAttribute('aria-label','一键传送')
    launch.setAttribute('aria-haspopup','dialog');launch.setAttribute('aria-controls','expressPanel')
    launch.setAttribute('aria-expanded','false')
    launch.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 10c0 4.3-6 9.5-6 9.5S5 14.3 5 10a6 6 0 1 1 12 0Z"/><circle cx="11" cy="10" r="2"/><path d="M5 19c-4 .8-3 3 6 3s10-2.2 6-3M18 3h4m-2-2v4"/></svg><span><b>一键</b>传送</span>'
    $('#map').before(launch)
    const menu=document.createElement('dialog')
    menu.id='expressPanel';menu.setAttribute('aria-labelledby','expressTitle')
    menu.innerHTML='<div class="exTop"><strong id="expressTitle">一键传送</strong><kbd>J</kbd><label><input type="checkbox" id="expressCar" checked>人车同行</label><button type="button" aria-label="关闭传送菜单" id="expressClose">×</button></div>'+
      '<div class="exBody"></div><div class="exNote" role="status"></div>'
    $('#overlay').append(menu)
    const carChoice=$('#expressCar'),content=menu.querySelector('.exBody'),note=menu.querySelector('.exNote')
    const targets=new Map()
    function renderDestinations(){
      content.replaceChildren();targets.clear()
      const origin=inside()?farm:self()
      for(const [heading,items] of [['农院与服务点',places],['看庄稼',spots.filter(s=>s.crop)],['村庄',spots.filter(s=>s.village)],['路边棚圈',spots.filter(s=>s.pen)],['地标',spots.filter(s=>!s.crop&&!s.village&&!s.pen)]]){
        if(!items.length)continue
        const title=document.createElement('h3'),grid=document.createElement('div')
        title.textContent=heading;grid.className='exGrid'
        for(const dest of items){
          const b=document.createElement('button'),name=document.createElement('span'),small=document.createElement('small')
          b.type='button';b.dataset.express=dest.id;b.title=dest.name
          name.textContent=dest.crop?dest.label:dest.name
          const d=d2(origin,dest)
          small.textContent=dest.crop?fieldEdges.stage(dest.crop,cal).stage:d<3?'当前位置':meters(d)
          b.append(name,small);grid.append(b);targets.set(dest.id,dest)
        }
        content.append(title,grid)
      }
      note.textContent=carChoice.checked?'点选即到，车辆停在附近的空地。':'点选即到，车辆留在原地。'
    }
    function close(){
      if(!menu.open)return
      menu.close();launch.setAttribute('aria-expanded','false')
      paused=false;last=0
      launch.blur()
    }
    function open(){
      if(menu.open)return close()
      if(body.classList.contains('handWork')||outing||paused||chatting||testSky&&mode!=='map')return
      if(job)return toast('忙完手里的活再出发吧')
      if(mode==='map')showMapSky(false)
      release();drag=null;paused=true
      renderDestinations()
      launch.setAttribute('aria-expanded','true')
      menu.showModal();content.scrollTop=0
      content.querySelector('button')?.focus({preventScroll:true})
    }
    // Keep the car and its two ends clear of walls, gardens, trees and water.
    // Prefer the local road tangent. A dry, driveable patch is the fallback.
    parkNear=parking
    function parking(p){
      const safe=(x,y,yaw)=>{
        if(x>-22.8&&x<42&&y< -46.4&&y> -83.5)return false
        const heading=p.az||0,along=(x-p.x)*Math.sin(heading)-(y-p.y)*Math.cos(heading)
        const across=(x-p.x)*Math.cos(heading)+(y-p.y)*Math.sin(heading)
        if(along>0&&along<14&&Math.abs(across)<2.85)return false
        if(transit.fleet.blocked(x,y,1.1,true)||!land.canDrive(x,y,yaw))return false
        const dx=Math.sin(yaw),dy=-Math.cos(yaw)
        for(const d of [0,1.08,-1.08,2.2,-2.2]){
          const u=x+d*dx,v=y+d*dy
          if(valley.water(u,v)!=null||!settlements.free(u,v,.83)||!gardens.free(u,v,.83)||blossoms.free?.(u,v,.83)===false)return false
          if(people.some(n=>!n.riding&&Math.hypot(n.x-u,n.y-v)<1.35))return false
        }
        return true
      }
      const road=valley.lane(p.x,p.y)?.road
      if(road){
        const {a,b,dx,dy,l}=road,t=clamp(((p.x-a)*dx+(p.y-b)*dy)/l,0,1),yaw=Math.atan2(dx,-dy)
        for(const offset of [5.7,-5.7,8.4,-8.4,12,-12]){
          const k=t+offset/Math.sqrt(l),x=a+dx*k,y=b+dy*k
          if(Math.hypot(x-p.x,y-p.y)>23||(valley.lane(x,y)?.edge??9)>-.5)continue
          if(safe(x,y,yaw))return {x,y,yaw}
        }
      }
      for(const r of [5.7,8,11,17,26,38])for(let i=0;i<20;i++){
        const a=(p.az||0)+Math.PI*(.5+i*.1)
        const x=p.x+r*Math.sin(a),y=p.y-r*Math.cos(a)
        const lane=valley.lane(x,y)?.road
        const yaw=lane?Math.atan2(lane.dx,-lane.dy):a+Math.PI
        if(safe(x,y,yaw))return {x,y,yaw}
      }
      return null
    }
    function travel(dest){
      if(!dest||!menu.open)return
      const service=dest.id==='ham0'?farm:lookup(dest.id)
      const point=service===farm?{x:.05,y:-1.69}:service?{x:service.entry[0],y:service.entry[1]}:dest
      const together=carChoice.checked
      const spot=together&&!service?parking(dest):null
      // Avoid placing the walker inside a parked vehicle or on a blocked tile.
      const canLand=(x,y)=>{
        if(!together||!service&&!spot)return ok(x,y)
        return land.free(x,y)&&settlements.free(x,y,.22)&&gardens.free(x,y,.23)&&blossoms.free?.(x,y,.23)!==false&&
          (!spot||Math.hypot(x-spot.x,y-spot.y)>2.22)
      }
      close()
      if(mode==='map')toggle()
      if(inside())switchRoom(false)
      let landing=point
      if(!canLand(point.x,point.y)){
        landing=null
        for(let r=.55;r<10&&!landing;r+=.5)for(let i=0;i<18;i++){
          const a=i*Math.PI/9,x=point.x+r*Math.cos(a),y=point.y+r*Math.sin(a)
          if(canLand(x,y)){landing={x,y};break}
        }
      }
      if(!landing)return toast('附近没有安全落脚处，请换个地点')
      release();cancel();navGoal=null
      if(trip){transit.leave();stopped=false;rideLook=ridePitch=0;delete body.dataset.manual}
      if(together&&service){transit.park(service.id);g.dock=service.id}
      else if(spot){transit.setPark(spot.x,spot.y,spot.yaw);g.dock=''}
      const yaw=service?(service===farm ? .26 : service.id==='market'?0:Math.PI):(dest.az??0)+Math.PI
      onFoot(landing,yaw,!!service)
      if(!service){
        az=dest.az??0
        pitch=dest.crop?.26:dest.village ? .104 : dest.pen==='west'?.148:dest.pen ? .095 : .075
        distance=dest.crop?4.6:dest.village?9.5:dest.pen==='west'?3.86:dest.pen?5.7:({floor:5.35,terrace:9.4,pasture:5.3,bridge:8,river:6})[dest.id]||7
        if(dest.id==='peak'||dest.id==='gully')setCam(5)
        camFollow(1,true)
      }
      const parked=together&&(service||spot)
      toast('已到达 · '+dest.name+(parked?'　车距 '+meters(d2(g,transit.position())):together?'　附近无安全车位，车留在原地':'　车留在原地'),2.6)
    }
    launch.onclick=open
    $('#expressClose').onclick=close
    carChoice.onchange=()=>{note.textContent=carChoice.checked?'车辆随行，到达后自动下车。':'只传送人物，车辆留在原地。'}
    menu.oncancel=e=>{e.preventDefault();close()}
    menu.onclick=e=>{
      const b=e.target.closest('[data-express]')
      if(b)return travel(targets.get(b.dataset.express))
      if(e.target!==menu)return
      const r=menu.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
    }
    addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
      const k=e.key.toLowerCase()
      if(k==='j'&&!jumpBusy()&&(menu.open||!paused&&!chatting&&(!testSky||mode==='map'))){
        e.preventDefault();e.stopImmediatePropagation()
        if(!e.repeat)open()
      }else if(menu.open&&k==='escape'){
        e.preventDefault();e.stopImmediatePropagation();close()
      }else if(menu.open&&k.startsWith('arrow')&&e.target.dataset?.express){
        const b=e.target,buttons=[...content.querySelectorAll('button')]
        const row=getComputedStyle(b.parentElement).gridTemplateColumns.split(' ').length
        const delta={arrowup:-row,arrowdown:row,arrowleft:-1,arrowright:1}[k]
        e.preventDefault();buttons[buttons.indexOf(b)+delta]?.focus()
      }
    },true)
  })()
