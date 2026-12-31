// Room coordinates are east, north. Within a pet +Z points towards its nose.
function createRoomPets(T,room,cat,free){
  const {PI,sin,cos,min,max,abs,hypot,atan2}=Math
  const V=(x,y,z)=>new T.Vector3(x,y,z)
  const cream=0xfff1d8,black=0x261c1b,ginger=0xc38140
  const fur=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
  const sphere=new T.SphereGeometry(1,14,10),cone=new T.ConeGeometry(1,2,12)
  const matrix=new T.Matrix4(),normal=new T.Matrix3(),point=V(0,0,0)
  const rotation=new T.Quaternion(),tint=new T.Color()
  function joint(parent,name,x=0,y=0,z=0){
    const part=new T.Group()
    part.name=name;part.position.set(x,y,z);parent.add(part)
    return part
  }
  // Each articulated part draws once, including its markings and toes.
  function shape(parent,name,build){
    const pos=[],norm=[],colors=[],indices=[]
    function add(color,x,y,z,w,h,d,rx=0,rz=0,base=sphere){
      const start=pos.length/3
      rotation.setFromEuler(new T.Euler(rx,0,rz))
      matrix.compose(V(x,y,z),rotation,V(w,h,d))
      normal.getNormalMatrix(matrix);tint.setHex(color)
      const a=base.attributes
      for(let i=0;i<a.position.count;i++){
        point.fromBufferAttribute(a.position,i).applyMatrix4(matrix)
        pos.push(point.x,point.y,point.z)
        point.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal)
        norm.push(point.x,point.y,point.z)
        const f=.89+.11*point.y
        colors.push(f*tint.r,f*tint.g,f*tint.b)
      }
      for(const k of base.index.array)indices.push(start+k)
    }
    build(add)
    const g=new T.BufferGeometry()
    for(const [key,data] of [['position',pos],['normal',norm],['color',colors]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,3))
    g.setIndex(indices)
    const mesh=new T.Mesh(g,fur)
    mesh.receiveShadow=true;mesh.name=name;parent.add(mesh)
    return mesh
  }
  function recolor(mesh,dark){
    // Share the original topology, UVs and normals. Only the coat is unique.
    const source=mesh.geometry,g=new T.BufferGeometry()
    for(const key in source.attributes)g.setAttribute(key,source.attributes[key])
    g.setIndex(source.index)
    const c=source.attributes.color.clone()
    const low=new T.Color(dark?0x191a23:0x424356),high=new T.Color(dark?0x3b3a45:0xbac2cf)
    const white=new T.Color(0xfffaf0),color=new T.Color()
    for(let i=0;i<c.count;i++){
      const r=c.getX(i),b=c.getZ(i)
      const light=min(1,max(0,(r-.24)*1.72))
      const bib=min(1,max(0,(b/max(.001,r)-.13)*1.85))
      color.copy(low).lerp(high,light).lerp(white,bib)
      if(mesh.name==='耳轮与耳内绒毛'&&b>.15&&c.getY(i)<.43)color.lerp(tint.setHex(0xe99591),.72)
      c.setXYZ(i,color.r,color.g,color.b)
    }
    g.setAttribute('color',c);mesh.geometry=g
  }
  function kitten(body,dark){
    const back=cat.getObjectByName('橘背 · 鱼骨纹').clone()
    back.position.y=.092;back.scale.set(.86,.84,.95);body.add(back)
    recolor(back,dark)
    const head=cat.getObjectByName('猫脑袋').clone(),eyes=[],ears=[]
    body.add(head);head.position.set(0,.263,.166)
    head.traverse(child=>{
      if(child.name==='额纹与白下巴'||child.name==='耳轮与耳内绒毛')recolor(child,dark)
      if(child.name==='瞳孔')eyes.push(child)
      if(child.name==='耳廓')ears.push(child)
    })
    shape(body,'白围脖',add=>add(cream,0,.183,.118,.069,.078,.063))
    return {head,eyes,ears,coat:dark?0x32313c:0x9da7b6}
  }
  function puppy(body){
    const head=joint(body,'黄狗脑袋',0,.405,.221),eyes=[],ears=[]
    const brown=0x965128,honey=0xe3a755
    shape(body,'黄背与白胸脯',add=>{
      add(ginger,0,.281,-.024,.119,.135,.295)
      add(ginger,0,.329,.159,.117,.165,.125,.61)
      add(cream,0,.288,.208,.097,.129,.069,.42)
      add(0xac2926,0,.355,.178,.125,.03,.13,.52)
      add(0xfed068,0,.294,.296,.024,.027,.01)
    })
    shape(head,'眉斑、口鼻与舌头',add=>{
      add(honey,0,.016,0,.137,.124,.121)
      add(cream,0,-.044,.091,.081,.059,.105)
      add(black,0,-.078,.133,.065,.023,.056)
      add(0xd46967,0,-.098,.164,.034,.031,.018,-.35)
      add(ginger,0,-.005,.111,.063,.04,.069)
      add(black,0,-.015,.182,.044,.031,.029)
      add(0x79666a,-.012,-.004,.206,.011,.005,.004)
      for(const s of [-1,1]){
        add(cream,s*.068,.057,.095,.026,.011,.012,0,-.29*s)
        add(cream,s*.058,-.05,.094,.043,.048,.048)
        for(let j=0;j<3;j++)add(0x6b4830,s*(.04+.008*j),-.041-.008*(j%2),.181-.008*j,.002,.002,.002)
      }
    })
    for(const s of [-1,1]){
      const ear=joint(head,'立耳',.09*s,.084,-.021);ears.push(ear)
      shape(ear,'耳尖',add=>{
        add(brown,.013*s,.041,0,.057,.075,.046,-.13,-s*.25,cone)
        add(0xd38a6c,.014*s,.04,.021,.035,.049,.024,-.16,-s*.25,cone)
      })
      const eye=joint(head,'眼睛',.064*s,.025,.104);eyes.push(eye)
      eye.rotation.y=.41*s
      shape(eye,'黑眼珠与反光',add=>{
        add(0x673518,0,0,0,.021,.023,.012)
        add(0x1e1715,0,0,.006,.017,.02,.011)
        add(0xfffff4,-.006,.008,.016,.005,.005,.003)
      })
    }
    return {head,eyes,ears,coat:ginger}
  }
  function buildPet(name,index,route,speed,size){
    const dog=index===2,root=joint(room,name),body=joint(root,'身体')
    root.scale.setScalar(size)
    const shadow=cat.children.find(child=>child.material?.transparent)
    if(shadow){
      const base=shadow.clone()
      base.position.set(0,.012,0);base.scale.setScalar(dog?1.41:1.04)
      base.raycast=()=>{};root.add(base)
    }
    const parts=dog?puppy(body):kitten(body,index===1)
    const {coat}=parts,legs=[],height=dog?.268:.178
    for(const end of [-1,1]){
      let template
      for(const side of [-1,1]){
        const leg=joint(root,end===1?'前腿':'后腿',side*(dog?.077:.06),height,end*(dog?.179:.126)-.022)
        legs.push(leg)
        if(template){leg.add(template.clone());continue}
        const r=dog?.042:.029
        template=shape(leg,'腿与白脚掌',add=>{
          add(coat,0,-height*.15,0,r*1.36,height*.48,r*(end<0?1.92:1.37),end<0?.26:0)
          add(coat,0,-height*.55,-r*.17,r*.81,height*.374,r*.83,-.13)
          add(cream,0,-height+r*1.21,0,r*.8,r*1.37,r*.83,.09)
          add(cream,0,-height+r*.69,.42*r,r*1.08,r*.72,r*1.44)
          for(const j of [-1,0,1])add(cream,.6*j*r,-height+.47*r,r*(1.42-.17*abs(j)),r*.42,r*.42,r*.55)
        })
      }
    }
    const tail=joint(body,'尾巴',0,dog?.324:.217,dog?-.259:-.218)
    const path=new T.CatmullRomCurve3(dog?
      [V(0,0,0),V(0,.047,-.089),V(0,.155,-.109),V(0,.195,-.034),V(0,.172,.041)]:
      [V(0,0,0),V(.01,.052,-.071),V(.027,.175,-.098),V(.012,.276,-.142),V(-.009,.271,-.18)])
    const tube=new T.TubeGeometry(path,27,dog?.041:.021,9,false)
    shape(tail,'翘尾与白尾尖',add=>{
      add(coat,0,0,0,1,1,1,0,0,tube)
      const p=path.getPoint(1),r=dog?.042:.022
      add(cream,p.x,p.y,p.z,r,r,r)
    })
    tube.dispose()
    return {...parts,root,body,legs,tail,route,speed,height,dog,index,headY:parts.head.position.y}
  }
  // Distinct circuits keep the animals away from the stove, furniture and
  // one another. The dog starts on the east half of the entrance mat only once.
  const pets=[
    buildPet('银灰虎斑猫',0,[[-1.56,-.91,2.1],[-2.86,-.48,3.7],[-2.12,-.947,.9],[-1.37,-1.417,2.8],[-.6,-1.22,2]],.48,1.08),
    buildPet('黑白猫',1,[[.48,1.37,1.5],[-.84,1.5,3.3],[.35,1.88,.7],[1.13,1.43,2.8]],.43,.97),
    buildPet('戴红项圈的小黄狗',2,[[1.466,-2.317,0],[1.416,-1.21,1.7],[2.34,-1.355,2.1],[1.467,-.88,.6],[1.454,.97,3.4],[1.36,.56,.7]],.82,1)
  ]
  const tabby={root:cat,index:3}
  let answerAt=0
  // The walking pets and the cat on the kang take turns greeting the
  // listener. Leave hand-initiated purrs and the entire sleep sequence alone.
  function greet(p,time,state){
    const o=p.root.position,x=room.position.x+o.x,y=-room.position.z-o.z
    const d=hypot(x-state.x,y-state.y)
    if(!Number.isFinite(d)||d>2.95){p.noticeAt=null;return}
    if(d>2.34||!state.sound||state.mode==='map')return
    if(state.action==='nap'||state.action==='pet'||p.rub>0){
      answerAt=max(answerAt,time+1.8)
      return
    }
    if(p.noticeAt==null)p.noticeAt=time+.38+.21*p.index
    if(time<answerAt||time<p.noticeAt||time<(p.spokeAt??-30)+9)return
    const night=state.hour<6||state.hour>=21
    if(night&&d>1.34)return
    p.spokeAt=time;p.noticeAt=time+21+9*Math.random()
    answerAt=time+3.3+2*Math.random()
    state.sound(p.dog?'whine':'meow',x,y,(p.dog?.52:p===tabby?.78:.67)*(night?.56:1))
  }
  sphere.dispose();cone.dispose()
  function enter(){
    tabby.noticeAt=null
    for(const p of pets){
      p.noticeAt=null
      const [x,y,wait]=p.route[0]
      p.root.position.set(x,0,-y);p.root.rotation.y=p.dog?PI:p.index?-.23:1.1
      p.next=1;p.wait=wait;p.phase=0;p.activity=0;p.rub=0
    }
  }
  function pat(i){
    const p=pets[i]
    if(p){p.rub=1.85;p.wait=max(p.wait,2.1)}
  }
  function tick(dt,time,state={}){
    const step=min(.1,max(0,dt))
    greet(tabby,time,state)
    for(const p of pets){
      const {root,body,head,ears,eyes,legs,tail,dog}=p
      const t=time+2.61*p.index,position=root.position
      const [x,y,rest]=p.route[p.next]
      const dx=x-position.x,dz=-y-position.z,dist=hypot(dx,dz)
      let motion=0
      p.wait=max(0,p.wait-step);p.rub=max(0,p.rub-step)
      greet(p,time,state)
      if(!p.wait&&dist>.003){
        const delta=atan2(dx,dz)-root.rotation.y
        const turn=atan2(sin(delta),cos(delta)),limit=step*(dog?3.7:4.4)
        root.rotation.y+=max(-limit,min(limit,turn))
        const stride=min(dist,p.speed*step*max(0,1-abs(turn)*1.56))
        const nx=position.x+stride*dx/dist,nz=position.z+stride*dz/dist
        const crowd=Math.hypot(room.position.x+nx-state.x,-room.position.z-nz-state.y)
        if(crowd>(dog?.56:.445)&&free(room.position.x+nx,-room.position.z-nz,dog?.34:.26)){
          position.set(nx,0,nz)
          motion=stride/(p.speed*step||1)
          p.phase+=stride*(dog?14.5:21)
        }
      }else if(dist<=.003){
        p.wait=rest;p.next=(p.next+1)%p.route.length
        if(dog&&!p.next)p.next=1
      }
      p.activity+=(motion-p.activity)*(1-Math.exp(-16*step))
      const walk=p.activity,rub=sin(PI*p.rub/1.85),breath=sin(2.77*t)
      const sniff=(1-walk)*(1-rub)*max(0,cos(t*1.34))**9
      const blink=max(0,cos(1.62*t+.29*sin(t)))**102
      body.position.y=.004*breath+.009*walk*abs(sin(p.phase))+.009*rub
      body.rotation.z=.036*walk*sin(p.phase)
      head.position.y=p.headY-.044*sniff+.016*rub
      head.rotation.set(-.12+.53*sniff-.37*rub+.044*sin(t*2),(.33-.24*walk)*sin(1.23*t),
        .061*cos(1.63*t)+.24*rub*sin(t*6))
      tail.rotation.y=sin(t*(dog?7.4:2.1))*(dog?.56:.28)+rub*.64*sin(14*t)
      tail.rotation.x=.11*cos(2.8*t)+.28*rub
      tail.rotation.z=.23*sin(t*2.3)+rub*.27*sin(9*t)
      for(let i=0;i<2;i++){
        eyes[i].scale.y=max(.04,1-max(blink,rub*(dog?.61:1)))
        ears[i].rotation.z=(i?1:-1)*(.24*rub+.22*max(0,sin(t*2.5+i))**22*cos(23*t))
      }
      for(let i=0;i<4;i++){
        const a=p.phase+(i===0||i===3?PI:0)+(i<2?.51:0)
        const swing=.43*walk*sin(a)
        legs[i].rotation.x=swing
        legs[i].position.y=p.height*cos(swing)+.035*walk*max(0,-cos(a))
      }
    }
  }
  enter()
  return {tick,enter,targets:pets.map(p=>p.root),pat}
}
