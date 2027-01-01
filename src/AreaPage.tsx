import { ChevronLeft, ChevronRight, EllipsisVertical, GripVertical, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CAT_NAME } from './catalog'
import { TaskIcon } from './icons'
import { checkId, checksOn, dayDone, isMinutes, itemsOf, metricNow, metrics, progress, streak, tasks, todosOf, weekOf, won } from './logic'
import { uid } from './store'
import { TaskForm } from './TaskForm'
import { dateLabel, today, toDate, WEEK, weekStart } from './time'
import type { Area, Goal, Income, Log, Metric, Task, Todo } from './types'
import { AddRow, Field, Meter, NumberInput, PageHead, Seg, Sheet, Tabs, useStore, useWide } from './ui'

function ActionCard({ t, open, inline, onToggle, onEdit }: { t: Task; open: boolean; inline: boolean; onToggle: () => void; onEdit: () => void }) {
  const { store } = useStore()
  const p = progress(store, t), k = t.kpi!, bare = k.type === 'task' && p.pct === null
  return (
    <div className="act">
      <div className={`card ${open ? 'on' : ''}`}>
        <button className="cardhit" aria-expanded={open} aria-label={`${t.name} ${open ? '접기' : '펼치기'}`} onClick={onToggle} />
        <div className="cardhead"><TaskIcon icon={t.icon} size={44} /><b>{t.name}</b><button className="icon" aria-label={`${t.name} 수정`} onClick={onEdit}><EllipsisVertical size={18} strokeWidth={1.8} aria-hidden /></button></div>
        {k.type === 'daily' ? <><WeekRow t={t} /><small>{k.target ? `오늘 ${p.now} / ${k.target}${k.unit}, ` : ''}연속 {streak(store, t)}일</small></>
          : <><p className="num-big">{bare ? '—' : <>{p.now.toLocaleString()}<em>{p.unit}</em></>}</p><Meter pct={p.pct} /><small>{bare ? '아직 할 일이 없습니다' : p.note}</small></>}
        {(k.from || k.to) && <small>{k.from.replace(/-/g, '.') || '처음'} – {k.to.replace(/-/g, '.') || '평생'}</small>}
      </div>
      {open && inline && <div className="card"><Detail t={t} /></div>}
    </div>
  )
}
function WeekRow({ t }: { t: Task }) {
  const { store } = useStore()
  return <div className="week">{weekOf(store, t, weekStart(today())).map((d, i) => <i key={d.date} aria-label={`${WEEK[i]} ${d.done ? '완료' : d.on ? '미완료' : '쉬는 날'}`} className={[d.done && 'done', d.today && 'today', !d.on && 'off', d.future && 'future'].filter(Boolean).join(' ')}>{WEEK[i]}</i>)}</div>
}

type Row = { id: string; title: string; checked: boolean; toggle: () => void }
/** 손잡이를 끌거나 화살표 키로 순서를 바꾼다 */
function Lines({ rows, onRename, onDelete, onOrder }: { rows: Row[]; onRename: (id: string, s: string) => void; onDelete: (id: string) => void; onOrder: (ids: string[]) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: string; ids: string[] } | null>(null)
  const ids = rows.map((r) => r.id)
  const shown = drag ? drag.ids.map((id) => rows.find((r) => r.id === id)).filter((r): r is Row => !!r) : rows
  const place = (list: string[], id: string, to: number) => { const rest = list.filter((x) => x !== id); rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id); return rest }
  return <div ref={box}>{shown.map((r) => <div className={`line ${drag?.id === r.id ? 'drag' : ''}`} key={r.id}>
    <button className="grip" aria-label={`${r.title} 순서 바꾸기`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ id: r.id, ids }) }}
      onPointerMove={(e) => {
        if (!drag) return
        const to = [...box.current!.children].filter((c, i) => { const b = c.getBoundingClientRect(); return drag.ids[i] !== drag.id && e.clientY > b.top + b.height / 2 }).length
        if (drag.ids.indexOf(drag.id) !== to) setDrag({ id: drag.id, ids: place(drag.ids, drag.id, to) })
      }}
      onPointerUp={() => { if (drag && drag.ids.join() !== ids.join()) onOrder(drag.ids); setDrag(null) }} onPointerCancel={() => setDrag(null)}
      onKeyDown={(e) => { const n = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (n) { e.preventDefault(); onOrder(place(ids, r.id, ids.indexOf(r.id) + n)) } }}><GripVertical size={18} aria-hidden /></button>
    <input type="checkbox" aria-label={`${r.title} 완료`} checked={r.checked} onChange={r.toggle} />
    <input aria-label="항목 이름" defaultValue={r.title} key={r.title} className={r.checked ? 'struck' : ''} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== r.title) onRename(r.id, v); else e.target.value = r.title }} />
    <button className="icon" aria-label={`${r.title} 삭제`} onClick={() => confirm(`‘${r.title}’ 항목을 삭제할까요?`) && onDelete(r.id)}><X size={16} aria-hidden /></button></div>)}</div>
}

