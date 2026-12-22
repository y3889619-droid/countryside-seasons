// Inside the single-storey courtyard house. Distances are in metres, +Y north.
// The game controls PlayerRoot and the camera. All room geometry stays local.
function createIndoors(THREE,scene,root){
  const T=THREE,O=9000,PI=Math.PI,{sin,cos,abs,min,max}=Math
  const v=(x,y,z)=>new T.Vector3(x,z,-y),up=v(0,0,1),clamp=a=>max(0,min(1,a))
  const room=new T.Group();room.name='正房 · 乡间人家';room.position.set(O,0,-O);room.visible=false;scene.add(room)
  function group(name,x=0,y=0,z=0,turn=0){
    const g=new T.Group();g.name=name;g.position.copy(v(x,y,z));g.rotation.y=turn;room.add(g);return g
  }
  const north=group('北墙',0,2.92),south=group('院门和南窗',0,-2.92,0,PI)
  const east=group('东墙',4.86,0,0,-PI/2),west=group('西墙',-4.86,0,0,PI/2)
  const roof=group('天花板'),contents=group('屋里陈设'),kitchen=group('灶台'),hearth=group('火炕')
  const entry=[O+1.07,O-2.03],actions=[]
  function action(id,label,x,y,px,py,h,dir=PI){
    actions.push({id,label,x:x+O,y:y+O,px:px+O,py:py+O,h,dir})
  }
  action('light','点煤炉',-.43,-.78,-.43,.20,1.12)
  action('coal','添煤',.62,-.60,.60,.28,.76)
  action('cook','生火做饭',2.53,1.23,2.53,2.35,1.45)
  action('kang','烧炕',-2.13,-.26,-2.13,.49,.55)
  action('warm','上炕暖身',-3.55,-.25,-3.55,.98,1.07)
  action('out','出门',1.07,-2.20,1.07,-2.80,1.52,0)
  const obstacles=[
    [-4.86,-1.52,.49,2.92],[-4.77,-2.34,-2.81,-1.13],
    [-.82,-.04,-.21,.78],[.37,.85,.025,.566],[-1.22,.33,2.30,2.92],
    [1.57,4.86,1.97,2.92],[4.02,4.86,-.47,2.58],[3.81,4.84,-2.69,-1.68],
    [2.12,3.21,-2.91,-2.51],[-4.84,-4.39,-1.1,.41]
  ]
  function free(x,y){
    x-=O;y-=O
    return abs(x)<4.61&&abs(y)<2.66&&!obstacles.some(([l,r,b,t])=>
      Math.hypot(max(l-x,0,x-r),max(b-y,0,y-t))<.235)
  }
  const white=0xece5d6,warm=0xeee0c2,paint=0xd4c6ad,base=0x776b5a,oak=0x9e6038,pine=0xc08a54
  const walnut=0x623b29,red=0x9a3224,ink=0x292b2c,iron=0x3e4345,steel=0x889092,alum=0xc4ccca
  const green=0x456d5b,teal=0x365e62,blue=0x324e64,gold=0xe3af51,brick=0x995635
  let seed=71691
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,16),ball=new T.SphereGeometry(1,10,7)
  const circ=new T.TorusGeometry(1,.06,6,20)
  const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.81})
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.25})
  let parent=contents,xyz=[],norm=[],colors=[],idx=[]
  const m=new T.Matrix4(),n=new T.Matrix3(),p=new T.Vector3(),q=new T.Quaternion(),color=new T.Color()
  const euler=new T.Euler()
  function add(g,center,size,c,rot){
    const start=xyz.length/3
    m.compose(center,rot,size);n.getNormalMatrix(m);color.setHex(c)
    for(let i=0;i<g.attributes.position.count;i++){
      p.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m)
      xyz.push(p.x,p.y,p.z)
      let f=.70+.30*clamp(p.y*2.7)
      p.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n)
      f*=.94+.06*p.y
      norm.push(p.x,p.y,p.z)
      colors.push(color.r*f,color.g*f,color.b*f)
    }
    for(const k of g.index.array)idx.push(start+k)
  }
  function flush(name,material=matte){
    if(!xyz.length)return
    const g=new T.BufferGeometry()
    for(const [key,data] of [['position',xyz],['normal',norm],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
    g.setIndex(idx);g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material);mesh.name=name;mesh.receiveShadow=true;parent.add(mesh)
    xyz=[];norm=[];colors=[];idx=[]
  }
  const box=(x,y,z,w,d,h,c,turn=0,rx=0,rz=0)=>add(cube,v(x,y,z),new T.Vector3(w,h,d),c,q.setFromEuler(euler.set(rx,turn,rz,'YXZ')))
  const oval=(x,y,z,w,d,h,c,angle=0,tilt=0)=>add(ball,v(x,y,z),new T.Vector3(w,h,d),c,q.setFromEuler(euler.set(0,angle,tilt,'YXZ')))
  const disc=(x,y,z,r,h,c)=>add(cyl,v(x,y,z),new T.Vector3(r,h,r),c,q.identity())
  const ring=(x,y,z,r,c,vertical=false)=>add(circ,v(x,y,z),new T.Vector3(r,r,r),c,q.setFromAxisAngle(v(1,0,0),vertical?0:PI/2))
  function rod(a,b,r,c){
    const u=v(...a),end=v(...b),delta=end.clone().sub(u)
    add(cyl,u.lerp(end,.5),new T.Vector3(r,delta.length(),r),c,q.setFromUnitVectors(up,delta.normalize()))
  }
  function lathe(x,y,z,rows,c){
    const g=new T.LatheGeometry(rows.map(([h,r])=>new T.Vector2(r,h)),20)
    add(g,v(x,y,z),new T.Vector3(1,1,1),c,q.identity());g.dispose()
  }
  function canvas(w,h){
    const el=document.createElement('canvas');el.width=w;el.height=h
    const ctx=el.getContext('2d'),map=new T.CanvasTexture(el)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    return {ctx,map,w,h}
  }
  function panel(target,x,y,z,w,h,mat,yaw=0,flat=false){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
    mesh.position.copy(v(x,y,z));mesh.rotation.set(flat?-PI/2:0,yaw,0,'YXZ');target.add(mesh);return mesh
  }
  const cloth=map=>new T.MeshStandardMaterial({map,roughness:.92})
  function text(ctx,string,x,y,size,tone,font='Microsoft YaHei'){
    ctx.font='bold '+size+'px "'+font+'","PingFang SC",sans-serif'
    ctx.fillStyle=tone;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(string,x,y)
  }
  // Tile joints, stone flecks and soft contact shading are baked once into the floor.
  const floor=canvas(1536,928)
  {
    const {ctx:g,w,h}=floor
    g.fillStyle='#a29b8e';g.fillRect(0,0,w,h)
    for(let j=0;j<8;j++)for(let i=0;i<13;i++){
      g.fillStyle=['#ccc0aa','#c8baa4','#cbbda7','#d0c3ad'][Math.floor(rand()*4)]
      g.fillRect(i*w/13+.8,j*h/8+.8,w/13-1.6,h/8-1.6)
    }
    g.fillStyle='rgba(78,62,44,.105)'
    for(let i=0;i<22000;i++)g.fillRect(rand()*w,rand()*h,rand()*2.9,1.34)
    const shade=(x,y,sx,sy)=>{
      g.save();g.translate(w*(.5+x/9.72),h*(.5-y/5.84));g.scale(sx*w/9.72,sy*h/5.84)
      const fill=g.createRadialGradient(0,0,0,0,0,1)
      fill.addColorStop(0,'rgba(36,19,10,.59)');fill.addColorStop(.62,'rgba(39,27,13,.27)');fill.addColorStop(1,'rgba(62,43,21,0)')
      g.fillStyle=fill;g.fillRect(-1,-1,2,2);g.restore()
    }
    for(const [a,b,c,d] of obstacles)shade((a+b)*.5,(c+d)*.5,(b-a)*.67+.17,(d-c)*.67+.16)
    for(const [x,y,a,b] of [[-4.91,0,.31,6],[4.91,0,.31,6],[0,2.94,9,.39],[0,-2.94,9,.26]])shade(x,y,a,b)
    const mat=cloth(floor.map)
    panel(contents,0,0,0,9.73,5.85,mat,0,true).receiveShadow=true
  }
  // The exterior is drawn behind real mullions, lintels, deep sills and curtains.
  const view=canvas(768,384),glass=new T.MeshBasicMaterial({map:view.map,fog:false}),drops=canvas(384,192)
  const spray=new T.MeshBasicMaterial({map:drops.map,transparent:true,depthWrite:false,fog:false})
  let lastWeather='',lastDrops=-1
  function windowLight(s){
    const type=s.w?.type||'晴',season=s.cal?.season||'春',winter=season==='冬'
    const snow=(s.snow||0)>2||/雪/.test(type),rain=/雨|雷暴/.test(type),fog=/雾/.test(type)
    const dark=clamp(((s.hour??12)-16.5)/3.2),storm=/大雨|雷|冰雹/.test(type)
    const key=[type,season,snow,Math.round(dark*18)].join('/')
    if(lastWeather!==key){
      lastWeather=key;lastDrops=-1
      const g=view.ctx,grad=g.createLinearGradient(0,0,0,250)
      grad.addColorStop(0,storm?'#516478':rain||snow||fog?'#acbcca':'#93bfd9')
      grad.addColorStop(1,storm?'#b3bac1':'#f8f1da');g.fillStyle=grad;g.fillRect(0,0,768,384)
      const tint=season==='夏'?'#739050':season==='秋'?'#b5954e':winter?'#a49780':'#99a459'
      for(let j=0;j<5;j++){
        g.fillStyle=snow?['#a5b9c4','#bbcbd0','#ccd7d9','#e5eaf0','#e1e5eb'][j]:['#91a8b0','#9da7a0','#a4a078',tint,'#bcad83'][j]
        g.beginPath();g.moveTo(0,384)
        for(let i=0;i<=768;i+=4)g.lineTo(i,137+j*49+19*sin(.016*i+j)+14*cos(.026*i+j*2)+6*sin(.054*i))
        g.lineTo(768,384);g.fill()
      }
      for(let j=0;j<11;j++){
        g.strokeStyle=snow?'rgba(99,113,118,.2)':'rgba(84,79,38,.24)';g.lineWidth=1.5
        g.beginPath()
        for(let i=0;i<768;i+=4)g.lineTo(i,212+12*j+18*sin(i*.016+2.35+j*.06)+12*cos(.024*i+j*.11)+4*cos(.046*i))
        g.stroke()
      }
      for(const [x,y] of [[57,263],[169,278],[352,241],[440,265],[601,288],[722,251]]){
        g.fillStyle='#dbd1b9';g.fillRect(x-35,y,70,31);g.fillStyle='#958875';g.fillRect(x+35,y,16,31)
        g.fillStyle=snow?'#fafafa':'#695c50';g.fillRect(x-39,y-3,94,6)
        g.fillStyle='#465260';g.fillRect(x-28,y+8,17,15);g.fillRect(x+11,y+8,16,15)
        g.fillStyle='#853f30';g.fillRect(x-6,y+8,11,23)
      }
      for(let j=0;j<17;j++){
        const x=(j*131)%768,h=55+39*sin(j*7.9)
        g.fillStyle='#625c4c';g.fillRect(x-2,331-h,4,h+14)
        g.beginPath();g.ellipse(x,315-h*.84,7+Math.abs(7*sin(j)),h*.61,.1*sin(j),0,2*PI)
        g.fillStyle=snow?'#bac4c2':winter?'#897965':season==='夏'?'#536b45':'#818341';g.fill()
      }
      g.fillStyle=snow?'#d8dfe1':'#afa48f';g.fillRect(0,344,768,40)
      g.fillStyle=snow?'#f8faff':'#827766';g.fillRect(0,342,768,7)
      for(let i=0;i<7;i++){
        const x=i*125-9
        g.fillStyle='#897d6b';g.fillRect(x,321,17,64);g.fillStyle=snow?'#f6f8fc':'#645c51';g.fillRect(x-2,316,21,7)
      }
      g.fillStyle='rgba(255,255,255,.10)'
      for(let i=0;i<9;i++){g.beginPath();g.moveTo(88*i+86,0);g.lineTo(i*88-40,384);g.lineTo(i*88-28,384);g.lineTo(i*88+98,0);g.fill()}
      if(fog){g.fillStyle='rgba(214,219,220,.78)';g.fillRect(0,0,768,384)}
      if(dark){g.fillStyle='rgba(26,40,73,'+dark*.88+')';g.fillRect(0,0,768,384)}
      view.map.needsUpdate=true
      sky.intensity=1.31-(storm?.36:rain||fog?.18:0)-dark*.45
      sun.intensity=(storm?.33:rain||fog||snow?.63:1.32)*(1-.89*dark)
      lamp.intensity=4.9+dark*14+(storm?5:0)
    }
    return type
  }
  function weatherTick(t,type){
    const rain=/雨|雷|冰雹/.test(type),snow=/雪/.test(type)
    spray.visible=rain||snow
    if(!spray.visible||Math.floor(t*14)===lastDrops)return
    lastDrops=Math.floor(t*14)
    const g=drops.ctx;g.clearRect(0,0,384,192)
    g.fillStyle='rgba(255,255,255,.91)';g.strokeStyle='rgba(228,242,255,.7)';g.lineWidth=1.25
    for(let j=0;j<(/大|雷/.test(type)?167:48);j++){
      const x=(j*63.85+t*(snow?8:37)+9*sin(t+j))%384,y=(j*87.47+t*(snow?41:376)*(1+.14*cos(j)))%211-10
      g.beginPath()
      if(snow){g.arc(x,y,1.3+.8*sin(j),0,2*PI);g.fill()}
      else{g.moveTo(x,y);g.lineTo(x+1.5,y+11);g.stroke()}
    }
    drops.map.needsUpdate=true
  }
  function wall(target,len,openings){
    parent=target
    const section=(a,b,z,h)=>{
      if(b<=a||h<=z)return
      box((a+b)/2,.085,(z+h)/2,b-a,.17,h-z,white)
      if(z<.76)box((a+b)/2,-.006,(z+min(h,.76))/2,b-a,.015,min(h,.76)-z,0xd0c5ad)
      if(z===0){box((a+b)/2,-.019,.065,b-a,.04,.13,base);box((a+b)/2,-.017,.76,b-a,.036,.039,0x9b8871)}
    }
    let last=-len/2
    for(const [x,w,b,t,door] of openings){
      const a=x-w/2,r=x+w/2
      section(last,a,0,3.08);section(a,r,0,b);section(a,r,t,3.08);last=r
      if(door){
        box(x,.028,1.282,w,.108,2.564,walnut)
        for(const side of [-1,1]){
          const u=x+side*.432
          box(u,-.044,1.267,.832,.065,2.495,0x783b2e)
          for(const [h,d] of [[.45,.58],[1.56,1.36]]){
            box(u,-.087,h,.679,.042,d,0x532d23)
            box(u,-.113,h,.611,.027,d-.069,0x84442d)
          }
          rod([x+side*.108,-.166,.86],[x+side*.108,-.166,1.17],.023,gold)
          for(const z of [.88,1.15])box(x+side*.108,-.131,z,.052,.085,.052,gold)
        }
        const paper=canvas(192,192)
        paper.ctx.fillStyle='#aa251a';paper.ctx.fillRect(0,0,192,192);paper.ctx.strokeStyle='#e7ba60'
        paper.ctx.lineWidth=4;paper.ctx.strokeRect(6,6,180,180)
        paper.ctx.translate(96,96);paper.ctx.rotate(PI/4);text(paper.ctx,'福',0,3,101,'#f6cd70','KaiTi')
        panel(target,x-.423,-.131,1.71,.422,.422,cloth(paper.map)).rotation.z=PI/4
        continue
      }
      const z=(b+t)/2
      const frac=min(1,w/(t-b)*.49),shift=(1-frac)*(.5+.47*sin(x*3.26+t))
      for(const [mat,y] of [[glass,.081],[spray,.067]]){
        const uv=panel(target,x,y,z,w,t-b,mat).geometry.attributes.uv
        for(let k=0;k<uv.count;k++)uv.setX(k,shift+frac*uv.getX(k))
      }
      for(const side of [-1,1]){
        box(x+side*(w/2-.035),-.012,z,.071,.136,t-b,iron)
        box(x,-.018,z+side*((t-b)/2-.035),w,.124,.071,iron)
      }
      const count=w>1.8?3:2
      for(let j=1;j<count;j++)box(a+j*w/count,-.018,z,.044,.104,t-b,iron)
      box(x,-.021,t-.416,w,.096,.042,iron)
      box(x,-.072,b-.027,w+.124,.245,.057,0xb9b2a3)
      if(target===south||target===north&&x<0){
        rod([a-.16,-.19,t+.148],[r+.16,-.19,t+.148],.018,walnut)
        for(const s of [-1,1])for(let j=0;j<8;j++){
          const u=x+s*(w/2-.048*j+.061),l=t-b+.163
          const shade=[0x887568,0xb2a08c,0xc8b8a3,0x988a77][j%4]
          box(u,-.18+.031*cos(j*PI),z+.026,.062,.068,l,shade)
          box(u,-.227+.031*cos(j*PI),b+.13,.064,.025,.041,0x795547)
        }
      }
    }
    section(last,len*.5,0,3.08)
    box(0,-.043,3.014,len,.095,.113,paint)
    box(0,-.072,2.946,len,.096,.036,base)
    flush('粉刷墙面 · 窗扇与门套')
  }
  wall(north,9.74,[[-2.47,2.42,.98,2.48],[1.07,1.39,.98,2.48],[3.62,1.47,.98,2.48]])
  wall(south,9.74,[[-3.62,2.04,.78,2.56],[-1.07,1.8,0,2.59,true],[2.55,3.45,.78,2.56]])
  wall(east,5.85,[[-1.36,1.09,1.03,2.4],[.62,1.09,1.03,2.4]])
  wall(west,5.85,[[-.62,1.09,1.03,2.4],[1.36,1.09,1.03,2.4]])
  parent=roof
  box(0,0,3.138,9.97,6.04,.118,white)
  for(let i=-6;i<=6;i++)box(i*.754,0,3.074,.012,5.83,.011,paint)
  for(const x of [-2.52,2.27]){
    disc(x,0,3.018,.301,.12,iron);disc(x,0,2.955,.28,.046,0xfff5d7)
  }
  flush('吊顶与吸顶灯')
  // Brick kang with a tiled apron and recessed firebox.
  parent=hearth
  box(-3.19,1.685,.32,3.28,2.371,.633,0x938070)
  for(let i=0;i<5;i++)for(let j=0;j<13;j++){
    const x=-4.697+j*.251+(i%2?.055:0)
    box(x,.496,.074+i*.113,.245,.043,.106,[0xac6947,0x995c42,0xb6734e,0x9a5738][(i+j*j)%4])
  }
  box(-3.19,1.66,.625,3.353,2.39,.074,walnut)
  box(-3.19,1.649,.662,3.347,2.375,.039,pine)
  box(-2.13,.44,.265,.458,.095,.385,iron)
  box(-2.13,.386,.271,.396,.026,.313,ink)
  for(let i=-2;i<=2;i++)box(-2.13+i*.066,.347,.226,.014,.024,.202,iron)
  const textile=canvas(1024,720)
  {
    const {ctx:g,w,h}=textile
    g.fillStyle='#883b38';g.fillRect(0,0,w,h)
    for(let k=0;k<11;k++){g.strokeStyle=['#deaa71','#5a302a','#c67b52','#853626'][k%4];g.lineWidth=3;g.strokeRect(4+4*k,4+4*k,w-8-8*k,h-8-8*k)}
    for(let i=0;i<9;i++)for(let j=0;j<6;j++){
      g.save();g.translate(100+i*103,100+j*104)
      if((i+j)%2)g.rotate(PI/4)
      g.strokeStyle='#cb8255';g.lineWidth=2;g.strokeRect(-34,-34,68,68)
      for(let k=0;k<8;k++){
        g.rotate(PI/4);g.fillStyle=k%2?'#ebb675':'#d88666';g.beginPath()
        g.ellipse(0,-14,5,11,0,0,2*PI);g.fill()
      }
      g.fillStyle='#6d8882';g.beginPath();g.arc(0,0,7,0,2*PI);g.fill();g.restore()
    }
    for(let j=0;j<720;j+=3){g.fillStyle='rgba(60,24,8,.15)';g.fillRect(0,j,1024,1)}
  }
  const carpet=cloth(textile.map)
  panel(hearth,-3.19,1.649,.685,3.25,2.285,carpet,0,true)
  panel(contents,1.075,-2.307,.008,1.63,.838,carpet,0,true)
  for(let i=0;i<4;i++){
    const z=.77+i*.139,c=[blue,0xb74439,0xd2ac76,teal][i]
    box(-3.983,2.205,z,1.267,.713,.152,c)
    for(const y of [1.853,2.562])oval(-3.983,y,z,.63,.074,.075,c)
    for(const x of [-4.442,-4.377,-3.565])box(x,2.189,z,.026,.825,.157,i%2?warm:0xadbbad)
  }
  oval(-3.98,2.215,1.313,.591,.279,.159,0xe5d6ac)
  for(let i=-2;i<=2;i++)oval(-3.98+i*.17,1.97,1.31,.048,.021,.039,0xba5e55)
  oval(-2.469,2.384,.788,.548,.328,.126,0xc39d73)
  box(-2.464,2.384,.816,.705,.627,.126,0xbbb49e)
  for(const s of [-1,1])box(-2.464+s*.32,2.384,.828,.035,.627,.131,red)
  flush('砖砌火炕 · 炕席与叠被')
  // Western table, enamel basin, thermos, tea glasses and a small TV cabinet.
  parent=contents
  function bowl(x,y,z,r,c){
    lathe(x,y,z,[[0,r*.51],[r*.23,r*.69],[r*.68,r],[r*.71,r*.91],[r*.31,r*.61],[r*.175,0]],c)
    ring(x,y,z+r*.7,r*.977,blue)
  }
  function stool(x,y){
    for(const i of [-1,1])for(const j of [-1,1])
      box(x+i*.136,y+j*.12,.197,.044,.048,.388,oak)
    for(const j of [-1,1])box(x,y+j*.12,.157,.302,.035,.052,walnut)
    box(x,y,.408,.38,.357,.068,oak);box(x,y,.45,.391,.366,.037,pine)
  }
  function plant(x,y,z,r){
    lathe(x,y,z,[[0,.66*r],[r,r],[r*1.15,r]],0xab593e)
    disc(x,y,z+r*1.13,r,.016,walnut);ring(x,y,z+r,r,0xce885c)
    for(let j=0;j<11;j++){
      const a=j*2.4,l=r*(1.1+rand()*.63)
      oval(x+cos(a)*r*.47,y+sin(a)*r*.47,z+r*(1.39+rand()*.88),r*.25,l,r*.29,j%3?0x657443:0x3c613d,a+PI/2,.3)
    }
  }
  const tx=-3.66,ty=-1.914
  for(const x of [-.556,.556])for(const y of [-.323,.323])box(tx+x,ty+y,.381,.076,.076,.762,walnut)
  box(tx,ty,.693,1.243,.769,.119,oak)
  box(tx,ty,.775,1.39,.913,.081,walnut)
  for(let i=0;i<8;i++)box(tx,ty-.388+i*.111,.819,1.371,.109,.016,i%3?0xbd8751:0xb07947)
  stool(-2.618,-1.972);stool(-3.58,-1.312)
  bowl(tx,ty,.827,.201,warm)
  for(let j=0;j<7;j++){
    const a=j*PI/3,x=tx+(j<6?.119*cos(a):0),y=ty+(j<6?.119*sin(a):0),z=j<6?1.003:1.061
    oval(x,y,z,.065,.064,.059,j%3?0xac422a:0xda7b3a)
    rod([x,y,z+.04],[x+.012,y,z+.071],.004,walnut)
  }
  lathe(-4.144,-2.042,.828,[[0,.107],[.04,.113],[.303,.107],[.367,.072],[.386,.061]],red)
  disc(-4.144,-2.042,1.23,.069,.068,alum)
  ring(-4.144,-2.042,.903,.111,gold)
  ring(-4.047,-2.042,1.035,.084,iron,true)
  for(const [x,y] of [[-3.248,-2.087],[-3.904,-1.716]]){
    disc(x,y,.893,.052,.13,white);disc(x,y,.96,.043,.006,walnut);ring(x+.052,y,.90,.032,white,true)
  }
  box(-4.633,-.35,.363,.39,1.321,.726,green)
  bowl(-4.578,-.412,.726,.273,white)
  plant(-4.63,.072,.73,.115)
  box(2.676,-2.71,.228,1.079,.38,.45,oak)
  box(2.676,-2.71,.459,1.123,.413,.041,walnut)
  for(let i=0;i<3;i++)for(let j of [-1,1]){
    oval(2.245+i*.319+.116*(j+1)/2,-2.686,.542,.058,.126,.054,i===0?0x654e39:blue)
  }
  const tvX=-.441
  box(tvX,2.611,.332,1.503,.554,.602,walnut)
  box(tvX,2.61,.625,1.561,.607,.065,oak)
  for(let i=-1;i<=1;i++){
    box(tvX+i*.484,2.328,.324,.462,.044,.481,oak)
    box(tvX+i*.484,2.296,.499,.133,.035,.024,alum)
  }
  for(const x of [-.42,.42])rod([tvX+x,2.525,.782],[tvX+x*1.2,2.392,.658],.021,ink)
  box(tvX,2.561,1.153,1.315,.067,.777,ink)
  box(tvX,2.518,1.157,1.265,.024,.707,0x25333a)
  box(tvX+.55,2.512,.782,.019,.012,.009,red)
  plant(1.318,2.751,.995,.11)
  flush('饭桌 · 碗筷和家用电器')
  // Cast-iron coal stove on a stone hearth. The glazed fire door has depth.
  const sx=-.43,sy=.20
  box(sx,sy,.024,.873,.838,.05,0x696460)
  for(const s of [-1,1])for(const j of [-1,1])box(sx+s*.213,sy+.202*j,.12,.073,.063,.186,iron)
  box(sx,sy,.222,.563,.558,.154,iron)
  box(sx,sy-.289,.207,.421,.05,.088,ink)
  rod([sx-.063,sy-.323,.211],[sx+.063,sy-.323,.211],.014,steel)
  box(sx,sy+.063,.448,.553,.429,.318,ink)
  for(const s of [-1,1]){
    box(sx+s*.239,sy-.204,.447,.078,.132,.316,iron)
    for(let j=0;j<7;j++)box(sx+s*.281,sy-.178+.055*j,.45,.019,.019,.228,steel)
  }
  for(const z of [.305,.598])box(sx,sy-.256,z,.472,.058,.039,steel)
  for(let j=-2;j<=2;j++)box(sx+j*.075,sy-.284,.402,.013,.021,.155,iron)
  box(sx+.224,sy-.292,.447,.043,.09,.043,steel)
  box(sx,sy,.646,.619,.613,.086,iron)
  box(sx,sy,.69,.647,.642,.029,ink)
  disc(sx,sy-.051,.713,.238,.027,steel);disc(sx,sy-.051,.731,.194,.016,ink)
  for(const r of [.149,.178])ring(sx,sy-.051,.738,r,iron)
  const pipeX=sx-.179
  rod([pipeX,.414,.687],[pipeX,.414,2.628],.078,iron)
  rod([pipeX,.414,2.628],[pipeX,2.939,2.788],.078,steel)
  oval(pipeX,.414,2.628,.079,.079,.079,iron)
  for(const h of [.83,1.41,2.035,2.546])disc(pipeX,.414,h,.084,.046,steel)
  for(const y of [.53,1.37,2.249,2.817])rod([pipeX,y,2.602+y*.064],[pipeX,y+.045,2.605+y*.064],.087,iron)
  // The kettle, bucket and tools remain separate from the cooktop.
  lathe(sx,sy-.051,.742,[[0,.105],[.031,.147],[.137,.143],[.199,.08]],alum)
  disc(sx,sy-.051,.949,.091,.018,steel);disc(sx,sy-.051,.971,.028,.039,ink)
  rod([sx+.112,.142,.797],[sx+.226,.146,.924],.025,alum)
  ring(sx,.15,.951,.147,ink,true)
  lathe(.6,.28,.008,[[0,.142],[.306,.192],[.312,.18],[.157,.129]],steel)
  ring(.6,.28,.32,.186,alum);ring(.6,.28,.314,.181,iron,true)
  for(let i=0;i<19;i++){
    const a=i*2.41,r=.137*Math.sqrt(i/19)
    oval(.6+r*cos(a),.28+r*sin(a),.347-.057*r/.137,.055,.049,.061,i%2?0x282629:0x444345,a)
  }
  rod([.677,.269,.308],[.76,.356,.659],.013,walnut)
  box(.766,.359,.673,.113,.03,.046,iron)
  flush('煤炉 · 铁烟管与煤桶',metal)
  // Tiled stove, chopping block, pantry, sink and recessed extractor.
  parent=kitchen
  box(3.193,2.435,.449,3.205,.897,.887,0xb0a688)
  box(4.415,.775,.426,.838,2.422,.85,green)
  box(4.415,.775,.885,.886,2.481,.088,0xb9afa0)
  box(3.19,2.43,.906,3.31,.959,.096,0x635f59)
  for(let j=0;j<5;j++){
    const x=1.94+.627*j
    box(x,1.983,.466,.607,.046,.76,j===1?0x566b61:0x70877a)
    box(x,1.952,.465,.543,.021,.664,j===1?0x495f55:0x627969)
    box(x,1.926,.701,.17,.041,.028,alum)
  }
  for(let j=0;j<4;j++){
    const y=-.13+j*.594
    box(3.984,y,.433,.049,.567,.713,0x6c8375)
    box(3.941,y,.69,.028,.17,.025,alum)
  }
  for(let i=0;i<9;i++)for(let j=0;j<6;j++)box(1.881+i*.121,2.896,1.04+j*.179,.116,.061,.175,(i+j)%3?0xe2e1d8:0xd7dcd2)
  box(2.434,2.61,2.025,1.108,.59,.155,iron)
  box(2.434,2.295,2.023,1.118,.055,.125,steel)
  box(2.434,2.683,2.346,.44,.348,.556,steel)
  for(let i=0;i<3;i++)box(2.752+.052*i,2.262,2.026,.032,.028,.027,i===0?red:ink)
  box(2.51,2.378,.972,1.253,.68,.045,ink)
  for(const x of [2.142,2.73]){
    disc(x,2.414,1.014,.208,.039,steel);ring(x,2.414,1.034,.166,ink)
    disc(x,2.121,1.013,.044,.048,steel)
  }
  const potX=2.659,potY=2.396
  lathe(potX,potY,1.038,[[0,.091],[.038,.152],[.103,.224],[.192,.268],[.194,.249],[.104,.188],[.04,0]],iron)
  disc(potX,potY,1.179,.214,.021,0xbb8b42)
  for(const s of [-1,1])box(potX+.27*s,potY,1.19,.133,.044,.041,ink)
  for(let i=0;i<9;i++)oval(potX+.138*cos(i*2.37),potY+.108*sin(i*2.37),1.203,.049,.043,.035,i%3===0?green:0xcf9f58)
  for(let i=0;i<4;i++){
    const x=3.112+i*.185,h=.126+.026*i
    disc(x,2.737,.96+h*.5,.072,h,i%2?0x9b5436:white)
    disc(x,2.737,.966+h,.078,.032,red)
  }
  box(3.48,2.252,.981,.684,.395,.055,pine)
  for(let i=0;i<4;i++)oval(3.323+.106*i,2.251,1.051,.057,.049,.048,i%2?0xc78b43:0x9d3b21)
  box(4.428,1.07,.937,.618,.942,.025,alum)
  box(4.428,1.07,.956,.54,.863,.014,0x556465)
  box(4.428,1.07,.968,.461,.766,.009,0x768a87)
  rod([4.725,1.16,.945],[4.725,1.16,1.34],.025,steel)
  rod([4.725,1.16,1.34],[4.434,1.16,1.34],.024,alum)
  rod([4.434,1.16,1.34],[4.434,1.16,1.283],.025,steel)
  for(let i=0;i<4;i++)bowl(4.32,.095,.936+.044*i,.138,white)
  box(4.319,-2.165,.922,.932,.874,1.844,0xadaea7)
  for(const [h,t] of [[.42,.758],[1.334,.987]]){
    box(3.849,-2.165,h,.073,.86,t,0xd0d1c9)
    box(3.795,-2.462,h,.047,.029,t*.58,iron)
  }
  box(3.804,-2.206,1.49,.017,.207,.135,blue)
  lathe(4.31,-2.172,1.85,[[0,.132],[.18,.192],[.276,.131],[.321,.133]],walnut)
  disc(4.31,-2.172,2.18,.156,.049,red)
  flush('厨房 · 燃气灶与洗菜池')
  parent=north
  const clockCanvas=canvas(256,256),cc=clockCanvas.ctx
  function drawClock(hour){
    cc.clearRect(0,0,256,256);cc.fillStyle='#67402a';cc.beginPath();cc.arc(128,128,127,0,PI*2);cc.fill()
    cc.fillStyle='#f2e6c9';cc.beginPath();cc.arc(128,128,112,0,PI*2);cc.fill()
    for(let i=1;i<=12;i++){
      const a=i*PI/6;text(cc,String(i),128+sin(a)*88,129-cos(a)*88,22,'#48352b')
    }
    for(const [a,r,t] of [[hour*PI/6,54,9],[hour*2*PI,78,5]]){
      cc.strokeStyle='#422e25';cc.beginPath();cc.lineWidth=t;cc.moveTo(128,128);cc.lineTo(128+r*sin(a),128-r*cos(a));cc.stroke()
    }
    clockCanvas.map.needsUpdate=true
  }
  panel(north,-.433,-.035,2.021,.487,.487,new T.MeshStandardMaterial({map:clockCanvas.map,alphaTest:.4}))
  const calendar=canvas(288,394)
  panel(north,1.982,-.089,1.538,.365,.497,cloth(calendar.map))
  function drawCalendar(s){
    const g=calendar.ctx,c=s.cal||{}
    g.fillStyle='#f4e7c8';g.fillRect(0,0,288,394);g.fillStyle='#ae342a';g.fillRect(0,0,288,104)
    text(g,'四 季 挂 历',144,54,38,'#ffedb9')
    text(g,(c.month||1)+' 月',144,151,42,'#543025')
    text(g,String(c.date||1),144,254,133,'#ad2821')
    text(g,'天 道 酬 勤',144,352,30,'#593c2c','KaiTi')
    calendar.map.needsUpdate=true
  }
  parent=west
  for(let k=0;k<2;k++){
    const x=2.213+.217*k
    rod([x,-.142,1.535],[x,-.142,2.43],.009,walnut)
    for(let j=0;j<29;j++){
      const a=2.64*j
      oval(x+.047*cos(a),-.142+.047*sin(a),2.306-j*.025,.027,.026,.105,j%3?0x9a2619:0xcd4930,a,.41)
    }
  }
  flush('檐下干辣椒')
  // Animated coal fire behind the grate. The copper glow is a real local light.
  const fireUniforms=[]
  function fire(target,x,y,h,w,d){
    const uniforms={clock:{value:0},power:{value:0}}
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      vertexShader:'varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:[
        'uniform float clock,power;varying vec2 tex;',
        'void main(){',
        'float x=tex.x,y=tex.y,t=clock;',
        'float ember=.62+.25*sin(47.*x+3.4*sin(41.*y)+t*.93)+.12*cos(29.*x-48.*y-t);',
        'float col=.59+.18*sin(21.*x+2.6*sin(12.*y-t*4.7)+t*3.7)+.19*sin(x*39.-y*14.+t*5.);',
        'float rim=sin(3.14159*x);float rise=col*rim*power+.16*ember;',
        'float glow=1.-smoothstep(rise-.061,rise+.055,y);',
        'vec3 shade=mix(vec3(.64,.046,.006),vec3(1.,.47,.048),glow);',
        'shade+=vec3(.36,.46,.12)*smoothstep(.23,.55,rise-y);',
        'shade*=clamp(power*3.6,.0,1.)*(.55+.58*ember);',
        'gl_FragColor=vec4(shade,.9*glow+.1*rim);',
        '#include <colorspace_fragment>',
        '}'
      ].join('\n')})
    const mesh=panel(target,x,y,h,w,d,mat)
    fireUniforms.push({uniforms,mesh})
  }
  fire(contents,sx,-.066,.447,.394,.249)
  fire(hearth,-2.13,.361,.257,.35,.263)
  const sparks=group('添煤小铲')
  parent=sparks
  box(0,0,-.037,.12,.175,.013,iron)
  for(const x of [-.058,.058])box(x,0,-.02,.009,.179,.037,iron)
  rod([0,-.079,-.03],[0,-.47,.041],.012,steel)
  rod([0,-.459,.04],[0,-.633,.071],.017,walnut)
  oval(0,.013,.003,.054,.062,.044,0x272429)
  flush('铁铲与煤块');sparks.visible=false
  const lid=new T.Mesh(new T.SphereGeometry(1,24,9,0,2*PI,0,PI*.5),new T.MeshStandardMaterial({color:0xa9aba2,roughness:.35,metalness:.31}))
  lid.scale.set(.268,.078,.268);kitchen.add(lid)
  const knob=new T.Mesh(new T.CylinderGeometry(.04,.036,.047,16),new T.MeshStandardMaterial({color:ink}))
  kitchen.add(knob)
  const gas=new T.Mesh(new T.TorusGeometry(.173,.014,7,28),new T.MeshBasicMaterial({color:0x72c9ff}))
  gas.position.copy(v(potX,potY,1.066));gas.rotation.x=PI/2;kitchen.add(gas)
  const vapor=canvas(64,64),f=vapor.ctx.createRadialGradient(32,32,0,32,32,32)
  f.addColorStop(0,'rgba(255,255,255,.72)');f.addColorStop(.52,'rgba(255,255,255,.31)');f.addColorStop(1,'rgba(255,255,255,0)')
  vapor.ctx.fillStyle=f;vapor.ctx.fillRect(0,0,64,64)
  const steam=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({map:vapor.map,size:.202,opacity:.38,
    transparent:true,depthWrite:false,color:0xfaf8ee}))
  const fumes=new T.BufferAttribute(new Float32Array(42*3),3)
  fumes.setUsage(T.DynamicDrawUsage);steam.geometry.setAttribute('position',fumes);steam.frustumCulled=false;room.add(steam)
  const sky=new T.HemisphereLight(0xfff9ee,0xe5bd94,1.21),sun=new T.DirectionalLight(0xffecd0,1.26)
  sun.position.copy(v(-3,-4,5));sun.target=contents
  const lamp=new T.PointLight(0xffda99,6,8,1.5),firelight=new T.PointLight(0xff7928,0,2.45,1.25)
  lamp.position.copy(v(.99,-.49,2.74));firelight.position.copy(v(sx,-.195,.403))
  room.add(sky,sun,lamp,firelight)
  let minute=-1,dateKey='',cookLift=0
  function tick(dt,time,state={}){
    if(!room.visible)return
    const t=time||0,now=state.hour??12,op=state.action?.id||state.action||'',phase=clamp(state.phase||0)
    if(minute!==Math.floor(now*60)){minute=Math.floor(now*60);drawClock(now)}
    const stamp=[state.day,state.cal?.date,state.cal?.month].join('/')
    if(stamp!==dateKey){dateKey=stamp;drawCalendar(state)}
    weatherTick(t,windowLight(state))
    const power=clamp((state.heat||0)/100),warmth=clamp((state.kang||0)/100)
    const active=(id)=>op===id?sin(phase*PI):0
    const energy=max(power,active('light')*.87,active('coal')*.64),bed=max(warmth*.57,active('kang')*.96)
    const flicker=.93+.073*sin(t*14.23)+.051*cos(t*7.82)
    fireUniforms.forEach(({uniforms,mesh},i)=>{
      const fuel=i?bed:energy
      mesh.visible=fuel>.005;uniforms.clock.value=t+i*7;uniforms.power.value=clamp(fuel*1.41)
    })
    firelight.intensity=energy*2.78*flicker
    sparks.visible=op==='coal'&&phase>.14&&phase<.77
    if(sparks.visible){
      const r=clamp((phase-.14)/.63)
      sparks.position.copy(v(.6-(.6-sx)*r,.28-.41*r-.31*sin(r*PI),.364+.121*r+.26*sin(r*PI)))
      sparks.rotation.set(-.45*max(0,r-.75)*4,1.06*r,0,'YXZ')
    }
    const cooking=!!state.cooking||op==='cook'
    cookLift+=((cooking?1:0)-cookLift)*(1-Math.exp(-max(0,dt)*7))
    lid.rotation.x=-cookLift*.51
    lid.position.copy(v(potX,potY+.268*(1-cos(.51*cookLift)),1.233+.268*sin(.51*cookLift)))
    knob.position.copy(v(0,0,.095).applyQuaternion(lid.quaternion)).add(lid.position)
    knob.quaternion.copy(lid.quaternion)
    gas.visible=cooking;steam.visible=cooking||energy>.33
    let i=0
    for(const [x,y,z,N] of [[potX,potY-.05,1.22,cooking?29:0],[sx+.221,.148,.937,energy>.33?13:0]]){
      for(let k=0;k<N;k++){
        const a=(t*.68+k*.719)%1
        fumes.setXYZ(i++,x+(.017+.05*a)*sin(k*3.4+t*3)+.091*a,z+.031+.643*a,-y+cos(k*11.91+t+a)*.06)
      }
    }
    steam.geometry.setDrawRange(0,i);fumes.needsUpdate=true
  }
  function cutaway(camera){
    const x=camera.position.x-O,y=-camera.position.z-O,z=camera.position.y
    north.visible=y<2.85;south.visible=y> -2.85;east.visible=x<4.79;west.visible=x> -4.79
    roof.visible=z<2.93&&north.visible&&south.visible&&east.visible&&west.visible
  }
  function enter(){
    room.visible=true
    north.visible=east.visible=west.visible=true;south.visible=roof.visible=false
  }
  function leave(){room.visible=false}
  for(const g of [cube,cyl,ball,circ])g.dispose()
  return {enter,leave,actions,entry,free,tick,cutaway}
}
