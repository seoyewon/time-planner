import { ChevronDown, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FEEL_BAD, FEEL_GOOD, RATING_NAME, TRIGGERS } from './catalog'
import { Face, TaskIcon } from './icons'
import { actionsOn, average, checkId, checksOn, clsOf, dayDone, entriesOn, formOf, index, isMinutes, itemsOf, moneyOf, multOf, overlaps, reasonsFor, settings, signed, split, taskOf, tasks, todosOf } from './logic'
import { uid } from './store'
import { addDays, dur, fullDate, hm, nowMin, today } from './time'
import type { Entry, Plan, Task, Todo } from './types'
import { Area, Chips, DatePick, Field, ListField, NumberInput, Seg, Sheet, Stars, TimeField, useStore } from './ui'

type Group = 'all' | 'wage' | 'happy' | 'health' | 'bad' | 'etc'
const GROUPS: [Group, string][] = [['all', '전체'], ['wage', '시급 상승'], ['happy', '행복'], ['health', '건강'], ['bad', '비생산'], ['etc', '그외']]
const groupOf = (t: Task): Group => (t.cls === 'unprod' ? 'bad' : t.cls === 'none' ? 'etc' : (t.cat as Group))
export const Badges = ({ t }: { t: Task }) => <>{(t.kpi || t.builtin) && <em className="badge">{t.kpi ? 'KPI' : '기본'}</em>}</>

/** 선택 상자를 누르면 바로 아래에 과제 목록이 뜬다 */
export function TaskSelect({ t, label, onPick }: { t: Task; label: string; onPick: (t: Task) => void }) {
  const { store } = useStore()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<Group>('all')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    box.current!.scrollIntoView({ block: 'nearest' })
    const out = (e: PointerEvent) => { if (!box.current?.parentElement!.contains(e.target as Node)) setOpen(false) }
    addEventListener('pointerdown', out)
    return () => removeEventListener('pointerdown', out)
  }, [open])
  const shown = tasks(store).filter((x) => (group === 'all' || groupOf(x) === group) && x.name.toLowerCase().includes(q.trim().toLowerCase())).sort((x, y) => Number(!!y.fav) - Number(!!x.fav))
  const row = (x: Task) => <button key={x.id} type="button" className="taskrow" aria-pressed={x.id === t.id} onClick={() => { onPick(x); setOpen(false); setQ('') }}><TaskIcon icon={x.icon} size={32} />{x.name}{x.fav && <i className="star" aria-label="즐겨찾기">★</i>}<small><Badges t={x} /></small></button>
  return (
    <Field label={label}>
      <div className="selectbox">
        <button type="button" className="select" aria-expanded={open} onClick={() => setOpen(!open)}>{t.id ? <><TaskIcon icon={t.icon} size={28} />{t.name}</> : <span className="ph">과제 선택하기</span>}<ChevronDown size={18} aria-hidden /></button>
        {open && <div className="picker" ref={box}>
          <input type="search" aria-label="과제 검색" placeholder="과제 검색…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="even"><Seg label="분류" value={group} options={GROUPS} onChange={setGroup} /></div>
          <div className="options">
            {GROUPS.slice(1).map(([g, n]) => { const xs = shown.filter((x) => groupOf(x) === g); return xs.length > 0 && <div key={g}><h3>{n}</h3>{xs.map(row)}</div> })}
            {!shown.length && <p className="empty">찾는 과제가 없습니다. 톱니바퀴(과제 설정)에서 추가할 수 있습니다.</p>}
          </div>
        </div>}
      </div>
    </Field>
  )
}

