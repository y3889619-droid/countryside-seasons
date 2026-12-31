  function mapUI(){
    $('#villageList').innerHTML='<option value="">选村到达 · '+villageSpots.length+' 处</option>'+villageSpots.map(s=>'<option value="'+s.id+'">'+s.name+'　'+meters(d2(s,self()))+'</option>').join('')
    $('#villageList').onchange=e=>{if(e.target.value)visitSpot(e.target.value)}
    $('#regions').innerHTML=spots.filter(s=>!s.village&&(!s.pen||s.pen==='center')).map(s=>'<button data-landmark="'+s.id+'" title="海拔约 '+Math.round(homeAltitude+s.z)+' 米">'+s.name+'</button>').join('')
    $('#regions').onclick=e=>{if(e.target.dataset.landmark)visitSpot(e.target.dataset.landmark)}
    const label=$('#navOnly');label.disabled=!!trip;label.parentNode.hidden=!!trip
    label.onchange=()=>setText('#walkMode',trip||label.checked?'选点导航':'快速步行');label.onchange()
    setText('#road',skyLabel(currentEffect(F.current()))+' · 车速 '+pct(F.road()))
    $('#routes').innerHTML=places.map(p=>{
      const auto=autoAvailable()&&p.id!==g.dock
      return '<button class="station" data-ride="'+p.id+'"><span><b>'+p.name+'</b><small>'+labels[p.id]+'</small><small>'+(auto?'自动前往 · '+meters(transit.distance(g.dock,p.id)):'标记 · '+meters(d2(self(),p)))+'</small></span></button>'
    }).join('')
    $('#marks').innerHTML=villageSpots.map(s=>'<button class="mark hamlet" data-hamlet="'+s.id+'">'+s.name+'</button>').join('')+places.map(p=>'<button class="mark" data-site="'+p.id+'">'+p.name+'</button>').join('')+'<b id="myDot"></b><b id="carDot">车</b>'
    for(const b of document.querySelectorAll('#marks button'))b.onclick=()=>{if(b.dataset.hamlet)return visitSpot(b.dataset.hamlet);const p=lookup(b.dataset.site);navigate(p,p.name)}
    for(const b of document.querySelectorAll('#routes button'))b.onclick=()=>pickRoute(b.dataset.ride)
  }
  function mapPins(){
    controls.update();camera.updateMatrixWorld()
    const taken=[],bottom=$('.journey').getBoundingClientRect().top-10
    for(const b of $('#marks').children){
      const h=b.dataset.hamlet,far=controls.getDistance()>440;const p=(h&&villageSpots.find(v=>v.id===h))||lookup(b.dataset.site)||(b.id==='carDot'?transit.position():self()),v=V(p.x,p.y,p.z+1).project(camera)
      let x=(v.x+1)*.5*innerWidth,y=(1-v.y)*.5*innerHeight
      b.hidden=(!!h&&!far&&h==='ham0')||(!h&&!b.id&&far)||v.z<0||v.z>1||x<0||x>innerWidth||y>bottom+40||y<68||(b.id==='carDot'&&d2(p,self())<12)
      if(!b.hidden){
        if(!b.id){
          const ox=x,oy=y,dx=innerWidth<600?96:117
          const choices=[[0,0],[0,-38],[-dx*.64,0],[dx*.64,0],[0,38],[-dx,0],[dx,0],[-dx,38],[dx,-38],[0,-76],[0,76],[-dx,-76],[dx,76]]
          for(const [u,v] of choices){
            x=clamp(ox+u,dx*.53,innerWidth-dx*.53);y=clamp(oy-(h?9:7)+v,104,bottom)
            if(!taken.some(q=>Math.abs(q.x-x)<dx-3&&Math.abs(q.y-y)<36))break
          }
          taken.push({x,y})
          if(h){
            const a=ox-x,c=oy-y
            b.style.setProperty('--tipX',a+'px');b.style.setProperty('--tipY',c+'px')
            b.style.setProperty('--length',Math.hypot(a,c+11)+'px')
            b.style.setProperty('--tilt',Math.atan2(c+11,a)+'rad')
          }
        }
        b.style.left=x+'px';b.style.top=y+'px'
      }
    }
  }
  function centerMap(local=false,view='valley'){
    const p=self(),q=camera.aspect,factor=clamp(1.57/q,1,view==='wide'?2.31:3.25)
    const target=controls.target,span=view==='wide'?7400:view==='slope'?1120:local?215:1740
    const oblique=view==='oblique',rear=view==='rear'
    controls.minDistance=rear?1.45:view==='house'?5:25
    controls.maxPolarAngle=rear?1.68:1.43
    camera.near=rear?.045:.21
    camera.fov=rear?(q<1?84:Math.max(47,Math.min(74,2*Math.atan(.854/q)*180/Math.PI))):oblique?30.20:48;camera.updateProjectionMatrix()
    const yards=rear||oblique||view==='west'||view==='house'||view==='yards'||view==='farm'||view==='wild'||view==='foot'||view==='banks'
    if(yards||body.classList.contains('mapYards')){
      body.classList.toggle('mapBare',yards);body.classList.toggle('mapYards',yards)
      setText('#mapLabels',yards?'显示村名':'隐藏村名')
    }
    if(oblique){
      target.set(7.79,-.02,-11.07)
      camera.position.copy(target).add(new vec(-233.76,179.36,238.76).multiplyScalar(Math.max(1,1.50/q)))
    }else if(view==='west'){
      target.set(-36.5,0,-.5+(factor-1)*3.2)
      camera.position.copy(target).add(new vec(1.8,69,49).multiplyScalar(Math.max(1,factor*.94)))
    }else if(rear){
      target.set(q<1?-4.1:-3.23,1.9,-7.94)
      camera.position.set(-7.73,1.84,-1.91)
    }else if(view==='house'){
      target.set(.94,1.34,-2.72+(factor-1)*1.38)
      camera.position.copy(target).add(new vec(-6.9,27.85,15.27).multiplyScalar(Math.max(1,factor*.89)))
    }else if(view==='wild'){
      target.set(-13,22,-12);camera.position.set(-155,69,193);camera.fov=52;camera.updateProjectionMatrix()
    }else if(view==='banks'){
      target.set(576,78,-217+(factor-1)*101)
      camera.position.copy(target).add(new vec(46,654,128).multiplyScalar(Math.max(1,factor*.93)))
    }else if(view==='foot'){
      target.set(18,7,-3+(factor-1)*22)
      camera.position.copy(target).add(new vec(-127,47,140).multiplyScalar(factor))
    }else if(view==='farm'){
      target.set(-3,0,60+(factor-1)*25)
      camera.position.copy(target).add(new vec(15,117,99).multiplyScalar(factor))
    }else if(yards){
      target.set(20,8,1+(factor-1)*31)
      camera.position.copy(target).add(new vec(0,419,.12).multiplyScalar(factor))
    }else if(view==='slope'){
      target.set(23,26,12);camera.position.copy(target).add(new vec(672,448,825).multiplyScalar(factor))
    }else{
      if(local)target.set(p.x,p.z,-p.y+6)
      else if(view==='wide')target.set(-490,76,740+(factor-1)*274)
      else target.set(99,28,118+(factor-1)*115)
      camera.position.copy(target).add(new vec(0,span*factor,.012*span*factor))
    }
    controls.update();forceFrame=true
  }
  $('#panBanks').onclick=()=>centerMap(false,'banks')
  $('#panWild').onclick=()=>centerMap(false,'wild')
  $('#panFoot').onclick=()=>centerMap(false,'foot')
  $('#panOblique').onclick=()=>centerMap(false,'oblique')
  $('#panWest').onclick=()=>centerMap(false,'west')
  $('#panRear').onclick=()=>centerMap(false,'rear')
  $('#panHome').onclick=()=>centerMap(false,'house')
  $('#panFarm').onclick=()=>centerMap(false,'farm')
  $('#panYards').onclick=()=>centerMap(false,'yards')
  $('#panVillage').onclick=()=>centerMap()
  $('#panRegion').onclick=()=>centerMap(false,'wide')
  $('#panSlope').onclick=()=>centerMap(false,'slope')
  $('#mapLabels').onclick=()=>{const is=body.classList.toggle('mapBare');setText('#mapLabels',is?'显示村名':'隐藏村名')}
  $('#moreStops').onclick=()=>{const p=$('#routes');p.hidden=!p.hidden;setText('#moreStops',p.hidden?'赶集出行':'收起路线')}
  let previousCamera
  function toggle(){
    if(job||paused||chatting||testSky&&mode!=='map')return
    if(inside())return toast('先按 H 出门再选择路线')
    release();cancel();$('#tip').hidden=true
    if(mode!=='map'){
      originMap=mode;mode='map'
      previousCamera={position:camera.position.clone(),rotation:camera.quaternion.clone(),near:camera.near,far:camera.far,fov:camera.fov}
      camera.near=.96;camera.far=31000;camera.fov=48
      controls.maxDistance=17500;controls.enablePan=true;controls.enabled=true;controls.enableDamping=false
      centerMap();enterMapWeather()
      wall.visible=true;get('SideWall').visible=true;updateCrops(g.fields,g.day,false);mapUI()
    }else{
      leaveMapWeather();controls.enabled=false;mode=originMap
      const a=previousCamera;camera.position.copy(a.position);camera.quaternion.copy(a.rotation)
      camera.near=a.near;camera.far=a.far;camera.fov=a.fov
      if(mode==='play')camFollow(1,true)
    }
    camera.updateProjectionMatrix();forceFrame=true;sync();if(mode==='map')mapPins()
  }
  $('#centerMe').onclick=()=>centerMap(true)
  $('#driveMap').onclick=$('#map').onclick=toggle
  $('#camera').onclick=()=>{if(eyeChosen)storeEyes(false);if(mode==='map')toggle();else if(g.area==='wild'&&mode==='play'){if(camStyle===5){setCam(1);az=g.yaw+Math.PI}else setCam(5)}
    else if(mode==='play')setCam(camStyle===0&&home()?4:camStyle===0||camStyle===4?2:camStyle===2?1:0)}
  const radar=$('#radar'),rc=radar.getContext('2d')
  let lastRadar=-10
  function compass(){
    const player=self(),marker=$('#destination')
    radar.hidden=inside()||mode==='map'||chatting||testSky||!(trip||navGoal||g.area==='wild')
    marker.hidden=radar.hidden||!navGoal
    if(mode==='play'&&!inside())setText('#carBtn span',d2(g,transit.position())<=12?'上车自驾 V':'找车 · '+meters(d2(g,transit.position())))
    if(radar.hidden||elapsed-lastRadar<.085)return
    lastRadar=elapsed
    const scale=trip?1.52:camStyle===5?.56:3.7
    const point=p=>[170+(p.x-player.x)*scale,170+(player.y-p.y)*scale]
    const dot=(p,r,color,txt)=>{
      const [x,y]=point(p)
      rc.fillStyle=color;rc.beginPath();rc.arc(x,y,r,0,Math.PI*2);rc.fill()
      if(txt){rc.fillStyle='#fff9d9';rc.fillText(txt,x,y-14)}
    }
    rc.clearRect(0,0,340,340);rc.fillStyle='#163c34e6';rc.fillRect(0,0,340,340)
    rc.strokeStyle='#ffffff19';rc.lineWidth=2
    for(const r of [64,123]){rc.beginPath();rc.arc(170,170,r,0,Math.PI*2);rc.stroke()}
    const range=182/scale
    rc.beginPath()
    for(const [x,y] of valley.river)rc.lineTo(...point({x,y}))
    rc.fillStyle='#4e9caa';rc.fill()
    for(const r of region.roads){
      let draw=false,used=false
      rc.beginPath()
      for(const [x,y] of r.points){
        if(Math.abs(x-player.x)>range+10||Math.abs(y-player.y)>range+10){draw=false;continue}
        const a=point({x,y})
        if(!draw)rc.moveTo(...a);else rc.lineTo(...a)
        used=draw=true
      }
      if(used){rc.strokeStyle=r.surface==='earth'?'#b58f61':r.surface==='asphalt'?'#8c9094':'#e2dfd0';rc.lineWidth=Math.max(1,r.width*scale*.8);rc.stroke()}
    }
    rc.font='bold 23px "Microsoft Yahei"';rc.textAlign='center'
    for(const p of places)if(d2(player,p)<range*.88)dot(p,7,'#f4d37d',({home:'Home',market:'Market',coop:'Co-op',lookout:'Rest'})[p.id])
    for(const b of g.haul.waiting)if(d2(player,b)<range*.92)dot(b,6,'#ffcb53')
    if(!trip)dot(transit.position(),8,'#e58558',d2(g,transit.position())>7?'车':'')
    for(const n of people)if(!n.riding)dot(n,5,'#a3cc92')
    if(navGoal){
      const d=d2(player,navGoal),theta=Math.atan2(navGoal.x-player.x,navGoal.y-player.y)
      setText('#destination',navGoal.name+' · '+meters(d)+'　×')
      rc.save();rc.translate(170,170);rc.rotate(theta);rc.beginPath();rc.moveTo(0,-18);rc.lineTo(0,-Math.min(143,d*scale));rc.lineWidth=4;rc.strokeStyle='#f6c866';rc.setLineDash([7,5]);rc.stroke();rc.fillStyle='#ffd584';rc.fillRect(-8,-Math.min(143,d*scale)-8,16,16);rc.restore()
      if(d<(trip?5:2.4)){toast('到了 · '+navGoal.name);navGoal=null}
    }
    rc.fillStyle='#fffbec';rc.fillText('北',170,33)
    rc.save();rc.translate(170,170);rc.rotate(Math.PI-player.yaw);rc.beginPath();rc.moveTo(0,-18);rc.lineTo(12,14);rc.lineTo(0,9);rc.lineTo(-12,14);rc.closePath();rc.fill();rc.restore()
  }
