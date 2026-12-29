// Each player's copy owns its geometry and material. The neighbours use the
// original source meshes, and the joint hierarchy stays intact for all poses.
function createWardrobe(THREE,root,g,save){
  const T=THREE,find=name=>root.getObjectByName(name)
  const {cos,sin,sqrt,abs,min,max,exp,PI,floor}=Math,tau=PI*2
  const outfits=[
    {id:'indigo',label:'靛蓝工装',desc:'水洗斜纹外套 · 黄铜按扣 · 烟棕皮靴'},
    {id:'wheat',label:'麦野帆布',desc:'晒褪色的帆布夹克 · 遮阳帽 · 随身小挎包'},
    {id:'pine',label:'松柏防风',desc:'撞色连帽外套 · 收口袖 · 山野徒步鞋'},
    {id:'rust',label:'绒领冬装',desc:'枣红棉衣 · 罗纹毛线帽 · 织物手套'}
  ]
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),color=h=>new T.Color(h)
  const sat=x=>min(1,max(0,x)),smooth=x=>(x=sat(x),x*x*(3-2*x)),bell=x=>exp(-x*x)
  let seed=8671
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const range=(a,b)=>a+(b-a)*random()
  const head=find('Head'),chest=find('Chest'),face=find('Face'),eyes=head.children.find(o=>/双眼/.test(o.name)),hair=head.children.find(o=>/短发/.test(o.name))
  // Construction helpers. Each finished piece costs one draw on one joint.
  function sewing(){
    const xyz=[],rgb=[],ix=[],ink=new T.Color()
    function dot(v,h,f=1){
      ink.set(h);xyz.push(v.x,v.y,v.z);rgb.push(ink.r*f,ink.g*f,ink.b*f)
      return xyz.length/3-1
    }
    function grid(nx,ny,h,fn){
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        const [v,f]=fn(i/nx,j/ny,i,j),k=dot(v,h,f)
        if(i&&j)ix.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1)
      }
    }
    function ell(x,y,z,w,h,d,t,n=12){
      grid(n,max(5,floor(n*.65)),t,(u,v)=>[V(x+w*cos(u*tau)*sin(v*PI),y+h*cos(v*PI),z+d*sin(u*tau)*sin(v*PI))])
    }
    function line(points,r,h,n=5){
      let side=V(0,0,1)
      const start=xyz.length/3
      for(let i=0;i<points.length;i++){
        const p=points[i],dir=points[min(i+1,points.length-1)].clone().sub(points[max(i-1,0)]).normalize()
        if(abs(side.dot(dir))>.98)side=V(1,0,0)
        const right=V().crossVectors(dir,side).normalize()
        side.crossVectors(right,dir).normalize()
        const R=typeof r==='number'?r:r(i/(points.length-1))
        for(let j=0;j<n;j++){
          const a=tau*j/n,k=dot(p.clone().addScaledVector(side,R*cos(a)).addScaledVector(right,R*sin(a)),h)
          if(i){const l=j?k-1:k+n-1;ix.push(l-n,k-n,k,l-n,k,l)}
        }
      }
      const end=xyz.length/3-n
      for(let j=1;j<n-1;j++)ix.push(start,start+j+1,start+j,end,end+j,end+j+1)
    }
    function part(parent,name,mat){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      geo.setIndex(ix);geo.computeVertexNormals()
      if(mat.map)weaveUV(geo)
      const m=new T.Mesh(geo,mat);m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m)
      return m
    }
    return {grid,ell,line,part,count:()=>ix.length}
  }
  function weaveUV(geo){
    const a=geo.attributes.position,uv=new Float32Array(a.count*2)
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
      uv[i*2]=(x+.493*z+.16*y)*5
      uv[i*2+1]=(y+.07*x-.27*z)*5
    }
    geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  }
  function cloth(){
    const canvas=document.createElement('canvas')
    const n=256
    canvas.width=canvas.height=n
    const ctx=canvas.getContext('2d'),pix=ctx.createImageData(n,n)
    // Interleaved twill threads and a low-frequency wash still read through
    // mipmaps in the normal walking camera. No extra material passes.
    for(let i=0;i<n*n;i++){
      const x=i%n,y=floor(i/n),k=i*4,a=x*tau/n,b=y*tau/n
      const weave=13*cos((x+y)*PI*.5)+7*cos(y*PI)+7*cos(x*PI)
      const wash=4.3*sin(2*a+b)*sin(a-3*b)+3.7*sin(a+4*b)+4*cos(12*a+b+sin(5*b))
      const grain=220+weave+wash+range(-23,23)
      pix.data[k]=pix.data[k+1]=pix.data[k+2]=grain;pix.data[k+3]=255
    }
    ctx.putImageData(pix,0,0)
    const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
    return new T.MeshStandardMaterial({vertexColors:true,roughness:.82,map,side:T.DoubleSide})
  }
  const fabric=cloth(),strand=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,side:T.DoubleSide})
  // Shape millimetre-scale changes on the original textured facial topology.
  // Leave the eye openings registered to the separate eyeball meshes.
  function complexion(){
    head.scale.set(1.031,1.014,1.022)
    const geo=face.geometry=face.geometry.clone(),p=geo.attributes.position
    const albedo=new Float32Array(p.count*3)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),u=x-.0034,X=abs(u),y=p.getY(i),z=p.getZ(i)
      const front=smooth((z-.038)/.056),spot=(xx,yy,w,d)=>front*bell((X-xx)/w)*bell((y-yy)/d)
      const cheek=spot(.042,.126,.024,.027),nose=spot(0,.115,.018,.025),corner=spot(.023,.082,.012,.011)
      const lip=spot(0,.078,.024,.008),brow=spot(.035,.176,.03,.0078),bag=spot(.032,.143,.022,.0075)
      const bridge=spot(0,.146,.012,.024),chin=spot(0,.051,.032,.026),temple=spot(.053,.181,.021,.018)
      const jaw=bell((y-.081)/.045)*smooth((z+.015)/.092),neck=1-smooth((y-.004)/.052)
      const blush=cheek*.064+nose*.03
      p.setXYZ(i,x-u*(.054*jaw+.095*nose-.03*neck-.018*cheek),
        y+.0015*cheek+.00165*corner+.001*temple-.001*brow+.00075*lip+.001*nose,
        z+.0023*chin+.002*bridge+.00125*brow+.0012*bag+.00095*cheek-.00075*nose-.00072*corner)
      const light=1+.27*bag-.094*brow+.021*cheek-.056*temple-.036*neck
      albedo[i*3]=light*(1.015+blush)
      albedo[i*3+1]=light*(1.019-.06*lip-.41*blush)
      albedo[i*3+2]=light*(1.014-.123*lip-.12*blush)
    }
    geo.setAttribute('color',new T.BufferAttribute(albedo,3))
    face.material=face.material.clone();face.material.vertexColors=true;face.material.roughness=.77
    face.material.color.setRGB(.997,.977,.946);face.material.metalness=0
    if(!eyes)return
    // Neutralise the red tint of the original irises. The sclera retains
    // softer shadows and a much smaller specular highlight than the cornea.
    const ball=eyes.geometry=eyes.geometry.clone(),a=ball.attributes.position
    const tint=new Float32Array(a.count*3)
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),dx=abs(x-.0034)-.03
      const iris=1-smooth((Math.hypot(dx,y-.159)-.0054)/.003)
      tint[3*i]=1-.665*iris;tint[3*i+1]=1-.24*iris;tint[3*i+2]=1-.056*iris
    }
    ball.setAttribute('color',new T.BufferAttribute(tint,3))
    eyes.material=eyes.material.clone();eyes.material.vertexColors=true;eyes.material.color.setRGB(.758,.764,.733);eyes.material.roughness=.39
    const details=sewing()
    for(const side of [-1,1]){
      const x=.0034+.03*side-.0019
      details.ell(x,.1608,side>0?.12222:.1238,.00062,.00062,.0005,0xddddd4,8)
    }
    // Fit fine eyebrow strokes to the actual brow ridge, using only the
    // triangles in its narrow band. Keep strokes inside the textured brows.
    const ix=geo.index.array,tris=[]
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i],b=ix[i+1],c=ix[i+2],x=p.getX(a),y=p.getY(a),z=p.getZ(a)
      if(z<.062||y<.15||y>.212)continue
      const dx=p.getX(b)-x,dy=p.getY(b)-y,ex=p.getX(c)-x,ey=p.getY(c)-y,det=dx*ey-ex*dy
      if(abs(det)<1e-11)continue
      tris.push([x,y,z,dx,dy,p.getZ(b)-z,ex,ey,p.getZ(c)-z,1/det])
    }
    function browZ(x,y){
      let top=0
      for(let i=0;i<tris.length;i++){
        const tri=tris[i],dx=x-tri[0],dy=y-tri[1]
        if(abs(dx)>.019||abs(dy)>.02)continue
        const u=(dx*tri[7]-dy*tri[6])*tri[9],v=(dy*tri[3]-dx*tri[4])*tri[9]
        if(u>=-.001&&v>=-.001&&u+v<=1.001)top=max(top,tri[2]+tri[5]*u+tri[8]*v)
      }
      return top
    }
    for(const s of [-1,1])for(let i=0;i<109;i++){
      const q=i/109,r=range(-1,1)
      const x=.0034+s*(.012+.04*q),y=.1727+.006*sin(q*PI*.87)-.0022*q**4+r*.0031*(1-q*.34)
      const dx=s*range(.0024,.0065)*(.62+.53*q),dy=.0031*(1-q)-.0018*q+.0008*random()
      const z=browZ(x,y),z2=browZ(x+dx,y+dy)
      if(!z||!z2)continue
      const shade=[0x573d2d,0x493022,0x735039,0x5d432f,0x3f2c21][i%5]
      details.grid(1,2,shade,(u,v)=>{
        const w=(u-.5)*(.00039-.00033*v)
        return [V(x+dx*v-w*.5,y+dy*v+.00073*sin(PI*v)+w,z+(z2-z)*v+.00043+.00036*sin(PI*v)),.77+.56*v]
      })
    }
    details.part(head,'Corneal highlights',strand).castShadow=false
  }
  function haircut(){
    if(!hair)return
    // Sample a fixed grid once. The short crop is continuous across the crown,
    // with a low fade at the temples and one swept, off-centre part.
    const a=hair.geometry.attributes.position,b=sewing()
    const sample=(i,j)=>V().fromBufferAttribute(a,min(17,max(0,j))*96+((i%96+96)%96))
    const guides=[]
    for(let j=0;j<18;j++)for(let i=-48;i<48;i++){
      const p=sample(i,j).multiplyScalar(.42)
      for(const side of [-1,1])p.addScaledVector(sample(i+side,j),.22).addScaledVector(sample(i+side*2,j),.07)
      const front=bell(i/14),top=1-bell(j/6),side=bell((abs(i)-21)/4)
      const cut=bell((j-2)/5)
      p.x+=(.0008*Math.sign(i)*side-.005*front*top)*smooth((17-j)/8)
      p.y+=front*(.006*bell((i+2)/9)-.0045*bell((i-8)/1.5)+.00175*sin(i*1.55))*cut+.0026*top
      p.y-=side*.019*bell(j/3)
      p.z+=front*(.001*bell((j-3)/3.6)-.0115*bell(j/1.9))*(1-top)
      p.y-=.008*top+.002*bell((i-7)/4)*cut
      p.z-=.004*smooth((-p.z-.02)/.035)*(1-smooth((p.y-.105)/.08))
      guides.push(p)
    }
    function style(t,r){
      const i=floor(t),j=min(16,floor(r)),s=t-i,u=r-j,k=(i+144)%96,n=(k+1)%96,off=j*96
      return guides[off+k].clone().lerp(guides[off+n],s).lerp(
        guides[off+96+k].clone().lerp(guides[off+96+n],s),u)
    }
    const axis=V(0,.175,.019)
    const depth=(v,q)=>v.addScaledVector(v.clone().sub(axis).normalize(),q)
    b.grid(96,17,0x221c19,(u,v)=>{
      const t=u*96,r=v*17,p=style(t,r)
      return [p,.76+.16*sin(t*3+v*2)+.23*bell((p.y-.166)/.023)]
    })
    b.grid(96,1,0x251d19,(u,v)=>{
      const p=style(u*96,0);p.x*=1-v*.13;p.z+=(.015-p.z)*v*.14;p.y-=.005*v
      return [p,.81]
    })
    // Each lock broadens at the root and curves along the guide surface.
    // Flow into an off-centre part on top instead of pointing at the brow.
    const fine=[0x28211e,0x332822,0x231e1c,0x3c302c,0x312723,0x211c1b]
    for(let n=0;n<465;n++){
      const primary=n<108,accent=n>=244
      const t=primary?-48+n*96/108:range(-48,48)
      const front=bell((t+1)/14),part=t<8?1:-1
      const h=primary?(n%4?0x2c231f:0x231d1b):fine[floor(random()*fine.length)]
      const width=primary?range(1.15,1.64):accent?range(.06,.19):range(.22,.67)
      const start=primary?range(0,.55):range(.15,8.6),span=min(16.95-start,primary?range(8.5,15):range(3.8,8.2))
      const lift=range(.00072,.0017)+front*(primary?.0049:.0032),drift=range(.58,1.01)
      const drop=range(.00017,.0012)*(1-front*.46)
      b.grid(primary?3:2,primary?10:7,h,(u,v)=>{
        const crest=sin(PI*v),ridge=1-(u*2-1)**2
        const r=start+v*span,curve=smooth(r/9)
        const partWidth=t<8?min(7.2,(8-t)*.66):min(4.2,(t-8)*.64)
        const angle=t+(u-.5)*width*(.69+.65*crest)+drift*(part*front*partWidth*curve+sin(t*tau/96)*2.8*curve)
        const p=style(angle,r)
        p.y-=drop*(1-v)**3*bell(start)
        depth(p,(.0006*(1-v)+lift*crest*(.67+.33*ridge))*(1-smooth((r-12)/5)))
        return [p,(.57+.31*ridge+.21*crest)+.16*cos(t*1.27)*crest]
      })
    }
    b.ell(.001,.263,.024,.035,.019,.041,0x281e1a,16)
    const curtain=b.count()
    // Finely tapered fringe, swept toward the temple. Keep the underside
    // closed where the hairline meets the forehead, including in side views.
    for(let n=0;n<82;n++){
      const t=-14+27*(n+random()*.63)/82,sign=t<8?1:-1
      const arch=bell((t+4)/9),wide=range(.43,.94)
      const length=range(5.6,8.62),sweep=min(abs(t-8)*.72,(4.4+arch*4.1)*range(.83,1.1))
      const fall=range(0,.002)+.0015*bell((t+8)/3.4)
      b.grid(2,10,n%4?fine[n%3]:0x3c2f28,(u,v)=>{
        const ridge=1-abs(u*2-1),crescent=sin(PI*v)
        const r=v*length,angle=t+sign*sweep*(v*1.5-v*v*.5)+(u-.5)*wide*(.42+crescent**.74)
        const p=style(angle,r)
        p.y-=fall*(1-v)**2
        depth(p,.0004+(.0026+.0041*arch+.00095*ridge)*crescent)
        return [p,.53+.41*ridge+.32*crescent]
      })
    }
    hair.visible=false
    for(let j=0;j<54;j++){
      const t=-14+27*(j+random())/54
      const swing=t<8?1:-1
      const reach=range(.0004,.0036)+.0025*bell((t+7)/3)
      const span=range(2.7,5.8)
      b.grid(1,7,j%2?0x30211d:0x452f27,(u,v)=>{
        const p=style(t+v*swing*3.1+(u-.5)*(.05+.075*v),span*v)
        const edge=(1-v)**3
        p.y-=edge*reach
        p.x-=.003*edge*swing
        p.z+=.006*edge+.0014*sin(PI*v)
        return [p,.6+.56*sin(v*PI)]
      })
    }
    const m=b.part(head,'Brushed crop',strand)
    m.userData.capped=curtain
    return m
  }
  complexion()
  const groom=haircut()
  // Vertex swatches preserve the tailor's panels, piping, boot soles and
  // existing zip geometry. A shared micro-weave gives large areas a fabric grain.
  const swatches={
    indigo:[0x315273,0x1f334a,0x42678b,0xa1a095,0xdba65d,0x33414c,0x794932,0xe9e0c9],
    wheat:[0xb68142,0x674329,0xc89755,0x765736,0xe0bb76,0x334658,0x663e2b,0xeae3c8],
    pine:[0x297169,0x192d36,0x1e3e40,0xcbb987,0xe7a651,0x50493d,0x4c433a,0xe5d2a8],
    rust:[0x8b3527,0x3c2520,0x632721,0xa45b47,0xbb9472,0x333d42,0x4c352b,0xddd4b5]
  }
  const garments=[]
  root.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith('Clothing_')&&!o.parent?.name.startsWith('Clothing_Hips'))return
    const geom=o.geometry=o.geometry.clone(),a=geom.attributes.color,labels=[],pigment=new T.Color()
    for(let i=0;i<geom.attributes.position.count;i++){
      labels.push(a?pigment.fromBufferAttribute(a,i).getHex():0x343c44)
    }
    const name=o.name,hand=name.includes('Hand'),upper=/Chest|Arm|Forearm/.test(name),boot=name.includes('Foot')
    o.material=hand?strand:fabric
    if(!hand)weaveUV(geom)
    const colors=new T.BufferAttribute(new Float32Array(labels.length*3),3)
    geom.setAttribute('color',colors)
    garments.push({o,hand,upper,boot,labels,colors,arm:/Arm|Forearm/.test(name),geo:geom,base:geom.attributes.position.clone()})
  })
  function dye(id){
    const [main,dark,yoke,trim,accent,denim,leather,lining]=swatches[id],winter=id==='rust'
    const chart={
      0x1b3754:main,0x12273a:dark,0x2b506f:yoke,0x172a3c:dark,0x475666:dark,
      0x576b7c:trim,0xc5b69e:lining,0xd5c7ae:lining,0xbcc8c3:trim,0xc77d37:accent,
      0x343c44:denim,0x40484c:denim,0x322f2b:dark,0x4f5a62:denim
    }
    const boots={0x444341:leather,0x4f5a62:0x554c3c,0x2a2b2c:0x2b2724,0x514437:0x302821,0x7e7766:0x9e7950,0x846b53:0x655038,0x776351:leather,0x564f45:0x423324,0x424849:leather,0x9b7957:0xc29b6a}
    const c=new T.Color()
    for(const {o,hand,upper,boot,labels,colors,arm,geo,base} of garments){
      const p=geo.attributes.position
      for(let i=0;i<p.count;i++){
        const x=base.getX(i),y=base.getY(i),z=base.getZ(i),h=labels[i]
        let tint=hand?winter?0x453631:h:boot?boots[h]??leather:chart[h]??h,shade=1
        if(upper){
          const isTorso=!arm
          const ribs=cos(79*y+.55*sin(x*30)+.15*cos(z*41)),roll=winter?.048-.03*ribs:.007
          const soften=smooth((y+.079)/.05)*(1-smooth((y-.38)/.08))
          const thick=roll*(isTorso?soften:1)
          const size=isTorso?1+thick+.014*bell((y-.358)/.12)-.045*smooth((y-.428)/.043):1+thick
          if(id==='wheat'&&arm&&h===0x1b3754)tint=0x88663e
          if(winter&&h===0x1b3754)shade*=.9-.19*ribs**5
          const cuff=o.name.includes('Forearm')
          if(winter&&cuff&&y<-.2)tint=0x513d34
          const ox=isTorso?0:(o.name.endsWith('_L')?1:-1)*(cuff?.012:-y*.24),oz=cuff?-y*.24:0
          const inset=(id==='indigo'||id==='wheat')&&isTorso&&x>.033&&z>.085&&y>.246&&y<.32&&[0xc77d37,0x12273a,0x475666].includes(h)
          p.setXYZ(i,ox+(x-ox)*size,y,oz+(z-oz)*size-(inset?.04:0))
          const shoulder=bell((y-.38)/.058),scuff=bell((y+.031)/.032)
          const crease=sin(92*y+14*x+cos(48*x+z*11))+cos(57*y+31*z+.4*sin(x*73))
          const pinch=arm?bell((y+.182)/.07):bell((y-.092)/.077)
          shade*=1+.022*crease+.022*cos(z*98-y*53)+.081*shoulder-.064*scuff+pinch*.052*crease
          if(winter)shade*=1-.16*bell((ribs-.96)/.18)
          if(id==='pine'&&arm&&h===0x1b3754&&cuff)tint=0x244948
        }else if(!boot&&!hand){
          shade=h===0x4f5a62?1.43:h===0x40484c?1.15:h===0x322f2b?.66:1
          shade*=.93+.27*bell((y+.355)/.073)*smooth(z/.06)+.061*sin(y*82+z*31+.55*sin(x*34))+.038*cos(x*104+z*81)
        }else if(hand&&winter){
          shade=.82+.16*cos(y*236)
        }
        c.setHex(tint).multiplyScalar(shade)
        colors.setXYZ(i,c.r,c.g,c.b)
      }
      p.needsUpdate=colors.needsUpdate=true
      if(upper){geo.computeVertexNormals();geo.computeBoundingSphere()}
    }
  }
  function cap(winter){
    const b=sewing(),h=winter?0x332f30:0x635038,edge=winter?0x695951:0xa9865b
    const shape=(u,q)=>{
      const a=tau*u,s=sin(a),c=cos(a),v=q*PI/2,R=cos(v)**.87
      const margin=.177+.025*c-.005*c*c
      const rib=winter?.0014*cos(72*a)*R:0
      const r=R*(1+.018*cos(6*a))
      return V(.002+s*(r*(winter?.094:.091)+rib),margin+(.303-margin)*sin(v),.02+c*(r*(winter?.118:.119)+rib))
    }
    b.grid(winter?144:72,15,h,(u,q)=>[shape(u,q),winter?.96+.25*cos(u*tau*72):.93+.11*cos(6*u*tau)])
    if(winter){
      b.grid(144,8,0x433d3c,(u,q,i)=>{
        const a=u*tau,s=sin(a),c=cos(a),rib=.003*cos(72*a),fold=.006*sin(q*PI)
        return [V(.002+s*(.096+fold+rib),.149+.043*c+.043*q,.02+c*(.116+fold+rib)),i%2?.85:1.14]
      })
      b.line(Array.from({length:61},(_,i)=>V(.002+.096*sin(i*tau/60),.15+.043*cos(i*tau/60),.02+.117*cos(i*tau/60))),.0025,0x433d3c)
      const p=[]
      for(let j=-6;j<=6;j++)p.push(V(.047+j*.002,.205,.129-j*.0013))
      b.line(p,.005,0x95653d,6)
    }else{
      const lip=(u,q)=>{
        const x=u*2-1,r=sqrt(1-x*x)
        return V(.002+x*(.075+.006*q),.205-.013*x*x+q*(.001-.009*x*x)-.01*q*q,.073+.053*r+q*(.012+.068*r))
      }
      b.grid(38,6,h,(u,q)=>[lip(u,q),.89+.14*q])
      for(const v of [.9,1])b.line(Array.from({length:33},(_,i)=>lip(i/32,v)),v===1?.0024:.00085,v===1?h:edge)
      b.line(Array.from({length:73},(_,i)=>shape(i/72,0)),.0031,h)
      for(let j=0;j<6;j++)b.line(Array.from({length:18},(_,i)=>shape((j+.5)/6,i/17)),.001,edge)
      b.ell(.002,.304,.02,.009,.004,.009,edge)
      // Embroidered wheat sprig on the front panel.
      b.line([V(-.005,.218,.14),V(.007,.247,.134)],.0012,0xead1a1)
      for(let j=0;j<4;j++)for(const s of [-1,1]){
        const x=-.003+.0023*j,y=.222+.0053*j,z=.141-.0011*j
        b.line([V(x,y,z),V(x+.0052*s,y+.005,z-.001)],.0015,0xe3c897)
      }
    }
    return b.part(head,winter?'Rib knit cap':'Cotton field cap',fabric)
  }
  function jacket(id){
    const b=sewing(),[main,dark,yoke,trim,accent]=swatches[id]
    const arc=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
    const onChest=(x,y,z=0)=>V(x,y,.149+.013*smooth((y-.19)/.16)-2.32*(x+.012)**2+z)
    if(id==='indigo'||id==='wheat'){
      // Paired patch pockets with pleated centres, top flaps and press studs.
      for(const s of [-1,1]){
        const X=s*.097-.008,Y=.214
        const corner=(u,v,d=0)=>{
          const x=X+(u-.5)*.103,y=Y+v*.105+(1-v)*.009*(2*u-1)**8
          return onChest(x,y,.0025+.006*sin(u*PI)+d+(s>0?.006:0))
        }
        b.grid(12,7,main,(u,v)=>[corner(u,v),(.78+.26*sin(u*PI)+.18*bell((u-.56)/.16))*(1-.42*bell((v-.738)/.09))])
        b.line(arc(10,t=>corner(t,0)),.0015,dark)
        for(const u of [.015,.985,.445,.55])b.line(arc(7,t=>corner(u,t,.001)),.00093,u>.9||u<.1?trim:dark)
        const flap=(u,v)=>corner(u,.75+v*.28-(1-v)*.07*sin(u*PI),.008-.002*v)
        b.grid(12,4,yoke,(u,v)=>[flap(u,v),.94+.15*v])
        b.line(arc(12,t=>flap(t,.08)),.0009,trim)
        for(let j=0;j<11;j++){
          const p=j/11
          const a=flap(p,.14),d=flap(p+.054,.14)
          for(const z of [a,d])z.z+=.001
          b.line([a,d],.00057,accent,3)
        }
        const snap=flap(.5,.28)
        b.ell(snap.x,snap.y,snap.z+.001,.006,.006,.003,dark)
        b.ell(snap.x,snap.y,snap.z+.003,.0045,.0045,.002,accent)
        b.ell(snap.x,snap.y,snap.z+.005,.0023,.0023,.0011,trim,7)
      }
      if(id==='wheat'){
        // A canvas field bag, including a continuous strap over the shoulder.
        const strap=(t,w)=>{
          const x=-.142+.277*t+w*.015,y=.448-t*.372+w*.012
          return V(x,y,.177-1.85*(x+.011)**2+.026*bell((t-.27)/.18)-.026*bell(t/.14))
        }
        b.grid(6,33,0x64422a,(u,v)=>[strap(v,u*2-1),.98+.09*cos(u*PI*12)])
        for(const side of [-.79,.79])b.line(arc(19,t=>strap(t,side)),.00077,0xcd9b61)
        for(const side of [-1,1])b.line([strap(.3+side*.028,-1.12),strap(.3+side*.028,1.12)],.003,0xac8552)
        const panel=(u,v,d=0)=>{
          const x=.023+u*.17,y=.035+v*.114+(u-.5)*.033+.014*(2*u-1)**6*(1-v)
          return V(x,y,.188+.014*sin(PI*u)-.058*u*u+d)
        }
        b.grid(16,9,0x82502e,(u,v)=>[panel(u,v),.75+.22*v])
        b.grid(16,4,0x895932,(u,v)=>[panel(u,.47+.58*v+.12*(2*u-1)**4,.009),.91+.15*sin(v*PI)])
        for(const v of [.036,.53])b.line(arc(14,t=>panel(t,v+.1*(2*t-1)**4,v>.5?.009:0)),.0011,0xc79564)
        const mid=panel(.5,.47,.011)
        b.line([mid,mid.clone().add(V(0,-.026,0))],.009,0x543621)
        b.ell(mid.x,mid.y-.019,mid.z+.01,.006,.006,.003,0xc99d59)
        const back=(t,u)=>{
          const x=-.145+.34*t+u*.013,y=.458-.374*t+u*.012
          return V(x,y,-.148+1.86*x*x-.014*bell((t-.75)/.21))
        }
        b.grid(5,24,0x694328,(u,v)=>[back(v,2*u-1)])
        for(const u of [-.85,.85])b.line(arc(24,t=>back(t,u)),.00082,0xb78453)
        b.line([V(-.132,.445,.102),V(-.135,.46,.041),V(-.141,.461,-.047),back(0,0)],.014,0x65482f)
        b.line([back(1,0),V(.193,.075,0),V(.199,.076,.076),V(.182,.083,.14)],.014,0x65482f)
      }
    }else if(id==='pine'){
      // Dropped ripstop hood with contrasting drawcords and cord locks.
      const hood=(u,v)=>{
        const a=u*tau
        return V(-.01+.173*sin(a)*(.73+.26*sin(v*PI)),.475-v*.17+cos(a)*.05,-.115+.093*cos(a)-.021*v)
      }
      b.grid(48,11,yoke,(u,v)=>[hood(u,v),.96+.13*cos(12*u*PI+v*4)])
      b.line(arc(48,t=>hood(t,.088)),.004,main)
      for(const s of [-1,1]){
        b.line([V(-.012+.105*s,.408,-.065),V(-.012+.101*s,.458,-.073),V(-.012+.115*s,.478,-.025),V(-.012+.096*s,.469,.078),V(-.012+.06*s,.413,.117)],.024,dark,12)
        const cord=[V(-.012+.059*s,.453,.136),V(-.012+.064*s,.422,.152),V(-.012+.054*s,.39,.169),V(-.012+.058*s,.353+s*.01,.165)]
        b.line(cord,.0022,0xd4cda8)
        const tip=cord[3]
        b.ell(tip.x,tip.y,tip.z,.005,.012,.005,accent)
        b.ell(cord[1].x,cord[1].y,cord[1].z,.006,.012,.007,0x202b29)
      }
      for(let i=0;i<3;i++){
        const x=-.14+i*.017
        b.line([onChest(x,.28,.008),onChest(x+.025,.304+i*.005,.008)],.0028,0xe2d0a5)
      }
    }else{
      // A soft folded fleece collar with a knitted neck warmer inside.
      const layer=(u,q)=>{
        const a=tau*u,c=cos(a),s=sin(a),r=.102+.033*sin(q*PI)
        return V(-.013+s*r,.436+.107*q-.022*c+.008*sin(2*a+q*4),.009+c*(r+.023))
      }
      b.grid(72,16,0xe1c698,(u,v,i,j)=>[layer(u,v),.87+.085*cos(i*PI)+.088*sin(v*PI*5+j*.34+u*5)])
      b.grid(72,5,0xd8ba8f,(u,v)=>[layer(u,1).lerp(V(-.013+.059*sin(tau*u),.521,.009+.074*cos(tau*u)),v),1-.38*v])
      for(const v of [.05,.19,.63,.76,.86])b.line(arc(55,t=>layer(t,v)),.0022,v>.7?0x98784f:0xc3a372)
      for(let k=0;k<4;k++){
        const y=.28-.071*k
        b.ell(-.003,y,.166,.006,.006,.003,accent)
      }
    }
    return b.part(chest,'Tailored outerwear',fabric)
  }
  let parts=[],active=null
  function wear(id){
    if(!Object.hasOwn(swatches,id))return false
    if(active===id)return true
    seed=385
    for(const part of parts){part.removeFromParent();part.geometry.dispose()}
    parts=[]
    dye(id)
    const hat=id==='rust'||id==='wheat'
    if(groom){
      // Tuck the loose fringe under the brim without losing the nape.
      groom.geometry.setDrawRange(0,hat?groom.userData.capped:groom.geometry.index.count)
      groom.scale.set(hat?.987:1,hat?.81:1,hat?.931:1)
      groom.position.y=hat?.023:0
    }
    if(hat)parts.push(cap(id==='rust'))
    parts.push(jacket(id))
    active=g.outfit=id
    return true
  }
  if(!wear(g.outfit))wear('indigo')
  return {outfits,select(id){if(!wear(id))return false;save();return true},get current(){return g.outfit}}
}

