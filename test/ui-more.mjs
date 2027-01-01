// 모든 과제 양식, 자정 넘김, 검색, 템플릿, 백업, 두 기기 동기화 확인. 사용법: node test/ui-more.mjs
import assert from 'node:assert/strict'
import { build, preview } from 'vite'
import { devices, webkit } from 'playwright'
import { fakeSupabase } from './fake-supabase.mjs'

process.env.VITE_SUPABASE_URL = 'http://localhost:4291'; process.env.VITE_SUPABASE_KEY = 'sb_publishable_test'
const back = await fakeSupabase(4291)
await build({ logLevel: 'error', build: { outDir: '/tmp/time-planner-test', emptyOutDir: true } })
const server = await preview({ build: { outDir: '/tmp/time-planner-test' }, preview: { port: 4189, strictPort: true }, logLevel: 'error' })
const browser = await webkit.launch(), errors = [], step = (s) => console.log('✓', s)
const open = async (opt) => {
  const ctx = await browser.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block', ...opt }), page = await ctx.newPage()
  page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.accept())
  await page.goto('http://localhost:4189/')
  return { ctx, page, tab: async (n) => {
    await page.locator('.home, .dash, [aria-label="홈으로"], [aria-label="닫기"]').first().waitFor()
    if (await page.locator('dialog').count()) await page.getByLabel('닫기').last().click()
    if (await page.locator('.dash').count()) { if (n === '나의 계정') await page.locator('.topbar a', { hasText: n }).click(); return }
    if (!(await page.locator('.home').count())) await page.getByLabel('홈으로').click()
    await page.locator('.home a', { hasText: n }).click()
    await (n === '나의 계정' ? page.locator('dialog') : page.getByLabel('홈으로')).first().waitFor()
  }, sheet: page.locator('dialog').last(), shot: (n, fullPage) => page.screenshot({ path: `shots/${n}.png`, fullPage }) }
}
const pick = async (sheet, name) => { if (!(await sheet.getByLabel('과제 검색').count())) await sheet.locator('.select').click(); await sheet.getByLabel('과제 검색').fill(name); await sheet.locator('.options .taskrow').filter({ hasText: name }).first().click() }
const login = async ({ page }, pw = 'correct') => { await page.locator('input[type=email]').fill('me@example.com'); await page.locator('input[type=password]').fill(pw); await page.getByRole('button', { name: '로그인' }).click() }
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('dialog .body')].some((d) => d.scrollWidth > d.clientWidth))
const A = await open(devices['iPhone SE (3rd gen)'] ?? devices['iPhone SE'])
const { page, tab, sheet, shot } = A
try {
  await shot('login')
  await login(A, 'wrong'); await page.getByText('이메일 또는 비밀번호가 맞지 않습니다.').waitFor()
  await login(A); await page.locator('.home').waitFor(); step('틀린 비밀번호 거부, 로그인')
  await tab('나의 계정'); await page.getByRole('button', { name: '직접 입력하기' }).click(); await page.locator('input[aria-label="시급"]').fill('12000'); await page.getByRole('button', { name: '저장하기' }).click()

  await tab('시간기록'); await page.getByLabel('이전').click()
  await page.getByLabel('시간 기록하기').click()
  await sheet.locator('.select').click()
  const names = await sheet.locator('.options .taskrow').evaluateAll((xs) => xs.map((x) => x.childNodes[1].textContent))
  await page.getByLabel('닫기').click()
  let at = 0
  for (const name of names) {
    await page.getByLabel('시간 기록하기').click()
    await pick(sheet, name)
    const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0')
    await page.getByLabel('시작 시각').fill(hm(at)); await page.getByLabel('종료 시각').fill(hm(at + 20)); at += 20
    if (await sheet.locator('.stars').count()) await sheet.getByLabel('별 2개').click()
    for (const f of await sheet.locator('.field').all()) {
      if (await f.locator('.when, .select, .quickcards').count() || /listfield/.test(await f.getAttribute('class'))) continue
      if (await f.locator('.faces').count()) { await f.locator('.faces button').first().click(); continue }
      if (await f.locator('.seg button').count()) { await f.locator('.seg button').first().click(); await f.locator('.chip').first().click() }
      else if (await f.locator('.chip').count() && !(await f.locator('textarea').count())) { await f.locator('.chip').first().click(); if (await f.locator('.chip').count() > 1 && !/감정/.test(await f.locator('.label').innerText())) await f.locator('.chip').nth(1).click() }
      else if (await f.locator('input:not([type=checkbox])').count()) await f.locator('input').first().fill('시험 이름')
    }
    assert.equal(await wide(page), false, `${name}: 가로 넘침`)
    await shot(`form-${name}`)
    await sheet.locator('footer .main').click()
    await page.locator('dialog').waitFor({ state: 'detached', timeout: 2500 }).catch(async () => { throw new Error(`${name}: ${await page.locator('.error').allInnerTexts()}`) })
  }
  assert.equal(await page.locator('.entry').count(), names.length); step(`과제 ${names.length}종 양식 저장`)
  await shot('log-all', true)

  await page.getByLabel('시간 기록하기').click(); await pick(sheet, '게임')
  await page.getByLabel('시작 시각').fill('2330'); await page.getByLabel('종료 시각').fill('0100')
  assert.match(await sheet.locator('.hint').first().innerText(), /1시간 30분.*이틀/)
  assert.match(await sheet.locator('.gain').innerText(), /−18,000원/)
  await sheet.getByLabel('메모', { exact: true }).last().fill('밤샘메모'); await sheet.locator('footer .main').click()
  await page.getByLabel('다음').click(); assert.equal(await page.locator('.entry').count(), 1); assert.match(await page.locator('.net').innerText(), /−12,000원/); step('자정 넘김 분할과 금액')

  await page.getByLabel('타임라인 조회').click(); await sheet.getByRole('button', { name: '연간' }).click()
  await page.getByLabel('검색어', { exact: true }).last().fill('밤샘메모'); await shot('query'); await sheet.getByRole('button', { name: '조회', exact: true }).click()
  await page.getByText(/^1건|^2건/).waitFor(); await shot('search')
  await page.locator('.entry').first().click(); await page.getByLabel('닫기').click(); await page.getByText('‘밤샘메모’').waitFor(); await page.getByRole('button', { name: '조회 끝내기' }).click(); step('타임라인 조회')

  await tab('행복')
  await page.getByLabel('독서하기 펼치기').click(); await page.locator('.detail .dashed').click(); await page.locator('.detail .adder input').fill('첫 책'); await page.locator('.detail .adder input').press('Enter')
  await page.getByLabel('첫 책 완료').waitFor(); await shot('detail-read', true)
  await tab('시간기록'); await page.getByLabel('시간 기록하기').click(); await pick(sheet, '독서하기')
  await page.getByLabel('시작 시각').fill('0100'); await page.getByLabel('종료 시각').fill('0200'); await sheet.getByText('첫 책').click()
  for (const f of await sheet.locator('.field', { hasText: '(필수)' }).all()) if (await f.locator('input').count()) await f.locator('input').fill('첫 책'); else if (await f.locator('.chip').count()) await f.locator('.chip').first().click()
  await sheet.locator('footer .main').click(); await page.locator('dialog').waitFor({ state: 'detached', timeout: 2500 }).catch(async () => { throw new Error(`${await page.locator('.error').allInnerTexts()}`) })
  await tab('행복'); await page.locator('.card', { hasText: '독서하기' }).getByText('100').waitFor(); step('책 완료가 목표에 반영')
  await tab('시간기록'); await page.locator('.entry', { hasText: '01:00' }).filter({ hasText: '첫 책' }).click(); await sheet.getByRole('button', { name: '삭제' }).click(); await page.locator('dialog').waitFor({ state: 'detached' })
  await tab('행복'); await page.locator('.card', { hasText: '독서하기' }).getByText('0%').waitFor(); step('기록을 지우면 완료도 되돌림')

  await tab('플래너'); await page.locator('nav .word', { hasText: 'Day' }).click(); await page.locator('.planday .grid').last().click({ position: { x: 2, y: 300 } }); await pick(sheet, '게임'); await sheet.locator('footer .main').click()
  await page.getByRole('button', { name: '템플릿 저장' }).click(); await sheet.locator('input').fill('평일'); await sheet.locator('footer .main').click()
  await page.getByLabel('다음').click(); await page.getByRole('button', { name: '템플릿 적용' }).click(); await sheet.locator('.taskrow').click(); await page.locator('.planrow:not(.add)').waitFor()
  await page.getByLabel('이전').click(); await page.getByRole('button', { name: '어제 기록 보기' }).click(); await shot('plan-prev', true); assert.equal(await wide(page), false); step('템플릿, 전날 기록')
  await tab('진행상황'); assert.equal(await wide(page), false); await tab('시간기록'); await page.locator('.tabs button', { hasText: '레포트' }).click(); await page.getByLabel('레포트 조회').click(); await sheet.getByRole('button', { name: '월간' }).click(); await sheet.getByRole('button', { name: '조회', exact: true }).click(); await page.locator('.report .box').first().waitFor(); await shot('report-all', true); assert.equal(await wide(page), false)
  await tab('시간기록'); await page.getByLabel('과제 설정').click(); await shot('tasks'); await sheet.locator('.taskrow').nth(30).click(); await shot('taskform'); await page.getByLabel('닫기').click(); await sheet.getByRole('button', { name: '과제 추가하기' }).click(); await shot('tasknew'); await page.getByLabel('닫기').click(); await page.getByLabel('닫기').click(); await tab('나의 계정')
  const dl = page.waitForEvent('download', { timeout: 3000 }).catch(() => null); await page.getByRole('button', { name: '내보내기' }).click(); console.log((await dl) ? '✓ 백업 파일' : '  (이 환경은 공유 시트로 내보냄)')

  await page.getByText('동기화됨').waitFor(); await page.waitForTimeout(1800); await page.getByText('동기화됨').waitFor()
  const B = await open({ viewport: { width: 1440, height: 900 } })
  await login(B); await B.page.locator('.dash').waitFor(); await B.tab('시간기록'); await B.page.locator('.entry').first().waitFor()
  await B.page.locator('.pane.log').getByLabel('이전').click(); assert.equal(await B.page.locator('.entry').count(), names.length + 1); await B.shot('mac-log'); step(`맥에 기록 ${names.length + 1}건 도착`)
  await B.page.locator('.entry').last().click(); await B.page.getByLabel('메모', { exact: true }).last().fill('맥에서 고침'); await B.shot('mac-form'); await B.sheet.locator('footer .main').click(); await B.page.waitForTimeout(2200)
  await tab('시간기록'); await page.locator('.tabs button', { hasText: '타임라인' }).click(); await page.getByLabel('이전').click(); await page.evaluate(() => dispatchEvent(new Event('focus'))); await page.getByText('맥에서 고침').waitFor(); step('맥에서 고친 메모가 아이폰에 반영')
  await A.ctx.setOffline(true); await page.locator('.entry').last().click(); await sheet.getByRole('button', { name: '삭제' }).click(); await page.waitForTimeout(1800)
  await A.ctx.setOffline(false); await page.evaluate(() => dispatchEvent(new Event('online'))); await page.waitForTimeout(1000)
  await B.page.evaluate(() => dispatchEvent(new Event('focus'))); await B.page.getByText('맥에서 고침').waitFor({ state: 'detached' }); step('오프라인 삭제가 연결 뒤 맥에 반영')
  await B.tab('나의 계정'); await B.page.getByRole('button', { name: '로그아웃' }).click(); await B.page.locator('.gate').waitFor(); assert.ok([...back.rows.values()].filter((r) => !r.deleted).length > 30); step('로그아웃해도 서버 기록은 남음')
  console.log('오류:', errors)
  if (errors.length) process.exitCode = 1
} catch (e) { await shot('fail'); console.log('실패', e.message, errors); process.exitCode = 1 }
await browser.close(); await server.close(); back.close()
