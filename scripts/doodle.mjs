// 선 아이콘을 손으로 그린 듯 살짝 흔들린 경로로 바꿔 src/doodles.ts에 적는다. 사용법: node scripts/doodle.mjs
import { writeFileSync } from 'node:fs'
import * as L from 'lucide-react'
import { webkit } from 'playwright'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const USE = {
  '🎯': 'Target', '🌙': 'Moon', '💼': 'Briefcase', '🛒': 'ShoppingCart', '📝': 'NotebookPen', '⏱️': 'Timer', '🛁': 'Bath', '😴': 'Bed', '🥗': 'Salad', '🍳': 'CookingPot', '💊': 'Pill', '🩺': 'Stethoscope',
  '💬': 'MessageCircle', '🚶': 'Footprints', '🎧': 'Headphones', '✏️': 'Pencil', '🪞': 'Feather', '🔁': 'Repeat2', '🤝': 'Handshake', '💇': 'Scissors', '😊': 'Smile', '📦': 'Package', '📖': 'BookOpen',
  '☀️': 'Sun', '🚌': 'Bus', '🧹': 'BrushCleaning', '🎒': 'Backpack', '🏠': 'House', '👕': 'Shirt', '🛏️': 'BedDouble', '🎮': 'Gamepad2', '🍻': 'Beer', '🚇': 'TrainFront', '🍕': 'Pizza', '🛵': 'Microwave', '🛍️': 'ShoppingBag',
  '🗯️': 'MessageSquareWarning', '📱': 'Smartphone', '😣': 'Frown', '🔍': 'Search', '💭': 'Cloud', '▫️': 'Square',
  '🎹': 'Piano', '🎵': 'Music', '🎨': 'Palette', '📷': 'Camera', '🎬': 'Clapperboard', '💻': 'Laptop', '🎓': 'GraduationCap', '📈': 'TrendingUp', '💰': 'Wallet', '💪': 'Dumbbell', '🧍': 'PersonStanding', '🏊': 'Waves', '⛰️': 'Mountain',
  '🌱': 'Sprout', '❤️': 'Heart', '👶': 'Baby', '🐶': 'Dog', '☕': 'Coffee', '📞': 'Phone', '🚗': 'Car', '✈️': 'Plane', '🔧': 'Wrench',
  '🎂': 'Cake', '🎁': 'Gift', '🎉': 'PartyPopper', '🌧️': 'CloudRain', '❄️': 'Snowflake', '☂️': 'Umbrella', '🌸': 'Flower2', '🍀': 'Clover', '🍎': 'Apple', '🍺': 'Wine', '🍽️': 'Utensils', '⭐': 'Star', '👑': 'Crown', '🏆': 'Trophy', '🔥': 'Flame', '🎈': 'Gem', '🎫': 'Ticket', '🏥': 'Hospital', '🧳': 'Luggage', '⛺': 'Tent', '🐱': 'Cat', '🐰': 'Rabbit', '🐦': 'Bird', '🐟': 'Fish', '⚡': 'Zap', '⏰': 'AlarmClock', '📌': 'Pin', '✅': 'CircleCheck', '💳': 'CreditCard',
}
/** 48칸 바탕에 직접 그린 그림. 머리는 동그란 얼굴에 새싹 하나. */
const head = (x, y, r = 8) => `<circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x} ${y - r}q-1-4-5-4q0 4 5 4q1-5 5-5q0 5-5 5"/><path d="M${x - 3} ${y - 1}v1.2M${x + 3} ${y - 1}v1.2"/><path d="M${x - 2.6} ${y + 2.8}q2.6 2.6 5.2 0"/>`
const OWN = {
  wage: `${head(24, 16)}<path d="M18 23q-3 8-2 14h16q1-6-2-14M17 27l-8-9M31 27l8-9M20 37v7h-3M28 37v7h3"/><circle cx="6.500" cy="12" r="3.500"/><circle cx="41.500" cy="12" r="3.500"/><path d="M6.500 10.800v2.400M41.500 10.800v2.400M4 24l-2 1M44 24l2 1"/>`,
  health: `${head(18, 15)}<path d="M14 22q-2 7 1 13l9-1q2-6-1-12M23 24q7-2 11-12M14 25q-7 2-5 9l4 1M16 35l-4 9M24 34l8 4 1 6h4M12 44h-4"/><path d="M39 10l3-3M41 15h4"/>`,
  happy: `${head(24, 15)}<path d="M18 22q-3 5-2 12M30 22q3 5 2 12M17 26q-7 4-9 10l6 1M31 26q7 4 9 10l-6 1"/><path d="M14 37q-8 4-3 7q6 2 13-2q7 4 13 2q5-3-3-7q-10-4-20 0z"/>`,
  log: '<circle cx="24" cy="25" r="18"/><path d="M24 25V7M24 25l14 11M24 25L9 33"/><path d="M14 18v1.500M19 18v1.500M14 22q2.500 2.500 5 0"/><path d="M29 15h6M29 20h9M20 35h6"/>',
  plan: '<path d="M7 10h34v32H7zM7 18h34M15 6v8M33 6v8"/><path d="M13 24h5M22 24h5M31 24h5M13 31h5M31 31h5M13 37h5M22 37h5"/><path d="M21 31l3 3 5-7"/>',
  report: '<path d="M8 42V8M8 42h34"/><path d="M14 42V30h6v12M25 42V22h6v20M36 42V13h5v29"/><path d="M13 21l9-7 7 3 10-11M34 6h5v5"/>',
  logo: '<path d="M7 11h34v31H7z"/><path d="M14 7v7M20.500 7v7M27.500 7v7M34 7v7"/><circle cx="24" cy="28" r="9.500"/><path d="M24 22v6l4.500 3"/>',
  face: '<path d="M24 5Q42 5 43 24Q42 43 24 43Q6 43 5 24Q6 5 24 5z"/><path d="M17 20v3M31 20v3M17 30q7 7 14 0"/><path d="M24 5q-2 5 1 8M17 7q-1 4 1 6M31 7q-1 4 1 6"/>',
}
const svgs = { ...Object.fromEntries(Object.entries(USE).map(([k, n]) => { if (!L[n]) throw new Error(n); return [k, renderToStaticMarkup(createElement(L[n]))] })), ...Object.fromEntries(Object.entries(OWN).map(([k, d]) => [k, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${d}</svg>`])) }

const browser = await webkit.launch(), page = await browser.newPage()
const out = await page.evaluate((svgs) => {
  const res = {}
  Object.entries(svgs).forEach(([key, svg], n) => {
    document.body.innerHTML = svg
    const box = document.querySelector('svg').viewBox.baseVal.width, u = box / 24, lines = []
    document.querySelectorAll('path,circle,rect,line,polyline,polygon,ellipse').forEach((el, i) => {
      const len = el.getTotalLength(), step = .85 * u
      let run = []
      const flush = () => { if (run.length) lines.push(run); run = [] }
      let prev = null
      for (let s = 0, at = 0; ; s++) {
        const p = el.getPointAtLength(Math.min(at, len))
        if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) > step * 1.35) flush()
        const a = (n * 7 + i * 3) % 13, w = (box === 48 ? .13 : .17) * u
        run.push([p.x + w * (Math.sin(p.y / u * .9 + a) + .5 * Math.sin(at / u * 1.7 + a)), p.y + w * (Math.cos(p.x / u * .8 + a * 2) + .5 * Math.cos(at / u * 1.3 + a))])
        prev = p
        if (at >= len) break
        at += step
      }
      flush()
    })
    const f = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.')
    res[key] = [box, lines.map((r) => {
      if (r.length < 3) { const [a] = r, b = r[r.length - 1]; return `M${f(a[0])} ${f(a[1])}L${f(b[0] + .01)} ${f(b[1])}` }
      let d = `M${f(r[0][0])} ${f(r[0][1])}`
      for (let i = 1; i < r.length - 1; i++) d += `Q${f(r[i][0])} ${f(r[i][1])} ${f((r[i][0] + r[i + 1][0]) / 2)} ${f((r[i][1] + r[i + 1][1]) / 2)}`
      return d + `L${f(r.at(-1)[0])} ${f(r.at(-1)[1])}`
    }).join('')]
  })
  return res
}, svgs)
writeFileSync('src/doodles.ts', `// scripts/doodle.mjs가 만든 파일. 직접 고치지 않는다. 선 아이콘 원본: lucide(ISC)\nexport const DOODLES: Record<string, [box: number, d: string]> = ${JSON.stringify(out, null, 1)}\n`)
await page.setContent(`<body style="margin:12px;background:#fafafa;display:flex;flex-wrap:wrap;gap:14px;width:1100px">${Object.entries(out).map(([, [b, d]]) => `<svg width="${b === 48 ? 88 : 44}" viewBox="0 0 ${b} ${b}" fill="none" stroke="#111" stroke-width="${b === 48 ? 1.5 : 1.25}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`).join('')}`)
await page.screenshot({ path: 'shots/doodles.png', fullPage: true })
await browser.close()
