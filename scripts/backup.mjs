// 맥 자동 백업. 이번 달 백업이 없으면 서버 기록을 앱의 '가져오기'로 되살릴 수 있는 파일로 저장한다.
// 로그인 정보는 비밀번호가 아니라 갱신 토큰만 키체인에 둔다. 설치: node scripts/backup-install.mjs
import { execFile, execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const SERVICE = process.env.TIME_PLANNER_KEYCHAIN ?? 'time-planner-backup'
const PAGE = 500
export class AuthError extends Error {}

const day = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
const json = async (res) => { try { return await res.json() } catch { return {} } }

/** 갱신 토큰은 한 번 쓰면 바뀌므로 받는 즉시 저장한다 */
async function token(grant, body, { url, key, vault, fetch }) {
  const res = await fetch(`${url}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const out = await json(res)
  if (res.status >= 400 && res.status < 500 && res.status !== 429) throw new AuthError(out.msg ?? out.message ?? `로그인 오류 ${res.status}`)
  if (!res.ok || !out.access_token || !out.refresh_token) throw new Error(`로그인 서버 오류 ${res.status}`)
  vault.set({ email: out.user?.email ?? body.email ?? vault.get()?.email, refresh: out.refresh_token })
  return out.access_token
}

async function records(access, { url, key, fetch }) {
  const all = new Map()
  for (let offset = 0; ; offset += PAGE) {
    const res = await fetch(`${url}/rest/v1/records?select=id,kind,data&deleted=is.false&order=id&offset=${offset}&limit=${PAGE}`, { headers: { apikey: key, authorization: `Bearer ${access}`, prefer: 'count=exact' } })
    if (!res.ok) throw new Error(`기록을 받지 못했습니다. (${res.status})`)
    const rows = await res.json(), total = Number(res.headers.get('content-range')?.split('/')[1])
    for (const r of rows) all.set(r.id, r)
    if (rows.length === PAGE) continue
    if (all.size !== total) throw new Error(`받은 기록 수가 서버와 다릅니다. (${all.size}/${total})`)
    return [...all.values()]
  }
}

export const hasMonth = (dir, now) => readdirSync(dir).some((f) => f.endsWith('.json') && f.includes(`_${day(now).slice(0, 7)}-`))

/** 저장한 파일 경로를 돌려준다. 이번 달 백업이 이미 있으면 null */
export async function backup({ dir, vault, ask, force = false, now = new Date(), ...api }) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  if (!force && hasMonth(dir, now)) return null
  const ctx = { vault, fetch, ...api }
  let access, why = ''
  const saved = vault.get()
  if (saved?.refresh) {
    try { access = await token('refresh_token', { refresh_token: saved.refresh }, ctx) }
    catch (e) { if (!(e instanceof AuthError)) throw e; why = '로그인이 풀렸습니다. ' }
  }
  // 서버에 닿지 않는데 비밀번호부터 묻지 않는다.
  if (!access && !(await ctx.fetch(`${ctx.url}/auth/v1/health`, { headers: { apikey: ctx.key } })).ok) throw new Error('서버에 연결하지 못했습니다.')
  while (!access) {
    const who = await ask(why, vault.get()?.email ?? '')
    if (!who) throw new AuthError('로그인을 나중으로 미뤘습니다.')
    try { access = await token('password', who, ctx) }
    catch (e) { if (!(e instanceof AuthError)) throw e; why = '이메일 또는 비밀번호가 맞지 않습니다. ' }
  }
  const list = await records(access, ctx)
  const path = join(dir, `시간장부_백업_${day(now)}.json`), tmp = `${path}.part`
  writeFileSync(tmp, JSON.stringify({ app: 'time-planner', version: 1, at: now.toISOString(), records: list }), { mode: 0o600 })
  renameSync(tmp, path)
  return { path, count: list.length }
}

// 비밀번호와 토큰이 프로세스 목록에 보이지 않도록 저장은 표준 입력으로 넘긴다.
const keychain = {
  get() {
    try { return JSON.parse(Buffer.from(execFileSync('/usr/bin/security', ['find-generic-password', '-s', SERVICE, '-a', 'backup', '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(), 'base64').toString()) } catch { return null }
  },
  set(v) {
    const text = Buffer.from(JSON.stringify(v)).toString('base64')
    execFileSync('/usr/bin/security', ['-i'], { input: `add-generic-password -U -s ${SERVICE} -a backup -w ${text}\n`, stdio: ['pipe', 'ignore', 'ignore'] })
    if (this.get()?.refresh !== v.refresh) throw new Error('키체인에 저장하지 못했습니다.')
  },
}

const run = promisify(execFile)
const osa = async (script, ...args) => (await run('/usr/bin/osascript', ['-e', script, ...args])).stdout.replace(/\n$/, '')
const PROMPT = `on run a
  tell me to activate
  if item 3 of a is "hide" then
    return text returned of (display dialog (item 1 of a) default answer "" with title "시간장부 백업" buttons {"나중에", "확인"} default button "확인" cancel button "나중에" with hidden answer)
  end if
  return text returned of (display dialog (item 1 of a) default answer (item 2 of a) with title "시간장부 백업" buttons {"나중에", "확인"} default button "확인" cancel button "나중에")
end run`
async function ask(why, known) {
  try {
    const email = (await osa(PROMPT, `${why}이 맥에서 매달 자동으로 백업하려면 시간장부에 로그인해 주세요.\n\n이메일`, known, 'show')).trim()
    const password = await osa(PROMPT, '시간장부 비밀번호\n\n비밀번호는 저장하지 않고 로그인에만 씁니다.', '', 'hide')
    return { email, password }
  } catch { return null }
}
const notify = (text) => osa('on run a\ndisplay notification (item 1 of a) with title "시간장부 백업"\nend run', text).catch(() => {})

async function main() {
  const [url, key] = process.env.TIME_PLANNER_API?.split(' ') ?? []
  if (!url || !key) throw new Error('scripts/backup-install.mjs로 설치한 뒤 실행해 주세요.')
  const dir = process.env.TIME_PLANNER_BACKUP_DIR ?? join(homedir(), '시간장부 백업')
  const force = process.argv.includes('--now'), now = new Date()
  const log = (s) => console.log(`${now.toLocaleString('ko-KR')} ${s}`)
  for (let left = 5; ; left--) {
    try {
      const done = await backup({ url, key, dir, vault: keychain, ask, force, now })
      if (done) { log(`${done.count}건 저장: ${done.path}`); await notify(`기록 ${done.count}건을 백업했습니다.`) }
      return
    } catch (e) {
      // 잠에서 막 깨면 인터넷이 늦게 붙는다. 그래도 안 되면 다음 날 다시 한다.
      if (!(e instanceof AuthError) && left > 1) { log(`다시 시도: ${e.message}`); await wait(30_000); continue }
      log(`실패: ${e.message}`)
      if (!(e instanceof AuthError) && now.getDate() >= 5) await notify('이번 달 백업을 아직 못 했습니다. 내일 다시 시도합니다.')
      process.exitCode = 1
      return
    }
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
