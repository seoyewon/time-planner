import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, CircleChevronLeft, Plus, Star, X } from 'lucide-react'
import type { Cloud } from './cloud'
import type { Store } from './store'
import { addDays, fullDate, hm, parseHm, range, shift, toDate, today, type Period } from './time'

export const Ctx = createContext<{ store: Store; cloud: Cloud }>(null!)
export function useStore() {
  const c = useContext(Ctx)
  useSyncExternalStore(c.store.subscribe, c.store.getVersion)
  return c
}

const WIDE = matchMedia('(min-width: 1000px)')
/** 맥처럼 넓은 화면인지. 넓으면 여러 칸을 나란히 놓는다 */
export const useWide = () => useSyncExternalStore((f) => { WIDE.addEventListener('change', f); return () => WIDE.removeEventListener('change', f) }, () => WIDE.matches)
/** 이 기기에만 남기는 화면 설정 */
export function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => { try { return JSON.parse(localStorage.getItem(key)!) ?? init } catch { return init } })
  return [v, (n) => { set(n); try { localStorage.setItem(key, JSON.stringify(n)) } catch { /* 저장 못 해도 화면은 바뀐다 */ } }]
}

export function Sheet({ title, en, onClose, children, footer, touched }: { title: string; en?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; touched?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close() }, [])
  const close = () => { if (!touched || confirm('입력한 내용을 저장하지 않고 닫을까요?')) onClose() }
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); close() }}>
      <header>{en && <small>{en}</small>}<h2 tabIndex={-1} autoFocus>{title}</h2><button className="icon" aria-label="닫기" onClick={close}><X size={22} aria-hidden /></button></header>
      <div className="body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </dialog>
  )
}

/** 가로줄로 나뉘는 모달 구획 */
export function Field({ label, right, children }: { label: string; right?: ReactNode; children?: ReactNode }) {
  return <div className="field" role="group" aria-label={label}><div className="lab"><span className="label">{label}</span>{right}</div>{children}</div>
}

/** 하나만 고르는 알약 */
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div className="chips seg" role="group" aria-label={label}>{options.map(([v, n]) => <button key={v} type="button" className="chip" aria-pressed={v === value} onClick={() => onChange(v)}>{n}</button>)}</div>
}

export function Chips({ options, value, onChange, single }: { options: string[]; value: string[]; onChange: (v: string[]) => void; single?: boolean }) {
  return <div className="chips">{options.map((o) => {
    const on = value.includes(o)
    return <button key={o} type="button" className="chip" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : single ? [o] : [...value, o])}>{o}</button>
  })}</div>
}

export function Stars({ value, onChange }: { value?: number; onChange: (v?: number) => void }) {
  return <div className="stars">{[1, 2, 3, 4, 5].map((n) => (
    <button key={n} type="button" aria-label={`별 ${n}개`} aria-pressed={value === n} className={value && n <= value ? 'on' : ''} onClick={() => onChange(value === n ? undefined : n)}><Star size={32} fill="currentColor" strokeWidth={0} aria-hidden /></button>
  ))}</div>
}
export const StarRow = ({ n }: { n: number }) => <span className="rate" role="img" aria-label={`별점 ${n}점`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : ''}>★</i>)}</span>

