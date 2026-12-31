  // Only the actor moves above the walking surface. Vehicles, villagers and
  // path finding retain the same solid colliders, even while a wall is crossed.
  var jumpMove=null
  const canopyView=new THREE.Vector4(0,0,0,0)
  // Slip the camera between leaves while climbing. Fade just the sprays in
  // the sight line. The trunk, contact branches and their shadows stay put.
  function openCanopyView(s,leaf='!grass'){
    s.uniforms.canopyView={value:canopyView}
    s.fragmentShader='uniform vec4 canopyView;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
      if(canopyView.w>0. && ${leaf}){
        vec3 eye=-(viewMatrix*vec4(canopyView.xyz,1.)).xyz;
        float along=dot(eye,vViewPosition)/max(.01,dot(eye,eye));
        vec3 offset=vViewPosition-eye*clamp(along,0.,1.);
        offset.y*=.624;
        diffuseColor.a*=smoothstep(.16,.91,length(offset)/canopyView.w);
      }
      #include <alphatest_fragment>`)
  }
  const jumpBusy=()=>!!jumpMove
  const jumpRise=()=>jumpMove?.rise||0
  const jumpViewLift=()=>jumpRise()*(jumpMove?.kind==='tree'?1:.65)
  const jumpEase=(t,a,b)=>THREE.MathUtils.smoothstep(t,a,b)
  function jumpSave(){
    // A reload on the wall or in the crown starts with feet on solid ground.
    const m=jumpMove
    if(!m||m.kind==='jump'||g.x!==m.x||g.y!==m.y||m.landed)return g
    return {...g,x:m.x0,y:m.y0,area:m.area}
  }
  const yardWalls=farm.blocks.slice(0,9).map(([l,r,b,t],i)=>{
    const hw=(r-l)*.5,hd=(t-b)*.5
    return {x:l+hw,y:b+hd,hw,hd,u:1,v:0,wall:{along:hw>hd,home:i}}
  })
  function jumpInput(){
    const dx=key('d','arrowright')-key('a','arrowleft')+stickX
    let dz=key('s','arrowdown')-key('w','arrowup')+stickZ
    const mag=Math.hypot(dx,dz)
    if(mag<.08)return {u:Math.sin(g.yaw),v:-Math.cos(g.yaw),mag:0}
    return {u:(dx*Math.cos(az)+dz*Math.sin(az))/mag,
      v:(dx*Math.sin(az)-dz*Math.cos(az))/mag,mag:Math.min(1,mag)}
  }
  const jumpCeiling=(x,y)=>x> -9.78&&x< -3.94&&y>-4.48&&y<1.26||x>5.77&&x<8.19&&y>-.56&&y<3.13
  function jumpAllowed(){
    return mode==='play'&&!paused&&!inside()&&!chatting&&!testSky&&!job&&!rowSession&&!outing&&!trip&&!harvest.active
  }
  function jumpTarget(input){
    const {abs,hypot,min,max}=Math
    const {x,y}=g,z=ground(x,y)
    const fast=input.mag&&boostTime>.35
    const reach=fast?2.02:1.46
    let best=null,cost=Infinity
    function penalize(u,v,d){
      const dot=input.u*u+input.v*v
      if(input.mag&&dot<.26||!input.mag&&dot<-.18&&d>.97)return Infinity
      return d+.52*(1-dot)
    }
    // The approach and exit must be walkable with the normal player radius.
    // The one known, narrow wall is the only excluded part of this sweep.
    function testWall(q){
      if(!q.wall)return
      const {along,home,tops,forward}=q.wall
      const half=along?q.hw:q.hd,width=along?q.hd:q.hw
      const dx=q.x-x,dy=q.y-y,ux=along?q.u:-q.v,uy=along?q.v:q.u
      const parallel=-(dx*ux+dy*uy),across=dy*ux-dx*uy,d=abs(across)
      if(d>reach||d<width+.185||abs(parallel)>half-.48||width>.41)return
      const sign=Math.sign(across),u=-sign*uy,v=sign*ux
      const rank=penalize(u,v,d)
      if(rank>=cost)return
      const cx=x+u*d,cy=y+v*d
      let top
      if(home!=null){
        // The gate is open between its two pillars. Do not vault the pillars,
        // the kitchen roof, or the stacks of firewood against the front face.
        if(home<=1&&abs(cx)<2.96)return
        if(home<=1){
          const posts=cx<0?[-10.5,-8.4,-6.36,-4.33]:[4.83,7.5,10.1,12.74,15.4]
          top=abs(cx)<4.41?1.5:posts.some(x=>abs(cx-x)<.48)?1.29:1.15
        }else top=[0,0,1.39,1.09,1.09,1.43,1.39,1.96,cx>9?1.45:1.18][home]
      }else{
        // A settling earth wall may have a much lower last bay than its first.
        const s=(forward?1:-1)*parallel
        const k=a=>Math.floor(clamp((a/half+1)*.5,0,.99999)*tops.length)
        top=tops[k(s-.31)]
        for(let j=k(s-.31)+1;j<=k(s+.31);j++)top=max(top,tops[j])
      }
      if(!(top-z>.26&&top-z<2.13))return
      const end=d+width+(fast?.94:.73),ex=x+u*end,ey=y+v*end
      if(jumpCeiling(ex,ey)||jumpCeiling(x,y)||!ok(ex,ey)||!ok(ex+v*.16,ey-u*.16)||!ok(ex-v*.16,ey+u*.16))return
      const groundEnd=ground(ex,ey)
      if(abs(groundEnd-z)>.93||top-groundEnd>2.28||top-groundEnd<.23)return
      for(let i=0;i<=end;i+=.107){
        const a=x+u*i,b=y+v*i
        if(abs(i-d)>width+.235&&!ok(a,b))return
        if(transit.fleet.blocked(a,b,.29)||!blossoms.free(a,b,.29)||!hillsides.free(a,b,.29))return
      }
      cost=rank;best={kind:'vault',u,v,d,top,width,end,ex,ey,groundEnd}
    }
    if(x>-26&&x<18&&y>-9&&y<14)for(const q of yardWalls)testWall(q)
    for(const q of settlements.nearbyObstacles(x,y))testWall(q)
    function testTree(p,squared){
      if(!p.bole||p.h<2.86||p.removed||g.forage?.sites[p.id]?.cut||abs(p.z-z)>.74)return
      const d=Math.sqrt(squared)
      if(d<.03||d>reach+p.radius)return
      const u=(p.x-x)/d,v=(p.y-y)/d,rank=penalize(u,v,d)-p.radius
      if(rank>=cost)return
      const gap=p.radius+.315,approach=d-gap
      const ax=x+approach*u,ay=y+approach*v
      if(!ok(ax,ay)||jumpCeiling(ax,ay))return
      for(let i=.09;i<approach;i+=.09)if(!ok(x+i*u,y+i*v))return
      const foot=ground(ax,ay),height=clamp(p.bole[4]-foot-.22,.81,3.05)
      if(abs(foot-z)>.62)return
      cost=rank
      best={kind:'tree',tree:p,u,v,d,gap,ax,ay,foot,height}
    }
    blossoms.gatherable(x,y,reach+.48,testTree)
    hillsides.gatherable(x,y,reach+.48,testTree)
    return best
  }
  let jumpSenseAt=-1,jumpHint='',senseX=0,senseY=0,senseYaw=0
  function jumpLabel(){
    if(!jumpAllowed())return ''
    if(jumpMove)return jumpMove.kind==='tree'?'下树':'跳跃'
    if(elapsed>=jumpSenseAt||Math.abs(g.x-senseX)+Math.abs(g.y-senseY)>.29||Math.abs(g.yaw-senseYaw)>.26){
      jumpSenseAt=elapsed+.133;senseX=g.x;senseY=g.y;senseYaw=g.yaw
      const target=jumpTarget(jumpInput())
      jumpHint=target?.kind==='tree'?'上树':target?'翻墙':'跳跃'
    }
    return jumpHint
  }
  function jumpAction(){
    if(!jumpAllowed())return false
    if(jumpMove){
      if(jumpMove.kind!=='tree'||jumpMove.down)return false
      jumpMove.down=true;sounds.call('climb');return true
    }
    if(camStyle!==1)setCam(1)
    const input=jumpInput(),target=jumpTarget(input)
    const s=walking()*input.mag*(2.08+5.92*Math.max(boostTime,boosted()?.78:0))
    const m=jumpMove={x:g.x,y:g.y,x0:g.x,y0:g.y,z0:ground(g.x,g.y),area:g.area,
      t:0,rise:0,p:0,run:clamp((s-2)/5,0,1),kind:'jump',...target}
    cancel()
    if(m.kind==='jump'){
      m.dx=s*input.u;m.dy=s*input.v;m.z=m.z0
      m.initial=jumpCeiling(g.x,g.y)?2.54:4.24+.49*m.run
      m.vz=m.initial
      if(s>.1)g.yaw=Math.atan2(input.u,-input.v)
    }else{
      g.yaw=Math.atan2(m.u,-m.v)
      m.duration=m.kind==='tree'?1.01+m.height*.62+.16*m.d:.94+.21*(m.top-m.z0)-.20*m.run
    }
    forceFrame=true
    sounds.call(m.kind==='tree'?'climb':m.kind)
    return true
  }
  function markJumpLanding(m){
    if(m.landed)return
    m.landed=true;m.recover=0;sounds.call('land')
    nearbyAt=-1;forceFrame=true
  }
  function moveInAir(m,dt){
    // World-space ballistic arc. Keep take-off momentum after releasing run.
    // Small swept steps prevent a long frame from skipping a gate or a trunk.
    const input=jumpInput(),s=input.mag*walking()*(2.08+5.92*boostTime)
    const steps=Math.ceil(dt/.012),h=dt/steps
    for(let j=0;j<steps;j++){
      m.t+=h
      if(m.landed){m.recover+=h;continue}
      if(s>.08){
        const steer=1-Math.exp(-(m.t<.085?9:2.65)*h)
        m.dx+=(input.u*s-m.dx)*steer;m.dy+=(input.v*s-m.dy)*steer
      }
      if(m.t>.085){
        m.z+=h*(m.vz-6.8*h)
        m.vz-=13.6*h
        m.p=clamp(.5-.5*m.vz/m.initial,0,1)
      }
      const can=(x,y)=>ok(x,y)&&(!jumpCeiling(x,y)||m.z-ground(x,y)<.29)
      if(can(g.x+m.dx*h,g.y))g.x+=m.dx*h
      else m.dx=0
      if(can(g.x,g.y+m.dy*h))g.y+=m.dy*h
      else m.dy=0
      if(Math.hypot(m.dx,m.dy)>.35)g.yaw=Math.atan2(m.dx,-m.dy)
      const h0=ground(g.x,g.y)
      if(m.t<.085)m.z=h0
      if(m.t>=.085&&m.z<=h0){
        if(m.vz<=0)markJumpLanding(m)
        m.z=h0
      }
      m.rise=Math.max(0,m.z-h0)
    }
  }
  function crossWall(m,dt){
    const t=m.p=clamp((m.t+=dt)/m.duration,0,1)
    // Approach the near face first. Pivot above the cap only after both
    // knees have risen, then move clear of its far face before extending.
    const near=Math.min(m.d,m.width+.32),far=m.width+.32
    const length=(m.d-near)*jumpEase(t,0,.265)+near*jumpEase(t,.26,.512)+
      far*jumpEase(t,.506,.695)+(m.end-m.d-far)*jumpEase(t,.657,.861)
    g.x=m.x0+length*m.u;g.y=m.y0+length*m.v
    m.toWall=m.d-length
    const z=m.z0+(m.top+.067-m.z0)*jumpEase(t,.075,.412)
      -(m.top+.067-m.groundEnd)*jumpEase(t,.574,.867)
    m.rise=Math.max(0,z-ground(g.x,g.y))
    m.cap=m.top-z
    if(t>=.867){
      // Revalidate the endpoint if a parked vehicle changed during traversal.
      if(!ok(m.ex,m.ey)){g.x=m.x0;g.y=m.y0}
      else{g.x=m.ex;g.y=m.ey}
      m.rise=0;markJumpLanding(m)
    }
  }
  function scaleTrunk(m,dt){
    // Follow the two actual, often leaning bole segments up to the first fork.
    const tree=m.tree,[lx,lz,ly,jx,jz,jy]=tree.bole
    m.t=clamp(m.t+(m.down?-1.25:1)*dt,0,m.duration)
    const t=m.p=m.t/m.duration,approach=jumpEase(t,0,.19)
    const f=jumpEase(t,.18,1)
    m.beat=f*m.height*6.9
    m.hold=jumpEase(t,.86,1)
    const rise=f*m.height-.041*Math.sin(2*m.beat)*Math.sin(Math.PI*f)
    const sole=m.z0+(m.foot-m.z0)*approach+rise
    const center=sole+.54
    const a=clamp((center-tree.z)/(lz-tree.z),0,1),b=clamp((center-lz)/(jz-lz),0,1)
    const dx=(lx-tree.x)*a+(jx-lx)*b,dy=(ly-tree.y)*a+(jy-ly)*b
    const bend=jumpEase(t,.16,.43)
    g.x=m.x0+(m.ax-m.x0)*approach+dx*bend
    g.y=m.y0+(m.ay-m.y0)*approach+dy*bend
    m.rise=Math.max(0,sole-ground(g.x,g.y))
    if(m.down&&t<=0){g.x=m.x0;g.y=m.y0;m.rise=0;markJumpLanding(m)}
  }
  function advanceJump(dt){
    const m=jumpMove
    if(m.x!==g.x||m.y!==g.y||inside()||job){
      // A teleport, cutscene or room switch takes precedence over the old arc.
      jumpMove=null;jumpSenseAt=-1;return 0
    }
    if(m.kind==='jump')moveInAir(m,dt)
    else if(m.kind==='vault')crossWall(m,dt)
    else scaleTrunk(m,dt)
    const speed=Math.hypot(g.x-m.x,g.y-m.y)/Math.max(.001,dt)
    m.x=g.x;m.y=g.y
    if(m.landed&&(m.kind==='jump'?m.recover>=.124:m.kind==='tree'||m.p>=1)){
      jumpMove=null;jumpSenseAt=-1
    }
    return Math.min(8,speed)
  }
