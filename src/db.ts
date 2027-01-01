export interface Rec { id: string; kind: string; data: any; updated_at: number; deleted: boolean; dirty?: boolean }

const wrap = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })

export class Db {
  private constructor(private db: IDBDatabase) {}
  static async open(name = 'time-planner') {
    const req = indexedDB.open(name, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore('recs', { keyPath: 'id' }); req.result.createObjectStore('meta') }
    return new Db(await wrap(req))
  }
  all(): Promise<Rec[]> { return wrap(this.db.transaction('recs').objectStore('recs').getAll()) }
  write(recs: Rec[]) {
    return new Promise<void>((ok, no) => {
      const tx = this.db.transaction('recs', 'readwrite')
      recs.forEach((r) => tx.objectStore('recs').put(r))
      tx.oncomplete = () => ok()
      tx.onerror = tx.onabort = () => no(tx.error)
    })
  }
  getMeta(k: string): Promise<any> { return wrap(this.db.transaction('meta').objectStore('meta').get(k)) }
  async setMeta(k: string, v: any) { await wrap(this.db.transaction('meta', 'readwrite').objectStore('meta').put(v, k)) }
  async clear() {
    await wrap(this.db.transaction('recs', 'readwrite').objectStore('recs').clear())
    await wrap(this.db.transaction('meta', 'readwrite').objectStore('meta').clear())
  }
}
