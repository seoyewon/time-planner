import { useMemo, useState } from 'react'
import { CLS_NAME, FEEL_BAD, FEEL_GOOD, RATING_NAME, TRIGGERS } from './catalog'
import { average, checkId, checksOn, clsOf, entriesOn, formOf, index, isMinutes, itemsOf, moneyOf, overlaps, reasonsFor, settings, signed, split, taskOf, tasks, todosOf } from './logic'
import { uid } from './store'
import { addDays, dur, hm, nowMin, today } from './time'
import type { Cls, Entry, Task, Todo } from './types'
import { Adder, Chips, Field, NumberInput, Seg, Sheet, Stars, TimeField, useStore } from './ui'

export function TaskPicker({ value, onPick }: { value: string; onPick: (t: Task) => void }) {
  const { store } = useStore()
  const [q, setQ] = useState('')
  const [cls, setCls] = useState<Cls | 'all'>('all')
  const all = tasks(store)
  const recent = useMemo(() => {
    const from = addDays(today(), -14), n = new Map<string, number>()
    for (const e of store.list<Entry>('entry')) if (e.date >= from) n.set(e.taskId, (n.get(e.taskId) ?? 0) + 1)
    return [...n].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id]) => id)
  }, [store.version])
  const shown = all.filter((t) => (cls === 'all' || t.cls === cls) && t.name.toLowerCase().includes(q.trim().toLowerCase()))
  const quick = q || cls !== 'all' ? [] : [...all.filter((t) => t.fav), ...recent.map((id) => taskOf(store, id)).filter((t) => t.id && !t.hidden && !t.fav)]
  const row = (t: Task) => <button key={t.id} type="button" className="taskrow" aria-pressed={t.id === value} onClick={() => onPick(t)}><span className="emo">{t.icon}</span>{t.name}<small>{CLS_NAME[t.cls]}</small></button>
  return (
    <div className="picker">
      <input type="search" aria-label="과제 검색" placeholder="과제 검색" value={q} onChange={(e) => setQ(e.target.value)} />
      <Seg label="분류" value={cls} options={[['all', '전체'], ['prod', '생산적'], ['unprod', '비생산적'], ['none', '그 외']]} onChange={setCls} />
      {quick.length > 0 && <><h3>자주 쓰는 과제</h3>{quick.map(row)}<h3>전체</h3></>}
      {shown.map(row)}
      {!shown.length && <p className="empty">찾는 과제가 없습니다. 설정에서 추가할 수 있습니다.</p>}
    </div>
  )
}

