// The browser owns the device orientation. Give the game a landscape viewport
// also when Safari is held upright, without rotating the keyboard or reloading.
const phonePlay = (() => {
  const touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
  const enabled = touch && (Math.min(screen.width,screen.height)<1024 || /iPhone|iPad|iPod|Android/.test(navigator.userAgent))
  function mount(){
    const host = document.createElement('div')
    const frame = document.createElement('iframe')
    const css = document.createElement('style')
    css.textContent = `
      html,body { width:100%; height:100%; margin:0; padding:0; overflow:hidden; background:#101f1c; overscroll-behavior:none }
      #landscapeHost { position:fixed; inset:0; height:100%; height:100dvh; overflow:hidden }
      #landscapeGame { position:absolute; display:block; border:0; margin:0; transform-origin:0 0; max-width:none; max-height:none; background:#183b33 }
    `
    host.id='landscapeHost'
    frame.id='landscapeGame'
    frame.title='乡间四季 · 横屏游戏'
    frame.setAttribute('allow','fullscreen; autoplay')
    frame.setAttribute('allowfullscreen','')
    // Inset controls only on the sides where the device covers the viewport.
    host.style.padding='env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'
    document.head.appendChild(css)
    document.body.replaceChildren(host)
    host.appendChild(frame)
    let oldSize=''
    function fit(){
      const cs=getComputedStyle(host)
      const left=parseFloat(cs.paddingLeft)||0,top=parseFloat(cs.paddingTop)||0
      const width=Math.floor(host.clientWidth-left-(parseFloat(cs.paddingRight)||0))
      const height=Math.floor(host.clientHeight-top-(parseFloat(cs.paddingBottom)||0))
      if(width<1||height<1)return
      const next=[width,height,left,top].join('/')
      if(oldSize===next)return
      oldSize=next
      const turn=height>width
      Object.assign(frame.style,{
        width:Math.max(width,height)+'px',height:Math.min(width,height)+'px',
        left:(turn?left+width:left)+'px',top:top+'px',
        transform:turn?'rotate(90deg)':'none'
      })
    }
    fit()
    if('ResizeObserver' in window)new ResizeObserver(fit).observe(host)
    window.addEventListener('resize',fit)
    window.addEventListener('pageshow',fit)
    window.visualViewport?.addEventListener('resize',fit)
    return frame
  }
  async function open(stream) {
    const frame=mount()
    const doc=frame.contentDocument
    const decoder=new TextDecoder()
    const reader=stream.getReader()
    try{
      doc.open()
      // Parse progressively to avoid creating another complete HTML string.
      while(true){
        const {value,done}=await reader.read()
        if(done)break
        doc.write(decoder.decode(value,{stream:true}))
      }
      doc.write(decoder.decode())
      doc.close()
      frame.contentWindow.focus()
    }catch(e){
      document.body.replaceChildren()
      const retry=document.createElement('button')
      retry.textContent='读取场景失败 · 点此重新打开'
      retry.style.cssText='width:100%;height:100%;font-size:17px;color:white'
      retry.onclick=()=>location.reload()
      document.body.appendChild(retry)
    }finally{reader.releaseLock()}
  }
  return {enabled,open}
})()
