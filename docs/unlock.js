(() => {
  'use strict'
  const byId = id => document.getElementById(id)
  const form = byId('entry'), pass = byId('pass'), go = byId('go')
  const hint = byId('hint'), peek = byId('peek')
  const picker=byId('resourceFile'),selectPack=byId('importPack'),discard=byId('discard')
  const selectText=selectPack.querySelector('span')
  let localFile=null
  const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
  const show = text => { hint.textContent = text }
  // A keyboard can add full-width Latin characters or invisible separators on paste.
  // Preserve case and every internal, visible character.
  const cleanInput = value => value.replace(/[\u200B-\u200F\u2060\uFEFF]/g,'')
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).trim()
  function limited(promise,ms,otherwise=null) {
    let timeout
    return Promise.race([promise,new Promise(resolve=>{ timeout=setTimeout(()=>resolve(otherwise),ms) })])
      .finally(()=>clearTimeout(timeout))
  }
  const clear = () => { pass.removeAttribute('aria-invalid'); show('') }
  function wrong(text) {
    pass.setAttribute('aria-invalid', 'true')
    show(text)
    pass.focus()
    pass.select()
  }
  function busy(active) {
    go.disabled = peek.disabled = pass.disabled = active
    picker.disabled = selectPack.disabled = discard.disabled = active
    form.setAttribute('aria-busy', String(active))
    go.textContent = active ? '正在进入…' : phonePlay.enabled ? '横屏进入游戏' : '进入游戏'
  }

  // Keep only authenticated, encrypted packages. Saves remain in localStorage.
  const storage = byId('storageState')
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches
  byId('installHelp').hidden = standalone || !(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1))
  const worker = (async () => {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return false
    if (!navigator.serviceWorker.controller) {
      await navigator.serviceWorker.register('./sw.js',{scope:'./', updateViaCache:'none'})
      await navigator.serviceWorker.ready
    } else {
      navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{})
    }
    return true
  })().catch(()=>false)
  const packages = limited((async()=>caches.open('countryside-seasons-payload-v1'))().catch(()=>null),1800)
  const fileName = entry => './village.pack?salt=' + encodeURIComponent(entry.salt)
  const cached = limited((async()=>{
    const saved = await villageDisk.get('entry').catch(()=>null)
    if (saved) return saved
    const db = await packages
    const record = await db?.match('./entry.json')
    if (!record) return null
    const entry = await record.json()
    if ((await db.keys(fileName(entry))).length) return entry
    return null
  })().catch(()=>null),2400)
  Promise.all([cached,worker]).then(([entry,ready])=>{
    if (entry && ready && entry.salt===build.salt) storage.textContent='已可离线游玩 · 本机存档'
  })
  // The public encrypted header ships with this exact version of the page.
  // Tapping Enter requires neither a network request nor an IndexedDB read.
  const build = JSON.parse(byId('gameVersion').textContent)
  async function remember(db,entry,bytes) {
    try {
      await villageDisk.write([['payload',bytes],['entry',entry]])
      return true
    } catch { /* Use Cache Storage if IndexedDB is unavailable. */ }
    if (!db) return false
    const name=fileName(entry)
    await db.put(name,new Response(bytes))
    await db.put('./entry.json',new Response(JSON.stringify(entry)))
    const keep = new URL(name,location.href).href
    for (const req of await db.keys()) {
      if (req.url.includes('/village.pack?') && req.url!==keep) await db.delete(req)
    }
    return true
  }
  async function loadGame(info,entry,open) {
    show('口令正确，正在读取本机资源…')
    if (!localFile) {
      try {
        if ((await cached)?.salt===entry.salt) {
          const data = await limited(villageDisk.get('payload').catch(()=>null),4500)
          if (data) return await open(info.iv,data)
        }
        const db = await packages
        const record = await limited(Promise.resolve(db?.match(fileName(entry))),2000)
        if (record) return await open(info.iv,await record.arrayBuffer())
      } catch { /* An incomplete local package is replaced only after authentication. */ }
    }
    const bytes = localFile?await readLocal(localFile,info.size):await download(info,entry.salt)
    show(localFile?'正在校验离线包…':'资源下载完成，正在校验…')
    let compressed
    try { compressed=await open(info.iv,bytes) }
    catch(error){ if(localFile)throw Error('LocalPack'); throw error }
    const saved = await limited(remember(await packages,entry,bytes).catch(()=>false),6000,false)
    const ready = saved && await Promise.race([worker,new Promise(r=>setTimeout(()=>r(false),4500))])
    show(ready?'离线资源已备好 · 正在进入村庄':saved?'资源已存入本机，请保持联网直到入口保存完成':'本次可玩，空间不足或浏览器未能保存资源')
    await new Promise(r=>setTimeout(r,ready?650:1500))
    return compressed
  }

  // Read one stored member, never extract a file or run an archive's code.
  // The same release header and authentication check apply to local and online bytes.
  async function readLocal(file,size){
    try {
      if(file.size===size)return await file.arrayBuffer()
      if(file.size<size+98||file.size>size+65536)throw Error()
      const head=new DataView(await file.slice(0,41).arrayBuffer())
      const n=k=>head.getUint16(k,true),u=k=>head.getUint32(k,true)
      const start=30+n(26)+n(28)
      if(u(0)!==0x04034b50||n(8)!==0||u(18)!==size||u(22)!==size||
          n(26)!==11||start+size+68>file.size||
          new TextDecoder().decode(new Uint8Array(head.buffer,30,11))!=='Seasons.bin')throw Error()
      return await file.slice(start,start+size).arrayBuffer()
    } catch { throw Error('LocalPack') }
  }
  selectPack.onclick=()=>picker.click()
  picker.onchange=()=>{
    const f=picker.files[0]
    if(!f)return
    localFile=f;picker.value=''
    discard.hidden=false
    selectText.textContent='已选离线包 · 重新选择'
    if(pass.value.trim())go.click()
    else show('已选择本机文件，输入口令后点进入游戏')
  }
  discard.onclick=()=>{
    localFile=null;discard.hidden=true;selectText.textContent='导入离线包';clear()
  }

  async function download(info, version) {
    const bytes = new Uint8Array(info.size)
    const count = Math.ceil(info.size / info.chunk)
    const received = Array(count).fill(0)
    const mb = n => (n / 1048576).toFixed(1)
    let lastUpdate = 0
    function report(retry=false){
      const now=performance.now()
      if(!retry && lastUpdate && now-lastUpdate<180)return
      const done=received.reduce((n,k)=>n+k,0)
      lastUpdate=now
      show((retry?'正在重连':'正在加载村庄')+' · '+mb(done)+' / '+mb(info.size)+' MB')
      go.textContent='已验证 · '+Math.floor(100*done/info.size)+'%'
    }
    async function part(index) {
      const url='game-'+index+'.bin?v='+encodeURIComponent(version)
      const start=index*info.chunk
      const size=Math.min(info.chunk,info.size-start)
      for(let attempt=0;attempt<3;attempt++){
        const controller=new AbortController()
        let timer
        function arm(){
          clearTimeout(timer)
          timer=setTimeout(()=>controller.abort(),45000)
        }
        try{
          if(attempt)report(true)
          const offset=received[index]
          const headers=offset?{Range:'bytes='+offset+'-'}:{}
          arm()
          const res=await fetch(url,{cache:attempt?'reload':'default',headers,signal:controller.signal})
          if(res.status===200)received[index]=0
          else if(res.status!==206 || res.headers.get('Content-Range')!=='bytes '+offset+'-'+(size-1)+'/'+size){
            received[index]=0
            throw Error('Invalid range')
          }
          const append=data=>{
            if(received[index]+data.byteLength>size)throw Error('Incomplete')
            bytes.set(data,start+received[index])
            received[index]+=data.byteLength
            arm()
            report()
          }
          if(res.body?.getReader){
            const reader=res.body.getReader()
            try{
              for(;;){
                const {value,done}=await reader.read()
                if(done)break
                if(value?.byteLength)append(value)
              }
            }finally{reader.releaseLock()}
          }else append(new Uint8Array(await res.arrayBuffer()))
          if(received[index]!==size)throw Error('Incomplete')
          return
        }catch(error){
          controller.abort()
          if(received[index]>=size)received[index]=0
          if(attempt===2 || navigator.onLine===false)throw error
        }finally{clearTimeout(timer)}
      }
    }
    report()
    let next=0,failed=false
    async function work(){
      while(next<count && !failed){
        try{await part(next++)}catch{failed=true}
      }
    }
    await Promise.all([work(),work()])
    if(failed)throw Error('Download')
    return bytes
  }

  pass.addEventListener('input', clear)
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (go.disabled) return
    clear()
    const input = cleanInput(pass.value)
    if (!input) return wrong('请先输入游戏口令')
    pass.value = input
    if (!window.crypto?.subtle || !window.DecompressionStream) {
      return show('请用新版 Edge、Chrome 或 Safari 打开游戏的 HTTPS 链接')
    }
    pass.blur()
    busy(true)
    show('正在核对口令…')
    let html
    try {
      const entry = build
      if (entry.v !== 1 || entry.rounds !== 600000) throw Error('Version')
      const master = await crypto.subtle.importKey('raw', new TextEncoder().encode(input),
        'PBKDF2', false, ['deriveKey'])
      const key = await crypto.subtle.deriveKey({
        name:'PBKDF2', salt:decode(entry.salt), iterations:entry.rounds, hash:'SHA-256'
      }, master, {name:'AES-GCM',length:256}, false, ['decrypt'])
      const open = (iv, data) => crypto.subtle.decrypt({name:'AES-GCM',iv:decode(iv)},key,data)
      let header
      try {
        header = await open(entry.iv,decode(entry.header))
      } catch (error) {
        if (error.name !== 'OperationError') throw error
        busy(false)
        return wrong('口令不正确，请检查大小写后重试')
      }
      go.textContent = '口令正确 · 正在加载'
      const info = JSON.parse(new TextDecoder().decode(header))
      const compressed = await loadGame(info,entry,open)
      show('正在准备农院…')
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
      pass.value = ''
      if (phonePlay.enabled) {
        // Leave the decryption scope before loading meshes, textures and shaders.
        setTimeout(()=>phonePlay.open(stream),0)
        return
      }
      html = await new Response(stream).text()
    } catch (error) {
      busy(false)
      if (error.message==='LocalPack') return show('离线包不匹配或已损坏，请重新选择本版 ZIP。原存档和资源已保留。')
      if (error.message==='Download') return show(navigator.onLine?'口令正确，游戏包下载中断。请换个网络再点进入':'本机还没有完整资源，请先联网进入一次')
      return show(navigator.onLine?'游戏加载失败，请检查网络后重试，或刷新页面':'本机还没有完整资源，请先联网进入一次')
    }
    pass.value = ''
    // Keep the original origin and save slot. Only authenticated game content reaches the document.
    document.open()
    document.write(html)
    document.close()
  })
  busy(false)
  form.setAttribute('data-ready','')
  clear()
})()
