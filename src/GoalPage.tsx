import { useState } from 'react'
import { CAT_NAME } from './catalog'
import { checkId, checksOn, dayDone, isMinutes, itemsOf, progress, tasks, todosOf, weekOf, won } from './logic'
import { uid } from './store'
import { KPI_NAME, TaskForm } from './TaskForm'
import { dateLabel, today, toDate, WEEK, weekday, weekStart } from './time'
import type { Area, Goal, Income, Log, Task, Todo } from './types'
import { Adder, Field, Meter, NumberInput, Seg, Sheet, useStore } from './ui'

function ActionCard({ t, onOpen }: { t: Task; onOpen: () => void }) {
  const { store } = useStore()
  const p = progress(store, t), k = t.kpi!
  return (
    <button className="card" onClick={onOpen}>
      <small>{KPI_NAME[k.type]}</small>
      <b><span className="emo">{t.icon}</span>{t.name}</b>
      {k.type === 'daily' ? <WeekRow t={t} /> : <><strong>{p.now.toLocaleString()}<em>{p.unit}</em></strong><Meter pct={p.pct} /></>}
      <small>{p.note}</small>
      {(k.from || k.to) && <small>기한 {k.from || '처음'} – {k.to || '계속'}</small>}
    </button>
  )
}
function WeekRow({ t }: { t: Task }) {
  const { store } = useStore()
  return <span className="week">{weekOf(store, t, weekStart(today())).map((d, i) => <i key={d.date} aria-label={`${WEEK[i]} ${d.done ? '완료' : d.on ? '미완료' : '쉬는 날'}`} className={[d.done && 'done', d.today && 'today', !d.on && 'off'].filter(Boolean).join(' ')}>{WEEK[i]}</i>)}</span>
}

function Lines({ rows, onRename, onDelete, onMove }: { rows: { id: string; title: string; checked: boolean; toggle: () => void }[]; onRename: (id: string, s: string) => void; onDelete: (id: string) => void; onMove: (a: number, b: number) => void }) {
  return <>{rows.map((r, i) => <div className="line" key={r.id}><input type="checkbox" aria-label={`${r.title} 완료`} checked={r.checked} onChange={r.toggle} />
    <input aria-label="항목 이름" defaultValue={r.title} key={r.title} className={r.checked ? 'struck' : ''} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== r.title) onRename(r.id, v); else e.target.value = r.title }} />
    <button className="icon" aria-label="위로" disabled={!i} onClick={() => onMove(i, i - 1)}>↑</button><button className="icon" aria-label={`${r.title} 삭제`} onClick={() => confirm(`‘${r.title}’ 항목을 삭제할까요?`) && onDelete(r.id)}>✕</button></div>)}</>
}

