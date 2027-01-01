import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from './config'
import type { Store } from './store'
import { syncOnce, type Remote } from './sync'

export const configured = !!(SUPABASE_URL && SUPABASE_KEY)
const sb = configured ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { detectSessionInUrl: false } }) : null

const remote: Remote = {
  async push(rows) {
    const { error } = await sb!.from('records').upsert(rows, { onConflict: 'user_id,id' })
    if (error) throw error
  },
  async pull(since, offset, limit) {
    const { data, error } = await sb!.from('records').select('id,kind,data,updated_at,deleted,synced_at')
      .gte('synced_at', since).order('synced_at').order('id').range(offset, offset + limit - 1)
    if (error) throw error
    return data
  },
}

const OFFLINE = /fetch|network|load failed/i
export type SyncState = 'off' | 'idle' | 'busy' | 'offline' | 'login' | 'error'

export class Cloud {
  state: SyncState = configured ? 'idle' : 'off'
  owner = ''
  email = ''
  lastSync = 0
  message = ''
  private running = false
  private again = false
  private timer?: ReturnType<typeof setTimeout>

  constructor(private store: Store) {}
  private set(state: SyncState, message = '') { this.state = state; this.message = message; this.store.emit() }

  async start() {
    this.owner = (await this.store.db.getMeta('owner')) ?? ''
    this.email = (await this.store.db.getMeta('email')) ?? ''
    this.lastSync = (await this.store.db.getMeta('lastSync')) ?? 0
    if (!sb) return
    this.store.onLocal = () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), 1200) }
    document.addEventListener('visibilitychange', () => this.sync())
    addEventListener('online', () => this.sync())
    addEventListener('focus', () => this.sync())
    setInterval(() => { if (document.visibilityState === 'visible') this.sync() }, 60_000)
    this.sync()
  }

  async login(email: string, password: string) {
    const { data, error } = await sb!.auth.signInWithPassword({ email, password })
    if (error) throw new Error(/invalid/i.test(error.message) ? '이메일 또는 비밀번호가 맞지 않습니다.' : OFFLINE.test(error.message) ? '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.' : `로그인하지 못했습니다. (${error.message})`)
    if (this.owner && this.owner !== data.user.id) {
      await sb!.auth.signOut({ scope: 'local' })
      throw new Error('이 기기에는 다른 계정의 기록이 있습니다. 먼저 로그아웃해 주세요.')
    }
    this.owner = data.user.id
    this.email = data.user.email ?? email
    await this.store.db.setMeta('owner', this.owner)
    await this.store.db.setMeta('email', this.email)
    await this.sync()
  }

  async logout() {
    await sb!.auth.signOut({ scope: 'local' })
    await this.store.clear()
    location.reload()
  }

  async sync() {
    if (!sb || !this.owner) return
    if (this.running) { this.again = true; return }
    this.running = true
    try {
      if (!navigator.onLine) return this.set('offline')
      this.set('busy')
      const { data } = await sb.auth.getSession()
      if (!data.session) return this.set(navigator.onLine ? 'login' : 'offline')
      if (data.session.user.id !== this.owner) return this.set('login')
      await syncOnce(this.store, remote)
      this.lastSync = Date.now()
      await this.store.db.setMeta('lastSync', this.lastSync)
      this.set('idle')
    } catch (e: any) {
      this.set(OFFLINE.test(e?.message ?? '') ? 'offline' : 'error', e?.message ?? String(e))
    } finally {
      this.running = false
      if (this.again) { this.again = false; this.sync() }
    }
  }
}
