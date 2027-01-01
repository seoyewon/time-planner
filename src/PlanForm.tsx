import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { COLORS } from './catalog'
import { Memo, TaskSelect, When, type Draft } from './EntryForm'
import { average, overlaps, split, taskOf, todosOf } from './logic'
import { uid } from './store'
import { dur, hm } from './time'
import type { Plan, Template, Todo } from './types'
import { Adder, Field, Sheet, useStore } from './ui'

export function PlanForm({ draft, onClose, onLog }: { draft: Partial<Plan> & { date: string }; onClose: () => void; onLog: (d: Draft) => void }) {
  const { store } = useStore()
  const [p, setP] = useState(draft)
  const [start, setStart] = useState<number | null>(draft.start ?? null)
  const [end, setEnd] = useState<number | null>(draft.end ?? null)
  const [palette, setPalette] = useState(false)
  const [adding, setAdding] = useState(false)
  const [touched, touch] = useState(false)
  const [err, setErr] = useState('')
  const set = (x: Partial<Plan>) => { touch(true); setErr(''); setP((c) => ({ ...c, ...x })) }
  const t = taskOf(store, p.taskId ?? ''), avg = average(store, t.id)
  const plans = store.list<Plan>('plan')
  const color = p.color ?? t.color ?? [...plans].reverse().find((x) => x.taskId === t.id)?.color ?? COLORS[[...t.id].reduce((a, c) => a + c.charCodeAt(0), 0) % (COLORS.length - 1)]
  const chosen = p.todos ?? []
  const save = () => {
    if (!t.id) return setErr('과제를 골라 주세요.')
    if (start === null || end === null || start === end || start >= 1440) return setErr('시작과 종료 시각을 확인해 주세요.')
    const parts = split(p.date, start, end)
    if (parts.some((x) => overlaps(plans.filter((y) => y.date === x.date), x.start, x.end, p.id))) return setErr('다른 일정과 시간이 겹칩니다.')
    store.put('plan', ...parts.map((x, i) => ({ ...p, ...x, color, id: i ? uid() : p.id ?? uid() })))
    onClose()
  }
  const todos = t.list === 'todo' ? todosOf(store, t.id).filter((x) => !x.done && !chosen.some((c) => c.id === x.id)) : []
  return (
    <Sheet title={p.id ? '예상 일정 수정' : '예상 일정 추가'} onClose={onClose} touched={touched}
      footer={<>{p.id && <button className="link" onClick={() => { if (confirm('이 일정을 삭제할까요?')) { store.del(p.id!); onClose() } }}>삭제</button>}
        {p.id && <button className="link" onClick={() => onLog({ date: p.date, start: draft.start, end: draft.end, taskId: t.id, done: chosen, memo: p.memo })}>이대로 기록하기</button>}<button className="main" onClick={save}>{p.id ? '저장' : '등록'}</button></>}>
      <TaskSelect t={t} label="이 시간에 할 행동" onPick={(n) => { if (n.id !== t.id) set({ taskId: n.id, todos: [], color: undefined }) }} />
      {t.id && <div className="field inline colorline">{avg > 0 ? <p>최근 30일 평균 <b className="plus">{dur(avg)}</b> 걸렸어요</p> : <b>과제색</b>}<button type="button" className="color" aria-label="과제색 고르기" aria-expanded={palette} style={{ background: color }} onClick={() => setPalette(!palette)} />
        {palette && <div className="chips">{COLORS.map((c, i) => <button key={c} type="button" className="color" aria-label={`색 ${i + 1}`} aria-pressed={c === color} style={{ background: c }} onClick={() => { set({ color: c }); setPalette(false) }} />)}</div>}</div>}
      <When date={p.date} start={start} end={end} others={plans.filter((x) => x.date === p.date && x.id !== p.id)} onDate={(date) => set({ date })} hint={start !== null && end !== null && start !== end ? dur((end - start + 1440) % 1440 || 1440) : undefined}
        onTime={(a, b) => { if (a !== start || b !== end) { touch(true); setErr('') } setStart(a); setEnd(b) }} />
      {t.list === 'todo' && <div className="field duo">
        <div role="group" aria-label="할 일 목록"><div className="lab"><b>{t.listLabel ?? '할 일'} 목록</b><button type="button" className="sq" aria-label={`${t.listLabel ?? '할 일'} 추가`} onClick={() => setAdding(!adding)}><Plus size={18} aria-hidden /></button></div>
          {adding && <Adder focus placeholder="할 일" onAdd={(title) => store.put('todo', { id: uid(), taskId: t.id, title, order: Date.now() })} />}
          {todos.map((x: Todo) => <label className="check" key={x.id}><input type="checkbox" checked={false} onChange={() => set({ todos: [...chosen, { id: x.id, title: x.title }] })} />{x.title}</label>)}
          {!todos.length && <p className="hint">{chosen.length ? '모두 옮겼습니다.' : '+ 버튼으로 추가하세요.'}</p>}</div>
        <div className="panel" role="group" aria-label="이 시간에 할 일 목록"><div className="lab"><b>이 시간에 할 일</b></div>{chosen.map((c) => <div className="check" key={c.id}><span>{c.title}</span><button type="button" className="icon" aria-label={`${c.title} 빼기`} onClick={() => set({ todos: chosen.filter((x) => x.id !== c.id) })}><X size={16} aria-hidden /></button></div>)}{!chosen.length && <p className="hint">왼쪽에서 체크하면 여기로 옵니다.</p>}</div>
      </div>}
      <Memo label="메모" value={p.memo ?? ''} onChange={(memo) => set({ memo })} />
      {err && <p className="error" role="alert">{err}</p>}
    </Sheet>
  )
}

