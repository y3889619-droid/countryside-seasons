'use strict'
// Run after src/build.cjs. No credentials in argv, files, URLs or logs.
const fs = require('node:fs')
const path = require('node:path')
const {randomBytes, webcrypto:{subtle}} = require('node:crypto')
const {gzipSync} = require('node:zlib')
const {emitKeypressEvents} = require('node:readline')
const root = path.resolve(__dirname, '..')
const docs = path.join(root, 'docs')
const b64 = data => Buffer.from(data).toString('base64')

async function readSecret() {
  const input = process.stdin
  if (!input.isTTY) return fs.readFileSync(0,'utf8').replace(/\r?\n$/, '')
  emitKeypressEvents(input)
  input.setRawMode(true)
  input.resume()
  process.stderr.write('Game passphrase (hidden): ')
  try {
    return await new Promise((resolve,reject)=>{
      const chars = []
      function onKey(str, key) {
        if (key.ctrl && key.name === 'c') {
          input.off('keypress',onKey)
          reject(new Error('Cancelled'))
        } else if (key.name === 'return' || key.name === 'enter') {
          input.off('keypress',onKey)
          resolve(chars.join(''))
        } else if (key.name === 'backspace') chars.pop()
        else if (str && !key.ctrl && !key.meta && !/[\u0000-\u001F\u007F]/u.test(str)) chars.push(str)
      }
      input.on('keypress',onKey)
    })
  } finally {
    input.setRawMode(false)
    input.pause()
    process.stderr.write('\n')
  }
}

async function publish(pass) {
  if (!pass || !pass.trim() || /[\r\n]/.test(pass)) throw Error('Use a nonempty single-line passphrase')
  const html = fs.readFileSync(path.join(root, 'Seasons-in-the-Countryside.html'))
  if (html.includes(pass)) throw Error('Refusing to embed a passphrase present in the game')
  const salt = randomBytes(16), rounds = 600000
  const master = await subtle.importKey('raw', Buffer.from(pass), 'PBKDF2', false, ['deriveKey'])
  const key = await subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:rounds},
    master,{name:'AES-GCM',length:256},false,['encrypt'])
  const seal = async (bytes, iv) => Buffer.from(await subtle.encrypt({name:'AES-GCM',iv},key,bytes))
  const gameIV = randomBytes(12), entryIV = randomBytes(12)
  const payload = await seal(gzipSync(html,{level:6}), gameIV)
  // Authenticate this small header before requesting the large scene on slow connections.
  const chunk = 4*1024*1024
  const info = {iv:b64(gameIV), size:payload.length, chunk}
  const header = await seal(Buffer.from(JSON.stringify(info)),entryIV)
  const entry = {v:1, salt:b64(salt), rounds, iv:b64(entryIV), header:b64(header)}
  let i = 0
  for (let offset=0;offset<payload.length;offset+=chunk) {
    fs.writeFileSync(path.join(docs,'game-'+(i++)+'.bin'),payload.subarray(offset,offset+chunk))
  }
  for (const name of fs.readdirSync(docs)) {
    const found = /^game-(\d+)\.bin$/.exec(name)
    if (found && Number(found[1])>=i) fs.unlinkSync(path.join(docs,name))
  }
  fs.writeFileSync(path.join(docs,'entry.json'), JSON.stringify(entry)+'\n')
  require('./entry-page.cjs')()
  console.log('Protected game ready:',payload.length,'bytes in',i,'parts')
}
module.exports = {readSecret, publish}
if (require.main === module) readSecret().then(publish).catch(err=>{
  console.error(err.message)
  process.exitCode = 1
})