/** 오늘 계획한 일과 행동을 카드로 늘어놓아 한 번에 고른다 */
function Quick({ date, onPlan, onTask }: { date: string; onPlan: (p: Plan) => void; onTask: (t: Task) => void }) {
  const { store } = useStore()
  const plans = store.list<Plan>('plan').filter((p) => p.date === date).sort((a, b) => a.start - b.start)
  const more = useMemo(() => {
    const from = addDays(today(), -14), n = new Map<string, number>()
    for (const e of store.list<Entry>('entry')) if (e.date >= from) n.set(e.taskId, (n.get(e.taskId) ?? 0) + 1)
    const often = [...n].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([id]) => taskOf(store, id)).filter((x) => x.id && !x.hidden)
    const planned = new Set(plans.map((p) => p.taskId))
    return [...new Map([...tasks(store).filter((x) => x.fav), ...actionsOn(store, date).filter((x) => !dayDone(store, x, date)), ...often].map((x) => [x.id, x])).values()].filter((x) => !planned.has(x.id))
  }, [store.version, date])
  return (
    <Field label={date === today() ? '오늘 계획 (퀵)' : '이 날 계획 (퀵)'}>
      <div className="quickcards">
        {plans.map((p) => { const t = taskOf(store, p.taskId); return <button key={p.id} type="button" className="planned" aria-label={`계획 ${hm(p.start)} ${t.name}`} onClick={() => onPlan(p)}><TaskIcon icon={t.icon} size={36} /><span>{t.name}</span><small>{hm(p.start)}</small></button> })}
        {more.slice(0, Math.max(0, 14 - plans.length)).map((t) => <button key={t.id} type="button" aria-label={`빠른 선택 ${t.name}`} onClick={() => onTask(t)}><TaskIcon icon={t.icon} size={36} /><span>{t.name}</span></button>)}
      </div>
    </Field>
  )
}

/** 날짜, 시작–종료, 빠른 버튼 */
export function When({ date, start, end, others, hint, onDate, onTime }: {
  date: string; start: number | null; end: number | null; others: { start: number; end: number }[]; hint?: string
  onDate: (d: string) => void; onTime: (s: number | null, e: number | null) => void
}) {
  const [focus, setFocus] = useState<'start' | 'end'>('end')
  return (
    <div className="field">
      <div className="when">
        <DatePick date={date} label="날짜" onChange={onDate}>{fullDate(date, false)}</DatePick>
        <div><TimeField label="시작 시각" value={start} onFocus={() => setFocus('start')} onChange={(v) => onTime(v, end)} /><span>—</span><TimeField label="종료 시각" value={end} onFocus={() => setFocus('end')} onChange={(v) => onTime(start, v)} /></div>
        {hint && <p className="hint">{hint}</p>}
      </div>
      <QuickTime date={date} start={start} end={end} focus={focus} others={others} set={onTime} />
    </div>
  )
}

export function Memo({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (s: string) => void }) {
  const { store } = useStore()
  return <Field label={label} right={<div className="emos">{settings(store).emojis.slice(0, 6).map((m, i) => <button key={i} type="button" className="sq" aria-label={`${m} 넣기`} onClick={() => onChange(value + m)}>{m}</button>)}</div>}><Area rows={2} label="메모" hint={hint} value={value} onChange={onChange} /></Field>
}

function QuickTime({ date, start, end, focus, others, set }: {
  date: string; start: number | null; end: number | null; focus: 'start' | 'end'
  others: { start: number; end: number }[]; set: (s: number | null, e: number | null) => void
}) {
  const put = (v: number) => (focus === 'start' ? set(v, end) : set(start, v))
  const move = (n: number) => put(Math.min(1440, Math.max(0, ((focus === 'start' ? start : end) ?? start ?? 0) + n)))
  const before = others.filter((e) => end === null || e.end <= end).reduce((a, e) => Math.max(a, e.end), 0)
  const fill = () => {
    const from = start ?? before
    const at = others.filter((e) => e.start <= from && e.end > from).reduce((a, e) => Math.max(a, e.end), from)
    const next = others.filter((e) => e.start >= at).reduce((a, e) => Math.min(a, e.start), date === today() && nowMin() > at ? nowMin() : 1440)
    const prev = others.filter((e) => e.end <= at).reduce((a, e) => Math.max(a, e.end), 0)
    set(prev, next)
  }
  return (
    <div className="quick">
      <div>{[-5, -10, -15, -30, 5, 10, 15, 30].map((n) => <button key={n} type="button" onClick={() => move(n)}>{n > 0 ? '+' : '−'}{Math.abs(n)}</button>)}</div>
      <div><button type="button" onClick={() => put(nowMin())}>지금</button><button type="button" onClick={() => set(others.reduce((a, e) => Math.max(a, e.end), 0), end)}>마지막</button><button type="button" onClick={fill}>갭채우기</button><button type="button" onClick={() => set(start, 1440)}>하루끝</button></div>
    </div>
  )
}

