// Each row is saved independently of the render scene. A site starts at -1,
// loosens to 0, and sets one bit for each item the player puts away.
function createHarvest(T,g,save,onClose,sound=()=>{},light=()=>({})){ 
  const {sin,cos,PI,max,min,abs,round,sqrt}=Math, tau=2*PI
  const crops={corn:['掰玉米','按住穗头往下掰',148],potato:['挖土豆','按住秧根向上撬土',405],wheat:['割小麦','按住麦秆左右挥镰',108],buckwheat:['收荞麦','按住荞麦秆左右挥镰',69]}
  const root=document.createElement('div')
  root.id='handView'; root.hidden=true
  root.innerHTML='<div class="handTitle"><b></b><small></small></div><button id="leaveField">暂时离开</button><div id="handGrips"></div><div id="handTip" role="status"></div><button id="bindRow"></button>'
  document.body.appendChild(root)
  const ui=s=>root.querySelector(s),grips=ui('#handGrips'),tip=ui('#handTip'),bind=ui('#bindRow')
  let scene,camera,crop,source,state,key,sites,sack,soil,tool,seed,drag,flights=[],width,height,dirty,repaint=0
  let corn,spud,buck,pieces,mask
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const between=(a,b)=>a+random()*(b-a),choose=a=>a[Math.floor(random()*a.length)]
  const colors=new Map()
  // Batch thousands of kernels, leaf ribs, clods and seeds into a single draw
  // per independently moving object, with per-vertex colour variation.
  function batch(){
    const p=[],c=[],ix=[]
    function vert(x,y,z,h,f=1){
      if(!colors.has(h)) colors.set(h,new T.Color(h))
      const {r,g,b}=colors.get(h)
      c.push(r*f,g*f,b*f);p.push(x,y,z)
      return p.length/3-1
    }
    function quad(a,b,d,e){ ix.push(a,b,d,a,d,e) }
    function ball(x,y,z,w,h,d,t,n=7,rough=0){
      const m=max(3,round(n*.66))
      for(let i=0;i<=m;i++){
        const a=PI*i/m
        for(let j=0;j<n;j++){
          const b=tau*j/n,r=sin(a)*(1+between(-rough,rough))
          const k=vert(x+w*r*cos(b),y+h*cos(a),z+d*r*sin(b),t,1+between(-rough,rough))
          if(i){const l=j?k-1:k+n-1;quad(l-n,k-n,k,l)}
        }
      }
    }
    function rod(x,y,z,X,Y,Z,w,h,t,n=5){
      const up=V(X-x,Y-y,Z-z).normalize(),u=V().crossVectors(up,abs(up.z)>.97?V(0,1,0):V(0,0,1)).normalize(),v=V().crossVectors(up,u)
      for(let j=0;j<n;j++){
        const a=tau*j/n,dx=u.x*cos(a)+v.x*sin(a),dy=u.y*cos(a)+v.y*sin(a),dz=u.z*cos(a)+v.z*sin(a)
        const k=vert(x+w*dx,y+w*dy,z+w*dz,t)
        vert(X+h*dx,Y+h*dy,Z+h*dz,t,1.16)
        const l=j?k-2:k+n*2-2
        quad(l,k,k+1,l+1)
      }
    }
    function leaf(x,y,z,a,len,w,rise,fall,t,n=10){
      const side=between(-.22,.22)
      for(let j=0;j<=n;j++){
        const q=j/n,D=len*q,U=side*D*q,Y=y+rise*q-fall*q*q,W=w*(.045+sin(PI*q)**.75)
        for(let s=-1;s<=1;s++){
          const b=U+s*W
          const k=vert(x+D*cos(a)-b*sin(a),Y+(!s?.34*W:s*W*sin(q*5)*.3),z+D*sin(a)+b*cos(a),t,(.6+q*.66)*(s?1:1.28))
          if(j&&s>-1)quad(k-4,k-1,k,k-3)
        }
      }
    }
    function make(parent=scene){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
      geo.setIndex(ix);geo.computeVertexNormals()
      const m=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
      m.castShadow=m.receiveShadow=true;parent.add(m);return m
    }
    return {ball,rod,leaf,vert,quad,make}
  }
  function ground(x,z){
    const k=z+.052*sin(x*1.4)
    return .215*(.5+.5*cos(k*tau/1.65))**1.6+.013*sin(6*x+2*z)+.011*sin(11*z+2*x)
  }
  function landscape(){
    const b=batch(),h=0x916240
    for(let j=0;j<=175;j++)for(let i=0;i<=130;i++){
      const x=(i-65)*.1,z=(j-145)*.1,y=ground(x,z)
      const k=b.vert(x,y+between(-.022,.022),z,h,between(.75,1.02)+y)
      if(i&&j)b.quad(k-132,k-1,k,k-131)
    }
    soil=b.make();soil.castShadow=false
    const can=document.createElement('canvas');can.width=can.height=512
    const ctx=can.getContext('2d')
    ctx.fillStyle='#e3ddcc';ctx.fillRect(0,0,512,512)
    for(let i=0;i<27000;i++){
      ctx.fillStyle=choose(['#4f2e1370','#fce8c270','#ffffffad','#140d0a59'])
      ctx.fillRect(random()*512,random()*512,between(1,4),between(1,3))
    }
    const uv=soil.geometry.attributes.position,tex=[]
    for(let i=0;i<uv.count;i++)tex.push(uv.getX(i)*.64,uv.getZ(i)*.64)
    soil.geometry.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
    const map=new T.CanvasTexture(can);map.wrapS=map.wrapT=T.RepeatWrapping;soil.material.map=map
    const bits=batch()
    for(let i=0;i<1750;i++){
      const x=between(-4.15,4.15),z=between(-5,2.4),y=ground(x,z),r=between(.009,.047)
      if(i%3)bits.ball(x,y,z,r*1.4,r*.8,r,choose([0x714a35,0x996d49,0x5b3c2d,0xb6986a]),5,.26)
      else bits.leaf(x,y+.018,z,random()*tau,between(.04,.24),between(.004,.018),.067,.075,choose([0xbd9248,0xcdad69,0x775a31]),4)
    }
    bits.make()
    const field=batch()
    for(let row=0;row<6;row++){
      const step=corn?.76:spud?.62:.31
      for(let x=-5.2;x<=5.2;x+=step){
        if(!row&&x>-2.6&&x<2.55)continue
        const z=-1.65*row+between(-.12,.12)
        plant(field,x,ground(x,z),z,false)
        if(corn){
          const d=choose([-1,1]),Y=between(.77,1.01)
          field.rod(x,Y,z,x+d*.17,Y+.4,z+.07,.085,.038,0xb3974e,9)
          for(let j=0;j<5;j++)field.leaf(x,Y,z,d>0?j*.25:PI-j*.25,.25,.064,.54,between(.11,.34),choose([0xb89546,0x979245,0xe1c272]))
          for(let j=0;j<4;j++)field.rod(x+d*.17,Y+.39,z+.07,x+d*between(.17,.23),Y+between(.44,.52),z+.06,.011,.004,0x703917)
        }
      }
    }
    field.make()
  }
  function plant(b,x,y,z,near){
    const green=[0x7d9d41,0x71852d,0x435f29,0x919c42,0xb4a143]
    if(corn){
      const H=between(1.86,2.27),a=between(-.3,.25)
      b.rod(x,y,z,x,y+H,z,.04,.014,0x9c9847,7)
      for(let l=0;l<12;l++){
        const q=l/12,h=y+H*(.06+q*.84)
        b.leaf(x,h,z,a+PI*l+.37*sin(l*1.6),between(.55,.83)-q*q*.24,.09-q*.034,.44+q*.48,.86-.32*q,l<3?0xc19a55:choose(green),near?14:7)
        if(near)b.ball(x,h,z,.044-.021*q,.026,.044-.021*q,0x909340)
      }
      for(let i=0;i<11;i++)b.rod(x,y+H-.11,z,x+between(-.15,.15),y+H+random()*.28,z+between(-.07,.07),.009,.001,0xd6b464)
    }else if(spud){
      for(let i=0;i<(near?8:5);i++){
        const a=i*2.4,r=between(.15,.42),H=between(.17,.38),dx=cos(a)*r,dz=sin(a)*r
        b.rod(x,y,z,x+dx,y+H,z+dz,.017,.006,0x94843e)
        for(let l=0;l<6;l++){
          const q=.3+l*.13
          b.leaf(x+dx*q,y+H*q,z+dz*q,a+(l===5?0:l%2?1.1:-1.1),between(.12,.22),.064,.19,.224,choose(green),6)
        }
      }
    }else{
      for(let i=0;i<(near?38:8);i++){
        const a=i*2.4,r=random()*(near?.32:.19),u=cos(a)*r,v=sin(a)*r,H=between(.57,.91)
        const X=x+u*1.44,Y=y+H,Z=z+v*1.44,t=choose(buck?[0x9f4230,0xae5941]:[0xe2b75d,0xc59343,0xe9c877])
        b.rod(x+u*.6,y,z+v*.6,X,Y,Z,.009,.005,t,4)
        b.leaf(x+u,y+H*.45,z+v,a,buck?.13:.24,buck?.057:.019,.27,.31,buck?choose(green):t,5)
        if(buck){
          for(let j=0;j<3;j++){
            const dx=cos(a+j*2)*.086,dz=sin(a+j*2)*.086
            b.rod(X,Y-.08,Z,X+dx,Y+.065,Z+dz,.005,.002,t,3)
            for(let k=0;k<(near?7:3);k++)b.ball(X+dx+.024*sin(k*2),Y+k*.014,Z+dz+.024*cos(k*2),.017,.019,.017,choose([0x7e4534,0x633829,0xd58579,0xf4d7c6]),4)
          }
        }else{
          for(let k=0;k<(near?11:5);k++){
            const q=k/(near?11:5),cx=X+u*q*.25+(k%2?.01:-.01),cy=Y+q*.177
            b.ball(cx,cy,Z,.017,.027,.017,t,4)
            if(near||k%2)b.rod(cx,cy,Z,cx+.05*u+(k%2?.022:-.022),cy+.098,Z,.002,.0004,0xffdfa0,3)
          }
        }
      }
    }
  }
  function ear(){
    const b=batch()
    b.rod(0,0,0,0,.565,0,.097,.064,0xd1841a,14)
    for(let j=0;j<19;j++){
      const r=.089+.009*sin(j*.21)-.031*(j/18)**4
      for(let i=0;i<14;i++){
        const a=i*tau/14+.012*j
        b.ball(cos(a)*r,.076+j*.026,sin(a)*r,.021,.016,.021,choose([0xffb526,0xffcf45,0xf8a813,0xffdf72]),6)
      }
    }
    for(let j=0;j<12;j++){
      const a=tau*j/12
      b.leaf(0,0,0,a,.161,.068,.68,j<7?.53:.19,choose([0xdec77a,0xbba150,0xebe0a2]))
      b.rod(.033*cos(a),.55,.033*sin(a),.055*cos(a),between(.59,.68),.04*sin(a),.007,.002,0x94491d)
    }
    return b.make()
  }
  function potato(cm){
    const b=batch(),r=cm*.014
    b.ball(0,0,0,r,.77*r,.81*r,choose([0xe6b563,0xd29b4c,0xf0c782]),18,.058)
    for(let i=0;i<85;i++){
      const a=random()*tau,u=between(-1,1),s=sqrt(1-u*u),k=r*(i%7?.022:.048)
      b.ball(r*s*sin(a),.77*r*u,.81*r*s*cos(a),k,k*.8,k,i%7?0xba834b:0x794721,4)
    }
    return b.make()
  }
  function createSack(){
    const group=new T.Group();scene.add(group);group.position.set(1.86,0,.63)
    const bag=batch(),goods=batch(),rope=batch()
    for(let i=0;i<=15;i++)for(let j=0;j<48;j++){
      const t=i/15,a=tau*j/48,r=.26+.064*sin(t*PI)+.014*sin(11*a+t*2)+.009*sin(4*a)-.055*sin(PI*t*1.18)**8*t
      const k=bag.vert(r*cos(a),.67*t+.016*cos(5*a)*t,r*sin(a),j===2||j===4||j===26||j===28?0x9e5139:0xc6a26e,between(.82,1.08))
      if(i){const l=j?k-1:k+47;bag.quad(l-48,l,k,k-48)}
    }
    for(let j=0;j<48;j++){
      const a=tau*j/48,d=tau*(j+1)/48
      bag.rod(.26*cos(a),.669+.016*cos(5*a),.26*sin(a),.26*cos(d),.669+.016*cos(5*d),.26*sin(d),.024,.024,0xe1c592)
      rope.rod(.147*cos(a),.52,.147*sin(a),.147*cos(d),.52,.147*sin(d),.027,.027,0x865022)
    }
    for(let i=0;i<20;i++){
      const x=.176*cos(i*2.4)*sqrt(i/20),z=.176*sin(i*2.4)*sqrt(i/20)
      goods.ball(x,.06-i*.005,z,.076,corn?.14:.072,.066,choose(spud?[0xb07c41,0xd7a65c]:buck?[0x92503e,0x85402e]:[0xd69324,0xfbc046]))
    }
    const body=bag.make(group),fill=goods.make(group),tie=rope.make(group)
    const attr=body.geometry.attributes.position,openShape=attr.array.slice()
    return (progress,sealed)=>{
      fill.position.y=.19+.44*progress; fill.visible=!sealed&&progress>0;tie.visible=sealed
      for(let i=0;i<attr.count;i++){
        const y=attr.getY(i),s=sealed?1-.55*Math.exp(-((y-.52)**2)/.012):1
        attr.setX(i,openShape[i*3]*s);attr.setZ(i,openShape[i*3+2]*s)
      }
      attr.needsUpdate=true; body.geometry.computeVertexNormals()
    }
  }
  function makeTool(){
    if(corn)return
    const b=batch()
    if(spud){
      b.rod(0,0,0,0,.77,0,.026,.023,0xa26835,10)
      for(const s of [-1,1])b.rod(0,.75,0,s*.094,.88,0,.018,.02,0x3c4246)
      b.rod(-.115,.88,0,.115,.88,0,.03,.03,0xb77639,8)
      for(let j=0;j<6;j++)for(let i=0;i<7;i++){
        const q=(i-3)/3,r=j/5,k=b.vert(.17*q*(1-.18*r),.13-.37*r+.056*r*q*q,.056*q*q+.094*r*r,j===5?0xacb4b2:0x69777a)
        if(i&&j)b.quad(k-8,k-7,k,k-1)
      }
    }else{
      b.rod(.15,0,0,.64,-.07,.04,.026,.035,0x9d5e2d,9)
      for(let i=0;i<=22;i++){
        const a=i*.175,r=.32+.051*sin(i*PI/22)
        const k=b.vert(r*cos(a)-.17,-r*sin(a),0,0xd7d8c9)
        b.vert(.31*cos(a)-.17,-.31*sin(a),0,0x526268)
        if(i)b.quad(k-2,k,k+1,k-1)
      }
    }
    tool=b.make();tool.visible=false
  }
  function makeSite(i){
    const x=-1.67+1.24*i,z=0,y=ground(x,z),b=batch()
    plant(b,x,y,z,true)
    const stalk=b.make(),items=[],dirt=batch(),clump=batch()
    if(spud){
      dirt.ball(0,-.035,0,.405,.099,.318,0x58361f,18,.13)
      for(let j=0;j<52;j++){
        const r=between(.03,.084),a=random()*tau
        dirt.ball(.386*cos(a),-.015,.27*sin(a),r,r,r,choose([0x684129,0x865533,0x523423]),5,.26)
        clump.ball(between(-.22,.22),between(-.07,.07),between(-.16,.16),r,r,r,0x7e4c2f,6,.3)
      }
    }
    const hole=spud?dirt.make():null,loose=spud?clump.make():null
    if(spud)hole.position.set(x,y,0)
    for(let j=0;j<pieces;j++){
      const cm=spud?round([4,10,7][j]+random()*2):0
      const mesh=spud?potato(cm):corn?ear():stalk
      const pos=spud?V(x+(j-1)*.305,y+.135,j===1?.19:-.08):corn?V(x-.25,.215,.39):V(x,.21,.16)
      if(!spud&&!corn){
        mesh.geometry.translate(-x,-y,0)
        const tie=batch();tie.ball(0,.36,0,.241,.034,.24,0x9e5c25);tie.make(mesh)
      }
      if(spud)mesh.rotation.y=random()*PI
      items.push({mesh,pos,cm})
    }
    return {x,y,stalk,items,hole,loose}
  }
  function pose(i,p=0){
    const site=sites[i],{x,y,items,stalk,hole,loose}=site,cut=state.sites[i]>=0
    if(spud){
      stalk.visible=!cut
      stalk.position.set(0,p*.31,-p*.29);hole.visible=cut||p>.22
      loose.visible=!cut&&p>.19;loose.position.set(x,y+p*.26,-p*.13)
    }
    for(const [j,item] of items.entries()){
      const m=item.mesh
      m.visible=cut?!(state.sites[i]&(1<<j)):!spud
      if(cut){
        m.position.copy(item.pos)
        if(corn)m.rotation.set(.15,-.17,-1.42)
        if(!spud&&!corn)m.rotation.set(1.16,0,-.48)
      }else if(corn){
        m.position.set(x,y+.57,.052)
        m.rotation.set(.51+p*1.94,0,-.35-.33*p)
      }else if(!spud){
        m.position.set(x,y,.12*p)
        m.rotation.set(.62*p,0,-.29*p)
      }
    }
    dirty=true
  }
  function dispose(){
    if(!scene)return
    scene.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}if(m.isLight)m.shadow?.dispose()})
    scene=null;tool=null;flights=[];drag=null
  }
  function build(){
    dispose()
    seed=state.seed+state.row*103
    scene=new T.Scene();scene.background=new T.Color(0xead5a0);scene.fog=new T.Fog(0xe3cfa6,5.7,17)
    camera=new T.PerspectiveCamera(35,1,.05,38)
    const {hour=13,cover=0}=light()
    const night=hour<6||hour>=20,dusk=!night&&(hour<8||hour>=17.8)
    const sun=new T.DirectionalLight(night?0xffd8a8:dusk?0xffc184:0xffeace,night?1.61:2.65-1.13*cover)
    const ambient=night?0x7789b4:dusk?0xffd8af:0xeaf4ff
    if(night||cover>.65){scene.background.set(night?0x27324c:0xb7bcbf);scene.fog.color.copy(scene.background)}
    sun.position.set(-3.1,5.8,2.7);sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-4,right:4,bottom:-4,top:4,near:.2,far:18})
    sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0005;sun.shadow.normalBias=.009
    scene.add(sun,new T.HemisphereLight(ambient,night?0x524438:0x9b8a7d,night?.93:1.61))
    landscape()
    sites=[0,1,2].map(makeSite); sites.forEach((_,i)=>pose(i))
    makeTool();sack=createSack(); resize(); refresh()
  }
  function resize(){
    width=root.clientWidth;height=root.clientHeight
    const aspect=width/height,dist=5.45,tilt=spud?.93:corn?.398:.61,focus=spud?.38:corn?.81:.62
    camera.aspect=aspect
    camera.fov=Math.atan(max(4.93/aspect,spud?2.1:corn?2.53:2.28)/(2*dist))*360/PI
    camera.position.set(0,focus+dist*sin(tilt),dist*cos(tilt));camera.lookAt(0,focus,0)
    camera.updateProjectionMatrix();camera.updateMatrixWorld();dirty=true
  }
  function place(attr,id,v,label,desc){
    v.project(camera)
    const el=document.createElement('button')
    el.setAttribute('data-'+attr,id);el.setAttribute('aria-label',desc)
    el.style.left=((1+v.x)*50)+'%';el.style.top=((1-v.y)*50)+'%'
    el.textContent=label;grips.appendChild(el)
  }
  const sealed=()=>state.sealed>state.row,ready=()=>state.sites.every(n=>n===mask)
  function refresh(){
    grips.replaceChildren()
    let n=0
    for(const [i,s] of sites.entries()){
      const bits=state.sites[i]
      if(bits<0){
        place('crop-grip',i,V(s.x+(corn?.105:0),s.y+(spud?.18:corn?.86:.39),corn?.235:.12),corn?'↓':spud?'↑':'↔',crops[crop][1]+' · 第 '+(i+1)+' 处')
      }else s.items.forEach(({pos,cm},j)=>{
        if(bits&(1<<j))n++
        else place('pick',i+'-'+j,pos.clone().add(corn?V(.26,.04,0):spud?V(0,0,0):V(.18,.24,.4)),cm?cm+' cm':'＋',cm?'捡起 '+cm+' 厘米的土豆':'拾取装袋')
      })
    }
    ui('b').textContent=crops[crop][0]+'　'+(state.row+1)+' / 3 垄'
    ui('small').textContent='已装袋 '+n+' / '+(pieces*3)+'　·　扎口 '+state.sealed+' 袋'
    ui('#leaveField').textContent=state.sealed===3?'收工':'暂时离开'
    bind.hidden=!ready()
    bind.textContent=sealed()?state.sealed===3?'收工去装车':'下一垄　→':'扎紧袋口'
    tip.textContent=sealed()?'第 '+state.sealed+' 袋　'+weight(state.row)+' 斤':ready()?'这垄收齐了，扎好袋子':state.sites.some(i=>i>=0&&i!==mask)?spud?'点土豆装袋，数字表示薯长':'点收下的'+(corn?'玉米穗':'谷捆')+'装袋':crops[crop][1]
    sack(n/(3*pieces),sealed());dirty=true
  }
  function start(e){
    if(drag||e.button!==0)return
    const el=e.target.closest('[data-crop-grip]')
    if(!el)return
    e.preventDefault();const i=+el.dataset.cropGrip
    drag={i,id:e.pointerId,x:e.clientX,y:e.clientY,p:0,el}
    root.setPointerCapture(e.pointerId);el.classList.add('pulling')
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y,i=drag.i,s=sites[i]
    const p=drag.p=min(1,max(0,(corn?dy:spud?-dy:abs(dx))/min(102,max(36,height*.133))))
    pose(i,p)
    drag.el.style.setProperty('--pulled',(p*360)+'deg')
    if(tool){
      tool.visible=true
      if(spud){
        tool.position.set(s.x+.11,s.y+.046+.39*p,.215);tool.rotation.set(.32+p*.63,0,-.51)
      }else{
        tool.position.set(s.x+Math.sign(dx)*(p-.5)*.79,.451,.38);tool.rotation.set(.81,0,.24)
      }
    }
  }
  function release(e){
    if(!drag&&e.type==='pointerup'&&e.target.dataset.pick){
      e.preventDefault();pick(...e.target.dataset.pick.split('-').map(Number))
      return
    }
    if(!drag||e.pointerId!==drag.id)return
    if(e.type==='pointerup')move(e)
    const {i,p}=drag;drag=null
    if(tool)tool.visible=false
    if(e.type==='pointerup'&&p>=.99){
      sound(corn?'husk':spud?'dig':'sickle');state.sites[i]=0;save()
      for(const item of sites[i].items){
        const start=spud?V(sites[i].x,.45,0):item.mesh.position.clone()
        flights.push({item,start,end:item.pos,progress:0,into:false})
      }
    }
    pose(i);refresh()
  }
  function pick(i,j){
    if(state.sites[i]<0||state.sites[i]&(1<<j))return
    const item=sites[i].items[j]
    flights=flights.filter(f=>f.item!==item)
    flights.push({item,start:item.mesh.position.clone(),end:V(1.86,.57,.63),progress:0,into:true})
    sound('dropcrop');state.sites[i]|=1<<j;save();refresh()
  }
  function weight(row){return round(state.total*(row+1)/3)-round(state.total*row/3)}
  function close(){
    if(!scene)return
    const done=state.sealed===3,bags=[]
    for(let i=state.credited;i<state.sealed;i++)bags.push({crop,weight:weight(i),row:i+1})
    state.credited=state.sealed
    if(done)delete g.handRows[key]
    dispose();root.hidden=true;document.body.classList.remove('handWork')
    onClose({crop,source,done,bags,total:state.total});save()
  }
  function open(k,src='home',total){
    if(scene||!Object.hasOwn(crops,k))return
    crop=k;source=src;key=src+'-'+k
    corn=k==='corn';spud=k==='potato';buck=k==='buckwheat';pieces=spud?3:1;mask=(1<<pieces)-1
    g.handRows??={}
    state=g.handRows[key]??={total:round(total??crops[k][2]),seed:Math.floor(Math.random()*1e8),row:0,sites:[-1,-1,-1],sealed:0,credited:0}
    root.hidden=false;document.body.classList.add('handWork')
    build();save()
  }
  function tick(dt,renderer){
    if(!scene)return
    if(width!==root.clientWidth||height!==root.clientHeight){resize();refresh()}
    if(dirty)repaint=4
    if(!dirty&&!flights.length&&repaint<=0)return
    repaint--
    for(let i=flights.length-1;i>=0;i--){
      const f=flights[i],m=f.item.mesh,t=f.progress=min(1,f.progress+dt*(f.into?2.5:4.5))
      m.position.lerpVectors(f.start,f.end,t);m.position.y+=sin(t*PI)*(f.into?.69:.17)
      if(f.into)m.scale.setScalar(1-.71*t)
      if(t>=1){m.visible=!f.into;flights.splice(i,1)}
    }
    if(renderer.shadowMap)renderer.shadowMap.needsUpdate=true
    renderer.render(scene,camera);dirty=false
  }
  root.addEventListener('pointerdown',start);root.addEventListener('pointermove',move)
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(evt,release)
  root.addEventListener('click',e=>{
    if(!scene||drag)return
    if(e.target.id==='leaveField')close()
    else if(e.target.dataset.pick)pick(...e.target.dataset.pick.split('-').map(Number))
    else if(e.target===bind&&ready()){
      if(!sealed()){state.sealed++;sound('tie');refresh();save()}
      else if(state.sealed===3)close()
      else {state.row++;state.sites=[-1,-1,-1];build();save()}
    }
  })
  window.addEventListener('keydown',e=>{
    if(!scene)return
    e.stopImmediatePropagation()
    if(e.key==='Escape'){e.preventDefault();close()}
  },true)
  return {open,close,tick,reset(k,src){if(g.handRows)delete g.handRows[src+'-'+k]},get active(){return !!scene}}
}

