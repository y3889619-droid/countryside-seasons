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
  let grips,homeGrip=false
  function gripsClosed(on,rightOnly=false){
    grips??=limbs.map(leg=>{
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
    for(const [i,g] of grips.entries())if(g)g.o.geometry=on&&(!rightOnly||i===1)?g.closed:g.normal
    homeGrip=on&&rightOnly
  }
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
  // The grip lies inside the curled fingers, offset from the wrist joint.
  // Work in chest space so a turn of the shoulders never unseats either hand.
  let paddling=false,paddleIK
  function paddlePose({top,down,span,draw,press}){
    if(!paddling){gripsClosed(true);paddling=true}
    paddleIK??={grip:new THREE.Vector3(),x:new THREE.Vector3(),y:new THREE.Vector3(),z:new THREE.Vector3(),
      wrist:new THREE.Vector3(),frame:new THREE.Matrix4(),handQ:new THREE.Quaternion(),inv:new THREE.Quaternion()}
    const {grip,x,y,z,wrist,frame,handQ,inv}=paddleIK
    const sink=.045+.022*press+.009*draw
    hips.position.set(origin.x,origin.y-sink,origin.z+.029*draw)
    rotate(hips)
    rotate(chest,.196+.135*draw+.061*press,-.076,.24*draw-.09)
    rotate(head,.045-.098*draw,0,-.15*draw-.074)
    inv.copy(chest.quaternion).invert()
    for(const leg of limbs){
      const s=leg.side
      // Keep each sole planted as the torso shifts over staggered feet.
      const dz=leg.z-.135*s+.029*draw,dy=leg.y-sink
      const knee=acos(clamp((dy*dy+dz*dz-leg.a**2-leg.b**2)/(2*leg.a*leg.b),-1,1))
      const thigh=atan2(dz,dy)-atan2(leg.b*sin(knee),leg.a+leg.b*cos(knee))-leg.start
      const shin=knee-leg.end+leg.start
      rotate(leg.thigh,thigh);rotate(leg.shin,shin);rotate(leg.foot,-thigh-shin)
      grip.copy(top).addScaledVector(down,s<0?span:0).sub(hips.position).sub(chest.position).applyQuaternion(inv)
      z.copy(down).applyQuaternion(inv).multiplyScalar(s)
      // The upper elbow opens out, the lower arm draws in beside the ribs.
      y.subVectors(leg.arm.position,grip);y.y-=.2
      if(s>0){y.x+=.3;y.z+=.2}else y.x-=.08
      y.addScaledVector(z,-y.dot(z)).normalize()
      x.crossVectors(y,z)
      handQ.setFromRotationMatrix(frame.makeBasis(x,y,z))
      wrist.set(-s*.021,-.077,.011).applyQuaternion(handQ).negate().add(grip)
      reachWrist(leg,wrist.x,wrist.y,wrist.z,0,0,0,1)
      leg.hand.quaternion.multiply(handQ)
    }
  }
  const random=Math.random
  let delay=(options.villager?.84:2.45)+random()*2.35,gesture='',previous='',age=0,duration=0
  let greetingReady=true,side=1,release=0
  const idleMotion=options.villager||typeof createIdleMotion!=='function'?null:createIdleMotion(THREE,root,{hips,chest,head,origin,limbs,reachWrist})
  function atEase(dt,context,still){
    if(idleMotion)return idleMotion(dt,context,still)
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
      const choices=['scan','loosen','stretch','neck','sleeve','brow','dust','palm']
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
    }else if(gesture==='neck'){
      head.rotation.y+=side*.24*k;head.rotation.x-=.22*k
      chest.rotation.z+=side*.17*k*sin(tau*u)
      reachWrist(limbs[1],-.191,.561,-.025+.035*sin(15*age),0,-PI*.5,2.4,k)
    }else if(gesture==='sleeve'){
      chest.rotation.x+=.143*k;head.rotation.x+=.33*k
      reachWrist(limbs[0],-.042,.29,.297,0,.66,2.77,k)
      reachWrist(limbs[1],.04+.048*cos(age*9),.332,.285,0,-1.7,-.26,k)
    }else if(gesture==='brow'){
      const hand=side>0?limbs[0]:limbs[1]
      reachWrist(hand,side*(.08-.095*cos(u*PI)),.666+.028*sin(PI*u),.173,0,side*1.42,-side*1.29,k)
      head.rotation.x+=.09*k;head.rotation.y-=side*.13*k;chest.rotation.y+=side*.15*k
    }else if(gesture==='dust'){
      const sweep=sin(11*age)
      chest.rotation.x+=.32*k;head.rotation.x+=.28*k
      for(const l of limbs)reachWrist(l,.14*l.side,-.075+.068*sweep,.184-.049*sweep,.12,0,0,k)
    }else if(gesture==='palm'){
      head.rotation.x+=.44*k;head.rotation.y+=side*.17*k
      reachWrist(side>0?limbs[0]:limbs[1],.09*side,.367+.04*sin(PI*u),.319,-1.91,side*(.47+.36*sin(4*age)),0,k)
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
  // Instantiate only on the first household interaction. Props stay in the
  // farmer's frame, so they work both in the room and out on the slope.
  const homeMoves=['wood','cook','tea','fire','eat','sit','bench','pet','nap']
  let kit
  function homeProps(){
    const group=(name,parent=root)=>{
      const o=new THREE.Group();o.name=name;parent.add(o);return o
    }
    const tools=group('家用物件'),chair=group('矮凳',tools),block=group('劈柴墩',tools)
    const axe=group('斧子',palm),cup=group('茶盏',palm),bowl=group('饭碗',limbs[0].hand)
    const spoon=group('汤匙',palm),ladle=group('炒勺',palm)
    const materials=new Map(),wood=0xa76538,grain=0xe2b66f,bark=0x694331,metal=0x829299,white=0xf2efe1,blue=0x315678
    function piece(base,g,c,x,y,z){
      if(!materials.has(c))materials.set(c,new THREE.MeshStandardMaterial({color:c,roughness:c===metal?.31:.76}))
      const o=new THREE.Mesh(g,materials.get(c));o.castShadow=o.receiveShadow=true
      base.add(o);o.position.set(x,y,z);return o
    }
    const box=(o,x,y,z,w,h,d,c)=>piece(o,new THREE.BoxGeometry(w,h,d),c,x,y,z)
    const cyl=(o,x,y,z,r,h,c,b=r,arc=tau)=>piece(o,new THREE.CylinderGeometry(r,b,h,18,1,false,0,arc),c,x,y,z)
    for(const s of [-1,1]){
      for(const d of [-1,1])box(chair,s*.135,.21,d*.12,.051,.41,.046,wood)
      box(chair,0,.18,s*.12,.28,.035,.045,bark)
      box(chair,.093*s,.422,0,.184,.052,.365,wood)
    }
    chair.position.z=-.043
    for(const [base,r,h] of [[cup,.061,.079],[bowl,.104,.089]]){
      cyl(base,0,0,0,r,h,white,r*.61)
      cyl(base,0,h*.455,0,r+.001,.008,blue)
      cyl(base,0,h*.51,0,r*.9,.004,base===cup?0x8c4617:0xdda144)
      cyl(base,0,-h*.49,0,r*.63,.012,blue)
    }
    for(let i=0;i<10;i++)box(bowl,.061*cos(2.4*i),.049,.061*sin(2.4*i),.022,.016,.025,[0xf1da9e,0xac5b32,0x748443][i%3]).rotation.y=i*1.1
    for(const [base,l,r] of [[spoon,.121,.022],[ladle,.42,.076]]){
      cyl(base,0,0,l*.42,.011,l,base===spoon?metal:wood).rotation.x=PI/2
      piece(base,new THREE.SphereGeometry(r,12,8),metal,0,0,l).scale.set(1,.45,1.3)
    }
    cyl(block,0,.146,0,.194,.292,bark,.216)
    cyl(block,0,.297,0,.188,.013,grain)
    for(let i=1;i<5;i++){
      const ring=piece(block,new THREE.TorusGeometry(i*.041,.002,4,28),wood,0,.304,0)
      ring.rotation.x=PI/2
    }
    const halves=[-1,1].map(s=>{
      const half=group('劈开的木段',block)
      for(const [y,h,r,c] of [[.116,.232,.092,bark],[.234,.007,.088,grain]])
        cyl(half,0,y,0,r,h,c,r,PI).rotation.y=s<0?PI:0
      box(half,0,.116,0,.003,.232,.173,grain)
      return half
    })
    cyl(axe,0,0,.24,.022,.686,wood).rotation.x=PI/2
    box(axe,0,0,.541,.067,.116,.094,0x485257)
    box(axe,0,-.074,.541,.045,.064,.13,metal)
    box(axe,0,-.105,.541,.016,.011,.136,0xdfe7e1)
    const props=[chair,block,axe,cup,bowl,spoon,ladle]
    const inverse=new THREE.Quaternion()
    function hold(o,x,y,z,tilt=0,yaw=0){
      o.visible=true;o.position.set(x,y,z)
      inverse.identity()
      for(let node=o.parent;node!==root;node=node.parent)inverse.premultiply(node.quaternion)
      aim.set(tilt,yaw,0,'YXZ')
      o.quaternion.setFromEuler(aim).premultiply(inverse.invert())
    }
    const shoulder=new THREE.Vector3(),wrist=new THREE.Vector3(),pole=new THREE.Vector3()
    const direction=new THREE.Vector3(),joint=new THREE.Vector3(),local=new THREE.Vector3()
    const base=new THREE.Quaternion(),want=new THREE.Quaternion(),goal=new THREE.Quaternion()
    // Two-link arm solution. Aim at the actual cup, cat's fur or ladle grip
    // instead of moving the forearm through an approximate arc.
    function reach(leg,x,y,z,pitch,weight){
      const {arm,elbow,hand,side}=leg
      base.copy(hips.quaternion).multiply(chest.quaternion)
      shoulder.copy(arm.position).applyQuaternion(base).add(local.copy(chest.position).applyQuaternion(hips.quaternion)).add(hips.position)
      want.setFromEuler(aim.set(pitch,0,0))
      wrist.set(x,y,z).sub(local.set(0,-.075,.015).applyQuaternion(want))
      direction.subVectors(wrist,shoulder)
      const a=elbow.position.length(),b=hand.position.length(),distance=clamp(direction.length(),.084,a+b-.0001)
      const projection=(a*a+distance*distance-b*b)/(2*distance)
      direction.normalize();pole.set(side*.64,-.82,side>0?-.48:-.69)
      pole.addScaledVector(direction,-pole.dot(direction)).normalize()
      joint.copy(shoulder).addScaledVector(direction,projection).addScaledVector(pole,sqrt(max(0,a*a-projection*projection)))
      function point(node,rest,from,to){
        local.subVectors(to,from).applyQuaternion(inverse.copy(base).invert()).normalize()
        node.quaternion.slerp(goal.setFromUnitVectors(direction.copy(rest).normalize(),local),weight)
        base.multiply(node.quaternion)
      }
      point(arm,elbow.position,shoulder,joint)
      point(elbow,hand.position,joint,wrist)
      hand.quaternion.slerp(inverse.copy(base).invert().multiply(want),weight)
    }
    const eyes=part('人像 · 双眼')
    const lids=new THREE.Group()
    head.add(lids);lids.visible=false
    if(eyes&&!options.villager){
      for(const side of [-1,1]){
        const c=.003+side*.034
        const skin=new THREE.Mesh(new THREE.SphereGeometry(1,16,9),new THREE.MeshStandardMaterial({color:0xb47751,roughness:.82}))
        skin.position.set(c,.16,.113);skin.scale.set(.021,.014,.0105);lids.add(skin)
        const path=new THREE.CatmullRomCurve3([new THREE.Vector3(c-.017,.159,.12),new THREE.Vector3(c,.156,.1235),new THREE.Vector3(c+.017,.159,.119)])
        lids.add(new THREE.Mesh(new THREE.TubeGeometry(path,10,.00135,6,false),new THREE.MeshBasicMaterial({color:0x4e3223})))
      }
    }
    // Buttocks land on the edge first. Fold each knee and lift the heel
    // before sliding backwards. Reverse the sequence to put feet down.
    function onQuilt(id,p,time){
      const nap=id==='nap'
      const u=nap?(p<=.66?p:(p<.762?.66:mix(.66,.246,(p-.762)/.137))):p
      const seated=nap?pulse(p,.015,.19,.899,.997):pulse(p,.015,.19,.846,.997)
      const lift=nap?pulse(u,.27,.372,.446,.585):0
      const slide=nap?ramp(u,.339,.511):0
      const lie=nap?ramp(u,.418,.577):0
      const rest=nap?ramp(u,.491,.58):0
      const sleepy=nap?ramp(u,.515,.57):0
      const breath=sin(time*1.69+.32*sin(time*.67)),shift=sin(time*.58)
      const pat=seated*(1-lie)*(root.userData.rub||0),nudge=root.userData.nudge||0
      const scale=1/(root.scale.y||1)
      const rise=.051*sin(PI*seated)
      hips.position.set(origin.x+.015*lie,mix(origin.y,(.838+.016*slide+rise+.026*lift)*scale,seated),
                         origin.z-(.81*seated+.884*slide)*scale)
      const a=-1.555*lie
      rotate(hips,a,.026*lie,-.041*lie)
      rotate(chest,.112*seated*(1-lie)+.071*rest+.024*pat+breath*.012*seated,.15*pat+.095*rest,-.032*pat)
      rotate(head,.26*seated-.137*lie+.086*pat+.014*breath*seated,.023*seated*shift,.68*pat+.65*rest-.086*seated+.068*shift*rest)
      if(eyes){eyes.visible=sleepy<.6;lids.visible=!eyes.visible}
      for(const leg of limbs){
        const s=leg.side,delay=s<0?.046:0
        const high=nap?pulse(u,.256+delay,.346+delay,.414+delay,.558+delay*.42):0
        const stretch=nap?ramp(u,.312+delay,.446+delay):0
        const bend=seated-stretch
        const knee=rest*(s>0?.34:.17)
        rotate(leg.thigh,-1.574*seated-.684*high-knee-a,-s*(.092*seated+.121*high),-s*.024*seated)
        rotate(leg.shin,1.58*bend+high*.64+2.06*knee)
        rotate(leg.foot,.095*bend+.18*stretch-.33*high)
        const brace=nap?pulse(u,.252,.345,.456,.556):0
        const right=s<0
        rotate(leg.arm,-.33*seated+.84*brace+.27*rest+.012*breath*rest,-s*(.16*seated+.14*brace+.10*rest),s*.08*rest)
        rotate(leg.elbow,-.98*seated+.78*brace-(right?.59:.33)*rest,0,-s*(.14*seated+.63*rest))
        rotate(leg.hand,-.17*rest,-s*.21*seated,.06*shift*rest)
        const planted=nap?pulse(u,.215,.29,.479,.535):0
        if(planted)reach(leg,.344*s,(.752+.302*(1-ramp(u,.252,.326))+.047*ramp(u,.462,.509))*scale,hips.position.z-.181+.205*lie+.39*(1-ramp(u,.235,.323)),-1.41,planted)
      }
      if(pat)reach(limbs[0],.445,1.022+.016*nudge,-.766+.052*nudge,-1.39,pat)
      chair.visible=false
      if(homeGrip)gripsClosed(false)
      homeGrip=false
    }
    function pose(id,p,time,inside){
      for(const o of props)o.visible=false
      if(id==='nap'||id==='pet')return onQuilt(id,p,time)
      if(lids.visible){lids.visible=false;if(eyes)eyes.visible=true}
      if(!id)return
      const chopping=id==='wood',cooking=id==='cook',tea=id==='tea',eat=id==='eat'
      const nap=id==='nap',pet=id==='pet'||nap,onBed=pet
      const sit=!chopping&&!cooking&&(inside||!eat)
      const weight=pulse(p,0,.19,.846,1),w=weight
      const sleep=nap?pulse(p,.41,.59,.8,.946):0
      const pat=pet?w*(1-sleep)*(root.userData.rub||0):0
      const nudge=root.userData.nudge||0
      const sip=tea?pulse(p,.38,.54,.68,.78):eat?pulse(p,.24,.36,.4,.51)+pulse(p,.51,.65,.69,.81):0
      const warm=id==='fire'?w:0,stir=cooking?pulse(p,.15,.32,.78,.93):0
      const rubHands=warm*ramp(sin(time*.95+.6*sin(time*.49)),.19,.93)
      const blink=sin(time*3.3)
      const swing=chopping?pulse(p,.32,.49,.598,.95):0
      const lift=chopping?pulse(p,.04,.29,.35,.51):0
      const seated=sit?w:0
      const scale=1/(root.scale.y||1)
      const sofa=inside&&(id==='sit'||eat)&&root.userData.lounge
      hips.position.set(origin.x,mix(origin.y,(sofa?.571:.583)*scale,seated)-.02*swing,
        origin.z-(onBed?( .863*seated+.89*sleep)*scale:seated*.04))
      // A foot dangling from the kang gradually comes to rest on the mat.
      rotate(hips,-1.53*sleep,.112*sleep,.062*sleep)
      const quiet=id==='sit'||id==='bench'
      const settle=quiet?seated*(.5+.5*sin(time*.47+.5*sin(time*.71))):0
      rotate(chest,.35*swing-.1*lift+cooking*(.21*w+.17*stir)+warm*.29+seated*(.09+.016*blink)-sleep*(.09+.018*blink)+.06*pat-.11*settle,
        pat*(.16+.03*nudge),-.11*swing+.15*stir*sin(6*PI*p))
      rotate(head,(quiet?.075:.25)*w-.19*warm+.18*pat-.38*sip-.17*sleep-.3*lift,.025*blink*w+.038*settle,.96*pat+.57*sleep-.07*w)
      for(const leg of limbs){
        const s=leg.side,right=s<0
        const bend=seated-sleep
        rotate(leg.thigh,-1.47*bend-.13*swing,-s*.094*seated,s*.123*seated)
        rotate(leg.shin,1.51*bend+.23*swing)
        rotate(leg.foot,.095*bend-.092*swing)
        let arm=-.42*seated,elbow=-.88*seated,turn=-s*.18*w,roll=-s*.05*w
        if(chopping){
          arm=right?-.46*w-2.06*lift-.51*swing:-.21*w-.7*lift
          elbow=right?-.44*w-.29*lift:-.32*w
          turn=-s*.12*w
        }else if(cooking){
          arm=right?-1.23*w-.23*stir-.11*stir*cos(p*6*PI):-.47*w
          elbow=right?-.42*w:-.59*w;turn=right?(.36+.26*sin(p*6*PI))*w:-.14*w
        }else if(quiet){
          arm=-.31*seated-.058*settle;elbow=-.80*seated+.11*settle;turn=-s*.14*seated
        }else if(eat||tea){
          arm=right?-.62*w-.47*sip:-.47*w
          elbow=right?-1.2*w-1.03*sip:-1.22*w
          turn=-s*(.31*w+.02*sip)
        }else if(warm){
          arm=-(1.42+.071*sin(time*3+s))*warm+.57*rubHands
          elbow=-.42*warm-.55*rubHands;turn=-s*(.17*warm+.17*rubHands)
        }else if(pet){
          if(!right){arm+=(-.14+.19*nudge)*pat;elbow+=(.65+.05*nudge)*pat;turn=.3*pat;roll=-.02*pat}
          arm+=(right?.50:.32)*sleep;elbow+=(right?.86:.49)*sleep;roll+=.22*sleep
        }
        rotate(leg.arm,arm,roll,turn)
        rotate(leg.elbow,elbow,0,-s*.11*w)
        rotate(leg.hand,warm*.12,-s*.25*w,-s*.16*warm)
        if(rubHands)reach(leg,s*.047,.985+s*.027*sin(time*12),.44+s*.048*sin(time*12),-1.43,rubHands)
      }
      if(pat)reach(limbs[0],.445,1.022+.016*nudge,-.766+.052*nudge,-1.39,pat)
      if(tea)reach(limbs[1],-.158+.095*sip,.897+.245*sip,.345-.165*sip,-1.73-.85*sip,w)
      if(eat)reach(limbs[1],-.045-.041*sip,.967+.192*sip,.404-.192*sip,-1.42-.87*sip,w)
      if(cooking)reach(limbs[1],-.132+.07*cos(p*6*PI),1.296+.035*sin(6*PI*p),.62+.058*sin(p*6*PI),-.16,stir)
      chair.visible=sit&&!onBed&&!sofa&&id!=='bench'&&w>.015
      const grasp=(w>.6&&(tea||cooking||eat))||(w>.025&&chopping)
      if(homeGrip!==grasp)gripsClosed(grasp,true)
      if(w>.6){
        if(tea)hold(cup,.055,-.075,.015,-.48*sip)
        if(eat){hold(bowl,-.064,-.071,.029);hold(spoon,.014,-.075,.018,.31-.26*sip,1.47+.89*sip)}
        if(cooking)hold(ladle,.021,-.073,.015,.57-.073*sin(p*PI*6),.24+.13*cos(p*6*PI))
      }
      if(!chopping||w<.025)return
      block.visible=true
      // Anchor the chopping block at blade contact. The two halves rotate
      // around their feet, then drop apart after the blade strikes.
      hold(axe,.026,-.076,.02,.08-1.85*lift+.81*swing)
      block.position.set(-.25,0,.94)
      const split=ramp(p,.5,.707)
      halves.forEach((o,i)=>{
        const s=i?1:-1
        o.rotation.z=-s*split*1.37
        o.position.set(s*.164*split,.305-.21*ramp(p,.66,.81),s*.035*split)
      })
    }
    return {pose}
  }
  let cycle=.15, velocity=0;
  function restPose(id,phase,time,context){
    if(id==='style')return
    const prone=id==='lie',standing=id==='pee'
    const breath=sin(time*2.05),k=ease(phase)
    if(standing||id==='wc'){
      // Look around before settling. Keep the soles planted while the hips
      // move with the knees. Lean on both thighs, then brush off the trousers.
      const age=context.progressTime||0,up=context.rising
      const bend=standing?0:ramp(phase,.17,.95)
      const rock=sin(age*4.46)*pulse(age,1.2,1.45,3.92,4.32)
      const huff=pulse(age,1.64,2.14,2.3,2.78)+.65*pulse(age,2.9,3.25,3.43,3.83)
      const brush=up?pulse(phase,.02,.19,.4,.61):0
      const glance=up?0:.81*pulse(age,.03,.24,.38,.58)-.84*pulse(age,.32,.68,.83,1.15)
      const thigh=standing?(-.115-.13*brush)*k:(-2.053-.07*huff+.041*rock)*bend
      const shin=standing?.19*k:2.47*bend
      const drop=.796-.396*cos(thigh-.065)-.4*cos(thigh+shin+.057)
      hips.position.set(origin.x+(standing?.043:.023)*k*rock,origin.y-drop+.014*bend,
        origin.z+.396*sin(thigh-.065)+.4*sin(thigh+shin+.057)+.003)
      rotate(hips,0,.027*k*rock,0)
      rotate(chest,standing?-.097*k+.15*brush+.054*rock:.523*bend+.105*huff-.07*rock,
        .052*k*rock,.27*glance+.075*rock*k)
      rotate(head,-.355*bend+.24*k*(standing?.56+.48*sin(age*4.2):huff)-.12*rock,
        .056*k*rock,glance-.23*rock*k)
      for(const l of limbs){
        const s=l.side
        rotate(l.thigh,thigh,-s*(.072*k+.083*bend),s*(.29*bend+.08*k))
        rotate(l.shin,shin)
        rotate(l.foot,-thigh-shin+.066*bend,s*.035*bend,-s*.04*k)
        rotate(l.arm,-.42*bend,-s*.12*k,s*.1*k)
        rotate(l.elbow,-.25*k-.43*bend,0,-s*.14*k)
        const pat=brush*(.5+.5*sin(phase*25.+s*1.27))
        if(standing){
          const high=s<0?1:0
          reachWrist(l,s*(.153+.047*high+.04*pat),.035+.049*high-.136*pat,
            .143-.166*high+.014*rock,-.42,s*.92,s*.42,k)
        }else{
          reachWrist(l,s*(.215+.031*rock),.174+.073*huff-.125*pat,
            .281-.181*pat-.057*huff,-1.26,s*.15,-s*.42,k)
        }
      }
      return
    }
    if(id==='groundSit'){
      const rest=ramp(phase,.34,1),fold=pulse(phase,0,.42,.42,.99)
      const tilt=context.incline*rest
      hips.position.set(origin.x,mix(origin.y,.126,k),origin.z-.24*k)
      rotate(hips,tilt-.08*k,-context.bank*rest,.015*k)
      rotate(chest,.5*fold+.10*rest+.022*breath,0,.06*rest)
      rotate(head,-.34*fold+.032*breath,.045*rest,.31*sin(time*.87)*rest)
      for(const l of limbs){
        const s=l.side,raised=s>0
        const thigh=-1.686*k-(raised?.45:.035)*rest-.35*fold
        const shin=2.29*fold+(raised?1.23:.32)*rest
        rotate(l.thigh,thigh,-s*.09*k,s*(raised?.26:.17)*k)
        rotate(l.shin,shin)
        rotate(l.foot,-thigh-shin-1.15*rest,s*.06*k)
        rotate(l.arm,-.56*fold+(raised?-.97:.28)*rest,-s*(.04+.29*rest),-.09*s*rest)
        rotate(l.elbow,-.11-.69*fold-(raised?.58:.03)*rest,0,-.23*s*rest)
        rotate(l.hand,(raised?.2:-.75)*rest,0,s*.12*k)
      }
      return
    }
    const squat=prone?pulse(phase,0,.34,.42,.82):k
    const lean=prone?ramp(phase,.32,1):0
    const settle=squat*(1-lean)
    const tip=lean*(-1.516+context.incline)
    const look=sin(time*.66)
    const thigh=-2.012*settle,shin=2.51*settle
    const sink=(.796-.398*(cos(thigh-.064)+cos(thigh+shin+.058)))
    hips.position.set(origin.x,mix(origin.y-sink,.139+.004*breath,lean),origin.z-.19*settle)
    rotate(hips,tip,-context.bank*lean,.02*settle*look)
    rotate(chest,.019*breath+.49*settle-.03*lean,-.025*look*settle,-.07*settle)
    rotate(head,-.33*settle+.10*lean,.041*look*k,.26*look*k)
    for(const l of limbs){
      const s=l.side,up=lean*(s>0?1:0)
      rotate(l.thigh,thigh-.59*up,-s*(.16*settle+.073*lean),s*(.22*settle+.08*lean))
      rotate(l.shin,shin+1.17*up)
      rotate(l.foot,-thigh-shin+.12*lean-.62*up,0,.06*s*lean)
      rotate(l.arm,(-.77*settle+.03*lean),-s*(.041+.16*settle+.29*lean),-s*.11*k)
      rotate(l.elbow,-.12-.62*settle-(s>0?.04:1.87)*lean,0,-s*(.43*settle+.6*lean))
      rotate(l.hand,.15*k,s*.14*k)

      if(s<0&&lean>.001)reachWrist(l,.01,.085,.185,0,-.6,.71,lean)
    }
  }
  const jumpQ=new THREE.Quaternion(),support=new THREE.Vector3(),torsoInv=new THREE.Quaternion()
  function jumpPose(m,time){
    const tree=m.kind==='tree',vault=m.kind==='vault',t=m.p
    const phase=m.t,air=tree||vault?0:sin(PI*t)
    const weight=tree?ramp(t,0,.155):vault?pulse(t,0,.127,.904,1):
      ramp(phase,0,.068)*(m.landed?1-ramp(m.recover,0,.124):1)
    const compress=tree?0:vault?pulse(t,0,.079,.087,.21)+pulse(t,.77,.866,.898,1):
      pulse(phase,0,.068,.074,.17)+(m.landed?pulse(m.recover,0,.042,.047,.13):0)
    const fold=vault?pulse(t,.146,.398,.608,.825):0
    const brace=vault?pulse(t,.122,.254,.49,.653):0
    const gripping=tree?ramp(t,.105,.24):0
    const pull=tree?sin(m.beat)*(1-m.hold)+m.hold*(.17+.045*sin(time*1.71)):0
    const advance=tree?sin(m.beat+.71)*(1-m.hold)+m.hold*.32:0
    const sink=.114*compress+.528*fold+.036*gripping
    const back=.097*compress+.055*fold+.022*gripping
    hips.position.set(mix(hips.position.x,origin.x+.037*pull-.031*fold,weight),
      mix(hips.position.y,origin.y-sink,weight),mix(hips.position.z,origin.z-back,weight))
    function curve(joint,pitch,roll=0,yaw=0){
      joint.quaternion.slerp(jumpQ.setFromEuler(aim.set(pitch,yaw,-roll,'YZX')),weight)
    }
    curve(hips,0,.023*pull-.082*fold,.082*air+.163*fold)
    curve(chest,.32*compress+.21*air+1.08*fold+.183*brace*(1-fold)+.166*gripping,
      .054*pull+.064*fold,-.17*air-.234*fold-.168*pull)
    curve(head,-.17*compress-.124*air-.724*fold-.276*gripping+.16*(m.hold||0),.04*pull,-.08*fold)
    if(tree||vault)torsoInv.copy(chest.quaternion).invert()
    for(const l of limbs){
      const s=l.side
      // Bend under the centre of mass, drive the lead knee up and allow the
      // trailing shin and opposite shoulder to follow through on take-off.
      let thigh=-.693*compress-air*(s>0?1.21+.27*m.run:.17+.26*m.run)
      let knee=1.074*compress+air*(s>0?.89:1.14+.41*m.run)
      let sole=-thigh-knee+.16*air
      if(tree){
        thigh=(-1.06+.48*advance*s)*gripping
        knee=(1.31-.578*advance*s)*gripping
        sole=-.7*gripping
      }else if(vault){
        const tuck=pulse(t,s>0?.118:.194,.392,.598,s>0?.762:.82)
        thigh-=2.23*tuck
        knee+=2.48*tuck
        sole=-thigh-knee+.21*tuck
      }
      curve(l.thigh,thigh,-s*(.12*air+.24*fold+.19*gripping+.05*compress),s*.095*fold)
      curve(l.shin,knee)
      curve(l.foot,sole)
      curve(l.arm,.54*compress+.18*air+.79*air*s-.59*brace-1.29*gripping,
        -s*(.043+.31*air+.19*fold+.24*gripping),-.16*s*gripping)
      curve(l.elbow,-.35*compress-(.82-.22*s)*air-.58*gripping-.59*brace)
      curve(l.hand,-.47*brace,-.1*s*air)
      // Convert the wall cap or trunk grip from the farmer's local frame to
      // chest space before solving both arm links. No detached hand props.
      if(gripping||brace){
        if(tree){
          const radius=m.tree.radius
          support.set(s*(.038+.76*radius),1.41+.254*pull*s,m.gap-.62*radius-.054)
        }else support.set(s*.233,m.cap+.082,m.toWall+.044)
        support.sub(hips.position).applyQuaternion(jumpQ.copy(hips.quaternion).invert())
          .sub(chest.position).applyQuaternion(torsoInv)
        reachWrist(l,support.x,support.y,support.z,tree?-.89:-1.47,tree?-.75*s:0,-.25*s,weight*(gripping||brace))
      }
    }
  }
  return function pose(time,delta,speed,action,phase,operation,context) {
    const dt=clamp(delta||0,0,.125), t=clamp(phase||0);
    speed=clamp(speed||0,0,8.1);
    const feed=action==='feed', harvest=action==='harvest';
    const snow=operation==='yard'||operation==='clear'
    const bank=operation==='repair-potato'||operation==='repair-corn'
    const shovel=!options.villager&&harvest&&(snow||bank||operation==='scrape'||operation==='ditch'||
      operation==='channel-drain'||operation==='channel-cistern'||operation==='channel-potato'||operation==='channel-corn')
    const store=action==='store', sell=action==='sell', rest=action==='rest';
    const move=!options.villager&&homeMoves.includes(operation)&&!(operation==='eat'&&!context?.inside)?operation:'';
    const task=feed||harvest||store||sell||rest||move||action==='personal';
    velocity += ((task?0:speed)-velocity)*(1-exp(-dt*(task?18:speed>velocity?11:14)));
    if(velocity<.0002) velocity=0;
    const walk=ramp(velocity,0,.6), run=ramp(velocity,2.14,4.57);
    const grade=(context?.grade||0)*walk,uphill=max(0,grade)
    const cadence=mix(.637+.305*velocity,1.13+.135*velocity,run)*(1+.13*abs(grade)+.017*sin(time*1.2));
    cycle=(cycle+dt*cadence*walk)%1;
    const stride=velocity/cadence, contact=.5-.25*run-.05*ramp(velocity,5,8);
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
    const snap=operation==='snap';
    const bend=(snap?.062:shovel?.203:.457)*pick+.055*down+.042*pass+.057*give+.012*stretch;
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
        (sin(PI*f)*(.079+.159*run+.08*uphill)+.112*run*sin(tau*f))*amplitude);
      leg.lift+=grade*leg.advance;
      leg.pitch-=grade*.69;
      leg.swing=cos(tau*(u-.5*contact+.221))*amplitude;
      const dz=leg.z-leg.advance;
      const fullyExtended=leg.y-sqrt(max(.01,(leg.a+leg.b-.0012-.006*amplitude)**2-dz*dz));
      if(planted) sag=max(sag,fullyExtended-leg.lift);
      else leg.lift=max(leg.lift,fullyExtended-sag);
    }
    sag+=bend;
    const sway=weight*walk*(.032-.021*run)+.011*idle*sin(time*1.143)-.019*down-.013*reach;
    hips.position.set(origin.x+sway,origin.y-sag,origin.z-back);
    const twist=cos(tau*cycle)*amplitude;
    rotate(hips,0,-.013*walk*weight,-.054*twist);
    rotate(chest,
      .009*breathIn+.079*walk+.205*run+.035*mid*walk+.39*uphill+
      (snap?.34*pick:shovel?.437*pick+.225*look:1.155*pick)+.593*down+.092*offer+.136*pass+.324*give-.133*stretch,
      -.016*weight*walk+.014*idle*sin(time*.97)-.13*reach-.048*down-.06*pass,
      .169*twist+.034*idle*sin(time*.783)+(shovel?-.27*look-.192*reach+.45*carry:.135*reach)+.146*down+.071*pass);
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
      const arms=(.396+.327*run+.056*uphill)*leg.swing;
      const jacket=.025+.009*breathIn+.016*idle*sin(time*1.17+side);
      let upper=arms-.017*walk+.189*run-.012*idle*breath;
      let roll=-side*(jacket*(1-look)+.04*walk+.074*run+.964*stretch-.141*pass);
      let turn=-side*(.302*pass+.027*give);
      let elbow=-.215*walk-.921*run+.34*arms-.046*idle-.67*stretch;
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
    if(paddling&&action!=='paddle'){gripsClosed(false);paddling=false}
    if(homeGrip&&!move)gripsClosed(false)
    if(shovel){
      if(!spade)spade=buildSpade()
      spade.poseTool(t,snow,bank)
    }else if(spade?.group.visible){spade.group.visible=false;spade.gripsClosed(false)}
    const amount=operation==='sow-potato'?pulse(t,.05,.16,.34,.4):harvest?pulse(t,.406,.445,.91,.963)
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
    if(move&&!kit){kit=homeProps();root.traverse(o=>o.layers.enable(3))}
    if(kit)kit.pose(move,t,time,context?.inside)
    if(action==='paddle')paddlePose(context)
    if(snap){
      for(const l of limbs)reachWrist(l,l.side*.087,.24+(l.side>0?.08:-.18*t),.46-.13*carry,0,0,0,look)
    }
    if(action==='personal')restPose(operation,t,time,context)
    if(context?.jump)jumpPose(context.jump,time)
    if(context?.door?.handle){
      const a=context.door.handle,b=ramp(context.door.clock,.29,.68)
      chest.rotation.x+=.143*a;head.rotation.x+=.09*a
      reachWrist(limbs[1],-.105-.283*b,.108+.09*b,.533-.242*b,-1.36,.37,.144,a)
    }
  };
}
