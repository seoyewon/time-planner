import type { Rec } from './db'
import type { Store } from './store'

export type Row = Omit<Rec, 'dirty'> & { synced_at?: string }
export interface Remote {
  push(rows: Row[]): Promise<void>
  /** synced_at >= since 인 행을 (synced_at, id) 순서로 */
  pull(since: string, offset: number, limit: number): Promise<Row[]>
}
const PAGE = 500
const OVERLAP = 2 * 60_000

/** 내려받기 → 올리기. 같은 레코드가 양쪽에서 바뀌면 나중에 수정한 쪽이 남는다. */
export async function syncOnce(store: Store, remote: Remote) {
  const cursor: string = (await store.db.getMeta('cursor')) ?? '1970-01-01T00:00:00.000Z'
  const since = new Date(Math.max(0, Date.parse(cursor) - OVERLAP)).toISOString()
  let last = cursor
  for (let offset = 0; ; offset += PAGE) {
    const rows = await remote.pull(since, offset, PAGE)
    await store.applyRemote(rows)
    for (const r of rows) if (r.synced_at && Date.parse(r.synced_at) > Date.parse(last)) last = r.synced_at
    if (rows.length < PAGE) break
  }
  const dirty = store.dirty()
  for (let i = 0; i < dirty.length; i += PAGE) {
    const part = dirty.slice(i, i + PAGE)
    await remote.push(part.map(({ dirty: _, ...r }) => r))
    await store.markClean(part)
  }
  await store.db.setMeta('cursor', last)
}
