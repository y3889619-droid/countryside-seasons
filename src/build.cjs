const fs=require('fs'),path=require('path'),zlib=require('zlib')
const p=(...f)=>path.join(__dirname,...f),get=f=>fs.readFileSync(p(f),'utf8')
const orig=get('viewer.txt'),split=orig.split(/\r?\n/)
const out=p('../Seasons-in-the-Countryside.html'),pathlib=f=>get('../vendor/three/'+f)
const lib={three:pathlib('build/three.module.min.js'),utils:pathlib('examples/jsm/utils/BufferGeometryUtils.js'),gltf:pathlib('examples/jsm/loaders/GLTFLoader.js'),orbit:pathlib('examples/jsm/controls/OrbitControls.js')}
const base=__dirname,glb=require('node:zlib').gunzipSync(Buffer.concat(Array.from({length:4},(_,i)=>fs.readFileSync(path.join(base,'../docs/farm-'+i+'.bin')))))
if(glb.readUInt32LE(8)!==glb.length)throw Error('truncated glb')
const json=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
if ([...json.images,...json.buffers].some(q=>q.uri))throw Error('external file')
const bytes=zlib.gzipSync(glb,{level:4})
let shader=split.slice(98,161).join('\n').replace('3072:2048','2048:1536').replace('left:-14,right:14,top:14,bottom:-14','left:-21,right:21,top:21,bottom:-21')
const load=split.slice(260,282).join('\n').replace('return data.buffer;', "return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();")
const js=(shader+'\n'+load+'\n'+('motion climate farm atmosphere places transit lights byres threshing fields cargo crops villagers land bunds survey valley settlements gardens orchards fauna indoors sound intro setup paths skycard ui preview travel map neighbors input walk life express engine').split(' ').map(f=>get(f+'.js')).join('\n')).replace('@@BYTES@@',String(bytes.length)).replace('@@LIBS@@',()=>JSON.stringify(lib).replace(/<\//g,'<\\/'))
new Function(js)
let fd=fs.openSync(out,'w')
const header=get('frame.html').replace('@@STYLE@@',get('layout.css')+get('ui.css')+get('free.css')+get('life.css')+get('weathermenu.css')+get('atlas.css')+get('express.css')).replace('@@HUD@@',get('hud.html')).replace('@@ATTR@@',get('about.txt').split('\n').find(l=>l.startsWith('produced using')))+'\n<!-- Three.js '+pathlib('LICENSE')+' -->\n'
fs.writeFileSync(fd,header)
for(let i=0;i<bytes.length;i+=786432)fs.writeFileSync(fd,'<script type="application/octet-stream" data-part>'+bytes.subarray(i,i+786432).toString('base64')+'</script>\n')
fs.writeFileSync(fd,'<script>\n'+js+'\n</script></body></html>');fs.closeSync(fd)
console.log(out,fs.statSync(out).size,json.nodes.length,'nodes')
const dist=p('../docs')
const chunks=[]
for(let i=0;i<bytes.length;i+=4194304){
  const file='farm-'+chunks.length+'.bin'
  fs.writeFileSync(path.join(dist,file),bytes.subarray(i,i+4194304));chunks.push(file)
}
const webjs=js.replace(/  async function unpack\(\)\{[\s\S]*?  const asset=await/, `  async function unpack(){
    const assets=${JSON.stringify(chunks)},data=new Uint8Array(${bytes.length})
    let cursor=0
    for(let i=0;i<assets.length;i+=3){
      const parts=await Promise.all(assets.slice(i,i+3).map(async x=>{for(let n=0;n<3;n++){try{const r=await fetch(x,{cache:n?'reload':'default',signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('Scene '+r.status);const b=new Uint8Array(await r.arrayBuffer());if(b.length!==Math.min(4194304,data.length-assets.indexOf(x)*4194304))throw Error('Incomplete '+x);return b}catch(err){if(n===2)throw err;await new Promise(done=>setTimeout(done,500*(n+1)))}}}))
      for(const part of parts){data.set(part,cursor);cursor+=part.length}
      meter.value=12+cursor/data.length*62
    }
    return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }
  const asset=await`)
new Function(webjs)
fs.writeFileSync(path.join(dist,'index.html'),header+'<script src="countryside.js?v=9.1" onerror="document.querySelector(\'#status span\').textContent=\'下载游戏失败，请检查网络后刷新\'"></script></body></html>')
fs.writeFileSync(path.join(dist,'countryside.js'),webjs)

