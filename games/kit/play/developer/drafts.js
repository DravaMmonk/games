import { tr } from '../../lang.js'
// The published game and player progress never share a key with an author's
// work. Save a validated project and its predecessor in a single transaction.
const dbName = 'learning-engine.works'
function transaction(mode, start) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(dbName, 1)
    open.onupgradeneeded = () => open.result.createObjectStore('courses')
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(new Error(tr('请先关闭正在编辑同一课程的其他标签页。')))
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('courses', mode)
      let value
      tx.oncomplete = () => {
        db.close()
        resolve(value)
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
      start(tx.objectStore('courses'), (result) => {
        value = result
      })
    }
  })
}
export function readDraft(id) {
  return transaction('readonly', (store, done) => {
    const request = store.get(id)
    request.onsuccess = () => done(request.result)
  })
}
export function saveDraft(id, project, level) {
  return transaction('readwrite', (store, done) => {
    const request = store.get(id)
    request.onsuccess = () => {
      const current = request.result
      const record = { project, level, saved: Date.now() }
      if (current) record.previous = { project: current.project, level: current.level, saved: current.saved }
      store.put(record, id)
      done(record)
    }
  })
}
