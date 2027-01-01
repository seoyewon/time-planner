// 자동 백업을 이 맥에 설치한다. 매일 오전 10시와 로그인할 때 확인하고, 그달 백업이 없을 때만 저장한다.
// 끄기: node scripts/backup-install.mjs --remove (이미 저장한 백업 파일은 남는다)
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, userInfo } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const LABEL = 'io.github.seoyewon.time-planner.backup'
const here = dirname(fileURLToPath(import.meta.url))
const app = join(homedir(), 'Library/Application Support/time-planner-backup')
const plist = join(homedir(), `Library/LaunchAgents/${LABEL}.plist`)
const domain = `gui/${userInfo().uid}`

try { execFileSync('launchctl', ['bootout', `${domain}/${LABEL}`], { stdio: 'ignore' }) } catch { /* 설치된 적 없음 */ }
if (process.argv.includes('--remove')) {
  rmSync(plist, { force: true }); rmSync(app, { recursive: true, force: true })
  try { execFileSync('security', ['delete-generic-password', '-s', 'time-planner-backup', '-a', 'backup'], { stdio: 'ignore' }) } catch { /* 로그인한 적 없음 */ }
  console.log('자동 백업을 껐습니다.')
} else {
  const config = readFileSync(join(here, '../src/config.ts'), 'utf8')
  const api = ['SUPABASE_URL', 'SUPABASE_KEY'].map((n) => config.match(new RegExp(`${n}: string = .*'([^'\\n]+)'`))?.[1]).join(' ')
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co sb_publishable_\S+$/.test(api)) throw new Error('src/config.ts에서 서버 주소와 키를 읽지 못했습니다.')
  mkdirSync(app, { recursive: true }); mkdirSync(dirname(plist), { recursive: true })
  copyFileSync(join(here, 'backup.mjs'), join(app, 'backup.mjs'))
  // 노드를 업데이트해 경로가 바뀌어도 찾을 수 있게 실행할 때마다 고른다.
  writeFileSync(join(app, 'run.sh'), `#!/bin/zsh
for n in ~/.nvm/versions/node/*/bin/node(NOn) ~/node/bin/node /opt/homebrew/bin/node /usr/local/bin/node; do
  [[ -x $n ]] && exec $n "\${0:A:h}/backup.mjs" "$@"
done
osascript -e 'display notification "Node를 찾지 못해 백업하지 못했습니다." with title "시간장부 백업"'
exit 1
`, { mode: 0o755 })
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const log = esc(join(app, 'backup.log'))
  writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>/bin/zsh</string><string>${esc(join(app, 'run.sh'))}</string></array>
  <key>EnvironmentVariables</key><dict><key>TIME_PLANNER_API</key><string>${esc(api)}</string></dict>
  <key>RunAtLoad</key><true/>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>10</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>${log}</string>
  <key>StandardErrorPath</key><string>${log}</string>
</dict></plist>
`)
  execFileSync('launchctl', ['bootstrap', domain, plist], { stdio: 'inherit' })
  console.log('자동 백업을 설치했습니다.')
}
