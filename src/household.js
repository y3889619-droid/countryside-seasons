// Finishes, trim and furniture specific to the occupants of each room.
function fitHousehold(T,key,{box,oval,rod,stop,base,l,r,n,canvas,panel,plant}){
  const walnut=0x533122,elm=0x8e5530,lacquer=0x742f20,bronze=0xc08a46
  function chair(x,y,side){
    const w=.438
    for(const i of [-1,1])for(const j of [-1,1]){
      const tall=i===side,h=tall?.95:.454
      box(x+i*.178,y+j*.184,h/2,.052,.049,h,walnut)
      if(tall)oval(x+i*.178,y+j*.184,h,.035,.036,.034,bronze)
    }
    for(const s of [-1,1]){
      box(x,y+.185*s,.224,.383,.033,.037,elm)
      box(x+.178*s,y,.187,.034,.37,.032,elm)
    }
    box(x,y,.438,w,.46,.064,elm)
    box(x,y,.477,.392,.413,.033,0x85402a)
    box(x+side*.194,y,.906,.067,.477,.093,elm)
    for(let i=-2;i<=2;i++)box(x+side*.175,y+.072*i,.688,.027,.031,.39,elm)
    stop(x-.221,x+.221,y-.234,y+.234)
  }
  function bowl(x,y,z){
    oval(x,y,z+.033,.142,.139,.06,0xeee7cf)
    oval(x,y,z+.075,.139,.139,.023,0x40596a)
    for(let j=0;j<5;j++)oval(x+.077*Math.sin(2.39*j),y+.077*Math.cos(2.39*j),z+.117+(j===4?.041:0),.049,.052,.049,j%3?0xbc4a32:0xf39928)
  }
  function curtain(target,x,w,h,tint){
    const m=new T.MeshStandardMaterial({color:tint,side:T.DoubleSide,roughness:.98})
    for(const side of [-1,1]){
      const shape=new T.PlaneGeometry(1,1,33,24),p=shape.attributes.position
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)+.5,v=p.getY(i)+.5,bend=.76*Math.sin(v*3.48+.2)**4
        const tx=u*(.282-.152*bend+.087*v*v)*w
        p.setXYZ(i,x+side*(w*.55-tx),2.647-h*(1-v)+.022*Math.sin(21*u)*(1-v),.214+.074*Math.cos(22*u)*(.95-.68*bend)+.048*Math.sin(4*v))
      }
      shape.computeVertexNormals()
      target.add(new T.Mesh(shape,m))
    }
  }
  function textile(x,y,z,w,d,h,tint,rx=0){
    const geo=new T.SphereGeometry(1,28,18)
    const p=geo.attributes.position
    for(let i=0;i<p.count;i++){
      const soften=v=>Math.sign(v)*Math.pow(Math.abs(v),.39)
      const a=soften(p.getX(i)),b=soften(p.getY(i)),c=soften(p.getZ(i))
      const dent=.06*Math.exp(-12*(a*a+c*c))
      p.setXYZ(i,a*w*.5,(b-dent)*h*.5,c*d*.5)
    }
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:tint,roughness:.97}))
    mesh.position.set(x,z,-y);mesh.rotation.z=rx;base.add(mesh)
  }
  if(key==='study'){
    curtain(n,0,1.92,1.69,0x50717a)
    const blue=0x395968
    // A loveseat at right angles to the desk and a worn tea table.
    box(2.189,-.117,.217,.723,1.876,.255,walnut)
    box(2.478,-.117,.569,.137,1.89,.811,elm)
    for(const j of [-1,1]){
      const y=-.117+j*.41
      textile(2.172,y,.422,.71,.812,.225,0x547777)
      textile(2.447,y,.753,.281,.82,.718,blue,.15)
      box(2.202,-.117+j*.878,.474,.779,.155,.579,elm)
      textile(2.202,-.117+j*.878,.777,.785,.16,.126,blue)
      for(const k of [-1,1])box(2.201+k*.252,-.117+j*.801,.092,.092,.102,.184,walnut)
    }
    textile(2.153,-.734,.751,.29,.39,.415,0xd9ae6b,-.32)
    stop(1.79,2.61,-1.087,.866)
    const x=1.048,y=-.116
    for(const a of [-1,1])for(const b of [-1,1])box(x+a*.208,y+b*.545,.233,.053,.063,.464,walnut)
    box(x,y,.221,.431,1.112,.051,elm)
    box(x,y,.481,.569,1.25,.077,walnut)
    box(x,y,.526,.509,1.185,.019,0xb88750)
    for(let j=0;j<4;j++){
      box(x,y+.28,.552+.032*j,.347,.207,.03,[0x325867,0xe4cfa2,0xb85b3d,0x728572][j],j*.061)
      box(x,y+.176,.552+.032*j,.333,.008,.022,0xe5d5a3,j*.061)
    }
    bowl(x,y-.237,.535)
    stop(.75,1.345,-.751,.531)
    plant(-1.377,1.652,2.083,.117)
    const c=canvas(344,464)
    c.ctx.fillStyle='#e1d5b7';c.ctx.fillRect(0,0,344,464)
    c.ctx.fillStyle='#a5402c';c.ctx.fillRect(0,0,344,109)
    c.ctx.fillStyle='#ffe4ae';c.ctx.font='48px serif';c.ctx.fillText('春 华 秋 实',37,71)
    c.ctx.fillStyle='#524539';c.ctx.font='25px serif'
    for(let i=0;i<31;i++)c.ctx.fillText(String(i+1),17+(i%7)*46,169+55*Math.floor(i/7))
    panel(l,-.09,-.088,1.831,.43,.56,new T.MeshStandardMaterial({map:c.map}))
  }else if(key==='guest'){
    // Traditional altar table, vase pair and an upholstered wooden chair.
    box(.301,1.706,.874,.818,.412,.085,lacquer)
    for(const s of [-1,1]){
      box(.308+s*.309,1.725,.44,.071,.294,.844,walnut)
      box(.306+s*.222,1.493,.784,.306,.034,.104,elm)
      oval(.308+s*.199,1.466,.78,.017,.021,.019,bronze)
      const x=.303+s*.25
      oval(x,1.668,1.031,.09,.091,.134,0x476b72)
      oval(x,1.668,1.162,.055,.054,.067,0xadc5b8)
      for(let k=-1;k<=1;k++){
        rod([x,1.666,1.164],[x+.109*k,1.686,1.461-.071*k],.006,0x66462d)
        for(let j=0;j<4;j++)oval(x+.106*k+j*.012,1.664+j*.013,1.45-.073*k+.02*Math.sin(j*4),.035,.026,.033,j%2?0xad4231:0xe79770)
      }
    }
    stop(-.114,.726,1.491,1.935)
    chair(2.229,.328,1)
    curtain(l,.696,1.55,1.472,0x904638)
    box(1.39,-1.504,.149,.473,.423,.298,0x81452a)
    for(const y of [-1.61,-1.39])box(1.39,y,.306,.481,.055,.031,bronze)
    stop(1.151,1.637,-1.719,-1.29)
  }else if(key==='suite'){
    curtain(n,.303,1.03,1.94,0xba8074)
    textile(-2.283,1.371,.819,.334,.238,.215,0xa84d44)
    plant(.76,1.781,.01,.234);stop(.55,.96,1.536,1.96)
    for(let j=0;j<24;j++)box(.318,-.174+j*.039,.011,1.142,.039,.014,[0x83403b,0xb2654f,0xcd905b,0x754039,0xefe1bd,0x695852][j%6])
  }else if(key==='tools'){
    for(let k=0;k<12;k++){
      const i=k%4,j=Math.floor(k/4)
      rod([-2.43+.126*i,-1.686,.074+j*.12],[-2.43+.128*i,-1.164,.074+j*.12],.059,0x71422a)
      oval(-2.43+.126*i,-1.694,.074+j*.12,.051,.011,.051,0xc49358)
    }
    stop(-2.536,-1.915,-1.751,-1.117)
  }
}
