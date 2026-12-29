// Runs before importing any graphics modules, including on unsupported devices.
const hostedPhone=window.frameElement?.id==='landscapeGame'
const launchWindow=hostedPhone?window.parent:window
const safeStart=new URLSearchParams(launchWindow.location.search).get('compat')==='1'
const phoneGraphics=hostedPhone||matchMedia('(pointer:coarse)').matches
let bootPhase='启动'

const startNote=notice.querySelector('span'),progress=notice.querySelector('meter')
const retryGame=compat=>{
  const url=new URL(launchWindow.location.href)
  if(compat)url.searchParams.set('compat','1')
  else url.searchParams.delete('compat')
  if(url.href===launchWindow.location.href)launchWindow.location.reload()
  else launchWindow.location.replace(url)
}
$('#retryGame').onclick=()=>retryGame(false)
$('#safeGame').onclick=()=>retryGame(true)
function reportStartFailure(error){
  console.error(error)
  const msg=String(error?.message||error)
  const reason=/memory|allocation|out of bounds|array buffer|canvas area/i.test(msg)?'图形内存不足':
    /module|import|blob:|load failed/i.test(msg)?'图形模块加载失败':
    /[Bb]ase64|InvalidCharacterError/.test(msg)?'场景解码失败':'场景启动失败'
  const kind=String(error?.name||'Error').replace(/[^a-zA-Z]/g,'').slice(0,26)
  const line=Number(error?.line)||0
  notice.hidden=false;progress.hidden=true;$('#retryRow').hidden=false
  startNote.textContent=/WebGL|context lost/i.test(msg)?'无法使用 3D 图形或显卡连接已中断':
    /DecompressionStream|decompress/.test(msg)?'浏览器无法解压场景，请用新版 Edge 或 Chrome 打开':
    /embedded scene|Unexpected end/.test(msg)?'文件不完整，请先将压缩包完整解压':reason+' · '+bootPhase+' · '+kind+(line?' ('+line+')':'')
  $('#startupNote').textContent='原有存档会保留。兼容模式不读写游戏存档。'
}
async function loadingStep(value,title){
  if(progress.hidden)return
  bootPhase=value+'% '+title;progress.value=value;startNote.textContent=title
  await new Promise(done=>requestAnimationFrame(()=>setTimeout(done,0)))
}
function watchSurface(renderer){
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    reportStartFailure(new Error('WebGL context lost'))
  })
}
window.addEventListener('error',e=>{if(e.error)reportStartFailure(e.error)})
