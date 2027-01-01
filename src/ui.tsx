import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, CircleChevronLeft, Plus, Star, X } from 'lucide-react'
import type { Cloud } from './cloud'
import type { Store } from './store'
import { addDays, hm, parseHm, range, shift, toDate, today, WEEK, weekday, type Period } from './time'

export const Ctx = createContext<{ store: Store; cloud: Cloud }>(null!)
export function useStore() {
  const c = useContext(Ctx)
  useSyncExternalStore(c.store.subscribe, c.store.getVersion)
  return c
}

export function Sheet({ title, onClose, children, footer, touched }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; touched?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close() }, [])
  const close = () => { if (!touched || confirm('입력한 내용을 저장하지 않고 닫을까요?')) onClose() }
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); close() }}>
      <header><h2 tabIndex={-1} autoFocus>{title}</h2><button className="icon" aria-label="닫기" onClick={close}><X size={22} aria-hidden /></button></header>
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
  useEffect(() => { const t = ref.current!; t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px` }, [value])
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

function Pick({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  return <input type="date" aria-label="날짜 선택" value={date} onChange={(e) => e.target.value && onChange(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* 지원하지 않는 브라우저 */ } }} />
}
/** 화면 맨 위: 왼쪽에 큰 날짜, 오른쪽에 ‹ 오늘 › */
export function DateHead({ period, date, onChange }: { period: Period; date: string; onChange: (d: string) => void }) {
  const d = toDate(date), [a, b] = range(period, date).map(toDate), md = (x: Date) => `${x.getMonth() + 1}.${x.getDate()}`
  const now = range(period, today())[0] === range(period, date)[0]
  return (
    <header className="head">
      <label className="datepick"><strong>{period === 'day' ? md(d) : period === 'week' ? `${md(a)} – ${md(b)}` : period === 'month' ? `${d.getFullYear()}.${d.getMonth() + 1}` : d.getFullYear()}</strong>{period === 'day' && <small>({WEEK[weekday(date)]})</small>}<Pick date={date} onChange={onChange} /></label>
      <div className="step"><button aria-label="이전" onClick={() => onChange(shift(period, date, -1))}><ChevronLeft size={18} aria-hidden /></button><button disabled={now} onClick={() => onChange(today())}>오늘</button><button aria-label="다음" onClick={() => onChange(shift(period, date, 1))}><ChevronRight size={18} aria-hidden /></button></div>
    </header>
  )
}
/** 조회 창: 둥근 ‹ ›와 날짜 상자 */
export function DateBox({ period, date, onChange }: { period: Period; date: string; onChange: (d: string) => void }) {
  const f = (s: string) => { const d = toDate(s); return `${d.getFullYear()}. ${String(d.getMonth() + 1).padStart(2, '0')}. ${String(d.getDate()).padStart(2, '0')}(${WEEK[weekday(s)]})` }
  const [a] = range(period, date), d = toDate(date)
  return (
    <div className="datebox">
      <div><button type="button" className="round" aria-label="이전 기간" onClick={() => onChange(shift(period, date, -1))}><ChevronLeft size={18} aria-hidden /></button>
        <label className="datepick">{period === 'day' ? f(date) : period === 'week' ? `${f(a)} – ${f(addDays(a, 6)).slice(6)}` : period === 'month' ? `${d.getFullYear()}. ${d.getMonth() + 1}월` : `${d.getFullYear()}년`}<Pick date={date} onChange={onChange} /></label>
        <button type="button" className="round" aria-label="다음 기간" onClick={() => onChange(shift(period, date, 1))}><ChevronRight size={18} aria-hidden /></button></div>
      <button type="button" className="chip soft" aria-pressed={date === today()} onClick={() => onChange(today())}>오늘</button>
    </div>
  )
}

/** 화면 아래 막대. 맨 왼쪽은 늘 홈으로 돌아가는 버튼이다. */
export const Bar = ({ children }: { children?: ReactNode }) => <nav className="bar" aria-label="메뉴"><div><button aria-label="홈으로" onClick={() => { location.hash = '' }}><CircleChevronLeft size={27} strokeWidth={1.6} aria-hidden /></button>{children}</div></nav>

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