export type Draft = Partial<Entry> & { date: string }

export function EntryForm({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { store } = useStore()
  const cfg = settings(store)
  const [e, setE] = useState<Draft>(draft)
  const [start, setStart] = useState<number | null>(draft.start ?? null)
  const [end, setEnd] = useState<number | null>(draft.end ?? null)
  const [touched, touch] = useState(false)
  const [err, setErr] = useState('')
  const set = (p: Partial<Entry>) => { touch(true); setErr(''); setE((c) => ({ ...c, ...p })) }

  const t = taskOf(store, e.taskId ?? '')
  const f = formOf(t)
  const others = entriesOn(store, e.date).filter((x) => x.id !== e.id)
  const parts = start !== null && end !== null && start !== end && start < 1440 ? split(e.date, start, end) : []
  const minutes = parts.reduce((a, p) => a + p.end - p.start, 0)
  const wage = draft.id ? draft.wage ?? cfg.wage : cfg.wage
  const why = reasonsFor(t, e.rating)
  const done = e.done ?? []
  const list = t.list === 'daily' ? itemsOf(store, t.id) : t.list === 'todo' ? todosOf(store, t.id).filter((x) => !x.done || x.entryId === e.id || done.some((d) => d.id === x.id)) : []
  const clash = parts.some((p) => overlaps(entriesOn(store, p.date), p.start, p.end, e.id))
  const showValue = t.kpi && (t.kpi.type === 'count' || (t.kpi.type === 'daily' && t.kpi.target > 0)) && !isMinutes(t)
  const past = useMemo(() => (index(store).byTask.get(t.id) ?? []).filter((x) => x.id !== e.id && x.answers?.some((a) => a.a)).slice(-3).reverse(), [t.id, store.version])

  const pick = (n: Task) => {
    const ticked = n.list === 'daily' ? itemsOf(store, n.id).filter((i) => checksOn(store, n.id, e.date).some((c) => c.itemId === i.id && !c.entryId)).map(({ id, title }) => ({ id, title })) : []
    if (n.id !== t.id) set({ taskId: n.id, rating: undefined, reasons: [], chips: [], checks: [], name: '', done: ticked, answers: undefined, value: undefined, emotion: undefined, trigger: undefined, triggers: [], fact: undefined, interp: undefined, truth: undefined })
  }
  const addItem = (title: string) => {
    const id = uid(), order = Date.now()
    if (t.list === 'daily') store.put('item', { id, taskId: t.id, title, order })
    else store.put('todo', { id, taskId: t.id, title, order })
  }

  const release = (entryId: string) => {
    const undone = store.list<Todo>('todo').filter((x) => x.entryId === entryId).map((x) => ({ ...x, done: undefined, entryId: undefined }))
    if (undone.length) store.put('todo', ...undone)
    store.del(...store.list<{ id: string; entryId?: string }>('check').filter((c) => c.entryId === entryId).map((c) => c.id))
  }

  const save = () => {
    if (!t.id) return setErr('과제를 골라 주세요.')
    if (start === null || end === null) return setErr('시작과 종료 시각을 적어 주세요.')
    if (!parts.length) return setErr('시작과 종료 시각이 같습니다.')
    if (f.name?.required && !e.name?.trim()) return setErr(`‘${f.name.label}’을 적어 주세요.`)
    if (f.chips?.required && !e.chips?.length) return setErr(`‘${f.chips.label}’를 골라 주세요.`)
    if (f.feel && !e.emotion) return setErr('감정을 골라 주세요.')
    if (f.rating === 'sleep' && !e.rating) return setErr('수면을 평가해 주세요.')
    if (why && f.rating !== 'content' && e.rating !== 4 && !e.reasons?.length) return setErr(`‘${why.label}’를 하나 이상 골라 주세요.`)

    const first = e.id ?? uid()
    const clean = (o: Draft) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)))
    const body = clean({ ...e, name: e.name?.trim(), memo: e.memo?.trim(), answers: t.mantras.length ? (e.answers ?? []).filter((a) => a.a.trim()) : e.answers, taskId: t.id, wage })
    // 둘째 날로 넘어간 조각에는 수행값과 완료 목록을 중복해서 세지 않는다.
    const rest = clean({ ...(body as Draft), value: undefined, done: undefined })
    if (e.id) release(e.id)
    store.put('entry', ...parts.map((p, i) => ({ ...(i ? rest : body), ...p, id: i ? uid() : first })))
    if (done.length) {
      if (t.list === 'daily') store.put('check', ...done.map((d) => ({ id: checkId(d.id, e.date), itemId: d.id, taskId: t.id, date: e.date, entryId: first })))
      else {
        const hit = done.map((d) => store.get<Todo>(d.id)).filter((x): x is Todo => !!x)
        if (hit.length) store.put('todo', ...hit.map((x) => ({ ...x, done: e.date, entryId: first })))
      }
    }
    onClose()
  }
  const remove = () => { if (confirm('이 기록을 삭제할까요?')) { release(e.id!); store.del(e.id!); onClose() } }

  const avg = average(store, t.id)
  const gain = parts.reduce((a, p) => a + moneyOf(t, { ...p, rating: e.rating, wage }), 0), mult = multOf(t, e.rating)
  const must = (b?: boolean) => (b ? ' (필수)' : '')
  const answer = (q: string, a: string) => { const cur = e.answers ?? []; set({ answers: cur.some((y) => y.q === q) ? cur.map((y) => (y.q === q ? { q, a } : y)) : [...cur, { q, a }] }) }
  const tick = (x: { id: string; title: string }, on: boolean) => set({ done: on ? [...done, { id: x.id, title: x.title }] : done.filter((d) => d.id !== x.id) })
  return (
    <Sheet title={e.id ? '과제 기록 수정' : '과제 기록'} onClose={onClose} touched={touched}
      footer={<>{e.id && <button className="link" onClick={remove}>삭제</button>}{minutes > 0 && clsOf(t, minutes) !== 'none' && wage > 0 && <span className={`gain ${gain > 0 ? 'plus' : 'minus'}`}>{signed(gain)}{mult !== 1 && <small> (×{mult})</small>}</span>}<button className="main" onClick={save}>{e.id ? '저장' : '기록'}</button></>}>
      {!e.id && !t.id && <Quick date={e.date} onTask={pick} onPlan={(p) => { touch(true); setStart(p.start); setEnd(p.end); set({ taskId: p.taskId, memo: p.memo, done: p.todos ?? [] }) }} />}
      <TaskSelect t={t} label="과제 선택" onPick={pick} />
      <When date={e.date} start={start} end={end} others={others} onDate={(date) => set({ date })} onTime={(a, b) => { if (a !== start || b !== end) { touch(true); setErr('') } setStart(a); setEnd(b) }}
        hint={minutes ? dur(minutes) + (parts.length > 1 ? `, ${hm(0)}을 기준으로 이틀로 나눠 저장합니다` : '') : avg ? `최근 30일 평균 ${dur(avg)}` : '숫자 네 자리로 적으면 됩니다. 예: 0930'} />
      {clash && <p className="warn">다른 기록과 시간이 겹칩니다.</p>}

      {t.id && <>
        {t.list && <ListField label={t.id === 'read' ? '읽을 예정' : `${t.listLabel ?? '할 일'} 목록`} name={`${t.listLabel ?? '할 일'} 추가`} onAdd={addItem}>
          {list.map((x) => <label className="check" key={x.id}><input type="checkbox" checked={done.some((d) => d.id === x.id)} onChange={(ev) => tick(x, ev.target.checked)} />{x.title}</label>)}
          {!list.length && <p className="hint">오른쪽 + 버튼으로 목록을 만들어 보세요.</p>}
        </ListField>}
        {showValue && <div className="field inline" role="group" aria-label="오늘의 수행값"><b>오늘의 수행값</b><NumberInput label="오늘의 수행값" value={e.value ?? 0} suffix={t.kpi!.unit} onChange={(value) => set({ value: value || undefined })} /></div>}
        {f.name && t.id !== 'read' && <Field label={f.name.label + must(f.name.required)}><input aria-label={f.name.label} value={e.name ?? ''} placeholder={f.name.hint} onChange={(x) => set({ name: x.target.value })} /></Field>}
        {f.chips && <Field label={f.chips.label + must(f.chips.required)}><Chips options={f.chips.options} value={e.chips ?? []} onChange={(chips) => set({ chips })} /></Field>}
        {f.checks && <Field label={f.checks.label}>{f.checks.options.map((o) => <label className="check" key={o}><input type="checkbox" checked={!!e.checks?.includes(o)} onChange={(x) => set({ checks: x.target.checked ? [...(e.checks ?? []), o] : e.checks!.filter((c) => c !== o) })} />{o}</label>)}</Field>}

        {f.feel && <Field label="감정 (필수)"><div className="faces">{(f.feel === 'good' ? FEEL_GOOD : FEEL_BAD).map((x) => <button key={x} type="button" aria-pressed={e.emotion === x} onClick={() => set({ emotion: x })}><Face name={x} />{x.replace(/·/g, '·\u200b')}</button>)}</div></Field>}
        {f.feel === 'good' && <Field label={`무엇이 ${e.emotion ? `‘${e.emotion}’을(를)` : '그렇게'} 느끼게 했나요?`}><Area label="느낀 이유" value={e.fact ?? ''} onChange={(fact) => set({ fact })} /></Field>}
        {f.feel === 'bad' && <>
          <Field label="감정 트리거"><Seg label="원인" value={e.trigger ?? ''} options={Object.keys(TRIGGERS).map((x) => [x, x])} onChange={(trigger) => set({ trigger, triggers: [] })} />{e.trigger && <div className="sub"><Chips options={TRIGGERS[e.trigger]} value={e.triggers ?? []} onChange={(triggers) => set({ triggers })} /></div>}</Field>
          <Field label="사실"><Area label="있었던 일" hint="있었던 일만 적기" value={e.fact ?? ''} onChange={(fact) => set({ fact })} /></Field>
          <Field label="내 해석"><Area label="내가 한 해석" value={e.interp ?? ''} onChange={(interp) => set({ interp })} /></Field>
          <Field label="그 해석은 확실한 사실일까?"><Area label="해석 점검" value={e.truth ?? ''} onChange={(truth) => set({ truth })} /></Field>
        </>}

        {f.rating && <Field label={RATING_NAME[f.rating] + must(f.rating === 'sleep')}><Stars value={e.rating} onChange={(rating) => set({ rating, reasons: [] })} />{f.rating === 'sleep' && <p className="hint">수면 점수가 있다면 20점마다 별 하나로 보세요.</p>}</Field>}
        {why && <Field label={why.label + must(f.rating !== 'content' && e.rating !== 4)}><Chips options={why.options} value={e.reasons ?? []} onChange={(reasons) => set({ reasons })} /></Field>}
        {f.name && t.id === 'read' && <Field label="도서명">
          {done.length > 0 && <div className="chips books">{done.map((d) => <button key={d.id} type="button" className="chip" aria-label={`${d.title} 빼기`} onClick={() => tick(d, false)}>{d.title}<X size={14} aria-hidden /></button>)}</div>}
          <input aria-label={f.name.label} value={e.name ?? ''} placeholder="목록에 없는 책 제목" onChange={(x) => set({ name: x.target.value })} /></Field>}

        {t.mantras.map((q) => <Field key={q} label={q}><Area label={q} hint="답하기" value={e.answers?.find((a) => a.q === q)?.a ?? ''} onChange={(a) => answer(q, a)} /></Field>)}
        {past.length > 0 && t.mantras.length > 0 && <Field label="최근 답변">{past.map((p) => <div className="past" key={p.id}><small>{p.date}</small>{p.answers!.map((a) => <p key={a.q}><small>{a.q}</small><br />{a.a}</p>)}</div>)}</Field>}

        <Memo label={f.memo?.label ?? '메모'} hint={f.memo?.hint ?? '느낀 점을 간단히 적어 보세요'} value={e.memo ?? ''} onChange={(memo) => set({ memo })} />
      </>}
      {err && <p className="error" role="alert">{err}</p>}
    </Sheet>
  )
}