export function Templates({ mode, date, onClose }: { mode: 'save' | 'apply'; date: string; onClose: () => void }) {
  const { store } = useStore()
  const [name, setName] = useState('')
  const plans = store.list<Plan>('plan').filter((p) => p.date === date).sort((a, b) => a.start - b.start)
  const all = store.list<Template>('template')
  const save = () => {
    const n = name.trim(), old = all.find((t) => t.name === n)
    if (!n || (old && !confirm(`‘${n}’ 템플릿을 지금 일정으로 바꿀까요?`))) return
    store.put('template', { id: old?.id ?? uid(), name: n, items: plans.map(({ start, end, taskId, color, memo }) => ({ start, end, taskId, color, memo })) })
    onClose()
  }
  const apply = (t: Template) => {
    if (plans.length && !confirm('이 날의 예상 일정을 템플릿으로 바꿀까요?')) return
    store.del(...plans.map((p) => p.id))
    store.put('plan', ...t.items.map((i) => ({ ...i, id: uid(), date })))
    onClose()
  }
  return mode === 'save' ? (
    <Sheet title="템플릿 저장" onClose={onClose} footer={<><button className="link" onClick={onClose}>취소</button><button className="main" disabled={!name.trim() || !plans.length} onClick={save}>저장</button></>}>
      <p className="hint">이 날의 예상 일정을 저장해 두면 다른 날에 한 번에 불러올 수 있습니다.</p>
      <Field label="템플릿 이름"><input aria-label="템플릿 이름" value={name} placeholder="예: 평일" onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="저장할 일정">{plans.length ? <div className="panel">{plans.map((p) => <p key={p.id}><small>{hm(p.start)}–{hm(p.end)}</small> {taskOf(store, p.taskId).name}</p>)}</div> : <p className="empty">저장할 예상 일정이 없습니다.</p>}</Field>
    </Sheet>
  ) : (
    <Sheet title="템플릿 적용" onClose={onClose}>
      <button className="dashed" disabled={!plans.length} onClick={() => { if (confirm('이 날의 예상 일정을 모두 지울까요?')) { store.del(...plans.map((p) => p.id)); onClose() } }}>이 날 일정 비우기</button>
      {all.map((t) => <div className="row boxed" key={t.id}><button className="taskrow" onClick={() => apply(t)}>{t.name}<small>{t.items.length}개 일정</small></button><button className="icon" aria-label={`${t.name} 삭제`} onClick={() => confirm(`‘${t.name}’ 템플릿을 삭제할까요?`) && store.del(t.id)}><X size={18} aria-hidden /></button></div>)}
      {!all.length && <p className="empty">저장한 템플릿이 없습니다. 하루를 계획한 뒤 ‘템플릿 저장’을 눌러 주세요.</p>}
    </Sheet>
  )
}
