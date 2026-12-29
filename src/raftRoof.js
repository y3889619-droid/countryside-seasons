// Boat-local metres. The bow is -Z. The cloth, furniture and lanterns move
// with the raft, so the oarsman's original coordinate frame stays unchanged.
function makeRaftRoof({T,boat,box,oval,rod,obj,mat,group,glow,pine,rope,vec}){
  const {sin,cos,abs,sqrt,pow,PI}=Math,tau=PI*2
  const cabin=group(boat),wood=new T.Group(),little=new T.SphereGeometry(1,8,5)
  cabin.name='竹筏 · 青篷'
  const walnut=mat(0x593223),cedar=mat(0x86472b),bamboo=mat(0xbc894b),joint=mat(0x68512b)
  const gilt=mat(0xd2a254),ink=mat(0x223833),cord=mat(0x9b713e),red=mat(0x972f20)
  const porcelain=mat(0xfff2d5),cobalt=mat(0x295777)
  const dot=(p,m,x,y,z,w,h,d)=>{const o=obj(p,little,m,x,y,z);o.scale.set(w,h,d);return o}
  const ring=(p,m,x,y,z,r,t,n=16)=>{
    const o=obj(p,new T.TorusGeometry(r,t,4,n),m,x,y,z)
    o.rotation.x=PI/2
    return o
  }
  // Bake the small opaque parts into one indexed mesh per moving assembly.
  // No static part needs its own material switch or shadow draw.
  function bake(source,target,name){
    source.updateMatrixWorld(true)
    let count=0,length=0
    for(const o of source.children){
      count+=o.geometry.attributes.position.count
      length+=o.geometry.index?.count??o.geometry.attributes.position.count
    }
    const p=new Float32Array(count*3),n=new Float32Array(count*3),c=new Uint8Array(count*3)
    const idx=count<65536?new Uint16Array(length):new Uint32Array(length)
    const point=new vec(),normal=new T.Matrix3()
    let base=0,k=0
    for(const o of source.children){
      const {position,normal:dirs,color}=o.geometry.attributes,ix=o.geometry.index
      const rgb=o.material.color
      normal.getNormalMatrix(o.matrixWorld)
      for(let j=0;j<position.count;j++){
        const a=3*(base+j)
        point.fromBufferAttribute(position,j).applyMatrix4(o.matrixWorld).toArray(p,a)
        point.fromBufferAttribute(dirs,j).applyNormalMatrix(normal).toArray(n,a)
        c[a]=Math.round(255*rgb.r*(color?color.getX(j):1))
        c[a+1]=Math.round(255*rgb.g*(color?color.getY(j):1))
        c[a+2]=Math.round(255*rgb.b*(color?color.getZ(j):1))
      }
      for(let j=0;j<(ix?.count??position.count);j++)idx[k++]=base+(ix?ix.getX(j):j)
      base+=position.count
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(p,3))
    geometry.setAttribute('normal',new T.BufferAttribute(n,3))
    geometry.setAttribute('color',new T.BufferAttribute(c,3,true))
    geometry.setIndex(new T.BufferAttribute(idx,1))
    const surface=mat(0xffffff,0,.77);surface.vertexColors=true
    const mesh=obj(target,geometry,surface)
    mesh.name=name
    return mesh
  }
  // A narrow grain follows each plank through knots. Keep the deck flush
  // with the bow at y=.2085, starting just beyond its last edge at z=.4885.
  function plank(x,z,y,w,d,h,m,seed){
    const g=new T.BoxGeometry(w,h,d,9,1,8),p=g.attributes.position
    const shades=new Float32Array(p.count*3)
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)/w,v=p.getZ(i)/d,a=9*(u-.18*sin(seed)),b=6*(v+.31*cos(3*seed))
      const knots=Math.exp(-a*a-b*b),wave=u*41+2.8*knots+.48*sin(v*7+seed)+seed
      const c=.884+.055*sin(wave)+.046*sin(2.23*wave)-.22*knots
      shades.fill(c,i*3,i*3+3)
    }
    g.setAttribute('color',new T.BufferAttribute(shades,3))
    obj(wood,g,m,x,y-h/2,z)
  }
  for(let i=-3;i<=3;i++)plank(.247*i,1.27,.2085,.240,1.56,.051,pine[(i+3)%4],i+5)
  // Bent bamboo bows, a high central spine and two open longitudinal eaves.
  const start=.48,span=1.65,angle=Math.asin(.935/.966),rise=x=>1.718+.519*sqrt(1-(x/.966)**2)
  const arc=(u,z,lift=0)=>new vec(.966*sin(u*angle),1.718+.519*cos(u*angle)+lift,z)
  const bow=(m,z,lift,r)=>{
    const limit=Math.asin((.935-r)/.966)/angle
    const line=Array.from({length:19},(_,i)=>arc((i-9)*limit/9,z,lift))
    obj(wood,new T.TubeGeometry(new T.CatmullRomCurve3(line),26,r,7,false),m)
  }
  for(let i=0;i<=4;i++){
    const z=.514+i*.3955
    bow(i%4?bamboo:walnut,z,-.025,i%4?.015:.022)
    bow(i%4?ink:cord,z,.004,.009)
    if(i===0||i===4)bow(gilt,z+(i?-.019:.019),.004,.004)
  }
  rod(wood,bamboo,.014,[0,2.185,.508],[0,2.185,2.107])
  const lanternZ=s=>s<0?.685:1.907
  for(const s of [-1,1]){
    // Leave room above the beam for the cloth to sag between bows.
    const x=.818*s,top=rise(x)-.072
    rod(wood,walnut,.015,[x,top,lanternZ(s)],[.689*s,rise(.689)-.048,lanternZ(s)])
    rod(wood,walnut,.03,[x,top,.505],[x,top,2.111])
    rod(wood,bamboo,.014,[.528*s,rise(.528)-.055,.508],[.528*s,rise(.528)-.055,2.108])
    rod(wood,cord,.012,[.921*s,1.846,.491],[.921*s,1.846,2.118])
    for(const z of [.55,2.018]){
      rod(wood,bamboo,.036,[x,.157,z],[x,top,z],.028)
      for(const y of [.397,.84,1.281,1.716]){
        ring(wood,joint,x,y,z,.034,.004,9)
        ring(wood,bamboo,x,y+.009,z,.035,.004,9)
      }
      const dir=z<1?1:-1
      rod(wood,cedar,.019,[x,top-.26,z],[x,top,z+dir*.27])
      rod(wood,cedar,.017,[x,top-.155,z],[s*.656,rise(.656)-.034,z])
      for(const y of [.262,top-.059]){
        for(let n=-2;n<=2;n++)ring(wood,n===0?cord:rope,x,y+.011*n,z,.037,.006,10)
        for(const a of [-1,1])rod(wood,cord,.005,[x-.026,y-.032,z+a*.029],[x+.026,y+.032,z+a*.029])
      }
      rod(wood,walnut,.045,[x,.2085,z],[x,.237,z])
    }
  }
  // Repeating warp, weft, washed indigo and a small gilt water motif.
  // Texture coordinates repeat once between each pair of bamboo bows.
  const W=128,H=384,texels=new Uint8Array(W*H*4)
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const edge=Math.min(j,H-1-j),u=i*tau/W,wave=sin(2*u)+.43*sin(4*u-.85)
    const yarn=((i+j)%2?3:-3)+(j%4===0?-2:1)+sin(i*311+j*83)*3
    const dye=5*sin(j*.086+.34*sin(u))+3*cos(u*3+.037*j)+yarn
    const fold=1-.24*pow(.5+.5*cos(2*u),10)
    const thread=edge===4||edge===24||edge===25||edge===28&&i%8<5
    const crest=edge>6&&edge<23&&(abs(edge-14-3.3*wave)<1||abs(edge-17-3.3*wave)<.76)
    const rgb=thread?[201,161,90]:crest?[120,148,127]:edge<29?[19,55,57]:[30,84,85]
    const n=4*(j*W+i)
    for(let k=0;k<3;k++)texels[n+k]=Math.max(0,(rgb[k]+dye)*fold)
    texels[n+3]=255
  }
  const cloth=new T.DataTexture(texels,W,H)
  cloth.colorSpace=T.SRGBColorSpace;cloth.wrapS=T.RepeatWrapping
  cloth.magFilter=T.LinearFilter;cloth.minFilter=T.LinearMipmapLinearFilter
  cloth.generateMipmaps=true;cloth.needsUpdate=true
  const skin=new T.MeshStandardMaterial({map:cloth,side:T.DoubleSide,roughness:.95})
  const fabric=new T.BufferGeometry(),pts=[],uv=[],faces=[]
  for(let j=0;j<=40;j++)for(let i=0;i<=40;i++){
    const u=(i-20)/20,z=start+span*j/40,t=(z-.514)/.3955
    const sag=pow(sin(PI*t),2)*(.017+.004*sin(19*u))
    const a=arc(u,z,-sag+.0023*sin(54*u+cos(t*PI)))
    pts.push(a.x,a.y,a.z);uv.push(t,i/40)
    if(i&&j){
      const k=i+j*41
      faces.push(k-42,k-1,k,k-42,k,k-41)
    }
  }
  fabric.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  fabric.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  fabric.setIndex(faces);fabric.computeVertexNormals()
  obj(cabin,fabric,skin).name='青黛织篷 · 水纹镶边'
  // A small walnut stool, low lacquer table and blue-rimmed porcelain.
  const center=-.21,seat=1.505,table=.765
  for(const [z,w,d,top] of [[seat,.642,.405,.527],[table,.85,.493,.755]]){
    const dx=w/2-.073,dz=d/2-.066
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        const x=center+s*dx,q=z+t*dz
        box(wood,walnut,x,(top+.2085)/2-.025,q,.055,top-.2585,.055)
        box(wood,cedar,x,.237,q,.065,.057,.065)
        box(wood,gilt,x,.266,q,.059,.008,.059)
      }
      box(wood,cedar,center,top-.083,z+s*dz,2*dx,.07,.027)
      box(wood,cedar,center+s*dx,top-.083,z,.027,.07,2*dz)
      box(wood,walnut,center+s*dx,.319,z,.025,.028,2*dz)
    }
    box(wood,walnut,center,top-.038,z,w,.039,d)
    box(wood,gilt,center,top-.021,z,w-.008,.006,d-.008)
    plank(center,z,top,w,d,.019,cedar,z*12)
  }
  const cushion=new T.SphereGeometry(1,28,14),cp=cushion.attributes.position
  const soft=x=>Math.sign(x)*pow(abs(x),.367)
  for(let i=0;i<cp.count;i++){
    const x=soft(cp.getX(i)),z=soft(cp.getZ(i))
    cp.setXYZ(i,.302*x,.053*soft(cp.getY(i)),.193*z)
  }
  cushion.computeVertexNormals()
  obj(wood,cushion,mat(0x99492f),center,.58,seat)
  const piping=Array.from({length:40},(_,i)=>new vec(center+.301*soft(cos(i*tau/40)),.58,seat+.193*soft(sin(i*tau/40))))
  obj(wood,new T.TubeGeometry(new T.CatmullRomCurve3(piping,true),48,.004,5,true),gilt)
  function plate(x,z,r){
    const lip=[[0,0],[.47,0],[.51,.032],[.83,.084],[1,.197],[.976,.233],[.79,.156],[.49,.097],[0,.097]]
    obj(wood,new T.LatheGeometry(lip.map(([a,b])=>new T.Vector2(a*r,b*r)),24),porcelain,x,.755,z)
    ring(wood,cobalt,x,.755+.224*r,z,.981*r,.0021,24)
    ring(wood,cobalt,x,.755+.143*r,z,.735*r,.0012,20)
    return .755+.097*r
  }
  // All food remains on the port half, leaving the starboard half free for
  // the wine pot, cup and the moving hand.
  {
    const x=-.493,z=.667,y=plate(x,z,.12)
    const glaze=mat(0x9a3d20),fat=mat(0xe7ab71),chive=mat(0x668044)
    for(let i=0;i<8;i++){
      const a=2.4*i,r=.028*sqrt(i),u=x+r*cos(a),v=z+r*sin(a),h=y+.017+.014*(1-r/.078)
      box(wood,glaze,u,h,v,.039,.031,.035).rotation.y=a
      box(wood,fat,u,h+.009,v,.04,.006,.036).rotation.y=a
      dot(wood,chive,u,h+.018,v,.014,.003,.004).rotation.y=a+.67
    }
  }
  {
    const x=-.324,z=.808,y=plate(x,z,.096),nut=mat(0xda9857),salt=mat(0xf1cb85)
    for(let i=0;i<24;i++){
      const a=2.4*i,r=.014*sqrt(i)
      dot(wood,i%3?nut:salt,x+r*cos(a),y+.011+.016*(1-r/.07),z+r*sin(a),.015,.009,.009).rotation.y=a+.5
    }
  }
  {
    const x=-.517,z=.897,y=plate(x,z,.083)
    const rind=mat(0x35582f),flesh=mat(0xb9c767),chilli=mat(0xc13e20)
    for(let i=0;i<8;i++){
      const a=i*2.4,r=.02*sqrt(i),u=x+r*cos(a),v=z+r*sin(a),h=y+.009+.012*(1-r/.065)
      dot(wood,rind,u,h,v,.023,.012,.018).rotation.y=a
      dot(wood,flesh,u,h+.006,v,.02,.008,.015).rotation.y=a
      if(i%2)dot(wood,chilli,u+.007,h+.015,v,.012,.003,.004).rotation.y=a
    }
  }
  bake(wood,cabin,'湘竹骨架 · 木作与餐几')
  // Two small folded paper lanterns on diagonally opposite posts. The
  // paper itself glows, without adding a scene-wide light or shadow pass.
  const paper=new T.BufferGeometry(),skinPts=[],tints=[],triangles=[]
  const sun=glow(0xffffff);sun.vertexColors=true
  for(let j=0;j<=20;j++){
    const v=j/20,a=(v-.5)*2.72,y=-.293+.128*sin(a),r=.099*pow(cos(a),.63)*(j%2?.936:1)
    for(let i=0;i<36;i++){
      const u=i*tau/36,brightness=(i%3===0?.53:1)*(j%2?.73:1)*(.48+.52*cos(a))
      skinPts.push(r*sin(u),y,r*cos(u))
      tints.push(brightness,brightness*(.114+.278*cos(a)),.017+.059*brightness)
      if(j){
        const b=j*36+i,c=j*36+(i+1)%36
        triangles.push(b-36,c-36,b,b,c-36,c)
      }
    }
  }
  paper.setAttribute('position',new T.Float32BufferAttribute(skinPts,3))
  paper.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  paper.setIndex(triangles);paper.computeVertexNormals()
  const wick=new T.Group()
  rod(wick,red,.006,[0,0,0],[0,-.163,0])
  for(const s of [-1,1]){
    const y=-.293+s*.127
    rod(wick,walnut,.048,[0,y-.013,0],[0,y+.013,0])
    ring(wick,gilt,0,y,0,.048,.004)
    ring(wick,red,0,y-s*.011,0,.047,.004)
  }
  dot(wick,gilt,0,-.451,0,.015,.018,.015)
  rod(wick,red,.008,[0,-.465,0],[0,-.575,0],.018)
  ring(wick,gilt,0,-.477,0,.01,.003,10)
  const haloPixels=new Uint8Array(48*48*4)
  for(let i=0;i<48*48;i++){
    const x=(i%48-23.5)/24,y=(Math.floor(i/48)-23.5)/24
    haloPixels.set([255,255,255,Math.round(255*pow(Math.max(0,1-x*x-y*y),4))],4*i)
  }
  const haze=new T.DataTexture(haloPixels,48,48)
  haze.magFilter=T.LinearFilter;haze.needsUpdate=true
  const ember=new T.SpriteMaterial({map:haze,color:0xff8b38,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false})
  const caps=bake(wick,cabin,'朱绳 · 黄铜灯座')
  const lanterns=[-1,1].map(s=>{
    const pivot=group(cabin)
    pivot.name='纸灯笼';pivot.position.set(.689*s,rise(.689)-.048,lanternZ(s))
    pivot.add(s<0?caps:caps.clone())
    const o=obj(pivot,paper,sun)
    o.castShadow=o.receiveShadow=false
    const halo=new T.Sprite(ember)
    halo.scale.set(.69,.736,1);halo.position.y=-.293;pivot.add(halo)
    return pivot
  })
  return function tick(t,hour){
    const dusk=T.MathUtils.smoothstep(abs(hour-12.5),4.7,6.8)
    const light=(.088+.047*sin(t*4.91)+.021*sin(t*7.2))*dusk
    sun.color.setRGB(.91+2.17*dusk+light,.53+.85*dusk+light,.46+.28*dusk)
    ember.opacity=.052+.31*dusk+light*.5
    for(let i=0;i<2;i++){
      const pivot=lanterns[i]
      pivot.rotation.z=.067*sin(t*1.55-.39*i)+.025*sin(t*2.36+.86*i)
      pivot.rotation.x=.036*sin(t*1.13+i)+.023*cos(t*2.3)
    }
  }
}
