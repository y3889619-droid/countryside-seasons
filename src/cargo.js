// The trike has a 1.18 x 1.44 metre bed. Local +Z points to the handlebars.
function createCargo(THREE,world){
  const T=THREE,car=world.getObjectByName('Trike');
  const load=new T.Group();
  load.name='Trike_Load';load.visible=false;car.add(load);
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.82});
  const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,8,5);
  const tube=new T.CylinderGeometry(1,1,1,12),rim=new T.TorusGeometry(1,.061,5,16);
  const v=new T.Vector3(),c=new T.Color(),m=new T.Matrix4(),n=new T.Matrix3(),q=new T.Quaternion();
  const angles=new T.Euler();
  const palette=[0xb58043,0xb9894e,0xcf9b57,0xa66f36,0xc7914e];
  // Bake each package once. A full or partially full bed uses at most four draws.
  function packageMesh(kind){
    const xyz=[],normal=[],color=[],index=[];
    function shape(g,x,h,z,w,d,t,tone,rx=0,ry=0,rz=0){
      const base=xyz.length/3;
      q.setFromEuler(angles.set(rx,ry,rz));
      m.compose(new T.Vector3(x,h,z),q,new T.Vector3(w,t,d));n.getNormalMatrix(m);
      c.setHex(tone);
      for(let i=0;i<g.attributes.position.count;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m);
        xyz.push(v.x,v.y,v.z);
        const shade=.72+.28*Math.min(1,v.y/.27);
        color.push(c.r*shade,c.g*shade,c.b*shade);
        v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n);
        normal.push(v.x,v.y,v.z);
      }
      for(const k of g.index.array)index.push(base+k);
    }
    const band=(y,r,h,tone)=>shape(tube,0,y,0,r,r,h,tone);
    const lip=(y,r,tone)=>shape(rim,0,y,0,r,r,r,tone,Math.PI/2);
    function profile(rows,tone){
      const g=new T.LatheGeometry(rows.map(([r,h])=>new T.Vector2(r,h)),16);
      shape(g,0,0,0,1,1,1,tone);g.dispose();
    }
    if(kind===0){
      // Slatted wooden potato crate with a visible mound of uneven tubers.
      shape(box,0,.021,0,.497,.39,.042,0x865732);
      for(const s of [-1,1]){
        for(const k of [-1,1])shape(box,s*.217,.164,k*.166,.036,.038,.327,0x916033);
        for(let j=0;j<4;j++){
          const y=.061+j*.075,tone=[0xaf7945,0xc38b58,0xb17c49,0xc9975e][j];
          shape(box,0,y,s*.189,.511,.018,.063,tone);
          shape(box,s*.245,y,0,.021,.36,.063,tone);
        }
      }
      shape(box,0,.166,0,.449,.341,.239,0x815432);
      for(let i=0;i<5;i++)for(let j=0;j<4;j++){
        const x=(i-2)*.081,z=(j-1.5)*.079;
        const y=.366-.061*((i-2)**2/4+(j-1.5)**2/2.25)+.009*Math.sin(i*9+j);
        shape(ball,x,y,z,.052,.044,.045,palette[(3*i+j)%5],.18*i,.98*j,.36*Math.sin(i+j));
      }
      for(let i=0;i<3;i++)shape(ball,(i-1)*.082,.393-.012*Math.abs(i-1),.012,.051,.04,.047,palette[i],.17,.32*i,.33);
    }else if(kind===1){
      // Rolled woven sack, filled above the brim with harvested maize.
      profile([[0,0],[.135,0],[.171,.032],[.198,.154],[.183,.304],[.169,.36],[.176,.396]],0xc1a474);
      band(.18,.198,.022,0x875946);band(.217,.194,.01,0x98693c);
      lip(.395,.176,0xe2c597);band(.362,.166,.046,0xbd7520);
      for(let i=0;i<8;i++){
        const t=i*Math.PI/4,x=.112*Math.sin(t),z=.112*Math.cos(t);
        shape(ball,x,.417+.023*Math.sin(i*4),z,.04,.04,.121,
          i%2?0xe8aa32:0xcd8726,.22*Math.cos(t),0,-.25*Math.sin(t));
        for(let j=0;j<4;j++)shape(ball,x,.404+j*.024+.023*Math.sin(i*4),z,
          .041-j*.001,.041-j*.001,.018,0xf1b93c);
      }
      for(const s of [-1,1])shape(ball,.037*s,.448,0,.047,.046,.125,0xefab2e,.13*s,.13,.12*s);
    }else if(kind===2){
      // Glazed pickling crock, water-seal lip and red cloth under the lid.
      profile([[0,0],[.101,0],[.133,.025],[.157,.109],[.163,.218],[.141,.29],[.102,.326],[.098,.36]],0x693c26);
      lip(.054,.143,0x4e3226);lip(.276,.149,0x9c5f35);
      band(.344,.121,.031,0x422c25);lip(.361,.117,0x99623e);
      band(.37,.118,.022,0xac3827);shape(ball,0,.39,0,.112,.112,.047,0x823625);
      band(.438,.036,.03,0x492b20);
      for(const s of [-1,1])shape(box,s*.101,.341,-.052,.054,.056,.093,0xb83c27,.1,.16*s,-.4*s);
    }else{
      // Paired woven farm-supply bags with coloured bands, folded seams and ties.
      for(let i=0;i<2;i++){
        const y=.129+.193*i,tone=i?0x437b68:0x42657b;
        shape(ball,0,y,0,.238,.19,.129,0xe2dbc2);
        shape(ball,0,y,0,.244,.197,.062,tone);
        shape(box,0,y,0,.504,.297,.032,0xdad2bc);
        shape(box,0,y,-.186,.244,.019,.066,tone);
        for(const k of [-1,1])shape(box,k*.114,y+.094,0,.017,.293,.021,0xb49966);
        shape(box,0,y,-.197,.166,.01,.016,0xf3e5c3);
      }
    }
    const g=new T.BufferGeometry();
    for(const [name,data] of [['position',xyz],['normal',normal],['color',color]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,3));
    g.setIndex(index);
    const mesh=new T.InstancedMesh(g,material,6);
    mesh.name=['洋芋筐','玉米袋','腌菜坛','农资包'][kind];
    mesh.count=0;mesh.castShadow=mesh.receiveShadow=true;load.add(mesh);
    return mesh;
  }
  const packages=[0,1,2,3].map(packageMesh);
  for(const g of [box,ball,tube,rim])g.dispose();
  let previous='';
  return function cargo(potato=0,corn=0,jars=0,supplies=0){
    const amounts=[potato,corn,jars,supplies].map(v=>Number.isFinite(v)?Math.max(0,v):0);
    const {vehicle,cropLoad}=car.userData;
    const key=[vehicle,cropLoad,...amounts].join('/');
    if(key===previous)return;
    previous=key;
    for(const mesh of packages){mesh.count=0;mesh.visible=false}
    // Reserve a space for every kind before distributing the rest by volume.
    const weights=amounts.map((v,i)=>v/[52,40,1,2][i]);
    const counts=weights.map(v=>Number(v>0)),slots=[];
    for(let k=0;k<4;k++)if(counts[k])slots.push(k);
    load.visible=slots.length>0&&!cropLoad&&(!vehicle||vehicle==='trike'||vehicle==='raptor');
    if(!load.visible)return;
    while(slots.length<6){
      let best=-1,ratio=1;
      for(let i=0;i<4;i++)if(counts[i]&&weights[i]>counts[i]*ratio){
        best=i;ratio=weights[i]/counts[i];
      }
      if(best<0)break;
      slots.push(best);counts[best]++;
    }
    for(let i=0;i<slots.length;i++){
      const kind=slots[i],mesh=packages[kind],row=Math.floor(i/2);
      const x=(i===slots.length-1&&i%2===0)?0:i%2?.274:-.274;
      const z=-(slots.length<=2?.922:1.153)+row*.449;
      const h=kind===2?1:.93+.07*Math.min(1,weights[kind]/counts[kind]);
      m.makeRotationY(.035*Math.sin(3.9*i+kind));
      m.scale(v.set(1,h,1));m.setPosition(x,.748,z);
      mesh.setMatrixAt(mesh.count++,m);mesh.visible=true;
    }
    for(const mesh of packages)if(mesh.count){
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
    }
  };
}
