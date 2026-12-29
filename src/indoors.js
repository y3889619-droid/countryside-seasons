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
  // The coal stove is here. Full kitchen and wok are in the eastern wing.
  action('kang','烧炕',-2.13,-.26,-2.13,.49,.55)
  action('warm','上炕暖身',-3.55,-.18,-3.55,.98,1.07,0)
  action('tea','围炉煮茶',-1.26,-.56,-.39,.14,1.25,2.31)
  action('fire','烤火',-.53,-1.24,-.43,-.12,.52)
  action('eat','坐下吃饭',2.56,-1.505,2.75,-.42,.83,PI)
  action('sit','坐沙发看电视',2.42,-1.505,2.42,-2.291,.82,PI)
  action('nap','上炕睡觉',-2.54,-.18,-2.52,2.04,1.19,0)
  action('pet','撸猫',-2.97,-.18,-2.57,.91,1.07,0)
  action('out','出门',1.07,-2.20,1.07,-2.80,1.52,0)
  // Furniture footprints include the cap of the kang, protruding stove
  // doors and cupboard handles. Use the same swept clearance for walking
  // and click-to-walk routes. The tea tray and stools cannot be crossed.
  const obstacles=[
    [-4.86,-1.511,.457,2.92],[-2.39,-1.87,.329,.48],
    [-4.36,-2.95,-2.375,-1.448],[-2.674,-2.274,-2.16,-1.78],[1.784,3.733,-2.80,-1.934],[1.91,3.581,-.862,.024],[-3.78,-3.38,-1.50,-1.124],
    [-.874,.016,-.23,.72],[-1.31,-.844,.041,.435],[.371,.85,.025,.566],
    [1.60,3.222,2.27,2.92],[3.38,4.08,2.118,2.92],[-1.231,.323,2.211,2.92],[3.912,4.86,-.47,2.58],
    [3.768,4.84,-2.69,-1.68],[-1.208,-.062,-2.91,-2.50],[-4.84,-4.29,-1.1,.41]
  ]
  function free(x,y,r=.303){
    x-=O;y-=O
    return abs(x)<4.77-r&&abs(y)<2.81-r&&!obstacles.some(([l,h,b,t])=>
      (max(l-x,0,x-h)**2+max(b-y,0,y-t)**2)<r*r)
  }
  const white=0xf9f8f4,warm=0xeee0c2,paint=0xd4c6ad,base=0x776b5a,oak=0x9e6038,pine=0xc08a54
  const walnut=0x623b29,red=0x9a3224,ink=0x292b2c,iron=0x3e4345,steel=0x889092,alum=0xc4ccca
  const green=0x456d5b,teal=0x365e62,blue=0x324e64,gold=0xe3af51,brick=0x995635
  let seed=71691
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,16),ball=new T.SphereGeometry(1,10,7)
  const circ=new T.TorusGeometry(1,.06,6,20)
  const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.81})
  // Grain aligned to the surface rather than the camera. Preserve clean
  // enamel highlights and light plaster. The floor has its own material.
  matte.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fixtureLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfixtureLocal=position;')
    shader.fragmentShader='varying vec3 fixtureLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec3 qWood=fixtureLocal;',
      'float isElm=smoothstep(.056,.175,diffuseColor.r-diffuseColor.b)*(1.-smoothstep(.56,.82,diffuseColor.g));',
      'float sWood=qWood.x+.69*qWood.z;',
      'float phiWood=(qWood.y+.47*qWood.z)*510.+3.*sin(sWood*3.+qWood.y*11.)+sin(qWood.z*8.+sWood*11.)+sin(qWood.y*97.);',
      'float attenWood=1.-smoothstep(1.,4.,fwidth(phiWood));',
      'float grainWood=sin(phiWood)+.57*cos(phiWood*1.7);',
      'diffuseColor.rgb*=1.+attenWood*grainWood*.058*isElm+.035*isElm*sin(59.*qWood.y+17.*qWood.z+sin(sWood*5.));'
    ].join('\n'))
  }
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
    const reduced=typeof navigator!=='undefined'&&navigator.maxTouchPoints>0
    const scale=reduced&&Math.max(w,h)>=512?.5:1
    const el=document.createElement('canvas');el.width=Math.ceil(w*scale);el.height=Math.ceil(h*scale)
    const ctx=el.getContext('2d'),map=new T.CanvasTexture(el)
    ctx.scale(el.width/w,el.height/h)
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
    paintHomeFloor(g,w,h,'main',9.73,5.85)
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
  // Ice starts at the frame and branches inward. Use a separate deterministic
  // pattern so opening a room never changes the landscape or the saved weather.
  function iceFronds(g,rime){
    g.save()
    const edge=g.createRadialGradient(384,191,74,384,191,432)
    edge.addColorStop(0,'rgba(218,239,255,0)');edge.addColorStop(1,'rgba(218,239,255,.79)')
    g.fillStyle=edge;g.fillRect(0,0,768,384)
    for(let i=0;i<(rime?144:82);i++){
      const bottom=i%3!==0,x=(i*103.4)%768,y=bottom?384:0
      g.save();g.translate(x,y);g.rotate((bottom?0:PI)+.61*sin(i*3.47))
      const len=(rime?88:58)*(.43+.55*cos(i*2.14)**2)+18
      g.lineWidth=rime?1.7:.95;g.strokeStyle='rgba(245,252,255,'+(.4+.29*cos(i))+')'
      g.beginPath();g.moveTo(0,0);g.lineTo(0,-len)
      for(let j=1;j<9;j++)for(const side of [-1,1]){
        const stem=len*j/10,w=side*.22*(len-stem)
        g.moveTo(0,-stem);g.lineTo(w,-stem-1.2*abs(w))
        g.moveTo(.5*w,-stem-.6*abs(w));g.lineTo(.5*w,-stem-abs(w))
      }
      g.stroke();g.restore()
    }
    g.restore()
  }
  function windowLight(s){
    const type=s.w?.type||'晴',season=s.cal?.season||'春',winter=season==='冬'
    const snow=(s.snow||0)>2||/雪/.test(type),rain=/雨|雷暴/.test(type),fog=/雾/.test(type)
    const hour=s.hour??12,dark=max(clamp((hour-16.5)/3.2),clamp((7.3-hour)/2.4)),storm=/大雨|雷|冰雹/.test(type)
    const rime=type==='大雾'&&s.w?.glaze===true,frost=type==='霜冻',dust=type==='沙尘'?clamp(s.w?.dust??.52):0
    const severe=dust>.7
    const key=[type,season,snow,rime,severe,Math.round(dust*8),Math.round(dark*18)].join('/')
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
        g.fillStyle=rime?'#f6fcff':frost?'#bac2b2':snow?'#bac4c2':winter?'#897965':season==='夏'?'#536b45':'#818341';g.fill()
      }
      g.fillStyle=snow?'#d8dfe1':'#afa48f';g.fillRect(0,344,768,40)
      g.fillStyle=snow?'#f8faff':'#827766';g.fillRect(0,342,768,7)
      for(let i=0;i<7;i++){
        const x=i*125-9
        g.fillStyle='#897d6b';g.fillRect(x,321,17,64);g.fillStyle=snow?'#f6f8fc':'#645c51';g.fillRect(x-2,316,21,7)
      }
      g.fillStyle='rgba(255,255,255,.10)'
      for(let i=0;i<9;i++){g.beginPath();g.moveTo(88*i+86,0);g.lineTo(i*88-40,384);g.lineTo(i*88-28,384);g.lineTo(i*88+98,0);g.fill()}
      if(fog){g.fillStyle=rime?'rgba(205,221,231,.64)':'rgba(214,219,220,.78)';g.fillRect(0,0,768,384)}
      if(frost){g.fillStyle='rgba(216,236,255,.36)';g.fillRect(0,0,768,384)}
      if(rime||frost)iceFronds(g,rime)
      if(dust){g.fillStyle='rgba(181,125,65,'+(.24+.63*dust)+')';g.fillRect(0,0,768,384)}
      if(dark){g.fillStyle='rgba(26,40,73,'+dark*.88+')';g.fillRect(0,0,768,384)}
      view.map.needsUpdate=true
      sky.color.setHex(dust?0xffc990:rime||frost?0xc8e4ff:0xffffff)
      sky.intensity=1.31-(storm?.36:rain||fog?.18:0)-dark*.45-.48*dust
      sun.intensity=(storm?.33:rain||fog||snow?.63:1.32)*(1-.89*dark)*(1-.85*dust)
      lamp.intensity=4.9+dark*14+(storm||severe?5:0)
    }
    return type
  }
  function weatherTick(t,type,w={}){
    const rain=/雨|雷|冰雹/.test(type),snow=/雪/.test(type)
    const hail=type==='冰雹',gale=type==='大风',dust=type==='沙尘'
    spray.visible=rain||snow||gale||dust
    if(!spray.visible||Math.floor(t*14)===lastDrops)return
    lastDrops=Math.floor(t*14)
    const g=drops.ctx;g.clearRect(0,0,384,192)
    g.fillStyle='rgba(255,255,255,.91)';g.strokeStyle='rgba(228,242,255,.7)';g.lineWidth=1.25
    if(gale||dust){
      const thick=(w.dust??.52)>.7
      for(let j=0;j<(dust?(thick?185:61):22);j++){
        const x=(j*77.23+t*(166+91*sin(j))+19*sin(2*t))%415-10
        const y=(j*43.71+217+13*cos(t*2+j))%199
        g.fillStyle=dust?(j%2?'rgba(111,70,33,.42)':'rgba(255,216,142,.46)'):'rgba(103,85,47,.7)'
        g.beginPath();g.ellipse(x,y,dust?3+2*sin(j):3.6,dust?.6:1.3,gale?sin(t*4+j):-.08,0,2*PI);g.fill()
      }
      drops.map.needsUpdate=true;return
    }
    for(let j=0;j<(hail?122:/大|雷/.test(type)?167:48);j++){
      const x=(j*63.85+t*(snow?8:37)+9*sin(t+j))%384,y=(j*87.47+t*(snow?41:376)*(1+.14*cos(j)))%211-10
      g.beginPath()
      if(hail){
        const at=(j*43.4+t*(460+78*cos(j)))%264
        const h=at<184?at:184-(14+7*sin(j))*sin((at-184)*PI/80)
        g.arc((x+53*t)%384,h,1.63+.82*sin(j),0,2*PI);g.fill()
      }else if(snow){g.arc(x,y,1.3+.8*sin(j),0,2*PI);g.fill()}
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
  oval(-2.491,2.269,.76,.448,.267,.081,0xdac197)
  for(const s of [-1,1])oval(-2.496+s*.332,2.269,.776,.093,.198,.083,0xbd6844)
  flush('砖砌火炕 · 炕席与叠被')
  const coverTick=makeCottonQuilt(T,hearth,root,canvas)
  // Ginger tabby. Cat-local coordinates use +Z toward the muzzle, +Y up.
  // Profile, coat and the fine guard hairs share the same deformed surface.
  const cat=group('炕上的橘猫',-2.2,.93,.691)
  function catPart(base,name,x,y,z){
    const o=new T.Group()
    o.name=name;o.position.set(x,y,z);base.add(o)
    return o
  }
  const trunk=catPart(cat,'肩背和后腿',0,0,0),face=catPart(cat,'猫脑袋',0,.209,.133)
  const eyes=[],ears=[],paws=[]
  const tabby=(()=>{
    let seed=137921
    const random=()=>((seed=seed*16807%2147483647)/2147483647)
    const {exp,sqrt,cos,sin,pow}=Math,tau=2*PI
    const soft=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
    const spot=(x,y)=>exp(-x*x-y*y)
    const ochre=new T.Color(0xe59950),brick=new T.Color(0x993f17),milk=new T.Color(0xfff5e6)
    const blush=new T.Color(0xd48b80),dark=new T.Color(0x592615)
    const coat=(bars,bib,light)=>ochre.clone().lerp(brick,clamp(bars)).lerp(milk,clamp(bib)).multiplyScalar(light)
    const fine=canvas(256,256),pen=fine.ctx
    pen.fillStyle='#dddddd';pen.fillRect(0,0,256,256)
    for(let i=0;i<7200;i++){
      const x=random()*256,y=random()*256,h=2+random()*12,d=2.8*sin(.061*x+.025*y)
      pen.strokeStyle=random()<.48?'rgba(120,112,107,.31)':'rgba(255,255,255,.87)'
      pen.lineWidth=.43+.88*random()
      pen.beginPath();pen.moveTo(x,y);pen.lineTo(x+d,y+h);pen.stroke()
    }
    fine.map.wrapS=fine.map.wrapT=T.RepeatWrapping
    const velvet=new T.MeshStandardMaterial({map:fine.map,vertexColors:true,roughness:.96})
    velvet.color.setRGB(1.43,1.43,1.43)
    const gloss=new T.MeshStandardMaterial({vertexColors:true,roughness:.18,side:T.DoubleSide})
    // Fur stays attached during head turns and breathing. The guard hair
    // tips use the surrounding skin normals to avoid dark speckles.
    function surface(base,name,around,steps,shape,material=velvet,flip=false,hairs=0){
      const P=[],C=[],U=[],I=[],stride=around+1
      const put=(x,y,z,c,u,w)=>{
        P.push(x,y,z);C.push(c.r,c.g,c.b);U.push(u,w)
      }
      for(let j=0;j<=steps;j++)for(let i=0;i<=around;i++){
        const u=i/around,w=j/steps
        const [x,y,z,c]=shape(tau*u,w,u)
        put(x,y,z,c,u*3.18,w*1.47)
        if(!j||!i)continue
        const b=j*stride+i,a=b-stride-1
        if(flip)I.push(a,b,a+1,a,b-1,b)
        else I.push(a,a+1,b,a,b,b-1)
      }
      const geometry=new T.BufferGeometry()
      function attributes(){
        geometry.setAttribute('position',new T.Float32BufferAttribute(P,3))
        geometry.setAttribute('color',new T.Float32BufferAttribute(C,3))
        geometry.setAttribute('uv',new T.Float32BufferAttribute(U,2))
        geometry.setIndex(I)
      }
      attributes();geometry.computeVertexNormals()
      if(hairs){
        const normals=Array.from(geometry.attributes.normal.array)
        const N=new T.Vector3(),Q=new T.Vector3(),A=new T.Vector3(),D=new T.Vector3(),B=new T.Vector3()
        for(let i=0;i<hairs;i++){
          const j=1+Math.floor(random()*(steps-2)),k=j*stride+Math.floor(random()*around)
          N.fromArray(normals,k*3);A.fromArray(P,k*3)
          Q.fromArray(P,(k+1)*3);A.lerp(Q,random())
          D.fromArray(P,(k-stride)*3).sub(A).normalize()
          B.crossVectors(N,D).normalize().multiplyScalar(.00055+random()*.0015)
          const len=.002+random()*.0041,o=P.length/3
          const tint=new T.Color().fromArray(C,k*3).multiplyScalar(.73+.57*random())
          for(const s of [-1,1,0]){
            Q.copy(A).addScaledVector(B,s).addScaledVector(N,s?-.00027:.56*len)
            if(!s)Q.addScaledVector(D,len)
            put(Q.x,Q.y,Q.z,tint,U[k*2]+s*.003,U[k*2+1]-(s?0:.021))
            normals.push(N.x,N.y,N.z)
          }
          I.push(o,o+2,o+1)
        }
        attributes();geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
      }
      const o=new T.Mesh(geometry,material);o.name=name;o.receiveShadow=true
      base.add(o);return o
    }
    // The shoulder is narrower than the haunches. Interrupted flank stripes
    // descend off a dark dorsal line and lighten toward the stomach.
    surface(trunk,'橘背 · 鱼骨纹',68,68,(a,t)=>{
      const phi=(t-.5)*PI,r=cos(phi),s=sin(phi),u=sin(a),d=cos(a)
      const x=.118*r*u*(1-.16*s+.058*cos(7*s)),z=-.048+.217*s
      const y=.113+.013*s+.113*d*r+.019*spot((s-.55)*2.8,d-.73)
      const band=.5+.5*cos(39*s+2.41*sin(a*2)+2.3*cos(s*9+a)+.28*sin(14*a))
      const bars=soft(.58,.94,band)*(.88-.21*cos(6*a-9*s))+.6*soft(.94,1,d)
      const bib=soft(.56,.91,s+.28*cos(a-PI))+soft(-.38,-.78,d)
      return [x,max(.008,y),z,coat(bars,bib,.71+.28*d+.12*s)]
    },velvet,true,920)
    // Cheekbones, eye sockets, nose bridge and whisker pads are sculpted
    // together. The brow and cheek markings wrap around the same skin.
    function profile(h,r){return .096*r*(1+.066*exp(-((h+.18)**2)*15)-.33*soft(-.29,-.96,h))}
    function snout(x,y){
      const X=abs(x),cheek=spot((X-.023)/.023,(y+.029)/.021)
      const nose=spot(x/.018,(y+.013)/.033),socket=spot((X-.037)/.025,(y-.006)/.018)
      return .023*cheek+.018*nose-.008*socket+.016*spot(x/.038,(y+.049)/.021)
    }
    function muzzle(x,y,off=.0015){
      const h=y/.081,r=sqrt(1-h*h),u=x/profile(h,r)
      const f=sqrt(max(0,1-u*u))
      return [x,y,.081*r*f+soft(.07,.81,f)*snout(x,y)+off]
    }
    surface(face,'额纹与白下巴',112,65,(a,t)=>{
      const f=cos(a),u=sin(a),ph=(t-.5)*PI,h=sin(ph),r=cos(ph)
      const x=profile(h,r)*u,y=.081*h
      const X=abs(x),front=soft(.07,.81,f),socket=spot((X-.037)/.026,(y-.006)/.019)
      const z=.081*r*f+front*snout(x,y)
      const noise=.0011*sin(a*53+h*23)+.00097*sin(h*90-a*7)
      const q=X+.009*sin(38*y)+noise
      const centre=spot((q-.009)/.0043,(y-.060)/.033)
      const arc=spot((q-.025-abs(y-.038)*.36)/.005,(y-.054)/.03)
      const ridge=spot((q-.051)/.005,(y-.048)/.022)
      const stripe=(.5+.5*cos(312*y-26*f+2*cos(7*a)+noise*284))**2.25
      const side=soft(.042,.081,X)*soft(.055,.006,y)*soft(-.066,-.022,y)
      const lines=side*stripe+.63*soft(.73,.98,.5+.5*cos(18*a+3*h))*soft(-.2,.55,h)
      const bib=soft(.02,-.017,y+.49*X-.006+noise)*soft(.28,.74,f)
      const brows=spot((X-.036)/.029,(y-.022-.26*(X-.036))/.0074)
      const bridge=.58*spot(x/.011,(y-.015)/.036)
      const c=coat(1.12*lines+1.15*(centre+arc+ridge)*front,max(bib,.79*brows+bridge),
        (.91+.18*h+.047*sin(76*a+41*h))*(1-.37*socket*front))
      c.lerp(dark,.73*spot((X-.055)/.017,(y-.011-.33*(X-.055))/.003)*front)
      return [x,y,z,c]
    },velvet,false,1380)
    // Tapered tubes give whiskers and lid creases a fine unbroken silhouette.
    function filament(origin,via,tip,r,tone){
      const curve=new T.QuadraticBezierCurve3(new T.Vector3(...origin),new T.Vector3(...via),new T.Vector3(...tip))
      const g=new T.TubeGeometry(curve,7,r,4,false),attr=g.attributes.position
      for(let i=0;i<attr.count;i++){
        const t=Math.floor(i/5)/7,a=curve.getPoint(t)
        p.fromBufferAttribute(attr,i).lerp(a,.79*t)
        attr.setXYZ(i,p.x,p.y,p.z)
      }
      add(g,new T.Vector3(),new T.Vector3(1,1,1),tone,q.identity());g.dispose()
    }
    parent=face
    for(const s of [-1,1]){
      // The white muzzle meets a triangular salmon-coloured nose leather.
      filament(muzzle(0,-.034),muzzle(s*.007,-.044,.0039),muzzle(s*.014,-.044,.002),.00166,0x643328)
      filament(muzzle(s*.014,-.044),muzzle(s*.02,-.046,.0029),muzzle(s*.026,-.041),.00118,0x7f4835)
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        const x=s*(.021+.007*i+.002*j),y=-.027-.0046*j+.001*i
        oval(x,-muzzle(x,y,.0008)[2],y,.00118,.00105,.00106,0x875640)
      }
      for(let i=0;i<7;i++){
        const x=s*(.024+.003*(i%3)),y=-.022-.00235*i
        filament(muzzle(x,y),[s*(.092+.004*cos(3*i)),y+.014-.0027*i,.124],
          [s*(.141+.01*sin(i*4)),.021-.014*i,.096+.023*sin(2*i)],.00085,0xfff3e1)
      }
      for(let j=0;j<3;j++)filament([s*.044,.029,.062],[s*.072,.077,.098],[s*(.095+.012*j),.072+.011*j,.085],.00045,0xffe9cc)
    }
    filament(muzzle(0,-.019),muzzle(0,-.028,.003),muzzle(0,-.035),.00154,0x64372e)
    oval(0,-.106,-.017,.0115,.0058,.0057,0xe98e80)
    oval(0,-.106,-.021,.0076,.005,.0058,0xd57668)
    for(const s of [-1,1])oval(s*.0074,-.1107,-.0168,.0023,.0008,.00153,0x653130,0,-s*.38)
    flush('鼻镜、唇线和触须')
    for(const s of [-1,1]){
      const ear=catPart(face,'耳廓',s*.056,.038,-.002);ears.push(ear)
      surface(ear,'耳轮与耳内绒毛',35,23,(a,t)=>{
        const r=pow(1-t,.74),u=sin(a),f=cos(a)
        const x=s*.026*t+.042*r*u
        const y=.092*t-.011*s*u*r
        const z=-.012*t+.028*f*r-.024*soft(.26,.93,f)*sin(PI*t)**.61
        const inner=soft(.32,.58,f)*soft(.08,.32,t)*soft(.98,.78,t)
        const c=coat(.28+.42*t,.69*soft(.035,.32,f)*soft(.6,.3,f),1.06)
        c.lerp(blush,inner).multiplyScalar(1-.4*inner*(1-t))
        return [x,y,z,c]
      },velvet,false,130)
      parent=ear
      for(let i=0;i<11;i++){
        const y=.014+i*.0039,x=s*(.03-.24*y)
        filament([x,y,.012],[x-s*.007,y+.01,.023],[x-s*(.013+.006*sin(i*4)),y+.015+.006*cos(i),.021],.00077,0xffddaa)
      }
      flush('耳簇')
      const eye=catPart(face,'眼睑',s*.037,.005,.0688)
      eye.rotation.y=s*.42;eye.rotation.z=s*.142
      const iris=catPart(eye,'瞳孔',0,0,0);eyes.push(iris)
      const amber=new T.Color(0xd8ad4f),jade=new T.Color(0x769449),pupil=new T.Color(0x140f0e)
      surface(iris,'琥珀虹膜',40,23,(a,t,u)=>{
        const b=2*u-1,c=2*t-1,h=(1-b*b)**.81
        const x=.0176*b,y=.0108*c*h+.0014*(1-b*b)
        const d=sqrt(b*b+(c*h)**2),rays=sin(41*Math.atan2(y,x)+3*d)
        const eyeColor=jade.clone().lerp(amber,.57+.26*rays)
        eyeColor.multiplyScalar(1.22-.67*c+.19*sin(15*d+4*rays))
        eyeColor.lerp(pupil,soft(.73,.96,d))
        eyeColor.lerp(pupil,soft(1.1,.71,(b/.393)**2+(y/.0102)**2))
        return [x,y,.0037+.0064*(1-d*d),eyeColor]
      },gloss)
      parent=iris
      oval(-.0047,-.0106,.0052,.00246,.0014,.00239,0xfffefa)
      oval(.002,-.0102,.003,.00093,.00068,.00097,0xffffff)
      filament([-.019,0,.004],[0,.024,.006],[.019,0,.004],.00174,0x482219)
      filament([-.019,0,.004],[0,-.019,.006],[.019,0,.004],.00109,0x743d24)
      flush('眼角高光')
      parent=eye
      filament([-.018,0,.0034],[0,-.003,.0038],[.018,0,.0034],.00138,0x4d2c1b)
      flush('眼线')
      surface(trunk,'蜷起的后腿',25,27,(a,t)=>{
        const ph=(t-.5)*PI,r=cos(ph),h=sin(ph)
        const x=s*(.082-.012*h)+.053*r*sin(a),y=.084+.078*h
        const z=-.094+.098*r*cos(a)-.038*h
        return [x,y,z,coat(soft(.35,.97,cos(8*h+1.37*cos(a))),soft(-.53,-.97,h),.79+.17*h)]
      })
      const paw=catPart(cat,'前爪',s*.053,.036,.127)
      paws.push(paw)
      surface(paw,'白手套',23,28,(a,t)=>{
        const f=t*PI,r=pow(sin(f),.57)
        const x=.029*r*sin(a),y=.09*(1-t)**2+.025*r*cos(a)-.011*t
        return [x,y,-.106+.228*t,coat(.66*soft(.35,.13,t),soft(.18,.6,t+.035*cos(a*2)),.88+.13*cos(a))]
      },velvet,true)
      parent=paw
      oval(0,-.093,-.01,.03,.038,.023,0xffedd9)
      for(let j=0;j<4;j++){
        const x=(j-1.5)*.0128,z=.118-.008*abs(j-1.5)
        oval(x,-z,-.012,.0101,.019,.0148,0xfff1da)
        oval(x,-(z+.003),-.025,.0059,.007,.0029,0xe49285)
      }
      oval(0,-.092,-.028,.014,.013,.0035,0xc47f70)
      flush('指尖与掌垫')
      const pads=paw.children[paw.children.length-1]
      const tones=pads.geometry.attributes.color
      for(let i=0;i<tones.count;i++)if(tones.getY(i)>.41)
        tones.setXYZ(i,tones.getX(i)*1.39,tones.getY(i)*1.44,tones.getZ(i)*1.51)
    }
    const tail=surface(cat,'环纹长尾',11,39,(a,t)=>{
      const band=soft(.01,.67,cos(14*PI*t+sin(a)*.27))
      return [sin(a)*.02,cos(a)*.02,t*.34,coat(.9*band,soft(.895,.94,t),.9+.13*cos(a))]
    },velvet,true)
    tail.frustumCulled=false
    const tailPos=tail.geometry.attributes.position
    tailPos.setUsage(T.DynamicDrawUsage)
    function swing(t,pet,tuck){
      let x=.054,z=-.174
      for(let j=0;j<=39;j++){
        const u=j/39,sway=sin(t*2.54-u*4.2)*(.055+pet*.18)+.08*cos(t*1.57)
        const a=-.55+2.98*u+sway*(.24+u)*(1-tuck)
        if(j){x+=.0097*cos(a);z+=.0097*sin(a)}
        const r=(.026-.008*u)*sqrt(1-soft(.9,1,u))
        for(let i=0;i<=11;i++){
          const q=tau*i/11,h=r*sin(q)
          tailPos.setXYZ(j*12+i,x+h*sin(a),.029+.035*(1-u)**4+r*cos(q)+u*u*(.013+.012*sin(t*3.17)+pet*.035)*(1-tuck),z-h*cos(a))
        }
      }
      tailPos.needsUpdate=true;tail.geometry.computeVertexNormals()
    }
    const contact=canvas(96,96),g=contact.ctx,grad=g.createRadialGradient(48,48,4,48,48,46)
    grad.addColorStop(0,'rgba(44,16,6,.74)');grad.addColorStop(.61,'rgba(48,19,7,.43)');grad.addColorStop(1,'rgba(54,17,7,0)')
    g.fillStyle=grad;g.fillRect(0,0,96,96)
    panel(cat,0,0,.002,.44,.68,new T.MeshBasicMaterial({map:contact.map,transparent:true,depthWrite:false}),0,true)
    return {swing}
  })()
  function catTick(t,op,p){
    const pet=op==='pet',nap=op==='nap'
    const rise=(a,b)=>{const u=clamp((p-a)/(b-a));return u*u*(3-2*u)}
    const near=pet||nap?rise(0,.18)*(1-rise(.86,1)):0
    const tuck=nap?rise(.251,.421)*(1-rise(.854,.924)):0
    const sitting=near*(1-tuck),pat=sitting*(root.userData.rub||0),nudge=root.userData.nudge||0
    cat.position.set(-2.2+(root.position.x-O+.44+2.2)*sitting+.47*tuck,.691+.013*tuck,-.93+.244*sitting-1.16*tuck)
    const breath=sin(t*2.78+.24*cos(t*1.4)),blink=max(0,cos(t*1.29+.44*sin(t*.93)))**136
    trunk.scale.y=1+.028*breath+.007*pat*sin(t*31)-.083*tuck
    face.position.set(-.019*pat,.207+.021*pat+.003*breath-.081*tuck,.132+.018*tuck)
    face.rotation.set(-.16-.106*sitting+.046*cos(t*1.5)-pat*(.26+.104*nudge)+.28*tuck,
      .105+.156*sitting+.11*cos(t*.84)-pat*.24+.43*tuck,.044*cos(t*.95)+.169*pat*nudge-.24*tuck)
    ears.forEach((o,i)=>{
      const twitch=max(0,cos(1.41*t+i*2.36))**30
      o.rotation.z=sin(14*t+i)*.21*twitch+(i?.31:-.31)*pat
      o.rotation.y=(i?1:-1)*(.11+.09*cos(2*t+i)-.36*twitch)
      o.rotation.x=-.13*pat-.19*tuck
    })
    eyes.forEach(o=>o.scale.y=max(.025,1-max(blink,pat,tuck)))
    paws.forEach((o,i)=>{
      const reach=max(0,sin(t*6.73+PI*i))*(pat+.39*max(0,sin(t*.9))**14)
      o.position.z=.121+.021*reach-.048*tuck
      o.rotation.y=(i?1:-1)*(.085+.38*tuck)
      o.rotation.x=-.08*reach-(i?.33:.09)*tuck
    })
    tabby.swing(t,pat,tuck)
  }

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
  stool(-2.474,-1.972);stool(-3.58,-1.312)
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
  box(-.635,-2.71,.228,1.079,.38,.45,oak)
  box(-.635,-2.71,.459,1.123,.413,.041,walnut)
  for(let i=0;i<3;i++)for(let j of [-1,1]){
    oval(-1.059+i*.319+.116*(j+1)/2,-2.686,.542,.058,.126,.054,i===0?0x654e39:blue)
  }
  const showTV=makeLounge(T,contents,{canvas,box,oval,rod,flush,panel})
  const dinnerX=2.747,dinnerY=-.422
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const x=dinnerX+.721*sx,y=dinnerY+.332*sy
    box(x,y,.251,.075,.078,.478,walnut)
    box(x,y,.049,.088,.094,.058,oak)
  }
  box(dinnerX,dinnerY,.155,1.496,.714,.046,oak)
  box(dinnerX,dinnerY,.466,1.527,.763,.077,walnut)
  box(dinnerX,dinnerY,.52,1.62,.834,.058,0x8f5030)
  box(dinnerX,dinnerY,.55,1.544,.783,.013,0xc28f58)
  const hotMeal=tableSupper({box,oval,disc,rod,ring},dinnerX,dinnerY,.557)
  const tvX=2.413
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
  plant(3.746,2.53,.013,.314)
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
  // Low tea tray at the side of the cast-iron stove.
  box(-1.077,.235,.30,.45,.37,.043,walnut)
  for(const s of [-1,1])box(-1.077+s*.177,.235,.143,.038,.29,.29,oak)
  for(const x of [-1.16,-.98]){
    disc(x,.143,.329,.074,.013,white);bowl(x,.143,.338,.055,warm)
    disc(x,.143,.368,.045,.004,0x9e521c)
  }
  disc(-1.12,.32,.406,.07,.16,teal);ring(-1.12,.32,.436,.07,gold);disc(-1.12,.32,.49,.074,.016,gold)
  flush('炉边茶盘和茶罐')
  // Tiled stove, chopping block, pantry, sink and recessed extractor.
  parent=kitchen
  box(-.452,2.57,.437,1.517,.613,.866,0x74402a)
  box(-.452,2.57,.884,1.594,.694,.064,walnut)
  for(const x of [-.976,-.478,.028]){box(x,2.243,.452,.481,.026,.717,oak);box(x,2.222,.452,.393,.024,.616,0x865338);oval(x,2.191,.589,.025,.031,.025,gold)}
  plant(-.883,2.56,.922,.193);lathe(-.223,2.588,.921,[[0,.12],[.04,.133],[.306,.119],[.407,.08],[.46,.078]],teal);disc(-.223,2.588,1.396,.082,.065,alum)
  box(4.415,.775,.426,.838,2.422,.85,green)
  box(4.415,.775,.885,.886,2.481,.088,0xb9afa0)
  for(let j=0;j<4;j++){
    const y=-.13+j*.594
    box(3.984,y,.433,.049,.567,.713,0x6c8375)
    box(3.941,y,.69,.028,.17,.025,alum)
  }
  const potX=0,potY=0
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
  panel(north,2.229,-.089,2.039,.365,.497,cloth(calendar.map))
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
  const fumes=new T.BufferAttribute(new Float32Array(112*3),3)
  fumes.setUsage(T.DynamicDrawUsage);steam.geometry.setAttribute('position',fumes);steam.frustumCulled=false;room.add(steam)
  const sky=new T.HemisphereLight(0xfff9ee,0xe5bd94,1.21),sun=new T.DirectionalLight(0xffecd0,1.26)
  sun.position.copy(v(-3,-4,5));sun.target=contents
  const lamp=new T.PointLight(0xffda99,6,8,1.5),firelight=new T.PointLight(0xff7928,0,2.45,1.25)
  lamp.position.copy(v(.99,-.49,2.74));firelight.position.copy(v(sx,-.195,.403))
  room.add(sky,sun,lamp,firelight)
  function shadeRoom(light,size){
    light.castShadow=true
    light.shadow.bias=-.0004;light.shadow.normalBias=.019;light.shadow.radius=2
    light.shadow.mapSize.set(768,768)
    Object.assign(light.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:.25,far:19})
    light.shadow.camera.updateProjectionMatrix()
  }
  shadeRoom(sun,5.9)
  for(const o of [contents,hearth,kitchen])for(const m of o.children)if(m.isMesh&&m.material===matte)m.castShadow=true
  let minute=-1,dateKey='',cookLift=0
  function tick(dt,time,state={}){
    if(!room.visible)return
    const t=time||0,now=state.hour??12,op=state.action?.id||state.action||'',phase=clamp(state.phase||0)
    if(minute!==Math.floor(now*60)){minute=Math.floor(now*60);drawClock(now)}
    const stamp=[state.day,state.cal?.date,state.cal?.month].join('/')
    if(stamp!==dateKey){dateKey=stamp;drawCalendar(state)}
    weatherTick(t,windowLight(state),state.w)
    const power=clamp((state.heat||0)/100),warmth=clamp((state.kang||0)/100)
    const active=(id)=>op===id?sin(phase*PI):0
    catTick(t,op,phase)
    coverTick(op,phase,t)
    accents(dt,t,state);pets.tick(dt,t,state)
    showTV(t,state.tvOn,op==='sit')
    const lit=['light','coal','kang','warm','fire','tea','cook'].includes(op)?clamp(phase*6):0
    const energy=max(power,lit*(.45+.45*sin(phase*PI))),bed=max(warmth*.57,active('kang')*.96,active('warm')*.64)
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
    const cooking=false
    cookLift+=((cooking?1:0)-cookLift)*(1-Math.exp(-max(0,dt)*7))
    lid.visible=knob.visible=false
    lid.rotation.x=-cookLift*.51
    lid.position.copy(v(potX,potY+.268*(1-cos(.51*cookLift)),1.233+.268*sin(.51*cookLift)))
    knob.position.copy(v(0,0,.095).applyQuaternion(lid.quaternion)).add(lid.position)
    knob.quaternion.copy(lid.quaternion)
    gas.visible=cooking;steam.visible=cooking||energy>.33
    let i=0
    for(const [x,y,z,N] of [[potX,potY-.05,1.22,cooking?29:0],[sx+.221,.148,.937,op==='tea'&&phase>.18?32:energy>.33?13:0]]){
      for(let k=0;k<N;k++){
        const a=(t*.68+k*.719)%1
        fumes.setXYZ(i++,x+(.017+.05*a)*sin(k*3.4+t*3)+.091*a,z+.031+.643*a,-y+cos(k*11.91+t+a)*.06)
      }
    }
    for(const [x,y,z] of hotMeal){
      for(let k=0;k<6;k++){
        const a=(t*.563+.168*k+x*y)%1
        if(a<0)continue
        fumes.setXYZ(i++,x+.051*sin(k+t*.9+a),z+.027+.307*a,-y+.041*cos(k*2.44+t+a))
      }
    }
    steam.geometry.setDrawRange(0,i);fumes.needsUpdate=true
  }
  function cutaway(camera){
    const x=camera.position.x-O,y=-camera.position.z-O,z=camera.position.y
    north.visible=y<2.85;south.visible=y> -2.85;east.visible=x<4.79;west.visible=x> -4.79
    roof.visible=z<2.93&&north.visible&&south.visible&&east.visible&&west.visible
  }
  hangCountryArt(T,north,canvas,panel,'main')
  const accents=dressCountryRoom(T,{room,north,south,east,west,roof,contents,hearth,sky,sun,lamp,firelight})
  const pets=createRoomPets(T,room,cat,free)
  function enter(){
    pets.enter()
    room.visible=true
    north.visible=east.visible=west.visible=true;south.visible=roof.visible=false
  }
  function leave(){room.visible=false}
  // The same metre units, floor height and doorway collision rules apply in
  // every room. Create a room on first visit, then reuse its batched meshes.
  function buildAnnex(key){
    const base=new T.Group();base.name=key;base.position.copy(room.position);scene.add(base);base.visible=false
    const blocks=[],points=[],entry=[O,O-1.34]
    const hues={parlor:0xb6c1a7,kitchen:0xcfdccf,suite:0xd8beab,guest:0xdeccaf,study:0xcdbb92,tools:0xb48d63,grain:0xa39068}
    const h=hues[key],wood=key==='grain'||key==='tools'
    function addSpot(id,label,x,y,px,py,h,dir){
      points.push({id,label,x:x+O,y:y+O,px:px+O,py:py+O,h,dir})
    }
    addSpot('out','回院子',0,-1.42,0,-1.96,1.22,0)
    const side=(x,y,a)=>{const o=new T.Group();base.add(o);o.position.set(x,0,-y);o.rotation.y=a;return o}
    const n=side(0,2,0),s=side(0,-2,PI),l=side(-2.65,0,PI/2),r=side(2.65,0,-PI/2)
    const openings={
      guest:[],study:[[.012,1.948,.91,2.544]],suite:[[.292,1.06,.89,2.474]],
      grain:[[-1.679,.931,2.015,2.547]],tools:[[.61,1.368,1.35,2.174]],parlor:[[-.921,.797,1.73,2.408],[.981,.797,1.73,2.408]],
      kitchen:[[-.127,1.987,1.138,2.542]]
    }
    wall(n,5.36,openings[key])
    hangCountryArt(T,n,canvas,panel,key)
    wall(s,5.36,[[0,1.77,0,2.58,true]])
    wall(l,4,key==='guest'?[[.69,1.531,1.241,2.537]]:key==='kitchen'?[[0,1.492,1.304,2.5]]:[]);wall(r,4,key==='study'?[[-.19,1.832,1.219,2.524]]:[])
    for(const [o,width] of [[n,5.3],[l,4],[r,4],[s,5.3]]){
      parent=o
      for(const k of [-1,1])box(k*(width/2-.065),-.047,1.495,.108,.092,2.99,walnut)
      box(0,-.039,2.829,width,.098,.157,wood?pine:walnut)
      if(key==='grain'||key==='tools'){
        for(let i=-6;i<=6;i++)box(i*width/13,-.012,1.152,width/13-.012,.031,.71,key==='grain'?0xb69975:0x9c8165)
        box(0,-.037,1.486,width,.034,.052,walnut)
      }
      if(key==='guest'){
        for(let i=-9;i<=9;i++)box(i*width/19,-.064,.401,width/19-.008,.019,.62,i%2?0x875132:0x935a34)
      }
      for(const sign of [-1,1]){
        const half=o===s?.902:0
        const a=width*.5-half
        box(sign*(half+a/2),-.032,.404,a,.045,.719,h)
        box(sign*(half+a/2),-.053,.768,a,.058,.046,wood?walnut:oak)
      }
      flush('墙裙和门套')
    }
    parent=base
    const stop=(a,b,c,d)=>blocks.push([a,b,c,d])
    const seat=(x,y,d)=>addSpot('sit','坐下歇脚',x,y,x,y,.69,d)
    const print=(x,y,z,w,h,msg,bg,fg)=>{
      const q=canvas(320,120)
      q.ctx.fillStyle='#'+bg.toString(16).padStart(6,'0');q.ctx.fillRect(0,0,320,120)
      text(q.ctx,msg,160,65,Math.min(68,470/Math.max(1,msg.length)),'#'+fg.toString(16).padStart(6,'0'))
      panel(base,x,y,z,w,h,cloth(q.map))
    }
    ;(['parlor','kitchen','suite'].includes(key)?furnishWing:furnishAnnex)(key,{box,oval,rod,stop,seat,print})
    fitHousehold(T,key,{box,oval,rod,stop,base,l,r,n,canvas,panel,plant})
    const bed=({
      guest:{x:.493,y:.677,yaw:PI/2,h:.719,width:.974},
      study:{x:-1.96,y:-1.6,yaw:0,h:.666,width:1.067},
      suite:{x:-1.615,y:-.924,yaw:0,h:.748,width:1.25}
    })[key]||null
    const drape=bed&&makeCottonQuilt(T,base,root,canvas,bed)
    if(bed)addSpot('nap','躺下睡觉',bed.x,bed.y,bed.x-Math.sin(bed.yaw)*1.4,bed.y+Math.cos(bed.yaw)*1.4,1,bed.yaw)
    if(key==='kitchen')addSpot('cook','生火做饭',0,.54,0,1.49,1.12,PI)
    flush('室内陈设')
    const q=canvas(848,640),c=q.ctx
    paintHomeFloor(c,848,640,key,5.36,4.04)
    for(const [a,b,y,z] of blocks){
      c.save();c.translate(424+80*(a+b),320-80*(y+z));c.scale(107*(b-a)+27,107*(z-y)+27)
      const shade=c.createRadialGradient(0,0,0,0,0,1)
      shade.addColorStop(0,'rgba(40,19,7,.64)');shade.addColorStop(.68,'rgba(38,15,5,.31)');shade.addColorStop(1,'rgba(61,38,11,0)')
      c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore()
    }
    panel(base,0,0,0,5.36,4.04,cloth(q.map),0,true).receiveShadow=true
    const stew=key==='kitchen'?side(0,1.49,0):null
    let simmer
    if(stew){
      parent=stew
      oval(0,0,1.111,.308,.305,.032,0xc18432)
      for(let i=0;i<19;i++){
        const u=i*2.407,d=.058*Math.sqrt(i)
        oval(Math.sin(u)*d,Math.cos(u)*d,1.143,.051,.039,.031,[0xc45434,0x73934d,0xf0c27b][i%3],u)
      }
      flush('洋芋烩菜')
      simmer=new T.Group();stew.add(simmer)
      const mat=new T.MeshBasicMaterial({color:0xf6f5e8,transparent:true,opacity:.145,depthWrite:false})
      for(let i=0;i<8;i++)simmer.add(new T.Mesh(ball,mat))
      const glow=new T.PointLight(0xff7e31,1.26,1.14)
      glow.position.set(0,.492,.59);stew.add(glow)
    }
    const ceiling=side(0,0,0);parent=ceiling
    box(0,0,3.132,5.49,4.37,.127,paint)
    for(let i=-2;i<=2;i++)box(i*1.09,0,3,.12,4,.137,walnut)
    disc(0,0,2.896,.26,.108,warm);flush('顶梁')
    const light=new T.PointLight(0xffcb84,7,7,2);light.position.set(.18,2.72,.07)
    const hemi=sky.clone(),keyLight=new T.DirectionalLight(0xffeed7,1);keyLight.target=base
    keyLight.position.copy(v(key==='guest'?-4:3,key==='guest'?1:4,5.2))
    shadeRoom(keyLight,3.67)
    for(const o of base.children)if(o.isMesh&&o.material===matte)o.castShadow=true
    base.add(hemi,keyLight,light)
    return {
      room:base,bed,entry,actions:points,blocks,
      free(x,y,r=.303){
        x-=O;y-=O
        return abs(x)<2.568-r&&abs(y)<1.905-r&&!blocks.some(([a,b,c,d])=>max(a-x,0,x-b)**2+max(c-y,0,y-d)**2<r*r)
      },
      enter(){base.visible=true},
      leave(){base.visible=false},
      tick(dt,t,state){
        weatherTick(t,windowLight(state),state.w)
        if(stew){
          stew.visible=state.action==='cook'&&state.phase>.117
          if(stew.visible){
            let i=0
            for(const steam of simmer.children){
              const f=(t*.68+.378*(++i))%1
              steam.position.set(.143*sin(i*1.83+f),1.164+.562*f,.102*cos(i*2.49-1.4*f))
              const h=.061*Math.sin(Math.PI*f)
              steam.scale.set(h,2.17*h,h)
            }
          }
        }
        if(drape)drape(state.action||'',state.phase||0,t)
        hemi.intensity=sky.intensity;keyLight.intensity=sun.intensity
        light.intensity=4+lamp.intensity*.57
      },
      cutaway(camera){
        const x=camera.position.x-O,y=-camera.position.z-O,z=camera.position.y
        n.visible=y<1.96;s.visible=y> -1.96;r.visible=x<2.61;l.visible=x> -2.61
        ceiling.visible=z<2.86&&n.visible&&s.visible&&l.visible&&r.visible
      }
    }
  }
  const master={room,pets,catTarget:face,enter,leave,actions,entry,free,tick,cutaway}
  const rooms=new Map([['main',master]])
  const api={...master,key:'main',select(key){
    if(key===api.key)return
    api.leave()
    if(!rooms.has(key))rooms.set(key,buildAnnex(key))
    Object.assign(api,{pets:null,catTarget:null,bed:null},rooms.get(key),{key})
  }}
  return api

}
