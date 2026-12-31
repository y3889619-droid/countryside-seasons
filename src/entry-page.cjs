'use strict'
const fs = require('node:fs')
const path = require('node:path')
const docs = path.join(__dirname,'../docs')
const read = file => fs.readFileSync(path.join(docs,file),'utf8')

// An old service worker may still serve the old index. The phone entry has a
// separate path but runs the same client-side authentication and save slot.
function buildLogin() {
  const template = fs.readFileSync(path.join(__dirname,'login.html'),'utf8')
  const header = JSON.stringify(JSON.parse(read('entry.json'))).replaceAll('<','\\u003c')
  const code = [read('offline.js'),fs.readFileSync(path.join(__dirname,'phone.js'),'utf8'),read('unlock.js')].join('\n;\n')
  if (/<\/script/i.test(code)) throw Error('Inline script contains a closing tag')
  new Function(code)
  const html = template.replace('@@ENTRY@@',()=>header).replace('@@LOGIN@@',()=>code)
  for (const file of ['index.html','iphone.html','play.html','install.html','v22.html']) fs.writeFileSync(path.join(docs,file),html)
}
module.exports = buildLogin
if (require.main===module) buildLogin()
