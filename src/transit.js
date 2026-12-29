// Ground coordinates follow the Blender survey (+Y north). The trike's nose is +Z in Three.
function createTransit(THREE,scene,world,camera,root,height,sites){
  const T=THREE,V=T.Vector3,Q=T.Quaternion, {abs,max,min,hypot,atan2,sin,cos,PI}=Math;
  const clamp=(x,a=0,b=1)=>max(a,min(x,b)),smooth=t=>(t=clamp(t),t*t*(3-2*t));
  const mix=(a,b,t)=>a+(b-a)*t, wrap=x=>atan2(sin(x),cos(x));
  const car=world.getObjectByName('Trike'),part=n=>root.getObjectByName(n);
  // GLTFLoader sanitizes spaces in Blender node names when importing the GLB.
  const wheels=['Trike_Front wheel','Trike_Rear wheel L','Trike_Rear wheel R'].map(n=>
    car.getObjectByName(n.replaceAll(' ','_'))||car.getObjectByName(n));
  const steering=car.getObjectByName('Trike_Steering');
  const hips=part('Hips'),chest=part('Chest'),head=part('Head');
  const limbs=['_L','_R'].map((suffix,i)=>({
    side:i?-1:1,arm:part('UpperArm'+suffix),elbow:part('Forearm'+suffix),hand:part('Hand'+suffix),
    thigh:part('Thigh'+suffix),shin:part('Shin'+suffix),foot:part('Foot'+suffix)
  }));
  const joints=[root,hips,chest,head,...limbs.flatMap(l=>[l.arm,l.elbow,l.hand,l.thigh,l.shin,l.foot]),
    part('HeldPotato'),part('HeldForage')].filter(Boolean);
  const nodes=[[-145,-10],[-90,-10],[-43,-11],[-25,-13],[-12,-15.18],[0,-16],[12,-14.81],[24,-12.7],[32,-12.35],[43,-15.47],[60,-21],[84,-25],[106,-22],[124,-43.38],[128,-48.7],[132,-51.55],[136.3,-53.24],[139,-54.16]];
  // Use uniform Catmull-Rom exactly as in scene.py. Invert x once, then query the table.
  const spline=new T.CatmullRomCurve3(nodes.map(([x,y])=>new V(x,y,0)),false,'catmullrom',.5);
  const roadPoints=spline.getPoints(8400);
  function road(x){
    let l=0,r=roadPoints.length-1;
    while(r-l>1){const k=(l+r)>>1;if(roadPoints[k].x<=x)l=k;else r=k}
    const a=roadPoints[l],b=roadPoints[r];
    return mix(a.y,b.y,(x-a.x)/(b.x-a.x));
  }
  const stops=new Map([['home',{id:'home',x:0,y:-16,px:-6.12,py:-1.49,yaw:52*PI/180}]]);
  const ramps=[];
  for(const site of sites){
    const x=site.roadX,y=road(x),s=Math.sign(site.y-y),edge=site.bounds[s>0?2:3];
    const station={id:site.id,x,y,s,edge,z:site.z,px:x,py:edge-s*2.08,yaw:s>0?0:PI};
    stops.set(site.id,station);ramps.push(station);
  }
  function rampStart(p,x){
    return road(x)+p.s*1.48*Math.hypot(1,(road(x+.3)-road(x-.3))/.6);
  }
  function rampGrade(p,x,y){
    const start=rampStart(p,x),t=clamp((y-start)/(p.edge-start));
    const f=.69*t+.31*smooth(t);
    return max(height(x,y)+.052,mix(height(x,start)+.058,p.z-.002,f));
  }
  // One continuous cap per drive, with side retaining walls, edge stripes and marker posts.
  for(const p of ramps){
    const verts=[],colors=[],faces=[],tint=new T.Color(),half=1.97;
    function point(x,y,z,c){verts.push(x,z,-y);tint.setHex(c);colors.push(tint.r,tint.g,tint.b)}
    const columns=[-half,-half,-1.79,-1.697,-.88,0,.88,1.697,1.79,half,half];
    const n=columns.length;
    for(let i=0;i<=24;i++){
      for(let j=0;j<n;j++){
        const x=p.x+columns[j],y=mix(rampStart(p,x),p.edge+p.s*.013,i/24);
        const side=j===0||j===n-1;
        point(x,y,side?height(x,y)-.21:rampGrade(p,x,y),side?0x756752:0xb7a98f);
        if(i&&j){
          const k=verts.length/3-1;
          faces.push(k-n-1,k-n,k,k,k-1,k-n-1);
        }
      }
    }
    function quad(a,b,c,d,tone){
      const k=verts.length/3;
      for(const v of [a,b,c,d])point(...v,tone);
      faces.push(k,k+1,k+2,k,k+2,k+3);
    }
    for(const side of [-1,1]){
      const pointAt=(u,t,z)=>{
        const x=p.x+side*u,y=mix(rampStart(p,x),p.edge,t);
        return [x,y,rampGrade(p,x,y)+z];
      };
      for(let i=0;i<24;i++)quad(pointAt(1.79,i/24,.008),pointAt(1.697,i/24,.008),
        pointAt(1.697,(i+1)/24,.008),pointAt(1.79,(i+1)/24,.008),0xe5d7af);
      for(const t of [.44,.93]){
        const [x,y,z]=pointAt(1.876,t,0),r=.073;
        const ring=[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]];
        for(const [lo,hi,c] of [[-.1,.34,0x777066],[.34,.48,0xf1dec0],[.48,.57,0xbd612f],[.57,.63,0xe4d2ac]]){
          for(let k=0;k<4;k++){
            const a=ring[k],b=ring[(k+1)%4];
            quad([...a,z+lo],[...b,z+lo],[...b,z+hi],[...a,z+hi],c);
          }
        }
        quad(...ring.map(pt=>[...pt,z+.63]),0xc8b594);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(faces);geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide}));
    mesh.name='Driveway_'+p.id;mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  }
  function surface(x,y){
    for(const site of sites){
      const [l,r,b,t]=site.bounds;
      if(x>=l&&x<=r&&y>=b&&y<=t)return site.z;
    }
    for(const p of ramps)
      if(abs(x-p.x)<=1.97&&p.s*(y-rampStart(p,x))>=0&&p.s*(y-p.edge)<=0)return rampGrade(p,x,y);
    // Raised stoops under the tiled elevations, including the kitchen landing.
    if((x>=-3.49&&x<=6.02||x>=7.91&&x<=9.33)&&y>=-1.05&&y<=-.22)return .42;
    if(x>=-7.425&&x<=4.007&&y>=6.86&&y<=7.94)return .369;
    if(x>4.007&&x<9.28&&y>=7.17&&y<=8.05)return .327;
    if(x>=1.28&&x<=3.75&&y>=-1.49&&y< -1.05)return y< -1.272?.149:.285;
    if(x>=-10.59&&x<=15.38&&y>=-6&&y<=11.65)
      return .014+.211*clamp((y-.12)/3.28);
    if(x>=-23.52&&x< -5.72&&y>=(x< -10.59?-4.46:-6)&&y<=11.36)return .014;
    if(abs(x)<=2.16&&y>=-13.52&&y< -6)return .006;
    const ground=height(x,y);
    if(x< -145||x>141||abs(y-road(x))>4.1)return ground;
    const offset=abs(y-road(x))/hypot(1,(road(x+.25)-road(x-.25))/.5);
    if(offset<=2.4)return ground+.043;
    return offset<3.168?ground+mix(.043,.003,(offset-2.4)/.768):ground;
  }
  // Establish the chassis plane from front contact and the two rear contacts.
  function seatCar(x,y,yaw){
    if(fleet.current.group)return fleet.seat(car,fleet.current,x,y,yaw);
    const fx=sin(yaw),fy=-cos(yaw),rx=-fy,ry=fx;
    const contact=(a,b)=>surface(x+a*fx+b*rx,y+a*fy+b*ry);
    const front=contact(1.178,0),l=contact(-.805,-.523),r=contact(-.805,.523);
    const rear=(l+r)/2,slope=(front-rear)/1.983,cross=(r-l)/1.046;
    const z=rear+.805*slope+.004+.147*(slope*slope+cross*cross);
    car.position.set(x,z,-y);
    car.rotation.set(-Math.atan(slope),yaw,Math.atan(cross/Math.hypot(1,slope)),'YXZ');
  }
  const paths=new Map();
  function route(fromId,toId){
    const key=fromId+'/'+toId;
    if(paths.has(key))return paths.get(key);
    const a=stops.get(fromId),b=stops.get(toId);
    if(!a||!b)throw Error('Unknown trike stop '+key);
    const dir=Math.sign(b.x-a.x);
    if(!dir)return {length:0,shift:0,points:[{x:a.px,y:a.py,z:surface(a.px,a.py),yaw:a.yaw,d:0}]};
    // A canonical driveway runs out of each parking space. At the far end
    // continue just past the driveway and back in, ready for the next trip.
    function drive(p){
      const points=[],v=(x,y)=>new V(x,y,0);
      function join(curve){
        const samples=curve.getPoints(Math.ceil(curve.getLength()/.16));
        if(points.length)samples.shift();
        points.push(...samples);
      }
      const park=v(p.px,p.py),home=p.id==='home',s=home?1:p.s;
      const knee=v(p.x,p.y+s*(home?3.24:3.82));
      if(home&&fleet.id==='trike'){
        const gate=v(0,-6.55);
        join(new T.CubicBezierCurve3(park,v(-4.001,-3.145),v(-.035,-1.98),gate));
        join(new T.LineCurve3(gate,knee));
      }else join(new T.LineCurve3(park,knee));
      const end=p.x+dir*4.65,mid=p.x+dir*1.62;
      join(new T.CubicBezierCurve3(knee,v(p.x,p.y+s*1.64),v(mid,road(mid)),v(end,road(end))));
      return points;
    }
    const start=drive(a),end=drive(b),xs=start.at(-1).x,xe=end.at(-1).x;
    const count=Math.ceil(abs(xe-xs)/.34);
    for(let i=1;i<count;i++){
      const x=mix(xs,xe,i/count),t=smooth(min(abs(x-xs),abs(x-xe))/9);
      const dy=(road(x+.23)-road(x-.23))/.46;
      start.push(new V(x,road(x)-dir*.96*t*hypot(1,dy),0));
    }
    const shiftIndex=start.length;
    start.push(...end.reverse());
    let length=0;
    const points=start.map((v,i)=>{
      const back=i>shiftIndex,vec=start[min(start.length-1,back?i+3:min(shiftIndex,i+3))]
        .clone().sub(start[max(back?shiftIndex:0,i-3)]);
      let yaw=atan2(vec.x,-vec.y)+(back?PI:0);
      if(!i)yaw=a.yaw;
      if(i===start.length-1)yaw=b.yaw;
      v.z=surface(v.x,v.y);
      if(i)length+=v.distanceTo(start[i-1]);
      return {x:v.x,y:v.y,z:v.z,yaw,d:length};
    });
    const result={points,shift:points[shiftIndex].d,length};
    paths.set(key,result);
    return result;
  }
  const distance=(a,b)=>route(a,b).length;
  let trip=null,travel=0,clock=0,spin=0,homeCam=null,restore=null,camYaw=0;
  let velocity=0,handle=0,reverseView=0,backing=false,manualMode=false,braking=false;
  let axle=1.983,rearOffset=.805,boostLevel=0,fallSpeed=0,drop=0;
  function sample(d){
    const a=trip.points;
    if(d<=0)return a[0];
    if(d>=trip.length)return a.at(-1);
    let l=0,r=a.length-1;
    while(r-l>1){const k=(l+r)>>1;if(a[k].d<d)l=k;else r=k}
    const p=a[l],q=a[r],t=(d-p.d)/(q.d-p.d);
    return {x:mix(p.x,q.x,t),y:mix(p.y,q.y,t),z:mix(p.z,q.z,t),yaw:p.yaw+t*wrap(q.yaw-p.yaw)};
  }
  function park(id){
    const p=stops.get(id);
    if(!p)throw Error('Unknown trike stop '+id);
    setPark(p.px,p.py,p.yaw);
  }
  function setPark(x,y,yaw){
    if(restore)leave();
    seatCar(x,y,yaw);
    boostLevel=fallSpeed=drop=0;
    fleet.wheels(spin,0);
    wheels[0].rotation.y=0;
    steering.rotation.y=0;steering.position.set(0,0,0);
    velocity=handle=0;
  }
  // Solve each two-link chain in the local frame of the vehicle. The pole
  // keeps the knees outside the fuel tank and the elbows just below the grips.
  function reach(upper,middle,tip,base,parent,target,pole,tipQ){
    const a=middle.position.length(),b=tip.position.length();
    const u=target.clone().sub(base),d=clamp(u.length(),abs(a-b)+.0001,a+b-.0001);
    u.normalize();pole.addScaledVector(u,-pole.dot(u)).normalize();
    const t=(a*a-b*b+d*d)/(2*d),offset=pole.multiplyScalar(Math.sqrt(max(0,a*a-t*t))).addScaledVector(u,t);
    const upperQ=new Q().setFromUnitVectors(middle.position.clone().normalize(),offset.clone().normalize());
    const middleQ=new Q().setFromUnitVectors(tip.position.clone().normalize(),u.multiplyScalar(d).sub(offset).normalize());
    upper.quaternion.copy(parent).invert().multiply(upperQ);
    middle.quaternion.copy(upperQ).invert().multiply(middleQ);
    tip.quaternion.copy(middleQ).invert().multiply(tipQ);
  }
  function ride(turn,back){
    // The rim faces the rear of the car. Its local Z rotation is the
    // opposite sign to the front wheels' steering yaw.
    fleet.wheels(spin,turn);fleet.current.steering=-turn;
    if(fleet.current.group){
      const sport=fleet.id==='m4';
      // Left-hand driver's seat. Fold the legs into the footwell, not the bonnet.
      hips.position.set(.417,sport?.475:fleet.id==='raptor'?.946:.837,sport?-.192:.318);
      hips.quaternion.identity();chest.rotation.set(-.086,turn*.13,0);
      head.rotation.set(.075,turn-.65*back,0);
      for(const {side,arm,elbow,hand,thigh,shin,foot} of limbs){
        const shoulder=arm.position.clone().applyQuaternion(chest.quaternion).add(chest.position).add(hips.position);
        const theta=fleet.current.steering*3.5;
        const wrist=new V(.423+side*.16*cos(theta),fleet.current.cab.belt-.062+side*.15*sin(theta),
          fleet.current.cab.seat+.086+side*.047*sin(theta));
        reach(arm,elbow,hand,shoulder,chest.quaternion,wrist,new V(side*.206,-1,-.2),new Q());
        reach(thigh,shin,foot,thigh.position.clone().add(hips.position),hips.quaternion,
          hips.position.clone().add(new V(side*.131,-.294,.539)),new V(side*.146,.22,1),new Q());
      }
      return;
    }
    const pivot=new V(0,.92,.954);
    steering.rotation.y=turn;
    steering.position.copy(pivot).sub(pivot.clone().applyQuaternion(steering.quaternion));
    wheels[0].rotation.y=turn;
    hips.position.set(0,.97,.276);
    hips.quaternion.identity();
    chest.rotation.set(.194+.006*sin(clock*2.4),-.14*back,-turn*.126,'YXZ');
    head.rotation.set(-.145+.024*sin(clock*1.65),turn*.86-.78*back,.055*turn,'YXZ');
    for(const limb of limbs){
      const {side,arm,elbow,hand,thigh,shin,foot}=limb;
      const shoulder=arm.position.clone().applyQuaternion(chest.quaternion).add(chest.position).add(hips.position);
      const wrist=new V(side*.342,1.181,.747).applyQuaternion(steering.quaternion).add(steering.position);
      reach(arm,elbow,hand,shoulder,chest.quaternion,wrist,new V(side*.414,-1,-.43),
        new Q().setFromEuler(new T.Euler(-1.13,turn,side*.071,'YXZ')));
      reach(thigh,shin,foot,thigh.position.clone().add(hips.position),hips.quaternion,
        new V(side*.243,.399,.482),new V(side*.281,.174,1),new Q());
    }
  }
  function follow(dt,p,instant){
    const roadView=smooth(min(travel,trip.shift-travel)/8);
    const gain=instant?1:1-Math.exp(-dt*8);
    const back=smooth((travel-trip.shift+2)/4);
    // A high three-quarter view gives clearance over the courtyard walls.
    // Start outside the apple tree crown at the west edge of the home yard.
    const clearance=trip.points[0].x===-6.12?.92*(1-smooth(travel/2.55)):0;
    const yaw=sample(travel+min(2,roadView*2)).yaw+.16+back*.88+clearance;
    camYaw+=wrap(yaw-camYaw)*gain;
    const aspect=clamp(camera.aspect,.45,1.35),zoom=max(1,Math.sqrt(.93/aspect));
    const reach=(5.13+roadView*1.2)*zoom;
    const x=p.x-sin(camYaw)*reach,y=p.y+cos(camYaw)*reach;
    let h=max(car.position.y+(3.42-.83*roadView)*zoom,height(x,y)+1.47);
    for(let i=1;i<=4;i++){
      const t=i/4;
      h=max(h,car.position.y+1+(surface(mix(p.x,x,t),mix(p.y,y,t))-.52-car.position.y)/t);
    }
    camera.position.set(x,h,-y);
    const ahead=sample(travel+roadView*2.32);
    camera.lookAt(ahead.x,mix(car.position.y,ahead.z,.62)+1.16+.35*roadView,-ahead.y);
    camera.updateMatrixWorld();
  }
  function mount(){
    restore=joints.map(o=>({o,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone(),visible:o.visible}));
    homeCam={p:camera.position.clone(),q:camera.quaternion.clone(),near:camera.near,far:camera.far,fov:camera.fov};
    car.add(root);root.position.set(0,0,0);root.quaternion.identity();root.visible=true;
    for(const name of ['HeldPotato','HeldForage']){const m=part(name);if(m)m.visible=false}
    camera.near=.056;camera.far=max(4800,camera.far);camera.fov=59;camera.updateProjectionMatrix();
    clock=travel=velocity=handle=reverseView=0;backing=braking=false;
  }
  function start(fromId,toId){
    if(restore)leave();
    park(fromId);
    trip=route(fromId,toId);
    mount();
    const p=sample(0);camYaw=p.yaw;
    ride(0,0);follow(0,p,true);
  }
  function update(dt,speed){
    if(!trip)return {progress:1,remaining:0};
    const prev=travel;
    travel=min(trip.length,travel+max(dt,0)*max(speed,0));
    clock+=max(0,dt);
    const p=sample(travel);
    seatCar(p.x,p.y,p.yaw);
    const reversing=smooth((travel-trip.shift+.49)/1.08)*(1-smooth((travel-trip.length+.72)/.72));
    const turn=clamp(wrap(sample(travel+.78).yaw-sample(travel-.78).yaw)*(travel>trip.shift?-.87:.87),-.186,.186);
    const ds=abs(prev-trip.shift)-abs(travel-trip.shift);
    spin+=ds;
    const speedNow=dt>0&&travel<trip.length?ds/dt:0;
    braking=abs(speedNow)<.08||abs(speedNow)<abs(velocity)-.03;
    velocity=speedNow;
    for(const wheel of wheels)wheel.rotation.set(spin/wheel.position.y,0,0,'YXZ');
    ride(turn,reversing);
    follow(dt,p,false);
    return {progress:trip.length?travel/trip.length:1,remaining:trip.length-travel};
  }
  function release(beside){
    if(!restore)return;
    wheels[0].rotation.y=0;steering.rotation.y=0;steering.position.set(0,0,0);
    world.add(root);
    for(const {o,p,q,s,visible} of restore){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);o.visible=visible}
    camera.position.copy(homeCam.p);camera.quaternion.copy(homeCam.q);
    if(beside){
      const p=position(),a=p.yaw;
      const side=fleet.current.w+.48;
      const x=p.x+side*cos(a)+.22*sin(a),y=p.y+side*sin(a)-.22*cos(a);
      // The game can override this side if the pedestrian collision map is busy.
      const landing=new V(x,surface(x,y)+.008,-y);
      camera.position.sub(root.position).add(landing);
      root.position.copy(landing);root.rotation.set(0,a,0,'YXZ');
    }
    camera.near=homeCam.near;camera.far=homeCam.far;camera.fov=homeCam.fov;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    trip=restore=homeCam=null;
    velocity=handle=reverseView=0;backing=manualMode=braking=false;
  }
  function finish(){
    if(!trip){if(manualMode)leave();return}
    const p=trip.points.at(-1);seatCar(p.x,p.y,p.yaw);
    release(false);
  }
  function leave(){release(true)}
  function position(){return {x:car.position.x,y:-car.position.z,z:car.position.y,yaw:car.rotation.y}}
  function manual(x=car.position.x,y=-car.position.z,yaw=car.rotation.y){
    if(manualMode)return;
    if(trip){
      // No reparenting, position correction or camera cut during handover.
      trip=null;
      handle=clamp(steering.rotation.y/.225,-1,1);
      backing=velocity<-.05;
    }else{
      setPark(x,y,yaw);
      mount();
      camYaw=yaw;ride(0,0);manualCamera(0,0,0,true);
    }
    manualMode=true;
  }
  const aim=new V(),eye=new V();
  // Raise the chase camera smoothly as the orbit crosses a nearby roof or
  // tree crown. Avoid expensive raycasts against the whole village mesh.
  const silhouettes=[
    [-8.8,.85,1.13,1.12],[-14.7,.85,1.18,1.2],
    [.93,9.74,8.47,2.69],[-9.16,3.92,1.34,2.78],[8.84,4.79,5.32,2.78],
    ...sites.filter(s=>s.id!=='lookout').map(s=>[s.x,s.y+(s.id==='market'?-1.84:-2.1),5.43,2.12])
  ];
  function addRoofLines(yards){
    for(const p of yards){
      const c=cos(p.a||0),s=sin(p.a||0),u=p.w*.42,v=p.d*.2;
      silhouettes.push([p.x-s*p.d*.29,p.y+c*p.d*.29,u,v,c,s]);
    }
  }
  function clearOrbit(x,y,dx,dy){
    let weight=0;
    for(const [cx,cy,a,b,c=1,s=0] of silhouettes){
      if(abs(x-cx)>a+b+14||abs(y-cy)>a+b+14)continue;
      for(let j=2;j<=8;j++){
        const px=x+dx*j/8-cx,py=y+dy*j/8-cy;
        const u=max(0,abs(c*px+s*py)-a),v=max(0,abs(c*py-s*px)-b);
        weight=max(weight,smooth(1-hypot(u,v)/1.24));
      }
    }
    return weight;
  }
  function manualCamera(dt,look,pitch,instant=false){
    const {x,y,z,yaw}=position();
    const pace=smooth(abs(velocity)/11),zoom=max(1,Math.sqrt(.92/clamp(camera.aspect,.44,1.4)));
    const k=instant?1:1-Math.exp(-dt*9);
    // Rotate over the driver's shoulder when reverse engages. Keep that view
    // when stopped until the next forward input, avoiding a swing at zero speed.
    reverseView+=clamp((backing?1:0)-reverseView,-dt*1.74,dt*1.74);
    const clear=.92*(1-smooth(hypot(x+6.12,y+1.49)/2.7))*(1-reverseView);
    const target=yaw+.11+clear+look+smooth(reverseView)*PI;
    camYaw+=wrap(target-camYaw)*k;
    // Keep the rear wheels in the lower third, leaving sky above the ridge.
    const basePitch=clamp(.283-.079*pace+pitch+.11*sin(reverseView*PI),.075,1.25);
    const dist=(5.89+1.04*pace+(fleet.current.group?2.17:0))*zoom;
    const fx=sin(camYaw),fy=-cos(camYaw);
    const reach=dist*cos(basePitch),avoid=clearOrbit(x,y,-fx*reach,-fy*reach);
    const rise=mix(basePitch,max(basePitch,1.195),avoid);
    const lead=(1.23+1.95*pace)*(1-.46*reverseView)*(1-.63*avoid);
    const grade=clamp(surface(x+fx*lead,y+fy*lead)-z,-.92,.92);
    const tilt=clamp(surface(x+fx*6,y+fy*6)-z,-1.4,1.8);
    aim.set(x+fx*lead,z+1.35+grade*.51+tilt*.265,-y-fy*lead);
    const back=dist*cos(rise);
    eye.set(x-fx*back,z+1.02+dist*sin(rise),-y+fy*back);
    // Clear the actual road shoulders, platforms and hills even when orbiting
    // across a slope. The anchor follows the vehicle without spring lag.
    for(let i=1;i<=4;i++){
      const t=i/4,terrain=surface(mix(x,eye.x,t),mix(y,-eye.z,t));
      eye.y=max(eye.y,z+1.02+(terrain+.48-z-1.02)/t);
    }
    if(instant){
      camera.position.copy(eye);camera.lookAt(aim);
    }else{
      camera.position.lerp(eye,1-Math.exp(-dt*17));
      camera.position.y=max(camera.position.y,surface(camera.position.x,-camera.position.z)+.48);
      const q=camera.quaternion.clone();
      camera.lookAt(aim);camera.quaternion.slerp(q,Math.exp(-dt*15));
    }
    camera.updateMatrixWorld();
  }
  const approach=(value,target,step)=>value+clamp(target-value,-step,step);
  function drive(dt,{gas=0,steer=0,brake=false,look=0,pitch=0,onRoad=false}={},factor=1,canDrive,boost=false){
    if(!manualMode)return {speed:velocity,hit:false,damage:fleet.damage,impact:0};
    dt=clamp(dt,0,1);gas=clamp(gas,-1,1);steer=clamp(steer,-1,1);
    factor=clamp(factor,0,1.5);
    braking=brake||gas*velocity<-.025;
    let {x,y,yaw,z}=position(),hit=false,impact=0;
    const vehicle=fleet.current,truck=!!vehicle.group,sport=vehicle.id==='m4';
    const condition=1-.0065*fleet.damage;
    const hurt=n=>{n=min(100-fleet.damage,max(0,Math.round(n)));if(n>0){fleet.hurt(n);impact+=n}};
    if(factor===0)velocity=0;
    clock+=dt;
    // Integrate short arcs, including the offset of the centre from the rear
    // axle. In this coordinate frame a right turn decreases yaw.
    const steps=max(1,Math.ceil(dt*max(60,(abs(velocity)+4)/.13))),h=dt/steps;
    for(let i=0;i<steps;i++){
      handle+=(-steer-handle)*(1-Math.exp(-(abs(steer)<.01?10.5:7.8)*h));
      const before=velocity;
      boostLevel=approach(boostLevel,boost&&gas>.01&&!brake?1:0,(boost?1.45:2.25)*h);
      const fx=sin(yaw),fy=-cos(yaw);
      const rise=(surface(x+(axle-rearOffset)*fx,y+(axle-rearOffset)*fy)-surface(x-rearOffset*fx,y-rearOffset*fy))/axle;
      const incline=clamp(rise/hypot(1,rise),-.47,.47);
      const paved=onRoad||(x>=-145&&x<=141&&abs(y-road(x))<2.65);
      const traction=.46+.54*min(factor,1);
      if(brake||gas*velocity<-.025){
        velocity=approach(velocity,0,h*(brake?8.7:5.85)*traction);
      }else if(abs(gas)>.015){
        const direction=Math.sign(gas),uphill=incline*direction;
        const limit=(paved?13.4:9.1)*(sport?1.52:truck?1.26:1)*(1+.84*boostLevel);
        const cruise=(direction>0?limit:4.35)*factor*condition*abs(gas)*clamp(1-1.19*uphill,.41,1.16);
        const torque=(direction>0?(sport?6.51:truck?5.14:3.64)*(1+1.08*boostLevel):2.78)*traction*condition;
        const acceleration=clamp(torque-5.92*uphill,.94,14.7);
        const rate=abs(velocity)>cruise?3.65:acceleration*(1-.39*clamp(abs(velocity)/max(.01,cruise)));
        velocity=approach(velocity,cruise*direction,h*rate);
      }else{
        // Rolling resistance and engine braking also hold the stopped vehicle.
        const drag=.91+(paved?0:.43)+.013*velocity*velocity+4.6*incline*Math.sign(velocity);
        velocity=approach(velocity,0,h*max(.32,drag));
      }
      const ds=.5*(before+velocity)*h;
      if(abs(ds)<1e-10)continue;
      const angle=handle*.69/(1+(truck?.012:.028)*velocity*velocity);
      const curve=Math.tan(angle)/axle;
      const slip=Math.atan(rearOffset*curve);
      const step=ds/hypot(1,rise),turn=step*cos(slip)*curve;
      const bearing=yaw+turn*.5+slip;
      const nx=x+step*sin(bearing),ny=y-step*cos(bearing),na=wrap(yaw+turn);
      const sx=sin(na),sy=-cos(na),extent=vehicle.half-vehicle.w;
      let blocked=fleet.blocked(nx,ny,vehicle.w,true);
      for(const s of [-1,1])blocked||=fleet.blocked(nx+sx*extent*s,ny+sy*extent*s,vehicle.w,true);
      if(blocked||(canDrive&&!canDrive(nx,ny,na))){
        hurt((abs(velocity)-6.5)*1.75);velocity=0;hit=true;break;
      }
      x=nx;y=ny;yaw=na;spin+=ds;
    }
    if(!brake){
      if(velocity<-.18||gas<-.1&&velocity<.04)backing=true;
      if(velocity>.18||gas>.1&&velocity>-.04)backing=false;
    }
    seatCar(x,y,yaw);
    // A ridge cannot pull the chassis down instantly. Integrate free fall from
    // the road contact plane and count hard landings separately from impacts.
    const floor=car.position.y;
    fallSpeed-=9.81*dt;
    const air=z+fallSpeed*dt;
    if(air>floor+.035&&(drop>0||z-floor>dt*max(3.8,abs(velocity)*.405))){
      drop=max(drop,air-floor);car.position.y=air;
      if(vehicle.shadow)vehicle.shadow.visible=false;
    }else{
      if(drop>.88)hurt((abs(fallSpeed)-3.55)*4.45+drop*1.75);
      fallSpeed=drop=0;
    }
    for(const wheel of wheels)wheel.rotation.set(spin/wheel.position.y,0,0,'YXZ');
    ride(handle*.225/(1+.016*velocity*velocity),smooth(reverseView));
    if(!vehicle.inCabin)manualCamera(dt,look,pitch);
    return {speed:velocity,hit,damage:fleet.damage,impact};
  }
  const lamps=()=>({riding:!!restore,braking,reversing:velocity<-.09});
  const fleet=createFleet(T,scene,car,surface,m=>{
    const home=stops.get('home');
    Object.assign(home,{x:m.group?m.x:0,y:road(m.group?m.x:0),px:m.x,py:m.y,yaw:m.yaw});
    paths.clear();axle=m.ax*2;rearOffset=m.group?m.ax:.805;park('home');
  },lamps);
  fleet.select('raptor');
  return {chase(){manualCamera(0,0,0,true)},park,start,update,distance,finish,position,manual,setPark,leave,drive,surface,road,lamps,addRoofLines,fleet};
}
