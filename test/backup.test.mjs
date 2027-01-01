import 'fake-indexeddb/auto'
import { mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AuthError, backup } from '../scripts/backup.mjs'
import { Db } from '../src/db'
import { Store, uid } from '../src/store'

function setup(rows, { short = 0, down = false } = {}) {
  let valid = '', n = 0, value = null
  const fetch = async (href, init) => {
    const u = new URL(href)
    if (u.pathname === '/auth/v1/health') return new Response('{}', { status: down ? 503 : 200 })
    if (u.pathname === '/auth/v1/token') {
      const b = JSON.parse(init.body)
      if (b.password !== 'correct' && !(valid && b.refresh_token === valid)) return Response.json({ msg: 'invalid' }, { status: 400 })
      valid = `r${++n}`
      return Response.json({ access_token: 'a', refresh_token: valid, user: { email: 'me@example.com' } })
    }
    expect(init.headers.authorization).toBe('Bearer a')
    const live = rows.filter((r) => !r.deleted), off = +u.searchParams.get('offset')
    const part = live.slice(off, off + +u.searchParams.get('limit')).map(({ id, kind, data }) => ({ id, kind, data }))
    return Response.json(part, { headers: { 'content-range': `0-0/${live.length + short}` } })
  }
  const asked = []
  const vault = { get: () => value, set: (v) => { value = v } }
  const o = { url: 'http://x', key: 'k', fetch, vault, dir: join(mkdtempSync(join(tmpdir(), 'tp-')), '백업'), ask: async (why) => { asked.push(why); return { email: 'me@example.com', password: 'correct' } } }
  return { o, asked, vault, revoke: () => { valid = '' } }
}
const many = Array.from({ length: 1203 }, (_, i) => ({ id: `i${String(i).padStart(5, '0')}`, kind: 'entry', data: { start: i } }))

describe('자동 백업', () => {
  it('한 달에 한 번만 저장하고 로그인은 처음에만 묻는다', async () => {
    const { o, asked } = setup(many)
    expect((await backup({ ...o, now: new Date(2027, 0, 1, 10) })).count).toBe(1203)
    expect(await backup({ ...o, now: new Date(2027, 0, 31, 10) })).toBeNull()
    expect((await backup({ ...o, now: new Date(2027, 1, 3, 10) })).count).toBe(1203)
    expect(asked).toEqual([''])
    expect(readdirSync(o.dir).sort()).toEqual(['시간장부_백업_2027-01-01.json', '시간장부_백업_2027-02-03.json'])
    expect(statSync(join(o.dir, '시간장부_백업_2027-01-01.json')).mode & 0o777).toBe(0o600)
  })
  it('앱의 가져오기로 되살아난다. 지운 기록은 빠진다', async () => {
    const { o, vault } = setup([...many.slice(0, 3), { id: 'gone', kind: 'entry', data: {}, deleted: true }])
    const { path } = await backup(o)
    const s = new Store(await Db.open(uid())); await s.load()
    expect(s.import(JSON.parse(readFileSync(path, 'utf8')))).toBe(3)
    expect(s.list('entry').map((e) => e.start).sort()).toEqual([0, 1, 2])
    expect(JSON.stringify(vault.get())).not.toContain('correct')
  })
  it('로그인이 풀리거나 비밀번호가 틀리면 다시 묻는다', async () => {
    const { o, asked, revoke } = setup(many)
    await backup(o); revoke()
    let first = true
    await backup({ ...o, force: true, ask: async (why) => { asked.push(why); const password = first ? 'wrong' : 'correct'; first = false; return { email: 'me@example.com', password } } })
    expect(asked).toEqual(['', '로그인이 풀렸습니다. ', '이메일 또는 비밀번호가 맞지 않습니다. '])
  })
  it('미루거나 기록이 모자라면 파일을 남기지 않는다', async () => {
    const a = setup(many), b = setup(many, { short: 1 })
    await expect(backup({ ...a.o, ask: async () => null })).rejects.toBeInstanceOf(AuthError)
    await expect(backup(b.o)).rejects.toThrow('1203/1204')
    expect([...readdirSync(a.o.dir), ...readdirSync(b.o.dir)]).toEqual([])
  })
  it('서버에 닿지 않으면 로그인을 묻지 않는다', async () => {
    const { o, asked } = setup(many, { down: true })
    await expect(backup(o)).rejects.toThrow('서버에 연결하지 못했습니다.')
    expect(asked).toEqual([])
  })
})
