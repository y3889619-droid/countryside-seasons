// Shared by the login page and service worker. No passphrases, keys, or decrypted game data.
const villageDisk = (() => {
  const database = new Promise((resolve,reject)=>{
    const request = indexedDB.open('countryside-seasons-offline',1)
    request.onupgradeneeded = () => request.result.createObjectStore('files')
    request.onsuccess = () => resolve(request.result)
    request.onerror = request.onblocked = () => reject(Error('Storage unavailable'))
  }).catch(()=>null)
  async function access(mode,run){
    const db = await database
    if (!db) throw Error('Storage unavailable')
    return new Promise((resolve,reject)=>{
      const tx = db.transaction('files',mode)
      const request = run(tx.objectStore('files'))
      tx.oncomplete = () => resolve(request?.result)
      tx.onabort = tx.onerror = () => reject(Error('Storage transaction failed'))
    })
  }
  return {
    get:key=>access('readonly',store=>store.get(key)),
    write:entries=>access('readwrite',store=>{
      for (const [key,data] of entries) store.put(data,key)
    })
  }
})()
