import { BUILTIN, DEFAULT_SETTINGS, FORMS, REASONS, type FormDef } from './catalog'
import type { Store } from './store'
import { addDays, days, today, weekday } from './time'
import type { Check, Cls, Entry, Event, Item, Log, Metric, Settings, Task, Todo } from './types'

export const settings = (s: Store): Settings => ({ ...DEFAULT_SETTINGS, ...s.get<Settings>('settings') })

const taskCache = new WeakMap<Store, { v: number; map: Map<string, Task> }>()
export function taskMap(s: Store) {
  const c = taskCache.get(s)
  if (c?.v === s.version) return c.map
  const map = new Map<string, Task>(BUILTIN.map((t) => [t.id, t]))
  for (const t of s.list<Task>('task')) map.set(t.id, { ...map.get(t.id), ...t })
  taskCache.set(s, { v: s.version, map })
  return map
}
export const GONE: Task = { id: '', name: '삭제된 과제', icon: '▫️', cls: 'none', cat: 'none', mantras: [] }
export const taskOf = (s: Store, id: string) => taskMap(s).get(id) ?? GONE
export const tasks = (s: Store) => [...taskMap(s).values()].filter((t) => !t.hidden)

export const formOf = (t: Task): FormDef => FORMS[t.form ?? 'time'] ?? FORMS.time
/** 낮잠은 30분을 넘기면 비생산적으로 본다 */
export const clsOf = (t: Task, minutes: number): Cls => (t.id === 'nap' && minutes > 30 ? 'unprod' : t.cls)

/** 별점에 따라 고를 이유 목록. 목록이 없으면 null. */
export function reasonsFor(t: Task, rating?: number): { label: string; options: string[] } | null {
  if (!rating) return null
  const f = formOf(t), good = rating >= 4
  if (f.rating === 'taste' || f.rating === 'book' || !f.rating) return null
  let opts = good ? f.good : f.bad
  if (!opts && f.rating === 'time') {
    if (t.cls === 'unprod') opts = good ? REASONS.unprodGood : REASONS.unprodBad
    else if (t.cat === 'wage' || t.kpi) opts = good ? REASONS.focusGood : REASONS.focusBad
  }
  if (!opts) return null
  const label = f.rating === 'sleep' ? (good ? '잘 잔 이유' : '아쉬웠던 이유')
    : t.cls === 'unprod' ? (good ? '좋았던 점' : '별로였던 이유')
      : f.rating === 'content' ? '좋았던 이유' : good ? '몰입 요소' : '아쉬웠던 이유'
  return { label, options: opts }
}

