const pad = (n: number) => String(n).padStart(2, '0')
export const WEEK = ['월', '화', '수', '목', '금', '토', '일']

export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => ymd(new Date())
export const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
export const toDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (s: string, n: number) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d) }
export const weekday = (s: string) => (toDate(s).getDay() + 6) % 7
export const weekStart = (s: string) => addDays(s, -weekday(s))

export const hm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
/** "1357", "13:57", "9" 등을 분으로. 하루의 끝은 24:00(1440). 잘못된 값은 null. */
export function parseHm(s: string): number | null {
  const t = s.trim()
  let h: number, m: number
  const c = t.match(/^(\d{1,2}):(\d{1,2})$/)
  if (c) { h = +c[1]; m = +c[2] }
  else if (/^\d{1,2}$/.test(t)) { h = +t; m = 0 }
  else if (/^\d{3,4}$/.test(t)) { h = +t.slice(0, -2); m = +t.slice(-2) }
  else return null
  if (m > 59 || h > 24 || (h === 24 && m > 0)) return null
  return h * 60 + m
}
export function dur(min: number) {
  const h = Math.floor(min / 60), m = Math.round(min % 60)
  return h && m ? `${h}시간 ${m}분` : h ? `${h}시간` : `${m}분`
}
export const dateLabel = (s: string) => { const d = toDate(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[weekday(s)]})` }

/** 2027. 01. 01(금) */
export const fullDate = (s: string, week = true) => `${s.replace(/-/g, '. ')}${week ? `(${WEEK[weekday(s)]})` : ''}`
export const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER']

export type Period = 'day' | 'week' | 'month' | 'year'
export function range(p: Period, date: string): [string, string] {
  if (p === 'day') return [date, date]
  if (p === 'week') { const a = weekStart(date); return [a, addDays(a, 6)] }
  const d = toDate(date)
  if (p === 'month') return [ymd(new Date(d.getFullYear(), d.getMonth(), 1)), ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0))]
  return [`${d.getFullYear()}-01-01`, `${d.getFullYear()}-12-31`]
}
export function shift(p: Period, date: string, n: number) {
  if (p === 'day') return addDays(date, n)
  if (p === 'week') return addDays(date, 7 * n)
  const d = toDate(date)
  return p === 'month' ? ymd(new Date(d.getFullYear(), d.getMonth() + n, 1)) : ymd(new Date(d.getFullYear() + n, 0, 1))
}
export function periodLabel(p: Period, date: string) {
  const d = toDate(date)
  if (p === 'day') return dateLabel(date)
  if (p === 'month') return `${d.getFullYear()}년 ${d.getMonth() + 1}월`
  if (p === 'year') return `${d.getFullYear()}년`
  const [a, b] = range('week', date).map(toDate)
  return `${a.getMonth() + 1}.${a.getDate()} – ${b.getMonth() + 1}.${b.getDate()}`
}
export function days(a: string, b: string) {
  const out: string[] = []
  for (let d = a; d <= b; d = addDays(d, 1)) out.push(d)
  return out
}