/** 행동 하나의 목록과 수행값. date를 주면 그날 몫으로 적는다 */
export function Detail({ t, date = today() }: { t: Task; date?: string }) {
  const { store } = useStore()
  const [amount, setAmount] = useState(0)
  const [wish, setWish] = useState(false)
  const k = t.kpi, now = date, word = t.listLabel ?? '할 일'
  const logs = store.list<Log>('log').filter((l) => l.taskId === t.id).sort((a, b) => b.date.localeCompare(a.date))
  const items = itemsOf(store, t.id), checks = checksOn(store, t.id, now)
  const todos = wish ? store.list<Todo>('todo').filter((x) => x.taskId === t.id && x.wish).sort((a, b) => a.order - b.order) : todosOf(store, t.id)
  const numeric = !!k && (k.type === 'count' || (k.type === 'daily' && k.target > 0 && !isMinutes(t)))
  const reorder = <T extends { order: number; id: string }>(kind: string, xs: T[]) => (ids: string[]) => store.put(kind, ...ids.map((id, order) => ({ ...xs.find((x) => x.id === id)!, order })))
  const manual = logs.find((l) => l.date === now && !k?.target)
  const auto = k?.type === 'time' || (k?.type === 'daily' && isMinutes(t))
  return (
    <div className="detail">
      {auto && <p className="hint">시간기록에서 ‘{t.name}’을 기록하면 자동으로 올라갑니다.</p>}
      {k?.type === 'daily' && !k.target && !t.list && <label className="check"><input type="checkbox" checked={dayDone(store, t, now)} disabled={dayDone(store, t, now) && !manual} onChange={() => (manual ? store.del(manual.id) : store.put('log', { id: uid(), taskId: t.id, date: now, value: 1 }))} />{now === today() ? '오늘' : dateLabel(now)} 했어요</label>}
      {numeric && <><h3>한 만큼 더하기</h3><div className="row"><NumberInput label="한 양" value={amount} suffix={k!.unit} onChange={setAmount} /><button className="chip" disabled={!amount} onClick={() => { store.put('log', { id: uid(), taskId: t.id, date: now, value: amount }); setAmount(0) }}>더하기</button></div>
        {logs.slice(0, 10).map((l) => <div className="line" key={l.id}><span>{dateLabel(l.date)}</span><span>{l.value.toLocaleString()} {k!.unit}</span><button className="icon" aria-label="삭제" onClick={() => store.del(l.id)}><X size={16} aria-hidden /></button></div>)}</>}
      {t.list === 'daily' && <><h3>{word} 목록 <small>매일 새로 시작</small></h3>
        <Lines rows={items.map((i) => { const c = checks.find((x) => x.itemId === i.id); return { ...i, checked: !!c, toggle: () => (c ? store.del(c.id) : store.put('check', { id: checkId(i.id, now), itemId: i.id, taskId: t.id, date: now })) } })}
          onRename={(id, title) => store.put('item', { ...items.find((i) => i.id === id)!, title })} onDelete={(id) => store.del(id)} onOrder={reorder('item', items)} />
        <AddRow label={`${word} 추가하기`} onAdd={(title) => store.put('item', { id: uid(), taskId: t.id, title, order: Date.now() })} />{!items.length && <p className="empty">등록된 {word} 항목이 없습니다.</p>}</>}
      {t.list === 'todo' && <>
        {t.id === 'read' ? <Seg label="책 목록" value={wish ? 'w' : 'r'} options={[['r', '읽을 예정'], ['w', '위시리스트']]} onChange={(v) => setWish(v === 'w')} /> : <h3>{word} 목록</h3>}
        {wish && <p className="hint">체크하면 읽을 예정으로 옮깁니다.</p>}
        <Lines rows={todos.map((x) => ({ ...x, checked: !!x.done, toggle: () => store.put('todo', wish ? { ...x, wish: undefined } : { ...x, done: x.done ? undefined : now, entryId: undefined }) }))}
          onRename={(id, title) => store.put('todo', { ...todos.find((i) => i.id === id)!, title })} onDelete={(id) => store.del(id)} onOrder={reorder('todo', todos)} />
        <AddRow key={String(wish)} label={`${wish ? '읽고 싶은 책' : word} 추가하기`} onAdd={(title) => store.put('todo', { id: uid(), taskId: t.id, title, order: Date.now(), ...(wish ? { wish: true } : {}) })} />
        {!todos.length && <p className="empty">등록된 {wish ? '책' : word} 항목이 없습니다.</p>}
        {!wish && todos.some((x) => x.done) && <button className="dashed brown" onClick={() => confirm('완료한 항목을 목록에서 모두 지울까요? 시간기록에 남은 내용은 그대로입니다.') && store.del(...todos.filter((x) => x.done).map((x) => x.id))}>완료목록 모두 삭제하기</button>}</>}
    </div>
  )
}

