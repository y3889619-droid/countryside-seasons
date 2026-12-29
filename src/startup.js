// Runs before importing any graphics modules, including on unsupported devices.
const safeStart=new URLSearchParams(location.search).get('compat')==='1'
const startNote=notice.querySelector('span'),progress=notice.querySelector('meter')
const retryGame=compat=>{
  const url=new URL(location.href)
  if(compat)url.searchParams.set('compat','1')
  else url.searchParams.delete('compat')
  if(url.href===location.href)location.reload()
  else location.replace(url)
}
$('#retryGame').onclick=()=>retryGame(false)
$('#safeGame').onclick=()=>retryGame(true)
function reportStartFailure(error){
  console.error(error)
  const msg=String(error?.message||error)
  notice.hidden=false;progress.hidden=true;$('#retryRow').hidden=false
  startNote.textContent=/WebGL|context lost/i.test(msg)?'无法使用 3D 图形或显卡连接已中断':
    /DecompressionStream|decompress/.test(msg)?'浏览器无法解压场景，请用新版 Edge 或 Chrome 打开':
    /embedded scene|Unexpected end/.test(msg)?'文件不完整，请先将压缩包完整解压':'场景未能正常运行，可重试或用兼容模式检查'
  $('#startupNote').textContent='原有存档会保留。兼容模式不读写游戏存档。'
}
async function loadingStep(value,title){
  if(progress.hidden)return
  progress.value=value;startNote.textContent=title
  await new Promise(done=>requestAnimationFrame(()=>setTimeout(done,0)))
}
function watchSurface(renderer){
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    reportStartFailure(new Error('WebGL context lost'))
  })
}
window.addEventListener('error',e=>{if(e.error)reportStartFailure(e.error)})
