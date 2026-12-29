(() => {
  'use strict'
  const byId = id => document.getElementById(id)
  const form = byId('entry'), pass = byId('pass'), go = byId('go')
  const hint = byId('hint'), peek = byId('peek')
  const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
  const show = text => { hint.textContent = text }
  const clear = () => { pass.removeAttribute('aria-invalid'); show('') }
  function wrong(text) {
    pass.setAttribute('aria-invalid', 'true')
    show(text)
    pass.focus()
    pass.select()
  }
  function busy(active) {
    go.disabled = peek.disabled = pass.disabled = active
    form.setAttribute('aria-busy', String(active))
    go.textContent = active ? '正在进入…' : '进入游戏'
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
  const packages = (async()=>caches.open('countryside-seasons-payload-v1'))().catch(()=>null)
  const fileName = entry => './village.pack?salt=' + encodeURIComponent(entry.salt)
  const cached = (async()=>{
    const saved = await villageDisk.get('entry').catch(()=>null)
    if (saved) return saved
    const db = await packages
    const record = await db?.match('./entry.json')
    if (!record) return null
    const entry = await record.json()
    if ((await db.keys(fileName(entry))).length) return entry
    return null
  })().catch(()=>null)
  Promise.all([cached,worker]).then(([entry,ready])=>{
    if (entry && ready) storage.textContent='已可离线游玩 · 本机存档'
  })
  async function readEntry() {
    const previous = await cached
    if (!navigator.onLine && previous) return previous
    try {
      const response=await fetch('entry.json',{cache:'no-store',signal:AbortSignal.timeout(previous?4500:20000)})
      if (!response.ok) throw Error('Network')
      return await response.json()
    } catch (e) {
      if (previous) return previous
      throw e
    }
  }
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
    const db = await packages
    try {
      if ((await cached)?.salt===entry.salt) {
        const data = await villageDisk.get('payload').catch(()=>null)
        if (data) return await open(info.iv,data)
      }
      const record = await db?.match(fileName(entry))
      if (record) return await open(info.iv,await record.arrayBuffer())
    } catch { /* An incomplete local package is replaced only after authentication. */ }
    const bytes = await download(info,entry.salt)
    const compressed = await open(info.iv,bytes)
    const saved = await remember(db,entry,bytes).catch(()=>false)
    const ready = saved && await Promise.race([worker,new Promise(r=>setTimeout(()=>r(false),4500))])
    show(ready?'离线资源已备好 · 正在进入村庄':'本次在线游玩 · 离线资源暂未备好')
    await new Promise(r=>setTimeout(r,ready?650:1500))
    return compressed
  }

  async function download(info, version) {
    const bytes = new Uint8Array(info.size)
    let done = 0
    async function part(index) {
      const url = 'game-' + index + '.bin?v=' + encodeURIComponent(version)
      const start = index * info.chunk
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const resp = await fetch(url, {cache:attempt ? 'reload' : 'default',signal:AbortSignal.timeout(90000)})
          if (!resp.ok) throw Error('Network')
          const data = new Uint8Array(await resp.arrayBuffer())
          if (data.length !== Math.min(info.size-start,info.chunk)) throw Error('Incomplete')
          bytes.set(data,start)
          done += data.length
          show('正在加载村庄 · ' + Math.round(done/info.size*100) + '%')
          return
        } catch (error) {
          if (attempt === 2) throw error
        }
      }
    }
    show('正在加载村庄 · 0%')
    const count = Math.ceil(info.size/info.chunk)
    for (let i = 0; i < count; i += 3) {
      const group = Array.from({length:Math.min(3,count-i)}, (_,j) => part(i+j))
      const result = await Promise.allSettled(group)
      if (result.some(p => p.status === 'rejected')) throw Error('Download')
    }
    return bytes
  }

  pass.addEventListener('input', clear)
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (go.disabled) return
    clear()
    if (!pass.value.trim()) return wrong('请先输入游戏口令')
    if (!window.crypto?.subtle || !window.DecompressionStream || !window.AbortSignal?.timeout) {
      return show('请用新版 Edge、Chrome 或 Safari 打开游戏的 HTTPS 链接')
    }
    busy(true)
    show('正在核对口令…')
    let html
    try {
      const entry = await readEntry()
      if (entry.v !== 1 || entry.rounds !== 600000) throw Error('Version')
      const master = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.value),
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
      const info = JSON.parse(new TextDecoder().decode(header))
      const compressed = await loadGame(info,entry,open)
      show('正在准备农院…')
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
      html = await new Response(stream).text()
    } catch {
      busy(false)
      return show(navigator.onLine?'游戏加载失败，请检查网络后重试，或刷新页面':'本机还没有完整资源，请先联网进入一次')
    }
    pass.value = ''
    // Keep the original origin and save slot. Only authenticated game content reaches the document.
    document.open()
    document.write(html)
    document.close()
  })
})()
