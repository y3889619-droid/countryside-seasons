  const world=asset.scene;scene.add(world)
  const get=n=>world.getObjectByName(n), root=get('PlayerRoot'), face=get('Face'), vec=THREE.Vector3;
  const pose=setupMotion(THREE,root);
  const V=(x,y,h)=>new vec(x,h,-y)
  const cows=Array.from({length:6},(_,i)=>get('Cattle'+i))
  const terrain=get('Loess'), wall=get('FrontWall');
  root.rotation.order='YXZ'
  let mats=new Set()
  world.traverse(o=>{
    if(!o.isMesh)return
    if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
    const far=o.geometry.boundingSphere.radius>58
    o.castShadow=!far;o.receiveShadow=true
    const mat=o.material
    if(!mats.has(mat)){
      mats.add(mat)
      if(mat.map)mat.map.anisotropy=4
      if(mat.name.includes('农院 · 牛 ·')&&mat.vertexColors)mat.color.set(0xffffff)
    }
  })
  // extra soft contact under the player in shade
  let mask=document.createElement('canvas');mask.width=mask.height=96;
  let ctx=mask.getContext('2d'),gr=ctx.createRadialGradient(48,48,0,48,48,48);
  gr.addColorStop(0,'rgba(32,22,13,.37)');gr.addColorStop(1,'rgba(32,22,13,0)')
  ctx.fillStyle=gr;ctx.fillRect(0,0,96,96)
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(1.18,.84),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(mask),transparent:true,depthWrite:false}))
  contact.rotation.x=-Math.PI/2;scene.add(contact)
  const controls=new OrbitControls(camera,renderer.domElement);controls.enabled=false;
  controls.enableDamping=true;controls.dampingFactor=.16;controls.maxPolarAngle=1.43;controls.minDistance=25;controls.maxDistance=2600;controls.enablePan=false