function ActionDetail({ t, onClose, onEdit }: { t: Task; onClose: () => void; onEdit: () => void }) {
  const { store } = useStore()
  const [amount, setAmount] = useState(0)
  const [wish, setWish] = useState(false)
  const k = t.kpi!, p = progress(store, t), now = today()
  const logs = store.list<Log>('log').filter((l) => l.taskId === t.id).sort((a, b) => b.date.localeCompare(a.date))
  const items = itemsOf(store, t.id), checks = checksOn(store, t.id, now)
  const todos = wish ? store.list<Todo>('todo').filter((x) => x.taskId === t.id && x.wish).sort((a, b) => a.order - b.order) : todosOf(store, t.id)
  const numeric = k.type === 'count' || (k.type === 'daily' && k.target > 0 && !isMinutes(t))
  const swap = <T extends { order: number; id: string }>(kind: string, xs: T[]) => (a: number, b: number) => {
    const next = [...xs]; [next[a], next[b]] = [next[b], next[a]]
    store.put(kind, ...next.map((x, i) => ({ ...x, order: i })))
  }
  const manual = logs.find((l) => l.date === now && !k.target)
  return (
    <Sheet title={t.name} onClose={onClose} footer={<button className="ghost" onClick={onEdit}>목표 수정</button>}>
      {k.type === 'daily' ? <><WeekRow t={t} /><p className="hint">{p.note}</p></> : <><p className="big">{p.now.toLocaleString()}<em>{p.unit}</em></p><Meter pct={p.pct} /><p className="hint">{p.note}</p></>}
      {k.type === 'time' && <p className="hint">시간 기록에서 ‘{t.name}’을 기록하면 자동으로 올라갑니다.</p>}
      {k.type === 'daily' && !k.target && !t.list && <label className="check"><input type="checkbox" checked={dayDone(store, t, now)} disabled={dayDone(store, t, now) && !manual} onChange={() => (manual ? store.del(manual.id) : store.put('log', { id: uid(), taskId: t.id, date: now, value: 1 }))} />오늘 했어요</label>}
      {numeric && <Field label="한 만큼 더하기"><div className="row"><NumberInput label="한 양" value={amount} suffix={k.unit} onChange={setAmount} /><button className="chip" disabled={!amount} onClick={() => { store.put('log', { id: uid(), taskId: t.id, date: now, value: amount }); setAmount(0) }}>더하기</button></div>
        {logs.slice(0, 10).map((l) => <div className="line" key={l.id}><span>{dateLabel(l.date)}</span><span>{l.value.toLocaleString()} {k.unit}</span><button className="icon" aria-label="삭제" onClick={() => store.del(l.id)}>✕</button></div>)}</Field>}
      {t.list === 'daily' && <Field label={`${t.listLabel} (매일 새로 시작)`}>
        <Lines rows={items.map((i) => { const c = checks.find((x) => x.itemId === i.id); return { ...i, checked: !!c, toggle: () => (c ? store.del(c.id) : store.put('check', { id: checkId(i.id, now), itemId: i.id, taskId: t.id, date: now })) } })}
          onRename={(id, title) => store.put('item', { ...items.find((i) => i.id === id)!, title })} onDelete={(id) => store.del(id)} onMove={swap('item', items)} />
        <Adder placeholder="목록에 추가" onAdd={(title) => store.put('item', { id: uid(), taskId: t.id, title, order: Date.now() })} /></Field>}
      {t.list === 'todo' && <>
        {t.id === 'read' && <Seg label="책 목록" value={wish ? 'w' : 'r'} options={[['r', '읽을 책'], ['w', '위시리스트']]} onChange={(v) => setWish(v === 'w')} />}
        <Field label={wish ? '위시리스트 (체크하면 읽을 책으로 옮깁니다)' : t.listLabel ?? '할 일'}>
          <Lines rows={todos.map((x) => ({ ...x, checked: !!x.done, toggle: () => store.put('todo', wish ? { ...x, wish: undefined } : { ...x, done: x.done ? undefined : now, entryId: undefined }) }))}
            onRename={(id, title) => store.put('todo', { ...todos.find((i) => i.id === id)!, title })} onDelete={(id) => store.del(id)} onMove={swap('todo', todos)} />
          <Adder placeholder="목록에 추가" onAdd={(title) => store.put('todo', { id: uid(), taskId: t.id, title, order: Date.now(), ...(wish ? { wish: true } : {}) })} /></Field></>}
    </Sheet>
  )
}

function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const { store } = useStore()
  const d = toDate(today())
  const [g, set] = useState<Goal>(goal ?? { id: uid(), name: '', year: d.getFullYear(), quarter: Math.floor(d.getMonth() / 3) + 1, amount: 0 })
  return (
    <Sheet title={goal ? '목표 수정' : '목표 추가'} onClose={onClose} footer={<>{goal && <button className="ghost" onClick={() => { if (confirm('이 목표와 수입 내역을 삭제할까요? 연결된 행동은 남습니다.')) { store.del(goal.id, ...store.list<Income>('income').filter((i) => i.goalId === goal.id).map((i) => i.id)); onClose() } }}>삭제</button>}<button className="main" disabled={!g.name.trim()} onClick={() => { store.put('goal', { ...g, name: g.name.trim() }); onClose() }}>저장</button></>}>
      <Field label="목표 이름"><input aria-label="목표 이름" value={g.name} placeholder="예: 부업 시작하기" onChange={(e) => set({ ...g, name: e.target.value })} /></Field>
      <Field label="시기"><div className="row"><select aria-label="연도" value={g.year} onChange={(e) => set({ ...g, year: +e.target.value })}>{[...new Set([g.year, ...[0, 1, 2, 3].map((n) => d.getFullYear() + n)])].sort().map((y) => <option key={y} value={y}>{y}년</option>)}</select><select aria-label="분기" value={g.quarter} onChange={(e) => set({ ...g, quarter: +e.target.value })}>{[1, 2, 3, 4].map((q) => <option key={q} value={q}>{q}분기</option>)}</select></div></Field>
      <Field label="목표 금액 (선택)"><NumberInput label="목표 금액" value={g.amount} suffix="원" onChange={(amount) => set({ ...g, amount })} /></Field>
    </Sheet>
  )
}