/** 한 줄로 시작해 내용만큼 늘어나는 입력칸 */
export function Area({ label, value, hint, onChange, rows = 1 }: { label: string; value: string; hint?: string; onChange: (v: string) => void; rows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const fit = () => { const t = ref.current; if (t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px` } }
    fit()
    // 창이 열리기 전에는 높이가 0으로 잡히므로 한 번 더 맞춘다
    const id = requestAnimationFrame(fit)
    return () => cancelAnimationFrame(id)
  }, [value])
  return <textarea ref={ref} rows={rows} aria-label={label} placeholder={hint} value={value} onChange={(e) => onChange(e.target.value)} />
}

export function TimeField({ label, value, onChange, onFocus }: { label: string; value: number | null; onChange: (v: number | null) => void; onFocus?: () => void }) {
  const [text, setText] = useState(value === null ? '' : hm(value))
  const [bad, setBad] = useState(false)
  useEffect(() => { setText(value === null ? '' : hm(value)); setBad(false) }, [value])
  const commit = (s: string) => {
    if (!s.trim()) { setBad(false); return onChange(null) }
    const v = parseHm(s)
    setBad(v === null)
    onChange(v)
    if (v !== null) setText(hm(v))
  }
  return <input className="time" aria-label={label} aria-invalid={bad} inputMode="numeric" placeholder="--:--" maxLength={5} value={text}
    onFocus={(e) => { onFocus?.(); e.target.select() }}
    onChange={(e) => { const s = e.target.value; setText(s); if (/^\d{4}$|^\d{2}:\d{2}$/.test(s)) commit(s) }}
    onBlur={(e) => commit(e.target.value)} />
}

/** 글자를 누르면 달력이 열리는 날짜 */
export function DatePick({ date, onChange, children, label = '날짜 선택', className = '' }: { date: string; onChange: (d: string) => void; children: ReactNode; label?: string; className?: string }) {
  return <label className={`datepick ${className}`}>{children}<input type="date" aria-label={label} value={date} onChange={(e) => e.target.value && onChange(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* 지원하지 않는 브라우저 */ } }} /></label>
}
/** 비울 수 있는 날짜 상자 */
export const DateInput = ({ value, label, onChange }: { value: string; label: string; onChange: (d: string) => void }) => (
  <div className="dateinput"><DatePick date={value} label={label} onChange={onChange}>{value ? fullDate(value, false) : <span className="ph">날짜 선택</span>}</DatePick>{value && <button type="button" className="clear" aria-label={`${label} 지우기`} onClick={() => onChange('')}><X size={12} aria-hidden /></button>}</div>
)
/** 조회 창: 둥근 ‹ ›와 날짜 상자 */
export function DateBox({ period, date, onChange }: { period: Period; date: string; onChange: (d: string) => void }) {
  const [a] = range(period, date), d = toDate(date)
  const old = `${Number(today().slice(0, 4)) - 1}${today().slice(4)}`
  return (
    <div className="datebox">
      <div><button type="button" className="round" aria-label="이전 기간" onClick={() => onChange(shift(period, date, -1))}><ChevronLeft size={22} strokeWidth={1.8} aria-hidden /></button>
        <DatePick date={date} onChange={onChange}>{period === 'day' ? fullDate(date) : period === 'week' ? `${fullDate(a)} – ${fullDate(addDays(a, 6)).slice(6)}` : period === 'month' ? `${d.getFullYear()}. ${String(d.getMonth() + 1).padStart(2, '0')}` : `${d.getFullYear()}년`}</DatePick>
        <button type="button" className="round" aria-label="다음 기간" onClick={() => onChange(shift(period, date, 1))}><ChevronRight size={22} strokeWidth={1.8} aria-hidden /></button></div>
      <button type="button" className="chip soft" aria-pressed={date === today()} onClick={() => onChange(today())}>오늘</button>{' '}
      <button type="button" className="chip soft" aria-pressed={date === old} onClick={() => onChange(old)}>작년의 오늘</button>
    </div>
  )
}
/** 둥근 검색칸 */
export const SearchBox = ({ label, hint, value, onChange, onEnter }: { label: string; hint: string; value: string; onChange: (s: string) => void; onEnter?: () => void }) => (
  <input type="search" className="roundin" aria-label={label} placeholder={hint} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) onEnter?.() }} />
)
/** 회색 트랙 위에서 고른 칸만 흰 카드로 뜨는 전환 단추 */
export function Tabs<T extends string>({ value, options, onChange, label, className = '' }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string; className?: string }) {
  return <div className={`tabs ${className}`} role="group" aria-label={label}>{options.map(([v, n]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{n}</button>)}</div>
}

export const goHome = () => { location.hash = '' }
/** 대시보드 패널 오른쪽 위의 작은 전체 화면 화살표 */
export const Expand = ({ to, name }: { to: string; name: string }) => <a className="expand" href={`#${to}`} aria-label={`${name} 전체 화면`}><ArrowUpRight size={13} strokeWidth={1.7} aria-hidden /></a>
/** 전체 화면의 머리: 네모 뒤로 단추, 작은 영문, 제목 */
export const PageHead = ({ en, title, children }: { en: string; title: string; children?: ReactNode }) => (
  <header className="pagehead"><button className="back" aria-label="홈으로" onClick={goHome}><ChevronLeft size={20} strokeWidth={1.8} aria-hidden /></button><div><small>{en}</small><h1>{title}</h1></div>{children}</header>
)
/** 전체 화면 아래 막대의 맨 왼쪽 단추 */
export const HomeKey = () => <button aria-label="홈으로" onClick={goHome}><CircleChevronLeft size={27} strokeWidth={1.5} aria-hidden /></button>

/** 점선 버튼을 누르면 입력칸이 열리고, 이어서 여러 개를 넣을 수 있다 */
export function AddRow({ label, onAdd }: { label: string; onAdd: (s: string) => void }) {
  const [open, setOpen] = useState(false)
  return open ? <Adder focus placeholder={label} onAdd={onAdd} /> : <button type="button" className="dashed" onClick={() => setOpen(true)}>{label}</button>
}
/** 라벨 오른쪽의 네모 + 버튼으로 여는 목록 추가 */
export function ListField({ label, name, onAdd, children }: { label: string; name: string; onAdd: (s: string) => void; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <div className="field listfield" role="group" aria-label={label}><div className="lab"><b>{label}</b><button type="button" className="sq" aria-label={name} aria-expanded={open} onClick={() => setOpen(!open)}><Plus size={18} aria-hidden /></button></div>{open && <Adder focus placeholder={name} onAdd={onAdd} />}{children}</div>
}
export function Adder({ placeholder, onAdd, focus }: { placeholder: string; onAdd: (s: string) => void; focus?: boolean }) {
  const [v, set] = useState('')
  const go = () => { if (v.trim()) { onAdd(v.trim()); set('') } }
  return <div className="adder"><input autoFocus={focus} value={v} placeholder={placeholder} aria-label={placeholder} onChange={(e) => set(e.target.value)}
    onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); go() } }} /><button type="button" className="chip" disabled={!v.trim()} onMouseDown={(e) => e.preventDefault()} onClick={go}>추가</button></div>
}
export const Meter = ({ pct }: { pct: number | null }) => <div className="meter" aria-hidden><i style={{ width: `${pct ?? 0}%` }} /></div>

export function NumberInput({ value, onChange, label, suffix }: { value: number; onChange: (n: number) => void; label: string; suffix?: string }) {
  const [t, set] = useState(value ? value.toLocaleString() : '')
  useEffect(() => { set((c) => (Number(c.replace(/,/g, '')) === value ? c : value ? value.toLocaleString() : '')) }, [value])
  return <span className="num"><input inputMode="decimal" aria-label={label} value={t} placeholder="0" onChange={(e) => {
    const s = e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
    const [a, b] = s.split('.')
    set((a ? Number(a).toLocaleString() : '') + (b !== undefined ? '.' + b : ''))
    onChange(Number(s) || 0)
  }} />{suffix && <em>{suffix}</em>}</span>
}

export function download(name: string, text: string, type: string) {
  const file = new File([text], name, { type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

export interface Slice { name: string; v: number; color: string }
/** 고리 그림. 넉넉한 조각에는 이름과 비율을 바로 적는다 */
export function Donut({ size, width, slices, label, names, children }: { size: number; width: number; slices: Slice[]; label: string; names?: boolean; children?: ReactNode }) {
  const all = slices.reduce((a, s) => a + s.v, 0), r = (size - width) / 2, c = size / 2, len = 2 * Math.PI * r
  let at = 0
  const arcs = slices.filter((s) => s.v > 0).map((s) => { const f = s.v / all, a = { ...s, f, from: at }; at += f; return a })
  const gap = arcs.length > 1 ? 2 : 0
  return (
    <div className="donut" role="img" aria-label={label} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={c} cy={c} r={r} fill="none" stroke="#e4e4e4" strokeWidth={width} />
        {arcs.map((a) => <circle key={a.name} cx={c} cy={c} r={r} fill="none" stroke={a.color} strokeWidth={width} strokeDasharray={`${Math.max(1, a.f * len - gap)} ${len}`} strokeDashoffset={-a.from * len} transform={`rotate(-90 ${c} ${c})`}><title>{`${a.name} ${Math.round(a.f * 100)}%`}</title></circle>)}
        {names && arcs.filter((a) => a.f >= .07).map((a) => { const t = (a.from + a.f / 2) * 2 * Math.PI, x = c + r * Math.sin(t), y = c - r * Math.cos(t); return <text key={a.name} x={x} y={y} textAnchor="middle">{[...a.name.split(' '), `${Math.round(a.f * 100)}%`].map((l, i, ls) => <tspan key={i} x={x} dy={i ? '1em' : `${.9 - ls.length / 2}em`}>{l}</tspan>)}</text> })}
      </svg>
      <div>{children}</div>
    </div>
  )
}
