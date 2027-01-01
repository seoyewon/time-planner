// 화면 테스트용 가짜 서버. 로그인, 조회, 저장 요청만 흉내 낸다.
import http from 'node:http'
export function fakeSupabase(port) {
  const rows = new Map(); let clock = Date.now()
  const user = { id: '00000000-0000-4000-8000-000000000001', email: 'me@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x')
    const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE' }); res.end(body === undefined ? '' : JSON.stringify(body)) }
    if (req.method === 'OPTIONS') return send(200)
    let text = ''; for await (const c of req) text += c
    if (url.pathname === '/auth/v1/token') {
      if (JSON.parse(text).password !== 'correct') return send(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' })
      const exp = Math.floor(Date.now() / 1000) + 3600
      return send(200, { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user })
    }
    if (url.pathname !== '/rest/v1/records') return send(req.method === 'POST' ? 200 : 404, {})
    if (!/^Bearer .+\..+\./.test(req.headers.authorization ?? '')) return send(401, { message: 'no session' })
    if (req.method === 'POST') {
      for (const r of JSON.parse(text)) { const old = rows.get(r.id); if (!old || old.updated_at <= r.updated_at) rows.set(r.id, { ...r, synced_at: new Date((clock = Math.max(clock + 1, Date.now()))).toISOString() }) }
      return send(201)
    }
    const since = url.searchParams.get('synced_at').slice(4), off = +url.searchParams.get('offset'), lim = +url.searchParams.get('limit')
    send(200, [...rows.values()].filter((r) => r.synced_at >= since).sort((a, b) => a.synced_at.localeCompare(b.synced_at)).slice(off, off + lim))
  })
  return new Promise((ok) => server.listen(port, () => ok({ rows, close: () => server.close() })))
}
