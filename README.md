# 시간장부

하루를 기록하고 내 시간의 가치를 금액으로 보는 개인용 플래너. 아이폰과 맥에서 같은 기록을 쓴다.

- 화면: GitHub Pages에 올린 정적 웹앱(PWA). 오프라인에서도 열리고 기록된다.
- 기록: 각 기기의 IndexedDB에 먼저 저장하고, 로그인하면 Supabase와 동기화한다.
- 이 레포에는 코드만 있다. 기록과 비밀번호는 들어 있지 않다.

## Supabase 연결

1. 새 프로젝트를 만들고 SQL Editor에서 `supabase/schema.sql`을 실행한다.
2. Authentication에서 사용자를 직접 추가하고(Auto Confirm), 새 가입은 막는다.
3. Project URL과 publishable 키(`sb_publishable_…`)를 `src/config.ts`에 넣고 다시 배포한다. secret 키는 넣지 않는다.

## 맥 자동 백업

`node scripts/backup-install.mjs`로 설치하고, 뜨는 창에서 한 번 로그인한다. 매일 오전 10시와 맥에 로그인할 때 확인해서 그달 백업이 없으면 `~/시간장부 백업`에 저장한다. 맥이 꺼져 있었으면 다음에 켰을 때 한다.

- 되살리기: 앱의 나의 계정 > 백업 > 가져오기에서 파일을 고른다.
- 이번 달 것을 다시 받기: 이번 달 파일을 다른 곳으로 옮긴 뒤 `launchctl kickstart gui/$(id -u)/io.github.seoyewon.time-planner.backup`
- 끄기: `node scripts/backup-install.mjs --remove` (저장한 파일은 남는다)
- 비밀번호는 저장하지 않는다. 갱신 토큰만 키체인에 둔다.

## 명령

```sh
npm install
npm run dev              # 개발 서버
npm test                 # 계산, 동기화, 접근 권한
node test/ui.mjs && node test/ui-more.mjs   # 화면 조작 (npx playwright install webkit 필요)
npm run deploy           # gh-pages 브랜치로 배포
```
