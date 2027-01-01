// 실제 화면 조작 확인. 사용법: npm run build && node test/ui.mjs
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { devices, webkit } from 'playwright'

const server = await preview({ preview: { port: 4188, strictPort: true }, logLevel: 'error' })
const url = process.env.APP_URL ?? 'http://localhost:4188/'
const browser = await webkit.launch()
const errors = []
const open = async (opt) => {
  const ctx = await browser.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul', ...opt })
  const page = await ctx.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('dialog', (d) => d.accept())
  await page.goto(url)
  await page.locator('.home').waitFor()
  return { ctx, page }
}
const { ctx, page } = await open(devices['iPhone 14'])
const shot = (n, full = false) => page.screenshot({ path: `shots/${n}.png`, fullPage: full })
/** 홈으로 돌아가 메뉴를 누른다 */
const go = async (page, n) => { if (!(await page.locator('.home').count())) await page.getByLabel('홈으로').click(); await page.locator('.home a', { hasText: n }).click(); await page.locator('nav.bar').waitFor() }
const tab = (n) => go(page, n)
const view = (n) => page.locator('nav .word', { hasText: n }).click()
const pick = async (sheet, name) => { await sheet.getByLabel('과제 검색').fill(name); await sheet.locator('.options .taskrow').filter({ hasText: name }).first().click() }
const sheet = page.locator('dialog')
const noOverflow = async (n) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog .body')].every((d) => d.scrollWidth <= d.clientWidth)), true, `${n}: 가로 넘침`)
const step = (s) => console.log('✓', s)

try {
  await shot('home'); await noOverflow('홈')
  await tab('나의 계정')
  await page.getByLabel('월 근로소득', { exact: true }).last().fill('3200000')
  await page.getByLabel('월 노동시간', { exact: true }).last().fill('160')
  await page.getByRole('button', { name: '계산하기', exact: true }).click()
  await page.locator('.mywage', { hasText: '20,000원' }).waitFor()
  await shot('settings', true); await noOverflow('설정'); step('시급 계산')

  await tab('시간기록')
  await page.getByLabel('이전').click()
  const add = async (task, s, e, more) => {
    await page.getByLabel('시간 기록하기').click()
    await pick(sheet, task)
    await page.getByLabel('시작 시각').fill(s)
    await page.getByLabel('종료 시각').fill(e)
    await more?.()
    await noOverflow(task)
    await sheet.locator('footer .main').click()
    await sheet.waitFor({ state: 'detached' })
  }
  await add('수면', '0000', '0700', async () => { await sheet.getByLabel('별 5개').click(); await sheet.locator('.field', { hasText: /\(필수\)/ }).last().locator('.chip').first().click(); await shot('sleep') })
  await add('근무', '0900', '1200', async () => { await sheet.getByLabel('별 4개').click().catch(() => {}); await shot('work') })
  step('수면, 근무 기록')
  await page.locator('.gap').first().click()
  await shot('picker')
  await page.getByLabel('닫기').click()
  await shot('log', true); await noOverflow('기록')

  await tab('플래너')
  await page.locator('.planday .grid').last().click({ position: { x: 2, y: await page.locator('.planday .grid').last().evaluate((g) => (g.clientHeight / 24) * 9.5) } })
  await pick(sheet, '근무')
  assert.equal(await page.getByLabel('시작 시각').inputValue(), '09:00')
  await shot('planform'); await noOverflow('계획폼')
  await sheet.locator('footer .main').click()
  await page.locator('.blk').first().waitFor()
  await shot('plan', true); await noOverflow('계획')
  for (const v of ['Month', 'Week', 'Year']) { await view(v); await shot(`plan-${v}`); await noOverflow(v) }
  step('계획')

  await tab('시급상승')
  await page.getByRole('button', { name: '+ 목표 추가' }).click()
  await sheet.getByLabel('목표 이름').last().fill('부업 시작하기')
  await sheet.getByRole('checkbox').check()
  await sheet.getByLabel('목표 금액').last().fill('1000000')
  await shot('goalform'); await sheet.locator('footer .main').click()
  await page.getByRole('button', { name: '이 목표에 행동 추가' }).click()
  await sheet.getByLabel('과제 이름').fill('포트폴리오 만들기')
  await shot('actionform'); await noOverflow('행동폼')
  await sheet.locator('footer .main').click()
  await page.locator('.card', { hasText: '포트폴리오' }).waitFor()
  await page.getByRole('button', { name: '+ 금액' }).click(); await sheet.getByLabel('수입 금액').last().fill('250000'); await sheet.locator('footer .main').click()
  await page.locator('.goal .num-big', { hasText: '250,000' }).waitFor()
  await shot('goal', true); await noOverflow('시급상승')
  await tab('건강'); await shot('health', true); await noOverflow('건강')
  await tab('행복'); await shot('happy', true); await noOverflow('행복'); step('시급상승, 건강, 행복')

  await tab('진행상황'); await shot('report', true); await noOverflow('리포트')
  await tab('시간기록'); await page.reload(); await page.locator('nav.bar').waitFor()
  await page.getByLabel('이전').click()
  assert.equal(await page.locator('.entry').count(), 2); step('새로고침 후 기록 유지')
  await page.evaluate(() => navigator.serviceWorker?.ready)
  await ctx.setOffline(true).catch(() => {})
  await page.waitForTimeout(500)
  await page.reload().then(() => page.locator('nav.bar').waitFor()).then(() => step('오프라인에서 열림'), (e) => console.log('! 오프라인 확인 실패', e.message.split('\n')[0]))
  await ctx.setOffline(false)

  const mac = await open({ viewport: { width: 1440, height: 900 } })
  await mac.page.screenshot({ path: 'shots/mac-home.png' })
  for (const n of ['시간기록', '플래너', '진행상황', '건강']) { await go(mac.page, n); await mac.page.screenshot({ path: `shots/mac-${n}.png` }) }
  console.log('콘솔 오류:', errors)
} catch (e) { await shot('fail'); console.log('실패', e.message, errors); process.exitCode = 1 }
await browser.close(); await server.close()
