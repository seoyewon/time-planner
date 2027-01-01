import { GripVertical, Pencil, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { CAT_NAME } from './catalog'
import { TaskIcon } from './icons'
import { checkId, checksOn, dayDone, isMinutes, itemsOf, progress, tasks, todosOf, weekOf, won } from './logic'
import { uid } from './store'
import { TaskForm } from './TaskForm'
import { dateLabel, today, toDate, WEEK, weekStart } from './time'
import type { Area, Goal, Income, Log, Task, Todo } from './types'
import { AddRow, Bar, Field, Meter, NumberInput, Seg, Sheet, useStore } from './ui'

function ActionCard({ t, open, onToggle, onEdit }: { t: Task; open: boolean; onToggle: () => void; onEdit: () => void }) {
  const { store } = useStore()
  const p = progress(store, t), k = t.kpi!
  return (
    <div className="act">
      <div className="card">
        <button className="cardhit" aria-expanded={open} aria-label={`${t.name} ${open ? '접기' : '펼치기'}`} onClick={onToggle} />
        <div className="cardhead"><TaskIcon icon={t.icon} size={26} /><b>{t.name}</b><button className="icon" aria-label={`${t.name} 수정`} onClick={onEdit}><Pencil size={17} strokeWidth={1.6} aria-hidden /></button></div>
        {k.type === 'daily' ? <WeekRow t={t} /> : <><p className="num-big">{p.now.toLocaleString()}<em>{p.unit}</em></p><Meter pct={p.pct} /></>}
        <small>{p.note}</small>
        {(k.from || k.to) && <small>기한 {k.from.replace(/-/g, '.') || '처음'} – {k.to.replace(/-/g, '.') || '계속'}</small>}
      </div>
      {open && <Detail t={t} />}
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

function Detail({ t }: { t: Task }) {
  const { store } = useStore()
  const [amount, setAmount] = useState(0)
  const [wish, setWish] = useState(false)
  const k = t.kpi!, now = today(), word = t.listLabel ?? '할 일'
  const logs = store.list<Log>('log').filter((l) => l.taskId === t.id).sort((a, b) => b.date.localeCompare(a.date))
  const items = itemsOf(store, t.id), checks = checksOn(store, t.id, now)
  const todos = wish ? store.list<Todo>('todo').filter((x) => x.taskId === t.id && x.wish).sort((a, b) => a.order - b.order) : todosOf(store, t.id)
  const numeric = k.type === 'count' || (k.type === 'daily' && k.target > 0 && !isMinutes(t))
  const reorder = <T extends { order: number; id: string }>(kind: string, xs: T[]) => (ids: string[]) => store.put(kind, ...ids.map((id, order) => ({ ...xs.find((x) => x.id === id)!, order })))
  const manual = logs.find((l) => l.date === now && !k.target)
  const auto = k.type === 'time' || (k.type === 'daily' && isMinutes(t))
  return (
    <div className="card detail">
      {auto && <p className="hint">시간기록에서 ‘{t.name}’을 기록하면 자동으로 올라갑니다.</p>}
      {k.type === 'daily' && !k.target && !t.list && <label className="check"><input type="checkbox" checked={dayDone(store, t, now)} disabled={dayDone(store, t, now) && !manual} onChange={() => (manual ? store.del(manual.id) : store.put('log', { id: uid(), taskId: t.id, date: now, value: 1 }))} />오늘 했어요</label>}
      {numeric && <><h3>한 만큼 더하기</h3><div className="row"><NumberInput label="한 양" value={amount} suffix={k.unit} onChange={setAmount} /><button className="chip" disabled={!amount} onClick={() => { store.put('log', { id: uid(), taskId: t.id, date: now, value: amount }); setAmount(0) }}>더하기</button></div>
        {logs.slice(0, 10).map((l) => <div className="line" key={l.id}><span>{dateLabel(l.date)}</span><span>{l.value.toLocaleString()} {k.unit}</span><button className="icon" aria-label="삭제" onClick={() => store.del(l.id)}><X size={16} aria-hidden /></button></div>)}</>}
      {t.list === 'daily' && <><h3>{word} 목록 <small>매일 새로 시작</small></h3>
        <Lines rows={items.map((i) => { const c = checks.find((x) => x.itemId === i.id); return { ...i, checked: !!c, toggle: () => (c ? store.del(c.id) : store.put('check', { id: checkId(i.id, now), itemId: i.id, taskId: t.id, date: now })) } })}
          onRename={(id, title) => store.put('item', { ...items.find((i) => i.id === id)!, title })} onDelete={(id) => store.del(id)} onOrder={reorder('item', items)} />
        <AddRow label={`${word} 추가하기`} onAdd={(title) => store.put('item', { id: uid(), taskId: t.id, title, order: Date.now() })} /></>}
      {t.list === 'todo' && <>
        {t.id === 'read' ? <Seg label="책 목록" value={wish ? 'w' : 'r'} options={[['r', '읽을 예정'], ['w', '위시리스트']]} onChange={(v) => setWish(v === 'w')} /> : <h3>{word} 목록</h3>}
        {wish && <p className="hint">체크하면 읽을 예정으로 옮깁니다.</p>}
        <Lines rows={todos.map((x) => ({ ...x, checked: !!x.done, toggle: () => store.put('todo', wish ? { ...x, wish: undefined } : { ...x, done: x.done ? undefined : now, entryId: undefined }) }))}
          onRename={(id, title) => store.put('todo', { ...todos.find((i) => i.id === id)!, title })} onDelete={(id) => store.del(id)} onOrder={reorder('todo', todos)} />
        <AddRow key={String(wish)} label={`${wish ? '읽고 싶은 책' : word} 추가하기`} onAdd={(title) => store.put('todo', { id: uid(), taskId: t.id, title, order: Date.now(), ...(wish ? { wish: true } : {}) })} /></>}
    </div>
  )
}

function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const { store } = useStore()
  const d = toDate(today())
  const [g, set] = useState<Goal>(goal ?? { id: uid(), name: '', year: d.getFullYear(), quarter: Math.floor(d.getMonth() / 3) + 1, amount: 0 })
  const [money, setMoney] = useState(!!goal?.amount)
  const remove = () => { if (confirm('이 목표와 수입 내역을 삭제할까요? 연결된 행동은 남습니다.')) { store.del(goal!.id, ...store.list<Income>('income').filter((i) => i.goalId === goal!.id).map((i) => i.id)); onClose() } }
  return (
    <Sheet title={goal ? '시급 상승 목표 수정' : '시급 상승 목표 추가'} onClose={onClose} footer={<>{goal && <button className="link" onClick={remove}>삭제</button>}<button className="main" disabled={!g.name.trim()} onClick={() => { store.put('goal', { ...g, name: g.name.trim(), amount: money ? g.amount : 0 }); onClose() }}>{goal ? '저장' : '추가'}</button></>}>
      <div className="under">
        <Field label="목표 이름"><input aria-label="목표 이름" value={g.name} placeholder="예: 부업 시작하기" onChange={(e) => set({ ...g, name: e.target.value })} /></Field>
        <div className="field pair"><label><span className="label">연도</span><select aria-label="연도" value={g.year} onChange={(e) => set({ ...g, year: +e.target.value })}>{[...new Set([g.year, ...[0, 1, 2, 3].map((n) => d.getFullYear() + n)])].sort().map((y) => <option key={y} value={y}>{y}</option>)}</select></label><label><span className="label">분기</span><select aria-label="분기" value={g.quarter} onChange={(e) => set({ ...g, quarter: +e.target.value })}>{[1, 2, 3, 4].map((q) => <option key={q} value={q}>{q}분기</option>)}</select></label></div>
        <div className="field"><label className="check flip"><span>목표 금액 입력하기 <small>(선택)</small></span><input type="checkbox" checked={money} onChange={(e) => setMoney(e.target.checked)} /></label>
          {money && <NumberInput label="목표 금액" value={g.amount} suffix="원" onChange={(amount) => set({ ...g, amount })} />}</div>
      </div>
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
      {add && <Sheet title="금액 추가" onClose={() => setAdd(false)} footer={<button className="main" disabled={!n} onClick={put}>추가</button>}><div className="under"><Field label="수입 금액"><NumberInput label="수입 금액" value={n} suffix="원" onChange={setN} /></Field><Field label="메모 (선택)"><input aria-label="수입 메모" value={note} onChange={(e) => setNote(e.target.value)} /></Field></div></Sheet>}
    </div>
  )
}

export function AreaPage({ area }: { area: Area }) {
  const { store } = useStore()
  const [open, setOpen] = useState('')
  const [form, setForm] = useState<{ task?: Task; goalId?: string } | null>(null)
  const [goal, setGoal] = useState<Goal | true | null>(null)
  const acts = tasks(store).filter((t) => t.kpi && t.cat === area), goals = area === 'wage' ? store.list<Goal>('goal').sort((a, b) => b.year - a.year || b.quarter - a.quarter) : []
  const loose = acts.filter((t) => !goals.some((g) => g.id === t.goalId))
  const cards = (xs: Task[]) => xs.length > 0 && <div className="cards">{xs.map((t) => <ActionCard key={t.id} t={t} open={open === t.id} onToggle={() => setOpen(open === t.id ? '' : t.id)} onEdit={() => setForm({ task: t })} />)}</div>
  return (
    <>
      <main className="page">
        <header className="head"><h1>{area === 'wage' ? '시급상승' : CAT_NAME[area]}</h1>{area === 'wage' && <button className="chip dark" onClick={() => setGoal(true)}>+ 목표 추가</button>}</header>
        {area === 'wage' && !goals.length && !loose.length && <p className="empty">시간의 가치를 높일 목표를 세우고,<br />필요한 행동을 추가해 보세요.</p>}
        {goals.map((g) => <section key={g.id}><GoalCard g={g} onEdit={() => setGoal(g)} />{cards(acts.filter((t) => t.goalId === g.id))}<button className="dashed" onClick={() => setForm({ goalId: g.id })}>이 목표에 행동 추가</button></section>)}
        {cards(loose)}
      </main>
      <Bar><button className="main" onClick={() => setForm({})}>+ 행동 추가</button></Bar>
      {form && <TaskForm task={form.task} area={area} goalId={form.goalId} onClose={() => setForm(null)} />}
      {goal && <GoalForm goal={goal === true ? undefined : goal} onClose={() => setGoal(null)} />}
    </>
  )
}
