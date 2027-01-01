import 'fake-indexeddb/auto'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Db } from '../src/db'
import { clsOf, dayDone, gaps, moneyOf, overlaps, progress, split, streak, taskOf } from '../src/logic'
import { Store, uid } from '../src/store'
import { syncOnce, type Remote } from '../src/sync'
import { parseHm } from '../src/time'

const fresh = async () => { const s = new Store(await Db.open(uid())); await s.load(); return s }

describe('계산', () => {
  it('별점 배율과 부호', async () => {
    const s = await fresh(), one = { start: 0, end: 60, wage: 10000 }
    const good = taskOf(s, 'book-note')
    expect([5, 4, 3, 2, 1, undefined].map((rating) => moneyOf(good, { ...one, rating }))).toEqual([20000, 15000, 10000, 7500, 5000, 10000])
    expect(moneyOf(taskOf(s, 'game'), { ...one, rating: 5 })).toBe(-10000)
    expect(moneyOf(taskOf(s, 'find'), { start: 840, end: 860, wage: 10000 })).toBe(-3333)
    expect(moneyOf(taskOf(s, 'sleep'), one)).toBe(0)
    expect(moneyOf(taskOf(s, 'eat-good'), { ...one, rating: 5 })).toBe(10000)
  })
  it('낮잠은 30분을 넘으면 비생산적', async () => {
    const nap = taskOf(await fresh(), 'nap')
    expect(clsOf(nap, 30)).toBe('prod')
    expect(clsOf(nap, 31)).toBe('unprod')
  })
  it('시각 입력', () => {
    expect(['1357', '13:57', '9', '930', '24:00', '2401', '12:60', 'x', ''].map(parseHm)).toEqual([837, 837, 540, 570, 1440, null, null, null, null])
  })
  it('자정을 넘기면 나눈다', () => {
    expect(split('2026-12-31', 1320, 360)).toEqual([{ date: '2026-12-31', start: 1320, end: 1440 }, { date: '2027-01-01', start: 0, end: 360 }])
    expect(split('2026-12-31', 1320, 0)).toHaveLength(1)
    expect(split('2026-12-31', 1320, 1440)).toHaveLength(1)
  })
  it('빈 시간과 겹침', () => {
    const l = [{ id: 'a', start: 0, end: 360 }, { id: 'b', start: 300, end: 400 }, { id: 'c', start: 500, end: 600 }]
    expect(gaps(l, 700)).toEqual([[400, 500], [600, 700]])
    expect(overlaps(l, 400, 500)).toBe(false)
    expect(overlaps(l, 399, 500)).toBe(true)
    expect(overlaps(l, 500, 600, 'c')).toBe(false)
  })
  it('연속 성공은 쉬는 요일을 건너뛰고 오늘 미완료는 봐준다', async () => {
    const s = await fresh()
    // 2027-01-01은 금요일. 화·목·금만 한다.
    s.put('task', { id: 'r-morning', kpi: { type: 'daily', target: 0, unit: '', days: [1, 3, 4], from: '', to: '' } })
    for (const date of ['2026-12-25', '2026-12-29', '2026-12-31']) s.put('entry', { id: uid(), date, start: 0, end: 10, taskId: 'r-morning', wage: 0 })
    const t = taskOf(s, 'r-morning')
    expect(t.name).toBe('모닝 루틴')
    expect(streak(s, t, '2027-01-01')).toBe(3)
    expect(streak(s, t, '2027-01-02')).toBe(0)
  })
  it('하루 목표는 수행값으로, 분 단위는 기록 시간으로 채운다', async () => {
    const s = await fresh()
    const base = { icon: 'x', cls: 'prod', cat: 'happy', mantras: [] }
    s.put('task', { ...base, id: 'yoga', name: '요가', kpi: { type: 'daily', target: 3, unit: '개', days: [0, 1, 2, 3, 4, 5, 6], from: '', to: '' } })
    s.put('task', { ...base, id: 'st', name: '스트레칭', kpi: { type: 'daily', target: 10, unit: '분', days: [0], from: '', to: '' } })
    s.put('entry', { id: '1', date: '2026-12-01', start: 0, end: 30, taskId: 'yoga', wage: 0, value: 2 }, { id: '2', date: '2026-12-01', start: 40, end: 50, taskId: 'st', wage: 0 })
    expect(dayDone(s, taskOf(s, 'yoga'), '2026-12-01')).toBe(false)
    s.put('log', { id: 'l', taskId: 'yoga', date: '2026-12-01', value: 1 })
    expect(dayDone(s, taskOf(s, 'yoga'), '2026-12-01')).toBe(true)
    expect(dayDone(s, taskOf(s, 'st'), '2026-12-01')).toBe(true)
  })
  it('목표 진행률', async () => {
    const s = await fresh()
    s.put('todo', { id: 'a', taskId: 'checkup', title: '혈액', order: 1, done: '2026-12-01' }, { id: 'b', taskId: 'checkup', title: '치과', order: 2 }, { id: 'c', taskId: 'checkup', title: '안과', order: 3 })
    expect(progress(s, taskOf(s, 'checkup'))).toMatchObject({ pct: 33, note: '1 / 3개' })
  })
  it('백업을 되돌리면 같은 내용이 된다', async () => {
    const a = await fresh(), b = await fresh()
    a.put('todo', { id: 'a', taskId: 'x', title: '가', order: 1 }, { id: 'b', taskId: 'x', title: '나', order: 2 })
    a.del('b')
    expect(b.import(JSON.parse(JSON.stringify(a.export())))).toBe(1)
    expect(b.list('todo')).toEqual(a.list('todo'))
    expect(() => b.import({})).toThrow()
  })
})

