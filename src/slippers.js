// Only the player's two shoe meshes are hidden. The socks follow the ankle
// joints and the spare meshes share the current outfit's shoe colours.
function makeSleepShoes(T,scene,root){
  const smooth=T.MathUtils.smoothstep,up=new T.Vector3(0,1,0)
  const items=[]
  let active=null
  function knitSock(side){
    // Sweep the cross sections from the toe over the instep into the cuff.
    // The section's second axis bends from vertical to horizontal at the heel.
    const wool=0xc7c4b4,reinforced=0x747d80,band=0x4a606b
    const sections=[
      // forward, height, width radius, vertical radius, depth radius, lateral offset
      [.176,-.041,.001,.001,0,-.008,reinforced],
      [.170,-.041,.022,.012,0,-.007,reinforced],
      [.155,-.040,.039,.020,0,-.003,reinforced],
      [.134,-.039,.047,.025,0,.001,reinforced],
      [.130,-.039,.047,.026,0,.002,wool],
      [.104,-.037,.046,.029,0,.004,wool],
      [.073,-.032,.041,.031,.002,.004,wool],
      [.041,-.027,.038,.036,.009,.003,wool],
      [.016,-.021,.036,.039,.031,.001,wool],
      [-.004,-.014,.037,.037,.049,0,wool],
      [-.011,-.004,.037,.029,.054,0,wool],
      [-.011,.003,.036,.024,.053,0,wool],
      [-.008,.014,.035,.017,.048,0,wool],
      [-.006,.034,.036,0,.045,0,band],
      [-.005,.041,.036,0,.044,0,band],
      [-.005,.046,.036,0,.043,0,wool],
      [-.005,.052,.036,0,.043,0,band],
      [-.004,.080,.037,0,.042,0,band]
    ]
    const n=24,positions=[],colors=[],indices=[],c=new T.Color()
    sections.forEach(([z,y,rx,ry,rz,dx,color],j)=>{
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,b=Math.sin(a),rib=i%2?.96:1
        positions.push(side*dx+rx*Math.cos(a),y+ry*b,z+rz*b)
        c.set(j>=8&&j<=12&&b<-.48?reinforced:color).multiplyScalar(rib)
        colors.push(c.r,c.g,c.b)
        if(j){
          const l=(j-1)*n+i,r=(j-1)*n+(i+1)%n
          indices.push(l,l+n,r,r,l+n,r+n)
        }
      }
    })
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(indices);geo.computeVertexNormals()
    return geo
  }
  function prepare(){
    const wool=new T.MeshStandardMaterial({vertexColors:true,roughness:.98})
    for(const side of [1,-1]){
      const suffix=side>0?'_L':'_R',shoe=root.getObjectByName('Clothing_Foot'+suffix)
      if(!shoe?.isMesh||!shoe.parent)continue
      const sock=new T.Mesh(knitSock(side),wool),loose=shoe.clone(false)
      sock.name='Knit sock'+suffix;loose.name='Bedside shoe'+suffix
      sock.castShadow=sock.receiveShadow=true
      sock.visible=loose.visible=false
      sock.layers.enable(3);loose.layers.enable(3)
      shoe.parent.add(sock);scene.add(loose)
      items.push({side,shoe,sock,loose,floor:new T.Vector3(),turn:new T.Quaternion()})
    }
  }
  function restore(){
    if(!active)return
    for(const item of items){
      item.shoe.visible=item.worn
      item.loose.visible=item.sock.visible=false
    }
    active=null
  }
  return (job,p,inside,indoor)=>{
    if(!inside||job?.id!=='nap'||p<=.25||p>=.985){restore();return}
    if(active!==job){
      restore()
      if(!items.length)prepare()
      active=job
      // Keep the shoes where the feet first left the floor, even as the
      // farmer moves across the kang from the cat to the pillow.
      const yaw=indoor.bed?.yaw||0
      for(const item of items){
        const {side,shoe,loose,floor,turn}=item
        item.worn=shoe.visible
        loose.material=shoe.material;loose.geometry=shoe.geometry
        floor.set(side*.128,.088,-.045+side*.009).applyAxisAngle(up,yaw)
        floor.x+=job.startX??root.position.x
        floor.z+=root.position.z
        turn.setFromAxisAngle(up,yaw+side*.065)
      }
    }
    for(const {side,shoe,sock,loose,floor,turn,worn} of items){
      if(!worn)continue
      const start=side>0?.25:.291,end=side>0?.979:.985
      const drop=T.MathUtils.clamp((p-start)/.026,0,1)
      const stepIn=smooth(p,end-.027,end)
      if(!drop||stepIn===1){
        shoe.visible=true;sock.visible=loose.visible=false
        continue
      }
      shoe.visible=false;sock.visible=loose.visible=true
      if(drop===1&&!stepIn){
        loose.position.copy(floor);loose.quaternion.copy(turn)
        continue
      }
      shoe.updateWorldMatrix(true,false)
      shoe.matrixWorld.decompose(loose.position,loose.quaternion,loose.scale)
      const height=loose.position.y,drift=smooth(drop,0,1)*(1-stepIn)
      loose.position.lerp(floor,drift)
      loose.position.y=T.MathUtils.lerp(height,floor.y,drop*drop*(1-stepIn))
      loose.quaternion.slerp(turn,drift)
      loose.rotateX(-.14*Math.sin(Math.PI*drop))
    }
  }
}