const QUARTERS = ['1 – 3월', '4 – 6월', '7 – 9월', '10 – 12월']
function GoalForm({ goal, year, onClose }: { goal?: Goal; year: number; onClose: (saved?: Goal) => void }) {
  const { store } = useStore()
  const d = toDate(today())
  const [g, set] = useState<Goal>(goal ?? { id: uid(), name: '', year, quarter: year === d.getFullYear() ? Math.floor(d.getMonth() / 3) + 1 : 1, amount: 0 })
  const [money, setMoney] = useState(!!goal?.amount)
  const remove = () => { if (confirm('이 목표와 수입 내역을 삭제할까요? 연결된 행동은 남습니다.')) { store.del(goal!.id, ...store.list<Income>('income').filter((i) => i.goalId === goal!.id).map((i) => i.id)); onClose() } }
  return (
    <Sheet title={goal ? '시급 상승 목표 수정' : '시급 상승 목표 추가'} onClose={() => onClose()} footer={<>{goal && <button className="link" onClick={remove}>삭제</button>}<button className="main" disabled={!g.name.trim()} onClick={() => { const next = { ...g, name: g.name.trim(), amount: money ? g.amount : 0 }; store.put('goal', next); onClose(next) }}>확인</button></>}>
      <Field label="목표 이름"><input aria-label="목표 이름" value={g.name} placeholder="예: 부업 시작하기" onChange={(e) => set({ ...g, name: e.target.value })} /></Field>
      <Field label="연도"><select aria-label="연도" value={g.year} onChange={(e) => set({ ...g, year: +e.target.value })}>{[...new Set([g.year, ...[0, 1, 2, 3].map((n) => d.getFullYear() + n)])].sort().map((y) => <option key={y} value={y}>{y}년</option>)}</select></Field>
      <Field label="분기"><div className="quarters">{QUARTERS.map((m, i) => <button key={m} type="button" aria-pressed={g.quarter === i + 1} onClick={() => set({ ...g, quarter: i + 1 })}>{i + 1}분기<small>{m}</small></button>)}</div></Field>
      <div className="field"><label className="check"><input type="checkbox" checked={money} onChange={(e) => setMoney(e.target.checked)} />목표 금액 입력하기</label>
        {money && <NumberInput label="목표 금액" value={g.amount} suffix="원" onChange={(amount) => set({ ...g, amount })} />}</div>
    </Sheet>
  )
}

function GoalCard({ g, onEdit }: { g: Goal; onEdit: () => void }) {
  const { store } = useStore()
  const [n, setN] = useState(0)
  const [note, setNote] = useState('')
  const [add, setAdd] = useState(false)
  const [open, setOpen] = useState(false)
  const log = store.list<Income>('income').filter((i) => i.goalId === g.id).sort((a, b) => b.date.localeCompare(a.date))
  const sum = log.reduce((a, i) => a + i.amount, 0)
  const put = () => { store.put('income', { id: uid(), goalId: g.id, date: today(), amount: n, note: note.trim() }); setN(0); setNote(''); setAdd(false) }
  return (
    <div className="card goal">
      <div className="cardhead"><b>{g.name} <small>{g.year}년 {g.quarter}분기</small></b>{g.amount > 0 && <button className="chip dark" onClick={() => setAdd(true)}>+ 금액</button>}</div>
      {g.amount > 0 && <><p className="num-big">{sum.toLocaleString()}<em>/ {won(g.amount)}</em></p><Meter pct={Math.min(100, (sum / g.amount) * 100)} /><small>목표까지 {won(Math.max(0, g.amount - sum))} 남았습니다</small></>}
      <div className="links">{g.amount > 0 && <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>수입 로그 ({log.length})</button>}<button className="link" aria-label={`${g.name} 수정하기`} onClick={onEdit}>수정하기</button></div>
      {open && <div>{log.map((i) => <div className="line" key={i.id}><span>{dateLabel(i.date)} {i.note}</span><span>{won(i.amount)}</span><button className="icon" aria-label="삭제" onClick={() => confirm('이 수입 기록을 삭제할까요?') && store.del(i.id)}><X size={16} aria-hidden /></button></div>)}{!log.length && <p className="hint">아직 수입이 없습니다.</p>}</div>}
      {add && <Sheet title="금액 추가" onClose={() => setAdd(false)} footer={<button className="main" disabled={!n} onClick={put}>추가</button>}><Field label="수입 금액"><NumberInput label="수입 금액" value={n} suffix="원" onChange={setN} /></Field><Field label="메모 (선택)"><input aria-label="수입 메모" value={note} onChange={(e) => setNote(e.target.value)} /></Field></Sheet>}
    </div>
  )
}

