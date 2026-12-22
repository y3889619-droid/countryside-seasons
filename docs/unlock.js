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
      const response = await fetch('entry.json', {cache:'no-store',signal:AbortSignal.timeout(20000)})
      if (!response.ok) throw Error('Network')
      const entry = await response.json()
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
      const encrypted = await download(info, entry.salt)
      show('正在准备农院…')
      const compressed = await open(info.iv,encrypted)
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
      html = await new Response(stream).text()
    } catch {
      busy(false)
      return show('游戏加载失败，请检查网络后重试，或刷新页面')
    }
    pass.value = ''
    // Keep the original origin and save slot. Only authenticated game content reaches the document.
    document.open()
    document.write(html)
    document.close()
  })
})()
