// Local motion for the exported +Y-up farmer, in metres. The game owns PlayerRoot.
function setupMotion(THREE, root, options={}) {
  const part = name => root.getObjectByName(name);
  const hips = part('Hips'), chest = part('Chest'), head = part('Head');
  const origin = hips.position.clone();
  const {sin, cos, PI, hypot, atan2, acos, sqrt, abs, exp, min, max} = Math;
  const tau = 2 * PI;
  const clamp = (v, a=0, b=1) => min(b, max(a,v));
  const ease = t => (t=clamp(t), t*t*(3-2*t));
  const mix = (a,b,t) => a + (b-a)*t;
  const ramp = (t,a,b) => ease((t-a)/(b-a));
  const pulse = (t,a,b,c,d) => ramp(t,a,b)*(1-ramp(t,c,d));
  // Match Blender's XYZ joint curves after the glTF basis change.
  const rotate = (joint, pitch=0, roll=0, yaw=0) =>
    joint.rotation.set(pitch, yaw, -roll, 'YZX');
  const limbs = ['_L','_R'].map((suffix,i) => {
    const shin = part('Shin'+suffix), foot = part('Foot'+suffix);
    const p = shin.position, q = foot.position;
    return {
      side: i ? -1 : 1, thigh:part('Thigh'+suffix), shin, foot,
      arm:part('UpperArm'+suffix), elbow:part('Forearm'+suffix), hand:part('Hand'+suffix),
      a:hypot(p.y,p.z), b:hypot(q.y,q.z), y:-(p.y+q.y), z:-(p.z+q.z),
      start:atan2(-p.z,-p.y), end:atan2(-q.z,-q.y),
      advance:0, lift:0, pitch:0, swing:0
    };
  });

  // Two meshes shared between actions, without creating scene objects per frame.
  const palm = limbs[1].hand;
  function handheld(name,geometry,material,x,y,z) {
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name=name;
    mesh.position.set(x,y,z);
    mesh.visible=false;
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    palm.add(mesh);
    return mesh;
  }
  function makeTuber() {
    const g = new THREE.SphereGeometry(1,20,13), p=g.attributes.position;
    const color=new THREE.Color(), colors=[];
    for(let i=0; i<p.count; i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      const r=1+.027*sin(7*x+5*y)+.035*cos(3*x-6*z);
      p.setXYZ(i,.049*x*r+.004*y,.076*y*r,.047*z*r);
      const stain=sin(23*x+21*y+8*z)*sin(14*y-12*z)*cos(11*x-7*z);
      color.setHex(stain>.62 ? 0x854927 : stain>.39 ? 0xae6a36 : 0xe5ad65);
      colors.push(color.r,color.g,color.b);
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    return handheld('HeldPotato',g,
      new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88}),.056,-.088,.012);
  }
  function makeForage() {
    const pos=[], indices=[], colors=[], g=new THREE.BufferGeometry();
    const shades=[0xa9ab55,0x809039,0xc4aa4d,0x668336,0x99a84b,0xc29c4b];
    let seed=317;
    const random=() => ((seed=(seed*16807)%2147483647)/2147483647);
    const randomIn=(a,b) => mix(a,b,random());
    for(let i=0;i<61;i++){
      const tint=new THREE.Color(shades[i%shades.length]);
      const x=randomIn(-.024,.024), y=randomIn(-.019,.019), len=randomIn(.35,.555);
      const dx=randomIn(-.053,.095), dy=randomIn(-.037,.084);
      const angle=random()*tau, width=randomIn(.004,.011);
      for(const u of [randomIn(-.27,-.12),0,.29,.56,.82,1]){
        const k=pos.length/3, w=width*(1.12-.99*u**4), a=angle+1.31*u;
        const cx=x+dx*u+.044*u*u, cy=y+dy*u+.068*u*(1-u);
        for(let j=-1;j<=1;j++){
          const fold=j===0?.44:0, light=j===0?1.22:j===1?1:.81;
          pos.push(cx+w*(j*cos(a)-fold*sin(a)),cy+w*(j*sin(a)+fold*cos(a)),u*len);
          colors.push(tint.r*light,tint.g*light,tint.b*light);
        }
        if(u>=0) indices.push(k-3,k-2,k+1,k-3,k+1,k,k-2,k-1,k+2,k-2,k+2,k+1);
      }
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return handheld('HeldForage',g,new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.9,side:THREE.DoubleSide
    }),.033,-.085,.014);
  }
  const potato=options.villager?null:makeTuber(), grass=options.villager?null:makeForage();
  // The shovel is a lazy, player-only attachment. The farm uses a broad,
  // shallow sweep for snow and a steeper bite into a ditch or broken bank.
  let spade=null
  function buildSpade(){
    const group=new THREE.Group(),shaft=new THREE.Group()
    group.name='HeldSpade';group.add(shaft);root.add(group)
    const pos=[],col=[],ix=[],tone=new THREE.Color()
    function vertex(x,y,z,c,k){
      tone.setHex(c);pos.push(x,y,z);col.push(tone.r*k,tone.g*k,tone.b*k)
      return pos.length/3-1
    }
    function bridge(a,b,loop){
      for(let j=0;j<a.length-(loop?0:1);j++){
        const k=(j+1)%a.length
        ix.push(a[j],a[k],b[k],a[j],b[k],b[j])
      }
    }
    function finish(name){
      const g=new THREE.BufferGeometry()
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
      g.setAttribute('color',new THREE.Float32BufferAttribute(col,3))
      g.setIndex(ix.slice());g.computeVertexNormals()
      const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.71,side:THREE.DoubleSide}))
      m.name=name;m.castShadow=m.receiveShadow=true;shaft.add(m)
      pos.length=col.length=ix.length=0
      return m
    }
    function roundSection(rows,n=14){
      let last
      for(const [y,r,c,center=0] of rows){
        const row=[]
        for(let i=0;i<n;i++){
          const a=tau*i/n
          row.push(vertex(sin(a)*r,y,center+cos(a)*r,c,.90+.079*cos(2*a)+.085*sin(a*8)))
        }
        if(last)bridge(last,row,true)
        last=row
      }
    }
    roundSection([[.267,.019,0x855731],[.448,.02,0x85552f],[.466,.019,0x98663b],
      [.746,.017,0xbd8852],[.822,.0167,0xa77649],[.893,.017,0xb4814d],
      [1.125,.016,0xb7804a],[1.219,.017,0xa77142],[1.293,.019,0x98603c],
      [1.303,.018,0xac7143],[1.308,.013,0xc18b59],[1.309,.0001,0xd2a66f]])
    roundSection([[.18,.006,0x505153,-.005],[.258,.031,0x606060,-.004],[.33,.024,0x424542],
      [.424,.022,0x393d40],[.436,.023,0x7a7f7e],[.442,.023,0x9b9a8a],[.443,.018,0x524d45]])
    for(const y of [.335,.398])roundSection([[y-.004,.001,0x394044,.023],[y,.004,0x9d9c92,.024],[y+.004,.001,0x555755,.023]],7)
    finish('Ash shaft and riveted ferrule')
    let previous,top,bottom
    const profile=[[0,.098,0xb6b3a4],[.009,.104,0xbfc0b8],[.023,.106,0x797b74],[.071,.111,0x56554e],
      [.135,.115,0x565b5b],[.23,.12,0x484e4b],[.262,.117,0x72736c],[.27,.114,0x525454]]
    for(const [y,r,c] of profile){
      const row=[]
      for(let i=-10;i<=10;i++){
        const u=i*.1,z=.027*u*u+.01*u**8-.008*sin(PI*y/.27)+.017*exp(-61*u*u)*ramp(y,.12,.24)
        row.push(vertex(u*r,y+.032*u*u*(1-ramp(y,.01,.082)),z,c,.90+.09*cos(i*2.2+y*21)))
      }
      if(previous)bridge(previous,row,false);else bottom=row
      top=row;previous=row
    }
    for(const rim of [bottom,top]){
      const band=rim.map(j=>vertex(pos[j*3],pos[j*3+1],pos[j*3+2]-.007,0x595955,1))
      bridge(rim,band,false)
    }
    const blade=finish('Rolled steel blade')
    const debris=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
      new THREE.MeshStandardMaterial({roughness:.98}),17)
    debris.name='Scoop';debris.frustumCulled=false;debris.receiveShadow=true
    group.add(debris)
    const V=THREE.Vector3,M=THREE.Matrix4,Q=THREE.Quaternion
    const A=new V(),B=new V(),X=new V(),Y=new V(),Z=new V(),frame=new M()
    const base=new M(),parentQ=new Q(),invQ=new Q(),jointQ=new Q(),chestQ=new Q()
    const shoulder=new V(),elbow=new V(),wrist=new V(),pole=new V(),axis=new V(),from=new V(),to=new V(),grip=new V(),aimAt=new V()
    const payload=new THREE.Object3D()
    const palmX=new V(),palmY=new V(),palmZ=new V(),graspQ=new Q()
    // Preserve the exported fingers, nails and creases. A local copy closes
    // around the circular handle while the normal hand mesh stays intact.
    const grips=limbs.map(leg=>{
      const o=leg.hand.children.find(o=>o.name.startsWith('Clothing_Hand'))
      if(!o)return null
      const normal=o.geometry,closed=normal.clone(),p=closed.attributes.position
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)*leg.side,y=p.getY(i),z=p.getZ(i)
        if(y>-.077)continue
        if(z>.048){
          p.setX(i,leg.side*(x-.015*ramp(-y,.075,.105)))
          continue
        }
        const f=clamp((-y-.077)/.073)
        const radius=.028+x-(.007+.004*sin(4.3*f)-.024*f*f)
        p.setXYZ(i,leg.side*(-.021+cos(f*2.74)*radius),-.077-sin(f*2.74)*radius,z)
      }
      closed.computeVertexNormals()
      return {o,normal,closed}
    })
    function gripsClosed(on){
      for(const g of grips)if(g)g.o.geometry=on?g.closed:g.normal
    }
    // Solve each arm in PlayerRoot coordinates, independent of camera, world
    // yaw or the parent's location. The shaft connects both palms throughout.
    function armIK(leg,d,weight){
      const {arm,elbow:fore,hand,side}=leg
      grip.copy(B).addScaledVector(Y,d)
      shoulder.copy(arm.position).applyMatrix4(base)
      palmZ.copy(Y).multiplyScalar(side)
      palmY.subVectors(shoulder,grip);palmY.z-=.11
      palmY.addScaledVector(palmZ,-palmY.dot(palmZ)).normalize()
      palmY.applyAxisAngle(palmZ,-side*.31)
      palmX.crossVectors(palmY,palmZ).normalize()
      graspQ.setFromRotationMatrix(frame.makeBasis(palmX,palmY,palmZ))
      wrist.copy(grip).sub(aimAt.set(-side*.021,-.077,.011).applyQuaternion(graspQ))
      axis.subVectors(wrist,shoulder)
      const a=fore.position.length(),b=hand.position.length()
      // Slide the front palm up the wood as the push reaches full extension.
      // The wrist stays on the two-link reach sphere at the end of the stroke.
      if(side>0&&axis.lengthSq()>(a+b-.002)**2){
        const along=axis.dot(Y),disc=along*along-axis.lengthSq()+(a+b-.002)**2
        const shift=-along+Math.sign(along)*sqrt(max(0,disc))
        wrist.addScaledVector(Y,clamp(shift,-.096,.096))
        axis.subVectors(wrist,shoulder)
      }
      const len=clamp(axis.length(),.071,a+b-.0001)
      axis.normalize()
      const along=(a*a+len*len-b*b)/(2*len)
      pole.set(side*.69,-.87,-.68)
      pole.addScaledVector(axis,-pole.dot(axis)).normalize()
      elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(pole,sqrt(max(0,a*a-along*along)))
      parentQ.copy(chestQ)
      function point(o,rest,goal){
        invQ.copy(parentQ).invert()
        to.copy(goal).applyQuaternion(invQ).normalize()
        jointQ.setFromUnitVectors(from.copy(rest).normalize(),to)
        o.quaternion.slerp(jointQ,weight)
        parentQ.multiply(o.quaternion)
      }
      point(arm,fore.position,axis.subVectors(elbow,shoulder))
      point(fore,hand.position,axis.subVectors(wrist,elbow))
      hand.quaternion.slerp(invQ.copy(parentQ).invert().multiply(graspQ),weight)
    }
    function poseTool(t,snow,bank){
      const load=pulse(t,.082,.405,.486,.752)
      const cast=pulse(t,.482,.743,.762,.938)
      const forward=pulse(t,.195,.486,.512,.729)
      const working=pulse(t,.002,.114,.866,.998)
      const sweep=pulse(t,.168,.38,.52,.7)
      A.set(-.259-.042*load+.122*cast,
        1.103-(snow?.273:.058)*load-.086*cast+.047*working,
        .212+(snow?.057:.16)*forward+.056*cast)
      const contact=bank?.043:.004
      B.set(.097+.074*forward+.623*cast,
        mix(.186+.26*cast,contact,snow?sweep:pulse(t,.26,.42,.49,.603))+.138*cast,
        .756+(snow?.41:.091)*forward+.128*cast)
      Y.subVectors(A,B).normalize()
      Z.set(0,1,0).addScaledVector(Y,-Y.y).normalize()
      X.crossVectors(Y,Z).normalize()
      shaft.position.copy(B)
      shaft.quaternion.setFromRotationMatrix(frame.makeBasis(X,Y,Z))
      shaft.rotateY(.64*pulse(t,.64,.774,.826,.921))
      blade.scale.x=snow?1.56:1
      group.visible=working>.09
      gripsClosed(group.visible)
      // Conceal the tool at the action boundaries without changing the rig.
      const fade=ramp(working,.09,.87)
      shaft.scale.set(fade,fade,fade)
      shaft.position.addScaledVector(Y,(1-fade)*A.distanceTo(B))
      hips.updateMatrix();chest.updateMatrix()
      base.multiplyMatrices(hips.matrix,chest.matrix)
      chestQ.copy(hips.quaternion).multiply(chest.quaternion)
      const reach=clamp(A.distanceTo(B),.99,1.23)
      for(const leg of limbs)armIK(leg,reach-(leg.side>0?(snow?.357:.352):0),working)
      debris.visible=t>.343&&t<.973
      if(!debris.visible)return
      for(let i=0;i<17;i++){
        const u=i*.61803399%1,side=sin(i*2.39),c=cos(i*2.39)
        const release=.676+u*.067,fly=max(0,t-release)*1.95
        if(fly===0){
          payload.position.set(side*.081*(snow?1.39:1)*sqrt(u),.121+.094*c*sqrt(u),.046-.019*u)
          payload.position.applyQuaternion(shaft.quaternion).add(B)
        }else{
          payload.position.set(.669+side*.081+(1.37+u*.46)*fly,
            .667-.055*u+(.42+.41*c)*fly-4.905*fly*fly,.82+.087*c+(.08+.38*side)*fly)
        }
        payload.rotation.set(2*u+fly*8,i+fly*9,4*c)
        const size=(snow?.073:.055)*(1-.46*u)*ramp(t,.343,.476)
          *(1-ramp(t,.91,.973))*ramp(payload.position.y,-.02,.056)
        payload.scale.set(size,size*.808,size*.754)
        payload.updateMatrix()
        debris.setMatrixAt(i,payload.matrix)
        debris.setColorAt(i,tone.setHex(snow?0xdce7f1:i%3?0x794a2d:0x53331f).multiplyScalar(.83+.28*u))
      }
      debris.instanceMatrix.needsUpdate=true;debris.instanceColor.needsUpdate=true
    }
    return {group,poseTool,gripsClosed}
  }

  const wristRotation=new THREE.Quaternion(), aim=new THREE.Euler();
  const handChain=[hips,chest,limbs[1].arm,limbs[1].elbow,palm];
  // Idle gestures stay in chest space. Solve the two arm segments to keep a
  // wrist at the brow or beside the other palm on differently scaled actors.
  const axis=new THREE.Vector3(),pole=new THREE.Vector3(),fore=new THREE.Vector3()
  const orientation=new THREE.Quaternion(),target=new THREE.Quaternion(),restDir=new THREE.Vector3()
  function reachWrist(leg,x,y,z,pitch,yaw,roll,amount){
    const {arm,elbow,hand,side}=leg
    const a=elbow.position.length(),b=hand.position.length()
    axis.set(x,y,z).sub(arm.position)
    const len=clamp(axis.length(),.13,a+b-.001),along=(a*a+len*len-b*b)/(2*len)
    axis.normalize()
    pole.set(side*.78,-1,-.45)
    pole.addScaledVector(axis,-pole.dot(axis)).setLength(sqrt(max(0,a*a-along*along)))
    pole.addScaledVector(axis,along)
    fore.copy(axis).multiplyScalar(len).sub(pole)
    orientation.setFromUnitVectors(restDir.copy(elbow.position).normalize(),pole.normalize())
    arm.quaternion.slerp(orientation,amount)
    target.setFromUnitVectors(restDir.copy(hand.position).normalize(),fore.applyQuaternion(orientation.invert()).normalize())
    elbow.quaternion.slerp(target,amount)
    target.invert().multiply(orientation)
    orientation.setFromEuler(aim.set(pitch,yaw,roll,'ZXY'))
    target.multiply(orientation)
    hand.quaternion.slerp(target,amount)
  }
  const random=Math.random
  let delay=(options.villager?.84:2.45)+random()*2.35,gesture='',previous='',age=0,duration=0
  let greetingReady=true,side=1,release=0
  function atEase(dt,context,still){
    if(!context){
      if(gesture||delay<1)delay=1+random()*1.8
      gesture='';release=0
      return 0
    }
    // Let a walking gait take over promptly without snapping raised hands
    // back to the hips. Work and seated poses always have full control.
    if(!still||context.busy||release){
      if(!gesture){delay=max(delay,.95);return 0}
      release=min(1,release+dt/.22)
    }
    if(!context.near)greetingReady=true
    const greet=context.near&&greetingReady
    if(!gesture&&((delay-=dt)<=0||greet)){
      const type=context.w?.type||'',hour=context.hour??12
      const cold=/雪|霜/.test(type)||context.w?.high<6||context.cal?.season==='冬'
      const shield=/雨|风|沙尘|雹/.test(type)||type==='晴'&&hour>8&&hour<17
      const choices=['scan','loosen','stretch']
      if(!context.inside&&cold)choices.push('warm','warm','warm')
      if(!context.inside&&shield)choices.push('shade','shade','shade')
      if(greet){
        gesture='wave';greetingReady=false
      }else{
        const available=choices.filter(name=>name!==previous)
        gesture=available[Math.floor(random()*available.length)]
      }
      age=0;duration=(gesture==='wave'?1.92:2.54)+random()*.72
      side=random()<.5?-1:1
    }
    if(!gesture)return 0
    age+=dt
    const u=age/duration,k=pulse(u,0,.26,.74,1)*(1-ease(release))
    if(u>=1||release===1){
      previous=gesture;gesture='';release=0;delay=(options.villager?3.45:4.3)+random()*4.6
      return 0
    }
    if(gesture==='wave'){
      const swing=sin(u*tau*2.55)
      reachWrist(limbs[1],-.398+.063*swing,.644,.203,0,-PI/2,PI+.43*swing,k)
      head.rotation.z+=.084*k;head.rotation.x+=.095*k*sin(u*tau*2)
    }else if(gesture==='shade'){
      reachWrist(limbs[1],-.153,.683,.238,0,PI,PI/2+.08*sin(tau*u),k)
      head.rotation.x-=.08*k;chest.rotation.y+=side*.36*k*cos(PI*u)
    }else if(gesture==='warm'){
      const rub=.038*k*sin(15*age)
      for(const leg of limbs)reachWrist(leg,-.014+leg.side*.033,.32+leg.side*rub,.242+leg.side*rub,-2.24,0,0,k)
      head.rotation.x+=.39*k;chest.rotation.x+=.112*k
    }else if(gesture==='stretch'){
      chest.rotation.x-=.13*k;head.rotation.x-=.18*k;chest.rotation.z+=side*.1*k
      for(const leg of limbs){
        leg.arm.rotation.z+=leg.side*1.92*k
        leg.arm.rotation.x-=.23*k;leg.elbow.rotation.x-=.44*k
      }
    }else if(gesture==='loosen'){
      const swing=sin(2*tau*u)
      chest.rotation.y+=side*.26*swing*k;head.rotation.x+=.22*k
      for(const leg of limbs){
        leg.arm.rotation.x+=leg.side*.52*swing*k
        leg.arm.rotation.z+=leg.side*.17*k;leg.elbow.rotation.x-=.37*k
      }
    }else{
      const gaze=side*k*cos(PI*u)*1.2
      head.rotation.y+=gaze;chest.rotation.y+=.42*gaze;head.rotation.x-=.15*k
    }
    return k
  }
  let cycle=.15, velocity=0;
  return function pose(time,delta,speed,action,phase,operation,context) {
    const dt=clamp(delta||0,0,.125), t=clamp(phase||0);
    speed=clamp(speed||0,0,4.8);
    const feed=action==='feed', harvest=action==='harvest';
    const snow=operation==='yard'||operation==='clear'
    const bank=operation==='repair-potato'||operation==='repair-corn'
    const shovel=!options.villager&&harvest&&(snow||bank||operation==='ditch'||
      operation==='channel-drain'||operation==='channel-cistern'||operation==='channel-potato'||operation==='channel-corn')
    const store=action==='store', sell=action==='sell', rest=action==='rest';
    const task=feed||harvest||store||sell||rest;
    velocity += ((task?0:speed)-velocity)*(1-exp(-dt*(task?18:speed>velocity?11:14)));
    if(velocity<.0002) velocity=0;
    const walk=ramp(velocity,0,.6), run=ramp(velocity,1.7,3.02);
    const cadence=mix(.695+.308*velocity,1.047+.143*velocity,run);
    cycle=(cycle+dt*cadence*walk)%1;
    const stride=velocity/cadence, contact=.5-.25*run;
    const beat=2*(cycle%.5), mid=sin(PI*beat);
    const weight=sin(tau*cycle);
    const amplitude=walk*mix(.57,1,ramp(velocity,.35,1.57));
    const breath=sin(time*2.59+.14*sin(time*.63));
    const idle=(1-walk)*(task?0:1);
    const glance=idle*(.132*sin(time*.79)*ramp(sin(time*.73),-.39,.52)
                          +.084*sin(time*.47)+.018*sin(time*2.46));
    const pick=harvest?pulse(t,0,.39,.47,.86):0;
    const reach=harvest?pulse(t,.084,.4,.465,.89):0;
    const carry=harvest?pulse(t,.444,.736,.816,1):0;
    const down=feed?pulse(t,.016,.319,.72,1)*(1-.218*ramp(t,.375,.55)):0;
    const offer=feed?pulse(t,.021,.29,.73,.915)*(.155+.845*ramp(t,.366,.547)):0;
    const pass=(store||sell)?pulse(t,0,.27,.77,1):0;
    const give=(store||sell)?pulse(t,.255,.51,.599,.85):0;
    const stretch=rest?pulse(t,.026,.367,.549,.973):0;
    const look=task?pulse(t,0,.115,.83,1):0;
    const breathIn=breath*(task?.24:1)*(1-.57*walk);
    const bend=(shovel?.203:.457)*pick+.055*down+.042*pass+.057*give+.012*stretch;
    const back=(shovel?.083:.126)*pick+.021*down+.026*give+.018*pass;
    let sag=mix(.016+.057*(1-mid),.058+.054*cos(tau*(beat-.198)),run)*amplitude;
    for (const leg of limbs) {
      const u=(cycle+(leg.side<0?.5:0))%1;
      const planted=u<contact;
      const f=planted?u/contact:(u-contact)/(1-contact);
      // The shoe moves backwards in local space at floor speed while planted.
      const step=stride*contact;
      const forward=planted?.5-f:ease(f)-.5-.062*sin(tau*f);
      leg.advance=step*(forward-.066*run)*walk;
      const rollOff=.314+.37*run, heel=-.195+.13*run;
      leg.pitch=(planted
        ?heel*(1-ramp(f,0,.21))+rollOff*ramp(f,.735,1)
        :mix(rollOff,heel,ramp(f,.124,.906))+.36*run*sin(PI*f))*amplitude;
      const pitch=leg.pitch;
      // Radius of the ball of the shoe and heel measured around the ankle.
      const edge=sin(pitch)*(pitch>0?.181:-.067)+.086*(cos(pitch)-1);
      leg.lift=max(0,edge)+(planted?0:
        (sin(PI*f)*(.066+.165*run)+.112*run*sin(tau*f))*amplitude);
      leg.swing=cos(tau*(u-.5*contact+.25))*amplitude;
      const dz=leg.z-leg.advance;
      const fullyExtended=leg.y-sqrt(max(.01,(leg.a+leg.b-.0012-.006*amplitude)**2-dz*dz));
      if(planted) sag=max(sag,fullyExtended-leg.lift);
      else leg.lift=max(leg.lift,fullyExtended-sag);
    }
    sag+=bend;
    const sway=weight*walk*(.023-.014*run)+.011*idle*sin(time*1.143)-.019*down-.013*reach;
    hips.position.set(origin.x+sway,origin.y-sag,origin.z-back);
    const twist=cos(tau*cycle)*amplitude;
    rotate(hips,0,-.013*walk*weight,.024*twist);
    rotate(chest,
      .009*breathIn+.063*walk+.14*run+.016*mid*walk+
      (shovel?.437*pick+.225*look:1.155*pick)+.593*down+.092*offer+.136*pass+.324*give-.133*stretch,
      -.016*weight*walk+.014*idle*sin(time*.97)-.13*reach-.048*down-.06*pass,
      .114*twist+.034*idle*sin(time*.783)+(shovel?-.27*look-.192*reach+.45*carry:.135*reach)+.146*down+.071*pass);
    rotate(head,
      .016*sin(time*1.51)*idle-.006*breathIn-.052*walk-.107*run+
      (shovel?.457*look-.361*pick+.09*carry:harvest?.523*look-.295*pick+.082*carry:0)+
      (feed?.275*look-.564*down-.119*offer:0)+
      (store||sell?.26*look-.239*give:0)-.121*stretch,
      .017*weight*walk+.016*idle*sin(time*.545)-.048*carry,
      glance-.103*twist+(shovel?.32*look+.167*reach+.193*carry:-.089*reach-.125*carry)-.152*down-.059*pass+
      .111*stretch*sin(t*tau));
    for(const leg of limbs) {
      const side=leg.side, right=side<0;
      // Solve the knee from the desired ankle path, including the hip shift
      // when the player bends to pick up a potato.
      const dy=leg.z-leg.advance-back, dz=leg.y-sag-leg.lift;
      const knee=acos(clamp((dy*dy+dz*dz-leg.a**2-leg.b**2)/(2*leg.a*leg.b),-1,1));
      const thigh=atan2(dy,dz)-atan2(leg.b*sin(knee),leg.a+leg.b*cos(knee))-leg.start;
      const shin=knee-leg.end+leg.start;
      rotate(leg.thigh,thigh);
      rotate(leg.shin,shin);
      rotate(leg.foot,leg.pitch-thigh-shin);
      // Opposite arm and leg travel. Elbows fold into the sprint.
      const arms=(.322+.296*run)*leg.swing;
      const jacket=.025+.009*breathIn+.016*idle*sin(time*1.17+side);
      let upper=arms-.017*walk+.189*run-.012*idle*breath;
      let roll=-side*(jacket*(1-look)+.04*walk+.074*run+.964*stretch-.141*pass);
      let turn=-side*(.302*pass+.027*give);
      let elbow=-.109*walk-1.008*run+.228*arms-.046*idle-.67*stretch;
      let elbowTurn=0, wrist=.066*arms, wristRoll=0, wristYaw=0;
      if(right) {
        upper-=1.16*reach+.20*carry+1.222*down+.632*offer;
        roll-=.052*reach+.140*down;
        turn+=.148*reach+.156*down+.17*offer;
        elbow-=.577*reach+1.16*carry+.278*down+.094*offer;
        elbowTurn+=.20*reach+.315*carry+.094*down;
        wrist+=.183*reach+.115*carry+.377*down-.51*offer;
        wristRoll+=.381*reach+.683*carry+.82*offer;
        wristYaw+=.10*down;
      } else {
        upper-=.88*pick+.22*down;
        roll-=.152*pick+.133*down;
        turn-=.039*pick+.081*down;
        elbow-=.201*pick+.10*down;
        elbowTurn-=.207*pick+.10*down;
      }
      upper-=.324*pass+(store?.559:.79)*give+.28*stretch;
      elbow-=1.007*pass-.518*give;
      elbowTurn-=side*.292*pass;
      wristRoll-=side*.763*pass;
      rotate(leg.arm,upper,roll,turn);
      rotate(leg.elbow,elbow,0,elbowTurn);
      rotate(leg.hand,wrist,wristRoll,wristYaw);
    }
    const gestureWeight=atEase(dt,action?null:context,speed<.06&&walk<.045)
    if(options.villager)return gestureWeight
    if(shovel){
      if(!spade)spade=buildSpade()
      spade.poseTool(t,snow,bank)
    }else if(spade?.group.visible){spade.group.visible=false;spade.gripsClosed(false)}
    const amount=harvest?pulse(t,.406,.445,.91,.963)
                 :store||sell?pulse(t,.136,.237,.522,.59):0;
    potato.visible=amount>.003&&['sow-potato','harvest-potato','store','sell','seed'].includes(operation);
    if (potato.visible) potato.scale.setScalar(amount);
    const bundle=feed?pulse(t,.283,.354,.594,.738):0;
    grass.visible=bundle>.003;
    if(grass.visible){
      // Cancel wrist tilt in the player's own frame, preserving root yaw.
      wristRotation.identity();
      for(const node of handChain) wristRotation.multiply(node.quaternion);
      aim.set(.21*(1-ramp(t,.35,.54)),.035,0,'YXZ');
      grass.quaternion.setFromEuler(aim).premultiply(wristRotation.invert());
      grass.scale.setScalar(bundle);
    }
  };
}
