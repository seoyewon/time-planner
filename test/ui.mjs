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
  await page.locator('nav').waitFor()
  return { ctx, page }
}
const { ctx, page } = await open(devices['iPhone 14'])
const shot = (n, full = false) => page.screenshot({ path: `shots/${n}.png`, fullPage: full })
const tab = (n) => page.locator('nav button', { hasText: n }).click()
const sheet = page.locator('dialog')
const noOverflow = async (n) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog .body')].every((d) => d.scrollWidth <= d.clientWidth)), true, `${n}: 가로 넘침`)
const step = (s) => console.log('✓', s)

try {
  await tab('설정')
  await page.getByLabel('월 근로소득', { exact: true }).last().fill('3200000')
  await page.getByLabel('월 노동시간', { exact: true }).last().fill('160')
  await page.getByRole('button', { name: '20,000원으로 저장' }).click()
  await page.locator('.big', { hasText: '20,000원' }).waitFor()
  await shot('settings', true); await noOverflow('설정'); step('시급 계산')

  await tab('기록')
  await page.getByLabel('이전').click()
  const add = async (task, s, e, more) => {
    await page.getByLabel('시간 기록하기').click()
    await page.getByLabel('과제 검색').fill(task)
    await sheet.locator('.taskrow').first().click()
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

  await tab('계획')
  await page.locator('.planday .grid').last().click({ position: { x: 4, y: 32 * 9 + 10 } })
  await sheet.locator('.taskrow').first().click()
  assert.equal(await page.getByLabel('시작 시각').inputValue(), '09:00')
  await shot('planform'); await noOverflow('계획폼')
  await sheet.locator('footer .main').click()
  await page.locator('.blk').first().waitFor()
  await shot('plan', true); await noOverflow('계획')
  for (const v of ['주', '월', '년']) { await page.locator('.seg button', { hasText: new RegExp(`^${v}$`) }).click(); await shot(`plan-${v}`); await noOverflow(v) }
  step('계획')

  await tab('목표')
  await page.getByRole('button', { name: '목표 추가' }).click()
  await sheet.getByLabel('목표 이름').last().fill('부업 시작하기')
  await sheet.getByLabel('목표 금액').last().fill('1000000')
  await sheet.locator('footer .main').click()
  await page.getByRole('button', { name: '이 목표에 행동 추가' }).click()
  await sheet.getByLabel('과제 이름').fill('포트폴리오 만들기')
  await shot('actionform'); await noOverflow('행동폼')
  await sheet.locator('footer .main').click()
  await page.locator('.card', { hasText: '포트폴리오' }).waitFor()
  await shot('goal', true); await noOverflow('목표')
  await page.locator('.seg button', { hasText: '행복' }).click()
  await shot('goal-happy', true); step('목표')

  await tab('리포트'); await shot('report', true); await noOverflow('리포트')
  await tab('기록'); await page.reload(); await page.locator('nav').waitFor()
  await page.getByLabel('이전').click()
  assert.equal(await page.locator('.entry').count(), 2); step('새로고침 후 기록 유지')
  await page.evaluate(() => navigator.serviceWorker?.ready)
  await ctx.setOffline(true).catch(() => {})
  await page.waitForTimeout(500)
  await page.reload().then(() => page.locator('nav').waitFor()).then(() => step('오프라인에서 열림'), (e) => console.log('! 오프라인 확인 실패', e.message.split('\n')[0]))
  await ctx.setOffline(false)

  const mac = await open({ viewport: { width: 1440, height: 900 } })
  for (const n of ['기록', '계획', '설정']) { await mac.page.locator('nav button', { hasText: n }).click(); await mac.page.screenshot({ path: `shots/mac-${n}.png` }) }
  console.log('콘솔 오류:', errors)
} catch (e) { await shot('fail'); console.log('실패', e.message, errors); process.exitCode = 1 }
await browser.close(); await server.close()