export function QuickTime({ date, start, end, focus, others, set }: {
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
      <div><button type="button" onClick={() => put(nowMin())}>지금</button><button type="button" onClick={() => set(others.reduce((a, e) => Math.max(a, e.end), 0), end)}>마지막</button><button type="button" onClick={fill}>빈칸 채우기</button><button type="button" onClick={() => set(start, 1440)}>하루 끝</button></div>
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
  const [focus, setFocus] = useState<'start' | 'end'>('end')
  const [picking, setPicking] = useState(!draft.taskId)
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
    setPicking(false)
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

  if (picking) return <Sheet title="과제 선택" onClose={() => (t.id ? setPicking(false) : onClose())}><TaskPicker value={t.id} onPick={pick} /></Sheet>
  const avg = average(store, t.id)
  return (
    <Sheet title={e.id ? '기록 수정' : '시간 기록'} onClose={onClose} touched={touched}
      footer={<>{e.id && <button className="ghost" onClick={remove}>삭제</button>}<button className="main" onClick={save}>{e.id ? '저장' : '기록'}{minutes > 0 && clsOf(t, minutes) !== 'none' && wage > 0 ? ` ${signed(parts.reduce((a, p) => a + moneyOf(t, { ...p, rating: e.rating, wage }), 0))}` : ''}</button></>}>
      <button className="select" onClick={() => setPicking(true)}><span className="emo">{t.icon}</span>{t.name}<span aria-hidden>⌄</span></button>
      <div className="when">
        <input type="date" aria-label="날짜" value={e.date} onChange={(x) => x.target.value && set({ date: x.target.value })} />
        <div><TimeField label="시작 시각" value={start} onFocus={() => setFocus('start')} onChange={(v) => { setStart(v); setErr('') }} /><span>–</span><TimeField label="종료 시각" value={end} onFocus={() => setFocus('end')} onChange={(v) => { setEnd(v); setErr('') }} /></div>
        <p className="hint">{minutes ? dur(minutes) : avg ? `최근 30일 평균 ${dur(avg)}` : '숫자 네 자리로 적으면 됩니다. 예: 0930'}{parts.length > 1 && ` · ${hm(0)}을 기준으로 이틀로 나눠 저장합니다`}</p>
        {clash && <p className="warn">다른 기록과 시간이 겹칩니다.</p>}
      </div>
      <QuickTime date={e.date} start={start} end={end} focus={focus} others={others} set={(a, b) => { touch(true); setStart(a); setEnd(b) }} />

      {t.list && <Field label={t.listLabel ?? '할 일'}>
        {list.map((x) => <label className="check" key={x.id}><input type="checkbox" checked={done.some((d) => d.id === x.id)} onChange={(ev) => set({ done: ev.target.checked ? [...done, { id: x.id, title: x.title }] : done.filter((d) => d.id !== x.id) })} />{x.title}</label>)}
        <Adder placeholder="목록에 추가" onAdd={addItem} />
      </Field>}
      {showValue && <Field label="오늘의 수행값"><NumberInput label="오늘의 수행값" value={e.value ?? 0} suffix={t.kpi!.unit} onChange={(value) => set({ value: value || undefined })} /></Field>}
      {f.name && <Field label={f.name.label + (f.name.required ? ' (필수)' : '')}><input aria-label={f.name.label} value={e.name ?? ''} placeholder={f.name.hint} onChange={(x) => set({ name: x.target.value })} /></Field>}
      {f.chips && <Field label={f.chips.label + (f.chips.required ? ' (필수)' : '')}><Chips options={f.chips.options} value={e.chips ?? []} onChange={(chips) => set({ chips })} /></Field>}
      {f.checks && <Field label={f.checks.label}><Chips options={f.checks.options} value={e.checks ?? []} onChange={(checks) => set({ checks })} /></Field>}

      {f.feel && <Field label="감정 (필수)"><Chips single options={f.feel === 'good' ? FEEL_GOOD : FEEL_BAD} value={e.emotion ? [e.emotion] : []} onChange={([emotion]) => set({ emotion })} /></Field>}
      {f.feel === 'good' && <Field label="무엇이 그렇게 느끼게 했나요?"><textarea aria-label="느낀 이유" value={e.fact ?? ''} onChange={(x) => set({ fact: x.target.value })} /></Field>}
      {f.feel === 'bad' && <>
        <Field label="어디에서 왔나요?"><Seg label="원인" value={e.trigger ?? ''} options={Object.keys(TRIGGERS).map((x) => [x, x])} onChange={(trigger) => set({ trigger, triggers: [] })} />{e.trigger && <Chips options={TRIGGERS[e.trigger]} value={e.triggers ?? []} onChange={(triggers) => set({ triggers })} />}</Field>
        <Field label="있었던 일 (사실만)"><textarea aria-label="있었던 일" value={e.fact ?? ''} onChange={(x) => set({ fact: x.target.value })} /></Field>
        <Field label="내가 한 해석"><textarea aria-label="내가 한 해석" value={e.interp ?? ''} onChange={(x) => set({ interp: x.target.value })} /></Field>
        <Field label="그 해석은 확실한 사실일까?"><textarea aria-label="해석 점검" value={e.truth ?? ''} onChange={(x) => set({ truth: x.target.value })} /></Field>
      </>}

      {f.rating && <Field label={RATING_NAME[f.rating] + (f.rating === 'sleep' ? ' (필수)' : '')}><Stars value={e.rating} onChange={(rating) => set({ rating, reasons: [] })} />{f.rating === 'sleep' && <p className="hint">수면 점수가 있다면 20점마다 별 하나로 보세요.</p>}</Field>}
      {why && <Field label={why.label + (f.rating !== 'content' && e.rating !== 4 ? ' (필수)' : '')}><Chips options={why.options} value={e.reasons ?? []} onChange={(reasons) => set({ reasons })} /></Field>}

      {t.mantras.map((q) => <Field key={q} label={q}><textarea aria-label={q} value={e.answers?.find((a) => a.q === q)?.a ?? ''} onChange={(x) => { const a = x.target.value; const cur = e.answers ?? []; set({ answers: cur.some((y) => y.q === q) ? cur.map((y) => (y.q === q ? { q, a } : y)) : [...cur, { q, a }] }) }} /></Field>)}
      {past.length > 0 && t.mantras.length > 0 && <details><summary>최근 답변</summary>{past.map((p) => <div className="past" key={p.id}><small>{p.date}</small>{p.answers!.map((a) => <p key={a.q}><b>{a.q}</b> {a.a}</p>)}</div>)}</details>}

      <Field label={f.memo?.label ?? '메모'}>
        <textarea aria-label="메모" value={e.memo ?? ''} placeholder={f.memo?.hint ?? '느낀 점을 간단히 적어 보세요'} onChange={(x) => set({ memo: x.target.value })} />
        <div className="chips">{cfg.emojis.map((m, i) => <button key={i} type="button" className="chip" aria-label={`${m} 넣기`} onClick={() => set({ memo: (e.memo ?? '') + m })}>{m}</button>)}</div>
      </Field>
      {err && <p className="error" role="alert">{err}</p>}
    </Sheet>
  )
}