/** 몸무게, 수면 시간처럼 지금 값과 목표 값을 견주는 건강 목표 */
function MetricForm({ metric, onClose }: { metric?: Metric; onClose: () => void }) {
  const { store } = useStore()
  const [m, set] = useState<Metric>(metric ?? { id: uid(), name: '', unit: '', target: 0, order: Date.now() })
  const [now, setNow] = useState(0)
  const auto = m.id === 'metric:sleep'
  const logs = store.list<Log>('log').filter((l) => l.taskId === m.id).sort((a, b) => b.date.localeCompare(a.date))
  const save = () => {
    store.put('metric', { ...m, name: m.name.trim(), unit: m.unit.trim() })
    if (now) store.put('log', { id: logs.find((l) => l.date === today())?.id ?? uid(), taskId: m.id, date: today(), value: now })
    onClose()
  }
  return (
    <Sheet title={metric ? metric.name : '건강 목표 추가'} onClose={onClose} footer={<>{metric && <button className="link" onClick={() => { if (confirm(`‘${metric.name}’을(를) 지울까요?`)) { store.put('metric', { ...metric, hidden: true }); onClose() } }}>지우기</button>}<button className="main" disabled={!m.name.trim()} onClick={save}>저장</button></>}>
      <Field label="이름"><input aria-label="건강 목표 이름" value={m.name} placeholder="예: 체지방률" onChange={(e) => set({ ...m, name: e.target.value })} /></Field>
      <div className="field pair"><div><span className="label">목표 값</span><NumberInput label="목표 값" value={m.target} suffix={m.unit} onChange={(target) => set({ ...m, target })} /></div><div><span className="label">단위</span><input aria-label="목표 단위" value={m.unit} placeholder="kg, %, 회" onChange={(e) => set({ ...m, unit: e.target.value })} /></div></div>
      {auto ? <p className="hint">지금 값은 시간기록에 남긴 최근 7일 수면의 하루 평균입니다.</p>
        : <Field label="오늘 잰 값"><NumberInput label="오늘 잰 값" value={now} suffix={m.unit} onChange={setNow} />{logs.slice(0, 8).map((l) => <div className="line" key={l.id}><span>{dateLabel(l.date)}</span><span>{l.value.toLocaleString()} {m.unit}</span><button className="icon" aria-label="삭제" onClick={() => store.del(l.id)}><X size={16} aria-hidden /></button></div>)}</Field>}
    </Sheet>
  )
}

type State = 'todo' | 'doing' | 'done'
const stateOf = (t: Task): State => t.state ?? 'doing'
const EN = { wage: 'TIME PRICE', health: 'HEALTH', happy: 'HAPPINESS' }