const MULT = [1, 0.5, 0.75, 1, 1.5, 2]
export const multOf = (t: Task, rating?: number) => {
  const r = formOf(t).rating
  return t.cls === 'prod' && (r === 'time' || r === 'content') ? MULT[rating ?? 0] : 1
}
export function moneyOf(t: Task, e: Pick<Entry, 'start' | 'end' | 'rating' | 'wage'>) {
  const min = e.end - e.start, cls = clsOf(t, min)
  if (cls === 'none') return 0
  const base = (min / 60) * (e.wage || 0)
  return Math.round(cls === 'prod' ? base * multOf(t, e.rating) : -base)
}
export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`
export const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + won(Math.abs(n))

/** 카드 제목. 세부 항목이 있으면 과제명 대신 보여 준다. */
export function titleOf(t: Task, e: Entry) {
  if (t.id === 'r-move' && e.done?.length) return `${e.done.map((d) => `‘${d.title}’`).join(', ')} 하면서 이동하기`
  if ((t.form === 'hygiene' || t.form === 'groom') && e.chips?.length) return e.chips.join(', ')
  return t.name
}

const cache = new WeakMap<Store, { v: number; byDate: Map<string, Entry[]>; byTask: Map<string, Entry[]>; checks: Map<string, Check[]>; logs: Map<string, Log[]>; items: Map<string, Item[]>; todos: Map<string, Todo[]> }>()
const group = <T,>(xs: T[], key: (x: T) => string) => {
  const m = new Map<string, T[]>()
  for (const x of xs) { const k = key(x); const a = m.get(k); if (a) a.push(x); else m.set(k, [x]) }
  return m
}
export function index(s: Store) {
  const c = cache.get(s)
  if (c?.v === s.version) return c
  const entries = [...s.list<Entry>('entry')].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.end - b.end)
  const sort = <T extends { order: number }>(xs: T[]) => [...xs].sort((a, b) => a.order - b.order)
  const out = {
    v: s.version, byDate: group(entries, (e) => e.date), byTask: group(entries, (e) => e.taskId),
    checks: group(s.list<Check>('check'), (x) => x.taskId + x.date), logs: group(s.list<Log>('log'), (x) => x.taskId),
    items: group(sort(s.list<Item>('item')), (x) => x.taskId), todos: group(sort(s.list<Todo>('todo')), (x) => x.taskId),
  }
  cache.set(s, out)
  return out
}
export const entriesOn = (s: Store, date: string) => index(s).byDate.get(date) ?? []
export const entriesIn = (s: Store, a: string, b: string) => days(a, b).flatMap((d) => entriesOn(s, d))
export const todosOf = (s: Store, taskId: string) => (index(s).todos.get(taskId) ?? []).filter((t) => !t.wish)
export const itemsOf = (s: Store, taskId: string) => index(s).items.get(taskId) ?? []
export const checksOn = (s: Store, taskId: string, date: string) => index(s).checks.get(taskId + date) ?? []
export const checkId = (itemId: string, date: string) => `check:${itemId}:${date}`

export function gaps(list: Pick<Entry, 'start' | 'end'>[], until: number) {
  const out: [number, number][] = []
  let at = 0
  for (const e of [...list].sort((a, b) => a.start - b.start)) {
    if (e.start > at) out.push([at, Math.min(e.start, until)])
    at = Math.max(at, e.end)
  }
  if (at < until) out.push([at, until])
  return out.filter(([a, b]) => b > a)
}
/** 종료가 시작보다 이르면 자정을 넘긴 것으로 보고 두 날로 나눈다 */
export function split(date: string, start: number, end: number): { date: string; start: number; end: number }[] {
  if (end > start) return [{ date, start, end }]
  const first = { date, start, end: 1440 }
  return end === 0 ? [first] : [first, { date: addDays(date, 1), start: 0, end }]
}
export const overlaps = (list: Pick<Entry, 'id' | 'start' | 'end'>[], start: number, end: number, skip?: string) =>
  list.some((e) => e.id !== skip && e.start < end && start < e.end)

const inRange = (t: Task, d: string) => (!t.kpi?.from || d >= t.kpi.from) && (!t.kpi?.to || d <= t.kpi.to)
export const isMinutes = (t: Task) => t.kpi?.unit === '분'
/** 그날 한 양: 단위가 분이면 기록된 시간, 아니면 수행값 */
export function amountOn(s: Store, t: Task, date: string) {
  const es = (index(s).byTask.get(t.id) ?? []).filter((e) => e.date === date)
  const logs = (index(s).logs.get(t.id) ?? []).filter((l) => l.date === date).reduce((a, l) => a + l.value, 0)
  return logs + es.reduce((a, e) => a + (isMinutes(t) ? e.end - e.start : e.value ?? 0), 0)
}
export function dayDone(s: Store, t: Task, date: string) {
  if (t.kpi?.target) return amountOn(s, t, date) >= t.kpi.target
  if ((index(s).byTask.get(t.id) ?? []).some((e) => e.date === date)) return true
  if (amountOn(s, t, date) > 0) return true
  if (t.list === 'todo' && todosOf(s, t.id).some((x) => x.done === date)) return true
  const items = itemsOf(s, t.id)
  const done = new Set(checksOn(s, t.id, date).map((c) => c.itemId))
  return items.length > 0 && items.every((i) => done.has(i.id))
}
const scheduled = (t: Task, d: string) => inRange(t, d) && (t.kpi?.days ?? []).includes(weekday(d))
/** 그날의 '오늘의 행동': 진행중인 목표 행동. 매일 하는 것을 앞에, 목록형을 뒤에 둔다 */
export function actionsOn(s: Store, date: string) {
  return tasks(s).filter((t) => t.kpi && !t.state && inRange(t, date) && (t.kpi.type === 'daily' ? t.kpi.days.includes(weekday(date)) : t.id !== 'checkup' || todosOf(s, t.id).some((x) => !x.done || x.done === date)))
    .sort((a, b) => Number(a.kpi!.type !== 'daily') - Number(b.kpi!.type !== 'daily'))
}
/** 그날에 걸리는 할 일·일정 */
export function happens(e: Event, d: string) {
  if (d < e.from) return false
  if (!e.repeat) return d <= (e.to || e.from)
  if (e.to && d > e.to) return false
  return e.repeat === 'day' || (e.repeat === 'week' ? weekday(d) === weekday(e.from) : e.repeat === 'month' ? d.slice(8) === e.from.slice(8) : d.slice(5) === e.from.slice(5))
}
export const METRICS: Metric[] = [{ id: 'metric:weight', name: '몸무게 목표', unit: 'kg', target: 0, order: 0 }, { id: 'metric:sleep', name: '수면 시간', unit: '시간', target: 7, order: 1 }]
export function metrics(s: Store) {
  const mine = s.list<Metric>('metric')
  return [...METRICS.filter((m) => !s.recs.has(m.id)), ...mine].filter((m) => !m.hidden).sort((a, b) => a.order - b.order)
}
/** 지금 값. 수면 시간은 최근 7일 기록의 하루 평균이다 */
export function metricNow(s: Store, m: Metric): number | null {
  if (m.id === 'metric:sleep') {
    const es = (index(s).byTask.get('sleep') ?? []).filter((e) => e.date > addDays(today(), -7)), n = new Set(es.map((e) => e.date)).size
    return n ? Math.round(es.reduce((a, e) => a + e.end - e.start, 0) / n / 6) / 10 : null
  }
  return [...(index(s).logs.get(m.id) ?? [])].sort((a, b) => b.date.localeCompare(a.date))[0]?.value ?? null
}
export function streak(s: Store, t: Task, now = today()) {
  let n = 0
  for (let d = now, i = 0; i < 3660; i++, d = addDays(d, -1)) {
    if (t.kpi?.from && d < t.kpi.from) break
    if (!scheduled(t, d)) continue
    if (dayDone(s, t, d)) n++
    else if (d !== now) break
  }
  return n
}
export function weekOf(s: Store, t: Task, monday: string, now = today()) {
  return days(monday, addDays(monday, 6)).map((d) => ({
    date: d, on: scheduled(t, d), done: d <= now && dayDone(s, t, d), today: d === now, future: d > now,
  }))
}

export interface Progress { now: number; total: number; unit: string; pct: number | null; note: string }
export function progress(s: Store, t: Task, date = today()): Progress {
  const k = t.kpi!
  const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : null)
  const es = (index(s).byTask.get(t.id) ?? []).filter((e) => inRange(t, e.date))
  const logs = (index(s).logs.get(t.id) ?? []).filter((l) => inRange(t, l.date)).reduce((a, l) => a + l.value, 0)
  if (k.type === 'time') {
    const min = es.reduce((a, e) => a + e.end - e.start, 0), h = Math.round(min / 6) / 10
    return { now: h, total: k.target, unit: '시간', pct: pct(min, k.target * 60), note: `${h} / ${k.target}시간` }
  }
  if (k.type === 'count') {
    const n = logs + es.reduce((a, e) => a + (e.value ?? 0), 0)
    return { now: n, total: k.target, unit: k.unit, pct: pct(n, k.target), note: `${n.toLocaleString()} / ${k.target.toLocaleString()} ${k.unit}` }
  }
  if (k.type === 'task') {
    const all = todosOf(s, t.id), done = all.filter((x) => x.done)
    if (t.id === 'chores') {
      const from = addDays(date, -weekday(date)), wk = done.filter((x) => x.done! >= from && x.done! <= addDays(from, 6)).length, left = all.length - done.length
      return { now: wk, total: wk + left, unit: '개', pct: pct(wk, wk + left), note: `이번 주 ${wk}개 처리, 남은 ${left}개` }
    }
    const p = pct(done.length, all.length)
    return { now: p ?? 0, total: 100, unit: '%', pct: p, note: `${done.length} / ${all.length}개` }
  }
  const n = amountOn(s, t, date), st = streak(s, t, date)
  return { now: n, total: k.target, unit: k.unit, pct: null, note: [k.target ? `오늘 ${n} / ${k.target}${k.unit}` : '', `연속 ${st}일 성공`].filter(Boolean).join(', ') }
}

/** 최근 30일 1회 평균 소요시간(분) */
export function average(s: Store, taskId: string) {
  const from = addDays(today(), -30)
  const es = (index(s).byTask.get(taskId) ?? []).filter((e) => e.date >= from)
  return es.length ? Math.round(es.reduce((a, e) => a + e.end - e.start, 0) / es.length) : 0
}

export function totals(s: Store, es: Entry[]) {
  let plus = 0, minus = 0, prod = 0, unprod = 0, none = 0
  for (const e of es) {
    const t = taskOf(s, e.taskId), m = moneyOf(t, e), min = e.end - e.start, c = clsOf(t, min)
    if (m > 0) plus += m; else minus += m
    if (c === 'prod') prod += min; else if (c === 'unprod') unprod += min; else none += min
  }
  return { plus, minus, net: plus + minus, prod, unprod, none }
}
export function tally<T>(xs: T[], key: (x: T) => string | string[] | undefined, weight: (x: T) => number) {
  const m = new Map<string, number>()
  for (const x of xs) {
    const k = key(x), ks = Array.isArray(k) ? k : k ? [k] : []
    for (const one of ks) m.set(one, (m.get(one) ?? 0) + weight(x) / ks.length)
  }
  return [...m].map(([name, v]) => ({ name, v })).sort((a, b) => b.v - a.v)
}
export const booksOf = (e: Entry) => [...(e.done ?? []).map((d) => d.title), ...(e.name ? [e.name] : [])]

export function searchText(t: Task, e: Entry) {
  return [t.name, e.name, e.memo, e.fact, e.interp, e.truth, e.emotion, ...(e.chips ?? []), ...(e.triggers ?? []), ...(e.reasons ?? []), ...(e.done ?? []).map((d) => d.title), ...(e.answers ?? []).map((a) => a.a)].filter(Boolean).join(' ').toLowerCase()
}
export function csv(s: Store, es: Entry[]) {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  const rows = es.map((e) => {
    const t = taskOf(s, e.taskId)
    return [e.date, hm(e.start), hm(e.end), e.end - e.start, t.name, e.name, e.rating, (e.chips ?? []).join(', '), (e.reasons ?? []).join(', '), (e.done ?? []).map((d) => d.title).join(', '), e.value, [e.emotion, e.fact, e.interp, e.truth, ...(e.answers ?? []).map((a) => `${a.q} ${a.a}`), e.memo].filter(Boolean).join(' / '), moneyOf(t, e)].map(q).join(',')
  })
  return '﻿' + ['날짜,시작,종료,분,과제,내용,별점,종류,이유,완료한 일,수행값,메모,금액', ...rows].join('\r\n')
}
