// Local geometry checks, run with node --test landscape-test.cjs.
const fs=require('node:fs'),test=require('node:test'),assert=require('node:assert/strict')
const T=require('../vendor/three/build/three.module.min.js')
const load=name=>fs.readFileSync(require('path').join(__dirname,name+'.js'),'utf8')
test('A crown follows the light and disappears when its tree is cut',()=>{
  const atlas=Function(load('crownShade')+';return makeCrownShade')()(T)
  const t={x:0,y:0,kind:4,h:10,id:'one'}
  atlas.scatter({gatherable(x,y,dist,visit){assert.equal(dist,300);visit(t);visit({herb:true,h:.8,x:3,y:7,id:'herb'})}})
  const pixels=atlas.map.value.image.data
  const centroid=()=>{
    let sum=0,w=0
    pixels.forEach((value,i)=>{w+=value;sum+=(i%768-383.5)*value})
    return sum/w
  }
  const sun=new T.Vector3(1,1,0)
  atlas.redraw(sun,{})
  assert(centroid()<-5)
  const v=atlas.map.value.version
  atlas.redraw(sun,{})
  assert.equal(atlas.map.value.version,v)
  sun.x=-1;atlas.redraw(sun,{})
  assert(centroid()>5)
  atlas.redraw(sun,{one:{cut:true}})
  assert(pixels.every(x=>x===0))
  atlas.redraw(sun,{})
  assert(centroid()>5)
})
test('Camera, terrain and snow determine which verge batches draw',()=>{
  const grass=Function(load('verges').split('const refreshVerge=')[0]+';return roadsideTufts')()
  const scene=new T.Scene(),cam=new T.PerspectiveCamera()
  const valley={region:{roads:[]},ground:()=>1}
  const sky={wet:{value:new T.Vector4()}}
  const refresh=grass(T,scene,valley,sky)
  const count=()=>scene.children.reduce((a,b)=>a+(b.visible?b.count:0),0)
  cam.position.set(0,2,24)
  refresh(cam,0)
  const n=count();assert(n>500)
  for(const group of scene.children){
    for(let i=0;i<group.count;i++)assert.equal(group.instanceMatrix.getComponent(i,13),1)
  }
  sky.wet.value.x=.95;refresh(cam,0);assert.equal(count(),0)
  sky.wet.value.x=0;refresh(cam,0);assert.equal(count(),n)
  cam.position.set(0,2,98);refresh(cam,0);assert.equal(count(),0)
  cam.position.set(0,2,24);refresh(cam,0);assert.equal(count(),n)
})
test('Shadow pass retains objects behind the camera and restores the source mesh',()=>{
  const visibility=Function(load('fields')+';return farmVisibility')()
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,5,1,0,5,0,1,5,0,0,-5,1,0,-5,0,1,-5],3))
  geometry.setIndex([0,1,2,3,4,5])
  const original=geometry.index,mesh=new T.Mesh(geometry)
  const player=new T.PerspectiveCamera(60,1,.1,100),light=player.clone()
  light.rotation.y=Math.PI;light.updateMatrixWorld()
  visibility(T,mesh,2)
  for(let i=0;i<3;i++){
    mesh.onBeforeRender(null,null,player)
    assert.equal(geometry.drawRange.count,3);assert.equal(geometry.index.getX(geometry.drawRange.start),3)
    mesh.onAfterRender();assert.equal(geometry.index,original)
    mesh.onBeforeShadow(null,null,player,light)
    assert.equal(geometry.drawRange.count,3);assert.equal(geometry.index.getX(geometry.drawRange.start),0)
    mesh.onAfterShadow();assert.equal(geometry.index,original)
  }
})