/** 넓은 화면은 칸을 나란히, 휴대폰은 고른 카드 바로 아래에 내용을 펼친다 */
export function AreaPage({ area }: { area: Area }) {
  const { store } = useStore()
  const wide = useWide()
  const [open, setOpen] = useState('')
  const [state, setState] = useState<State>('doing')
  const [form, setForm] = useState<{ task?: Task; goalId?: string } | null>(null)
  const [goal, setGoal] = useState<Goal | true | null>(null)
  const [metric, setMetric] = useState<Metric | true | null>(null)
  const [year, setYear] = useState(toDate(today()).getFullYear())
  const [mine, setMine] = useState('')
  const middle = useRef<HTMLElement>(null)
  useEffect(() => { if (mine && !wide) middle.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, [mine])
  const acts = tasks(store).filter((t) => t.kpi && t.cat === area), picked = acts.find((t) => t.id === open)
  const cards = (xs: Task[]) => xs.length > 0 && <div className="cards">{xs.map((t) => <ActionCard key={t.id} t={t} inline={!wide} open={open === t.id} onToggle={() => setOpen(open === t.id ? '' : t.id)} onEdit={() => setForm({ task: t })} />)}</div>
  const right = wide && <section className="col">{picked ? <><h2>{picked.name}</h2><Detail key={picked.id} t={picked} /></> : <p className="pickone">행동을 선택해 주세요</p>}</section>
  const forms = <>
    {form && <TaskForm task={form.task} area={area} goalId={form.goalId} onClose={(t) => { setForm(null); if (t?.kpi) { setState(stateOf(t)); setOpen(t.id) } }} />}
    {goal && <GoalForm goal={goal === true ? undefined : goal} year={year} onClose={(g) => { setGoal(null); if (g) { setYear(g.year); setMine(g.id) } }} />}
    {metric && <MetricForm metric={metric === true ? undefined : metric} onClose={() => setMetric(null)} />}</>

  if (area === 'wage') {
    const goals = store.list<Goal>('goal'), loose = acts.filter((t) => !goals.some((g) => g.id === t.goalId)), g = goals.find((x) => x.id === mine), free = mine === 'none' && loose.length > 0
    const choose = (id: string) => { setMine(id); setOpen('') }
    return (
      <main className="area">
        <PageHead en={EN.wage} title="시급 상승" />
        <div className="cols three">
          <section className="col">
            <div className="stepper"><button aria-label="이전 해" onClick={() => setYear(year - 1)}><ChevronLeft size={18} aria-hidden /></button><b>{year}년</b><button aria-label="다음 해" onClick={() => setYear(year + 1)}><ChevronRight size={18} aria-hidden /></button></div>
            <button className="dashed" onClick={() => setGoal(true)}>목표 추가</button>
            {!goals.length && <p className="hint">시간의 가치를 높일 목표를 세우고 필요한 행동을 이어 보세요.</p>}
            {QUARTERS.map((m, i) => { const xs = goals.filter((x) => x.year === year && x.quarter === i + 1); return <div className="quarter" key={m}><h3>{i + 1}분기 <small>{m}</small></h3>{xs.map((x) => <button key={x.id} className="goalrow" aria-pressed={x.id === mine} onClick={() => choose(x.id)}>{x.name}{x.amount > 0 && <small>{won(x.amount)}</small>}</button>)}{!xs.length && <p className="hint">목표 없음</p>}</div> })}
            {loose.length > 0 && <div className="quarter"><h3>목표 없는 행동</h3><button className="goalrow" aria-pressed={free} onClick={() => choose('none')}>행동 {loose.length}개</button></div>}
            <button className="dashed" onClick={() => setForm({})}>목표 없이 행동 추가</button>
          </section>
          {(wide || g || free) && <section className="col" ref={middle}>
            {g ? <><GoalCard g={g} onEdit={() => setGoal(g)} />{cards(acts.filter((t) => t.goalId === g.id))}<button className="dashed" onClick={() => setForm({ goalId: g.id })}>행동 추가</button></>
              : free ? <><h2>목표 없는 행동</h2>{cards(loose)}</> : <p className="pickone">목표를 선택해 주세요</p>}</section>}
          {right}
        </div>
        {forms}
      </main>
    )
  }
  const shown = acts.filter((t) => stateOf(t) === state)
  return (
    <main className="area">
      <PageHead en={EN[area]} title={CAT_NAME[area]} />
      <div className="cols">
        <section className="col">
          {area === 'health' && <><header className="colname"><h2>건강 목표</h2><button className="circle" aria-label="건강 목표 추가" onClick={() => setMetric(true)}><Plus size={16} aria-hidden /></button></header>
            <div className="metrics">{metrics(store).map((m) => <button key={m.id} aria-label={`${m.name} 고치기`} onClick={() => setMetric(m)}><span>{m.name}<EllipsisVertical size={15} aria-hidden /></span><b>{metricNow(store, m)?.toLocaleString() ?? '—'}<small> / {m.target || '—'} {m.unit}</small></b></button>)}</div></>}
          <header className="colname"><h2>행동</h2><Tabs label="진행 상태" value={state} options={[['todo', '진행 전'], ['doing', '진행중'], ['done', '완료']]} onChange={(s) => { setState(s); setOpen('') }} /></header>
          {cards(shown)}
          {!shown.length && <p className="empty">{state === 'todo' ? '진행 전인' : state === 'done' ? '완료한' : '진행중인'} 행동이 없습니다.</p>}
          <button className="dashed" onClick={() => setForm({})}>행동 추가</button>
        </section>
        {right}
      </div>
      {forms}
    </main>
  )
}
