// Drape the quilt over the current outfit. At rest cache a height field
// in bed space and move only the rows of cotton stitching with each breath.
function makeCottonQuilt(T,hearth,person,canvas,bed=null){
  const {ctx:c,map}=canvas(768,1024)
  c.fillStyle='#527779';c.fillRect(0,0,768,1024)
  for(let j=0;j<16;j++)for(let i=0;i<12;i++){
    c.save();c.translate(i*64+32,j*64+32)
    c.strokeStyle='rgba(25,48,46,.42)';c.beginPath();c.moveTo(0,-32);c.lineTo(32,0);c.lineTo(0,32);c.lineTo(-32,0);c.closePath();c.stroke()
    c.rotate(i%2?.31:-.2)
    if((i+j)%2===1){
      for(let k=0;k<5;k++){
        c.rotate(2*Math.PI/5);c.fillStyle=k%2?'#e6cda0':'#ecd5b4'
        c.beginPath();c.ellipse(0,-9,4,6,0,0,Math.PI*2);c.fill()
        c.fillStyle='#88a489';c.beginPath();c.ellipse(5,-15,2,6,.56,0,Math.PI*2);c.fill()
      }
      c.fillStyle='#b67157';c.beginPath();c.arc(0,0,4,0,7);c.fill()
    }else{c.fillStyle='#a3b798';c.fillRect(-2,-2,4,4)}
    c.restore()
  }
  if(bed){
    // Distinct bedding for the single bed, brick kang and eastern suite.
    if(bed.width>1&&bed.width<1.1){
      c.fillStyle='#364f6b';c.fillRect(0,0,768,1024)
      for(let i=0;i<1024;i+=82){
        for(const [u,w,tone] of [[0,18,'#4e6977'],[21,3,'#d2caa7'],[45,4,'#84a3a2']]){
          c.fillStyle=tone;c.fillRect(0,i+u,768,w);c.fillRect(i+u,0,w,1024)
        }
      }
    }else if(bed.yaw){
      c.fillStyle='#9a4837';c.fillRect(0,0,768,1024)
      for(let j=0;j<10;j++)for(let i=0;i<8;i++){
        c.save();c.translate(48+i*96,50+j*104);c.rotate(.785)
        for(const [k,col] of [[33,'#b96243'],[21,'#e7b867'],[13,'#793a34'],[8,'#d9b071']]){c.fillStyle=col;c.fillRect(-k,-k,2*k,2*k)}
        c.restore()
      }
    }else{
      c.fillStyle='#972734';c.globalCompositeOperation='source-atop';c.globalAlpha=.53;c.fillRect(0,0,768,1024);c.globalAlpha=1
    }
  }
  c.fillStyle='#ead9b5';c.fillRect(0,0,768,83)
  for(const x of [0,750]){c.fillStyle='#334e52';c.fillRect(x,0,18,1024)}
  for(const y of [6,13,71,76,1000,1006]){c.fillStyle='#aa7253';c.fillRect(0,y,768,3)}
  for(let i=0;i<1024;i+=3){c.fillStyle='rgba(5,14,24,.07)';c.fillRect(0,i,768,1)}
  const nx=48,ny=62,w=bed?.width||1.3,l=1.512,foot=bed?.yaw?.585:bed?.62:.663,mid=.014
  const startX=bed?.x??-2.54,startY=bed?.y??-.18,dir=bed?.yaw||0,cs=Math.cos(dir),sn=Math.sin(dir)
  const geom=new T.PlaneGeometry(w,l,nx,ny),pos=geom.attributes.position
  const quilt=new T.Mesh(geom,new T.MeshStandardMaterial({map,roughness:1,side:T.DoubleSide}))
  quilt.position.set(startX,0,-startY);quilt.rotation.y=dir
  quilt.name='压线花棉被';quilt.visible=false;quilt.frustumCulled=false;hearth.add(quilt)
  quilt.receiveShadow=true
  const N=(nx+1)*(ny+1),drape=new Float32Array(N),work=new Float32Array(N)
  const pt=new T.Vector3(),S=T.MathUtils.smoothstep
  function measure(){
    person.updateMatrixWorld(true)
    drape.fill((bed?.h??.685)+.013)
    person.traverseVisible(o=>{
      if(!o.isMesh||o.isInstancedMesh||o.material?.opacity<.25)return
      const a=o.geometry.attributes.position
      for(let i=0;i<a.count;i++){
        pt.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
        const dx=pt.x-9000-startX,dy=-pt.z-9000-startY
        const u=Math.round(((cs*dx+sn*dy-mid)/w+.5)*nx),v=Math.round((cs*dy-sn*dx-foot)/l*ny)
        if(v<0||u<0||u>nx||v>ny+1)continue
        const k=Math.min(ny,v)*(nx+1)+u
        drape[k]=Math.max(drape[k],pt.y+.058+(bed?.011:0))
      }
    })
    // Roll off the high points to the mat and soften the resulting ridges.
    for(let pass=0;pass<22;pass++){
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        const k=j*(nx+1)+i,a=drape[k],b=drape[i?k-1:k],c=drape[i<nx?k+1:k],d=drape[j?k-nx-1:k],e=drape[j<ny?k+nx+1:k]
        work[k]=pass<17?Math.max(a,Math.max(b,c)-.034,Math.max(d,e)-.043):.2*(a+b+c+d+e)
      }
      drape.set(work)
    }
  }
  let prev=-1,lastTime=-1
  return (op,p,t)=>{
    const cover=op==='nap'?S(p,.58,.66)*(1-S(p,.676,.761)):0
    quilt.visible=cover>.0001
    if(!quilt.visible){prev=-1;return}
    if(prev<0)measure()
    if(cover===prev&&t-lastTime<.044)return
    lastTime=t;prev=cover
    const breath=Math.sin(t*1.69+.32*Math.sin(t*.67))
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const v=j/ny,u=i/nx-.5,r=v*cover*ny,b=Math.floor(r),k=b*(nx+1)+i
      const h=drape[k]+(drape[Math.min(ny,b+1)*(nx+1)+i]-drape[k])*(r-b)
      const x=mid+w*u,y=foot+l*r/ny
      const ribs=.006*Math.cos(53*u+Math.sin(y*6)*1.67)+.004*Math.sin(45*y+11*u)
      const edge=.032*Math.exp(-((v-.929)**2)*1150)+.013*Math.cos(14*u)*v**8
      const rise=.006*breath*Math.exp(-((y-1.97)**2)*23-u*u*12)
      const pull=.102*Math.sin(cover*Math.PI)*v**3
      pos.setXYZ((ny-j)*(nx+1)+i,x,h+.016+ribs+edge+rise+pull,-y)
    }
    pos.needsUpdate=true;geom.computeVertexNormals()
  }
}
