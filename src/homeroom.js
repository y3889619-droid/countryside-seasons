// Local coordinates follow the room. Wall details leave with each cut-away wall.
function dressCountryRoom(T,{room,north,south,east,west,roof,contents,hearth,sky,sun,lamp,firelight}){
  const {sin,cos,PI}=Math
  let seed=91743
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  function paint(w,h,draw){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
    draw(canvas.getContext('2d'))
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    return map
  }
  function plane(target,x,y,z,w,h,material,flat=false){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),material)
    m.position.set(x,z,-y);if(flat)m.rotation.x=-PI/2
    target.add(m);return m
  }
  const oak=paint(512,128,g=>{
    g.fillStyle='#f6e9d7';g.fillRect(0,0,512,128)
    for(let i=0;i<380;i++){
      const u=rnd()*138-5,x0=rnd()*600-155,len=44+rnd()*340
      g.strokeStyle=i%4?'rgba(83,37,14,.12)':'rgba(255,247,224,.44)'
      g.lineWidth=.35+rnd()*2.1;g.beginPath()
      for(let x=x0;x<x0+len;x+=3){
        const knot=(a,b)=>9*Math.tanh((u-b)*.25)*Math.exp(-((x-a)**2/1800+(u-b)**2/200))
        g.lineTo(x,u+1.6*sin(.022*x+u*.12)+knot(116,86)+knot(389,32))
      }
      g.stroke()
    }
    for(const [x,y] of [[116,86],[389,32]]){
      g.fillStyle='rgba(80,36,19,.26)'
      for(let j=1;j<4;j++){g.beginPath();g.ellipse(x,y,6*j,1.65*j,.04,0,PI*2);g.fill()}
    }
  })
  oak.wrapS=oak.wrapT=T.RepeatWrapping
  const wood=new T.MeshStandardMaterial({map:oak,vertexColors:true,roughness:.89})
  const umber=0x6e4530,heart=0x925935,honey=0xbb8352
  const unit=new T.BoxGeometry(),c=new T.Color()
  let positions=[],indices=[],normals=[],colors=[],uv=[]
  function timber(x,y,z,w,d,h,tint){
    const start=positions.length/3,offset=rnd(),{position:p,normal:n}=unit.attributes
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*w,b=p.getY(i)*h,q=p.getZ(i)*d
      positions.push(x+a,z+b,-y+q);normals.push(n.getX(i),n.getY(i),n.getZ(i))
      const u=n.getX(i)?q:a,v=n.getY(i)?q:b
      if(h>w&&h>d&&!n.getY(i))uv.push(v*.57+offset,u*2.9+offset)
      else uv.push(u*.57+offset,v*2.9+offset)
      c.setHex(tint).multiplyScalar(.95+.05*n.getY(i))
      colors.push(c.r,c.g,c.b)
    }
    for(const i of unit.index.array)indices.push(start+i)
  }
  function flush(parent,name,mat=wood){
    const geo=new T.BufferGeometry()
    for(const [key,data,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uv,2]])
      if(data.length)geo.setAttribute(key,new T.Float32BufferAttribute(data,size))
    geo.setIndex(indices)
    const batch=new T.Mesh(geo,mat);batch.name=name;parent.add(batch)
    positions=[];indices=[];normals=[];colors=[];uv=[]
  }
  // Stretch only the centre of the soft spot. Corners retain their round penumbra.
  const soft=paint(128,128,g=>{
    const f=g.createRadialGradient(64,64,0,64,64,63)
    for(const [r,a] of [[0,1],[.27,.62],[.6,.17],[1,0]])f.addColorStop(r,'rgba(255,255,255,'+a+')')
    g.fillStyle=f;g.fillRect(0,0,128,128)
  })
  const shade=new T.MeshBasicMaterial({map:soft,color:0x331907,transparent:true,opacity:.45,depthWrite:false})
  function contact(x,y,z,w,h,r,flat=false){
    const s=positions.length/3
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const a=x+[-w/2-r,-w/2,w/2,w/2+r][i],b=[-h/2-r,-h/2,h/2,h/2+r][j]
      positions.push(flat?T.MathUtils.clamp(a,-4.86,4.86):a,flat?z:z+b,flat?T.MathUtils.clamp(-y-b,-2.92,2.92):-y)
      uv.push(i===0?0:i===3?1:.5,j===0?0:j===3?1:.5)
      const k=s+j*4+i
      if(i<3&&j<3)indices.push(k,k+1,k+5,k,k+5,k+4)
    }
  }
  for(const [wall,length,windows] of [
    [north,9.72,[[-2.47,2.42,.98,2.48],[1.07,1.39,.98,2.48],[3.62,1.47,.98,2.48]]],
    [south,9.72,[[-3.62,2.04,.78,2.56],[2.55,3.45,.78,2.56]]],
    [east,5.84,[[-1.36,1.09,1.03,2.4],[.62,1.09,1.03,2.4]]],
    [west,5.84,[[-.62,1.09,1.03,2.4],[1.36,1.09,1.03,2.4]]]
  ]){
    const long=length>6
    timber(0,-.076,2.998,length,.148,.175,umber)
    timber(0,-.109,2.912,length,.139,.034,honey)
    for(const sign of [-1,1]){
      const px=sign*(length/2-(long?.097:.189))
      timber(px,-.077,1.45,long?.178:.074,.149,2.9,heart)
      timber(px,-.104,2.825,long?.23:.135,.18,.138,umber)
      timber(px,-.11,2.752,long?.257:.159,.2,.036,honey)
    }
    for(const [x,w,b,t] of windows){
      timber(x,-.064,t+.039,w+.199,.108,.094,heart)
      timber(x,-.082,t+.079,w+.237,.125,.023,honey)
      timber(x,-.139,b-.039,w+.161,.137,.065,heart)
      timber(x,-.151,b-.006,w+.181,.137,.018,honey)
      for(const side of [-1,1]){
        const u=x+side*(w/2+.024)
        timber(u,-.054,(b+t)/2,.07,.091,t-b,heart)
        timber(u-side*.029,-.093,(b+t)/2,.018,.024,t-b,honey)
      }
    }
    if(wall===south){
      timber(-1.07,-.067,2.655,2.19,.153,.126,heart)
      for(const x of [-2.035,-.105])timber(x,-.071,1.296,.135,.142,2.592,heart)
    }
    flush(wall,'老榆木梁枋与窗套')
    contact(0,-.007,2.96,length-.27,.125,.14)
    for(const [x,w,b,t] of windows){
      contact(x,-.004,t+.034,w+.107,.033,.104)
      contact(x,-.004,b-.052,w+.076,.046,.13)
      for(const side of [-1,1])contact(x+side*(w/2+.018),-.004,(b+t)*.5,.042,t-b,.085)
    }
    if(wall===north){
      contact(-.433,-.008,2.005,.18,.18,.258)
      contact(-.44,-.009,1.014,1.11,.75,.24)
      contact(-4.266,-.01,2.138,.039,.115,.117)
    }
    if(wall===west)contact(-2.012,-.007,1.828,1.173,.672,.163)
    flush(wall,'窗楣下的阴影',shade)
  }
  for(const x of [-3.99,-1.056,1.17,3.68])timber(x,0,2.99,.163,5.5,.174,heart)
  flush(roof,'房梁')
  for(const [x,y,w,d,r] of [
    [-3.19,1.678,3.26,2.326,.172],[-2.13,.427,.342,.139,.082],
    [-.43,.2,.838,.81,.096],[.6,.28,.116,.11,.167],[-1.077,.235,.34,.243,.113],
    [2.413,2.611,1.46,.534,.157],[-4.633,-.35,.38,1.312,.108],
    [2.747,-.422,1.604,.804,.14],[4.416,.775,.806,2.39,.157],
    [4.31,-2.165,.903,.839,.173],[-.635,-2.71,1.049,.367,.091]
  ])contact(x,y,.003,w,d,r,true)
  for(const [x,y,w,d] of [[-3.66,-1.914,.556,.323],[-2.474,-1.972,.136,.12],[-3.58,-1.312,.136,.12]])
    for(const a of [w,-w])for(const b of [d,-d])contact(x+a,y+b,.004,.043,.047,.082,true)
  for(const [x,y,d] of [[-3.66,-1.914,.173],[-3.248,-2.087,.063],[-3.904,-1.716,.063],[-4.144,-2.042,.136]])
    contact(x,y,.829,d,d,.095,true)
  flush(contents,'家具脚下的阴影',shade)
  // Return the exposed brickwork around the end of the masonry stove.
  for(let row=0;row<5;row++)for(let j=0;j<10;j++){
    const left=.506+Math.max(0,j-.5*(row%2))*.251
    const right=Math.min(2.86,.506+(j+1-.5*(row%2))*.251)
    if(right>left)timber(-1.549,(left+right)*.5,.074+.113*row,.013,right-left-.006,.105,
      [0xbb7955,0xad6748,0xb67451,0xb06c46][(row+j*j)%4])
  }
  timber(-3.19,.457,.631,3.345,.022,.041,heart)
  timber(-3.19,.455,.663,3.349,.021,.021,honey)
  flush(hearth,'炕沿包木与侧砖')
  unit.dispose()
  // A small framed autumn landscape over the dining table.
  const scenery=paint(512,288,g=>{
    g.fillStyle='#ebd9af';g.fillRect(0,0,512,288)
    g.fillStyle='#c85533';g.beginPath();g.arc(369,66,27,0,2*PI);g.fill()
    for(let j=0;j<4;j++){
      g.fillStyle=['#b8b49b','#8f9a87','#6a806f','#ce9c56'][j]
      g.beginPath();g.moveTo(0,288)
      for(let x=0;x<=512;x+=2){
        const y=108+j*31+(4-j)*(9*sin(.015*x-j*1.4)+4*cos(.043*x+j)+rnd()*1.3)
        g.lineTo(x,y)
      }
      g.lineTo(512,288);g.fill()
    }
    for(let i=0;i<19;i++){
      g.fillStyle=i%4?'#55614a':'#a45129'
      g.beginPath();g.ellipse(93+rnd()*243,174,4+10*rnd(),16+rnd()*44,.12,0,2*PI);g.fill()
    }
    for(const [x,y] of [[259,185],[187,179],[116,195],[212,205]]){
      g.fillStyle='#f4e8ce';g.fillRect(x,y-26,62,27)
      g.fillStyle='#4e483b';g.fillRect(x-5,y-32,72,9);g.fillRect(x+7,y-19,11,19);g.fillRect(x+28,y-17,19,11)
    }
    for(let j=0;j<6;j++){
      g.strokeStyle=j%2?'#8b6c37':'#e5bf72';g.lineWidth=4
      g.beginPath();g.moveTo(0,212+13*j);g.quadraticCurveTo(310,211+j*8,479,183+18*j);g.stroke()
    }
    for(let i=0;i<8000;i++){
      g.fillStyle=i%2?'rgba(73,50,23,.12)':'rgba(251,237,205,.18)'
      g.fillRect(512*rnd(),288*rnd(),2,1.8)
    }
    g.strokeStyle='#f4e6c8';g.lineWidth=35;g.strokeRect(0,0,512,288)
    g.fillStyle='#b83b22';g.fillRect(43,47,13,17)
  })
  plane(west,-2.012,-.052,1.85,1.159,.652,new T.MeshStandardMaterial({map:scenery}))
  for(const s of [-1,1]){
    timber(-2.012,-.043,1.85+s*.342,1.216,.073,.037,umber)
    timber(-2.012+s*.591,-.043,1.85,.037,.073,.652,umber)
  }
  flush(west,'秋收图框')
  // Paper plum blossom silhouettes sit directly on the inner windowpanes.
  const plum=paint(192,192,g=>{
    g.strokeStyle=g.fillStyle='#b32c1d';g.lineCap='round'
    for(const r of [90,82]){
      g.lineWidth=r===90?6:3;g.beginPath();g.arc(96,96,r,0,2*PI);g.stroke()
    }
    g.lineWidth=6;g.beginPath()
    g.moveTo(31,149);g.bezierCurveTo(71,119,91,141,148,46)
    g.moveTo(87,118);g.lineTo(65,50);g.moveTo(109,97);g.lineTo(169,91)
    g.moveTo(48,138);g.lineTo(124,162);g.stroke()
    for(const [x,y,r] of [[70,68,20],[114,84,24],[141,47,14],[139,134,19],[49,121,15],[100,155,12],[157,93,12]]){
      g.save();g.translate(x,y)
      for(let i=0;i<5;i++){
        g.rotate(PI*.4);g.beginPath();g.ellipse(0,r*.65,r*.42,r*.57,0,0,PI*2);g.fill()
      }
      g.globalCompositeOperation='destination-out';g.beginPath();g.arc(0,0,r*.29,0,2*PI);g.fill();g.restore()
    }
  })
  const cut=new T.MeshBasicMaterial({map:plum,alphaTest:.36})
  plane(north,-2.47,.048,2.258,.262,.262,cut)
  plane(south,2.55,.048,2.335,.276,.276,cut)
  // A green enamel wall lamp, flared bell and opal globe. Keep the diffuse
  // source in the room so that camera cutaways never switch its light off.
  const x=-4.266
  timber(x,-.041,2.16,.106,.077,.195,umber)
  timber(x,-.177,2.195,.034,.235,.028,0x4c4338)
  flush(north,'壁灯座')
  const profile=[[.168,2.048],[.167,2.066],[.136,2.077],[.075,2.131],[.035,2.138],[.035,2.201],[0,2.201]]
  const bell=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),20),
    new T.MeshStandardMaterial({color:0x365948,roughness:.45,metalness:.22,side:T.DoubleSide}))
  bell.position.set(x,0,.279);north.add(bell)
  const opal=new T.MeshStandardMaterial({color:0xffd89c,emissive:0xffae51})
  const bulb=new T.Mesh(new T.SphereGeometry(.081,16,10),opal)
  bulb.position.set(x,2.018,.279);north.add(bulb)
  const bloom=new T.MeshBasicMaterial({map:soft,transparent:true,color:0xffac4e,depthWrite:false,blending:T.AdditiveBlending})
  plane(north,x,-.017,1.93,1.04,1.18,bloom)
  const glow=new T.PointLight(0xffbb6d,.65,2.53,1.4)
  glow.position.set(x,1.92,-2.45);room.add(glow)
  // Diffused late sunlight through the southern windows. The soft projection
  // only reaches exposed tiles because the depth buffer masks furniture.
  const paneLight=paint(512,256,g=>{
    g.fillStyle='white';g.filter='blur(5px)'
    for(let j=0;j<3;j++){
      g.fillRect(19+j*160,17,151,51)
      g.fillRect(19+j*160,77,151,161)
    }
  })
  const lightPatch=new T.MeshBasicMaterial({map:paneLight,color:0xffdd95,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const patches=[plane(contents,-1.87,-1.57,.006,3.55,1.68,lightPatch,true),
    plane(contents,3.37,-1.57,.006,1.91,1.68,lightPatch,true)]
  for(const patch of patches){
    const p=patch.geometry.attributes.position
    for(let i=0;i<4;i++)p.setX(i,p.getX(i)+.61*p.getY(i))
  }
  return function tick(dt,time,state={}){
    const warm=T.MathUtils.clamp((lamp.intensity-4.9)/14,0,1)
    glow.intensity=.27+warm*1.69
    bloom.opacity=.11+.41*warm
    opal.emissiveIntensity=.48+warm*1.25
    const clear=T.MathUtils.smoothstep(sun.intensity,.56,1.32)
    lightPatch.opacity=.164*clear
    for(const patch of patches)patch.visible=clear>.005
  }
}