describe('동기화 (실제 schema.sql을 Postgres에서 실행)', () => {
  let pg: PGlite
  const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b'
  const as = async <T,>(user: string | null, f: (q: (sql: string, p?: any[]) => Promise<any[]>) => Promise<T>) =>
    pg.transaction(async (tx) => {
      await tx.query(`select set_config('app.uid', $1, true)`, [user ?? ''])
      await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
      return f(async (sql, p) => (await tx.query(sql, p)).rows as any[])
    })
  const remote = (user: string): Remote => ({
    push: (rows) => as(user, async (q) => {
      for (const r of rows) await q(`insert into public.records (id,kind,data,updated_at,deleted) values ($1,$2,$3,$4,$5)
        on conflict (user_id,id) do update set kind=excluded.kind,data=excluded.data,updated_at=excluded.updated_at,deleted=excluded.deleted`, [r.id, r.kind, r.data, r.updated_at, r.deleted])
    }),
    pull: (since, offset, limit) => as(user, async (q) =>
      (await q(`select id,kind,data,updated_at,deleted,synced_at from public.records where synced_at >= $1 order by synced_at,id limit $2 offset $3`, [since, limit, offset]))
        .map((r) => ({ ...r, updated_at: Number(r.updated_at), synced_at: r.synced_at.toISOString() }))),
  })

  beforeAll(async () => {
    pg = new PGlite()
    await pg.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
      grant usage on schema auth, public to anon, authenticated; insert into auth.users values ('${A}'), ('${B}');`)
    const sql = readFileSync('supabase/schema.sql', 'utf8')
    await pg.exec(sql)
    await pg.exec(sql)
  })
  beforeEach(async () => { await pg.exec('truncate public.records') })

  it('아이폰에서 쓴 기록이 맥에 나타나고, 삭제도 전달된다', async () => {
    const phone = await fresh(), mac = await fresh(), r = remote(A)
    phone.put('todo', { id: 'x', taskId: 't', title: '우유', order: 1 })
    await syncOnce(phone, r); await syncOnce(mac, r)
    expect(mac.get<any>('x').title).toBe('우유')
    mac.del('x')
    await syncOnce(mac, r); await syncOnce(phone, r)
    expect(phone.get('x')).toBeUndefined()
    expect(phone.dirty()).toHaveLength(0)
  })
  it('오프라인에서 각각 고치면 나중 수정이 남고, 늦게 접속해도 덮어쓰지 않는다', async () => {
    const phone = await fresh(), mac = await fresh(), r = remote(A)
    phone.put('todo', { id: 'x', title: '처음' })
    await syncOnce(phone, r); await syncOnce(mac, r)
    phone.put('todo', { id: 'x', title: '먼저' })
    await new Promise((f) => setTimeout(f, 5))
    mac.put('todo', { id: 'x', title: '나중' })
    await syncOnce(mac, r); await syncOnce(phone, r); await syncOnce(mac, r)
    expect([phone, mac].map((s) => s.get<any>('x').title)).toEqual(['나중', '나중'])
    await r.push([{ id: 'x', kind: 'todo', data: { title: '오래됨' }, updated_at: 1, deleted: false }])
    expect((await r.pull('1970-01-01', 0, 10))[0].data.title).toBe('나중')
  })
  it('올리는 중에 고친 내용을 잃지 않는다', async () => {
    const s = await fresh(), r = remote(A)
    s.put('todo', { id: 'x', title: '1' })
    await syncOnce(s, { ...r, push: async (rows) => { await r.push(rows); s.put('todo', { id: 'x', title: '2' }) } })
    expect(s.dirty()).toHaveLength(1)
    await syncOnce(s, r)
    expect((await r.pull('1970-01-01', 0, 10))[0].data.title).toBe('2')
  })
  it('올리기에 실패하면 다음에 다시 올린다', async () => {
    const s = await fresh(), r = remote(A)
    s.put('todo', { id: 'x', title: '1' })
    await expect(syncOnce(s, { ...r, push: async () => { throw new Error('fetch') } })).rejects.toThrow()
    expect(s.dirty()).toHaveLength(1)
    await syncOnce(s, r)
    expect(s.dirty()).toHaveLength(0)
  })
  it('1,200건도 빠짐없이 내려받는다', async () => {
    const a = await fresh(), b = await fresh(), r = remote(A)
    a.put('todo', ...Array.from({ length: 1200 }, (_, i) => ({ id: `n${i}`, title: String(i) })))
    await syncOnce(a, r); await syncOnce(b, r)
    expect(b.list('todo')).toHaveLength(1200)
  })
  it('다른 사용자와 비로그인 상태에서는 볼 수도 고칠 수도 없다', async () => {
    await remote(A).push([{ id: 'x', kind: 'todo', data: { title: '비밀' }, updated_at: 1, deleted: false }])
    expect(await remote(B).pull('1970-01-01', 0, 10)).toHaveLength(0)
    await as(B, (q) => q(`update public.records set data = '{}'`))
    await expect(as(B, (q) => q(`insert into public.records (user_id,id,kind,updated_at) values ('${A}','y','todo',1)`))).rejects.toThrow(/row-level/)
    await expect(as(null, (q) => q('select * from public.records'))).rejects.toThrow(/permission denied/)
    expect((await remote(A).pull('1970-01-01', 0, 10))[0].data.title).toBe('비밀')
  })
})