function GoalCard({ g, onEdit }: { g: Goal; onEdit: () => void }) {
  const { store } = useStore()
  const [n, setN] = useState(0)
  const [note, setNote] = useState('')
  const log = store.list<Income>('income').filter((i) => i.goalId === g.id).sort((a, b) => b.date.localeCompare(a.date))
  const sum = log.reduce((a, i) => a + i.amount, 0)
  return (
    <div className="goal"><div className="row"><div><small>{g.year}년 {g.quarter}분기</small><h2>{g.name}</h2></div><button className="icon" aria-label={`${g.name} 수정`} onClick={onEdit}>✎</button></div>
      {g.amount > 0 && <><Meter pct={Math.min(100, (sum / g.amount) * 100)} /><small>{won(sum)} / {won(g.amount)}</small>
        <details><summary>수입 기록 ({log.length})</summary><div className="row"><NumberInput label="수입 금액" value={n} suffix="원" onChange={setN} /><input aria-label="수입 메모" placeholder="메모" value={note} onChange={(e) => setNote(e.target.value)} /><button className="chip" disabled={!n} onClick={() => { store.put('income', { id: uid(), goalId: g.id, date: today(), amount: n, note: note.trim() }); setN(0); setNote('') }}>추가</button></div>
          {log.map((i) => <div className="line" key={i.id}><span>{dateLabel(i.date)} {i.note}</span><span>{won(i.amount)}</span><button className="icon" aria-label="삭제" onClick={() => confirm('이 수입 기록을 삭제할까요?') && store.del(i.id)}>✕</button></div>)}</details></>}
    </div>
  )
}

export function GoalPage() {
  const { store } = useStore()
  const [area, setArea] = useState<Area>('wage')
  const [open, setOpen] = useState('')
  const [form, setForm] = useState<{ task?: Task; goalId?: string } | null>(null)
  const [goal, setGoal] = useState<Goal | true | null>(null)
  const all = tasks(store), acts = all.filter((t) => t.kpi && t.cat === area), goals = store.list<Goal>('goal').sort((a, b) => b.year - a.year || b.quarter - a.quarter)
  const cards = (xs: Task[]) => <div className="cards">{xs.map((t) => <ActionCard key={t.id} t={t} onOpen={() => setOpen(t.id)} />)}</div>
  const loose = area === 'wage' ? acts.filter((t) => !goals.some((g) => g.id === t.goalId)) : acts
  const cur = all.find((t) => t.id === open)
  const due = all.filter((t) => t.kpi?.type === 'daily' && t.kpi.days.includes(weekday(today())) && (!t.builtin || itemsOf(store, t.id).length))
  return (
    <>
      <div className="top"><h1>목표</h1></div>
      <Seg label="영역" value={area} options={(['wage', 'health', 'happy'] as Area[]).map((a) => [a, CAT_NAME[a]])} onChange={setArea} />
      {due.length > 0 && <p className="hint">오늘 할 반복 행동 {due.length}개 중 {due.filter((t) => dayDone(store, t, today())).length}개를 했습니다.</p>}
      {area === 'wage' && goals.map((g) => <section key={g.id}><GoalCard g={g} onEdit={() => setGoal(g)} />{cards(acts.filter((t) => t.goalId === g.id))}<button className="dashed" onClick={() => setForm({ goalId: g.id })}>이 목표에 행동 추가</button></section>)}
      {area === 'wage' && !goals.length && !loose.length && <p className="empty">시간의 가치를 높일 목표를 세우고, 필요한 행동을 추가해 보세요.</p>}
      {cards(loose)}
      <div className="row two">{area === 'wage' && <button className="ghost" onClick={() => setGoal(true)}>목표 추가</button>}<button className="ghost" onClick={() => setForm({})}>행동 추가</button></div>
      {cur && !form && <ActionDetail key={cur.id} t={cur} onClose={() => setOpen('')} onEdit={() => setForm({ task: cur })} />}
      {form && <TaskForm task={form.task} area={area} goalId={form.goalId} onClose={() => setForm(null)} />}
      {goal && <GoalForm goal={goal === true ? undefined : goal} onClose={() => setGoal(null)} />}
    </>
  )
}
