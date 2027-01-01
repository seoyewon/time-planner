import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Cloud } from './cloud'
import type { Store } from './store'
import { hm, parseHm, periodLabel, shift, today, type Period } from './time'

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
      <header><h2 tabIndex={-1} autoFocus>{title}</h2><button className="icon" aria-label="닫기" onClick={close}>✕</button></header>
      <div className="body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </dialog>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="field" role="group" aria-label={label}><span className="label">{label}</span>{children}</div>
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, n]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{n}</button>)}</div>
}

export function Chips({ options, value, onChange, single }: { options: string[]; value: string[]; onChange: (v: string[]) => void; single?: boolean }) {
  return <div className="chips">{options.map((o) => {
    const on = value.includes(o)
    return <button key={o} type="button" className="chip" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : single ? [o] : [...value, o])}>{o}</button>
  })}</div>
}

export function Stars({ value, onChange }: { value?: number; onChange: (v?: number) => void }) {
  return <div className="stars">{[1, 2, 3, 4, 5].map((n) => (
    <button key={n} type="button" aria-label={`별 ${n}개`} aria-pressed={value === n} className={value && n <= value ? 'on' : ''} onClick={() => onChange(value === n ? undefined : n)}>★</button>
  ))}</div>
}
export const starText = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)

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

export function DateNav({ period, date, onChange }: { period: Period; date: string; onChange: (d: string) => void }) {
  return (
    <div className="datenav">
      <button className="icon" aria-label="이전" onClick={() => onChange(shift(period, date, -1))}>‹</button>
      <label className="datepick"><strong>{periodLabel(period, date)}</strong>
        <input type="date" aria-label="날짜 선택" value={date} onChange={(e) => e.target.value && onChange(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* 지원하지 않는 브라우저 */ } }} /></label>
      <button className="icon" aria-label="다음" onClick={() => onChange(shift(period, date, 1))}>›</button>
      <button className="chip" disabled={date === today()} onClick={() => onChange(today())}>오늘</button>
    </div>
  )
}

export function Adder({ placeholder, onAdd }: { placeholder: string; onAdd: (s: string) => void }) {
  const [v, set] = useState('')
  const go = () => { if (v.trim()) { onAdd(v.trim()); set('') } }
  return <div className="adder"><input value={v} placeholder={placeholder} aria-label={placeholder} onChange={(e) => set(e.target.value)}
    onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); go() } }} /><button type="button" className="chip" disabled={!v.trim()} onClick={go}>추가</button></div>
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
