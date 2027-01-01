import type { Db, Rec } from './db'

export const uid = () => crypto.randomUUID()

/** 모든 기록을 메모리에 두고 IndexedDB에 바로 저장한다. dirty인 레코드는 아직 서버에 올라가지 않은 것. */
export class Store {
  recs = new Map<string, Rec>()
  version = 0
  error = ''
  /** 로컬에서 수정이 생겼을 때(동기화 예약용) */
  onLocal = () => {}
  private subs = new Set<() => void>()
  private byKind = new Map<string, any[]>()
  private channel?: BroadcastChannel

  constructor(public db: Db, channel?: string) {
    if (channel && typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(channel)
      this.channel.onmessage = (e) => {
        if (e.data === 'clear') return location.reload()
        for (const r of e.data as Rec[]) { const c = this.recs.get(r.id); if (!c || r.updated_at >= c.updated_at) this.recs.set(r.id, r) }
        this.emit()
      }
    }
  }
  async load() { for (const r of await this.db.all()) this.recs.set(r.id, r); this.emit() }

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  getVersion = () => this.version
  emit() { this.version++; this.byKind.clear(); this.subs.forEach((f) => f()) }

  list<T>(kind: string): T[] {
    let out = this.byKind.get(kind)
    if (!out) {
      out = []
      for (const r of this.recs.values()) if (r.kind === kind && !r.deleted) out.push({ ...r.data, id: r.id })
      this.byKind.set(kind, out)
    }
    return out
  }
  get<T>(id: string): T | undefined {
    const r = this.recs.get(id)
    return r && !r.deleted ? { ...r.data, id } : undefined
  }

  private commit(recs: Rec[], local: boolean) {
    if (!recs.length) return Promise.resolve()
    for (const r of recs) this.recs.set(r.id, r)
    this.emit()
    this.channel?.postMessage(recs)
    const saved = this.db.write(recs).catch((e) => { this.error = '이 기기에 저장하지 못했습니다. 저장 공간을 확인해 주세요.'; this.emit(); throw e })
    if (local) { saved.catch(() => {}); this.onLocal() }
    return saved
  }
  private next(id: string, kind: string, data: any, deleted: boolean): Rec {
    return { id, kind, data, deleted, dirty: true, updated_at: Math.max(Date.now(), (this.recs.get(id)?.updated_at ?? 0) + 1) }
  }
  put(kind: string, ...items: ({ id: string } & Record<string, any>)[]) {
    return this.commit(items.map(({ id, ...data }) => this.next(id, kind, JSON.parse(JSON.stringify(data)), false)), true)
  }
  del(...ids: string[]) {
    return this.commit(ids.flatMap((id) => { const r = this.recs.get(id); return r && !r.deleted ? [this.next(id, r.kind, {}, true)] : [] }), true)
  }

  dirty() { return [...this.recs.values()].filter((r) => r.dirty) }
  /** 올리는 사이에 다시 수정된 레코드는 dirty로 남긴다 */
  markClean(sent: Rec[]) {
    return this.commit(sent.flatMap((s) => {
      const c = this.recs.get(s.id)
      return c?.dirty && c.updated_at === s.updated_at ? [{ ...c, dirty: false }] : []
    }), false)
  }
  applyRemote(rows: Rec[]) {
    return this.commit(rows.flatMap((r) => {
      const c = this.recs.get(r.id)
      return !c || r.updated_at > c.updated_at
        ? [{ id: r.id, kind: r.kind, data: r.data, updated_at: Number(r.updated_at), deleted: r.deleted, dirty: false }] : []
    }), false)
  }

  export() {
    return { app: 'time-planner', version: 1, at: new Date().toISOString(), records: [...this.recs.values()].filter((r) => !r.deleted).map(({ id, kind, data }) => ({ id, kind, data })) }
  }
  import(file: any) {
    if (file?.app !== 'time-planner' || !Array.isArray(file.records)) throw new Error('이 앱의 백업 파일이 아닙니다.')
    const ok = file.records.filter((r: any) => typeof r?.id === 'string' && typeof r?.kind === 'string' && r.data && typeof r.data === 'object')
    this.commit(ok.map((r: any) => this.next(r.id, r.kind, r.data, false)), true)
    return ok.length as number
  }
  async clear() { await this.db.clear(); this.recs.clear(); this.channel?.postMessage('clear'); this.emit() }
}
