import { useState } from 'react'
import { CATS, CAT_NAME, CLS_NAME } from './catalog'
import { tasks } from './logic'
import { uid } from './store'
import { addDays, today, WEEK } from './time'
import type { Area, Cat, Cls, Goal, Kpi, KpiType, Task } from './types'
import { Field, NumberInput, Seg, Sheet, useStore } from './ui'

export const KPI_NAME: Record<KpiType, string> = { time: '시간 목표', daily: '매일 하기', count: '숫자 목표', task: '할 일 완료' }
const KPI_HINT: Record<KpiType, string> = {
  time: '기록한 시간이 쌓여 진행률이 오릅니다.', daily: '정한 요일마다 반복합니다.',
  count: '한 만큼 숫자를 더해 목표에 다가갑니다.', task: '목록을 만들고 체크한 만큼 진행률이 오릅니다.',
}

/** 과제 추가·수정. area가 있으면 목표 화면에서 여는 '행동 추가'로 동작한다. */
export function TaskForm({ task, area, goalId, onClose }: { task?: Task; area?: Area; goalId?: string; onClose: (saved?: Task) => void }) {
  const { store } = useStore()
  const [name, setName] = useState(task?.name ?? '')
  const [icon, setIcon] = useState(task?.icon ?? '🎯')
  const [cls, setCls] = useState<Cls>(task?.cls ?? 'prod')
  const [cat, setCat] = useState<Cat>(task?.cat ?? area ?? 'wage')
  const [goal, setGoal] = useState(task?.goalId ?? goalId ?? '')
  const [mantras, setMantras] = useState(task?.mantras ?? [])
  const [kpi, setKpi] = useState<Kpi | undefined>(task?.kpi ?? (area ? { type: 'time', target: 10, unit: '', days: [0, 1, 2, 3, 4, 5, 6], from: today(), to: addDays(today(), 30) } : undefined))
  const [err, setErr] = useState('')
  const [touched, touch] = useState(false)
  const k = (p: Partial<Kpi>) => setKpi({ ...kpi!, ...p })

  const save = () => {
    const n = name.trim()
    if (!n) return setErr('이름을 적어 주세요.')
    if (tasks(store).some((t) => t.name === n && t.id !== task?.id)) return setErr('같은 이름의 과제가 이미 있습니다.')
    if (kpi && (kpi.type === 'time' || kpi.type === 'count') && !kpi.target) return setErr('목표값을 적어 주세요.')
    if (kpi?.type === 'daily' && !kpi.days.length) return setErr('요일을 하나 이상 골라 주세요.')
    if (kpi?.from && kpi.to && kpi.to < kpi.from) return setErr('종료일이 시작일보다 빠릅니다.')
    const listy = kpi?.type === 'task' ? { list: 'todo' as const, listLabel: task?.listLabel ?? '할 일' } : task?.builtin ? { list: task.list, listLabel: task.listLabel } : { list: undefined, listLabel: undefined }
    const next: Task = { ...(task ?? { id: uid() }), name: n, icon: icon.trim() || '▫️', cls, cat, mantras: mantras.map((m) => m.trim()).filter(Boolean), kpi, goalId: cat === 'wage' && goal ? goal : undefined, ...listy }
    store.put('task', next)
    onClose(next)
  }
  const remove = () => {
    if (!confirm(`‘${task!.name}’ 과제를 숨길까요? 지난 기록은 그대로 남습니다.`)) return
    store.put('task', { ...task!, hidden: true })
    onClose()
  }
  return (
    <Sheet title={task ? '과제 수정' : area ? '행동 추가' : '과제 추가'} onClose={() => onClose()} touched={touched}
      footer={<>{task && <button className="ghost" onClick={remove}>숨기기</button>}<button className="main" onClick={save}>{task ? '저장' : '추가'}</button></>}>
      <div onChange={() => touch(true)}>
        <Field label="이름"><div className="row"><input className="emoji" aria-label="아이콘" value={icon} maxLength={8} onChange={(e) => setIcon(e.target.value)} /><input aria-label="과제 이름" value={name} placeholder="예: 피아노 연습" onChange={(e) => setName(e.target.value)} /></div></Field>
        {!area && !task?.builtin && <>
          <Field label="분류"><Seg label="분류" value={cls} options={(Object.keys(CLS_NAME) as Cls[]).map((c) => [c, CLS_NAME[c]])} onChange={(c) => { setCls(c); setCat(CATS[c][0]); if (c !== 'prod') setKpi(undefined) }} /></Field>
          {cls !== 'none' && <Field label="카테고리"><Seg label="카테고리" value={cat} options={CATS[cls].map((c) => [c, CAT_NAME[c]])} onChange={setCat} /></Field>}
        </>}
        {cat === 'wage' && store.list<Goal>('goal').length > 0 && <Field label="연결할 목표"><select aria-label="연결할 목표" value={goal} onChange={(e) => setGoal(e.target.value)}><option value="">없음</option>{store.list<Goal>('goal').map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>}

        {cls === 'prod' && !area && !task?.builtin && <label className="check"><input type="checkbox" checked={!!kpi} onChange={(e) => setKpi(e.target.checked ? { type: 'daily', target: 0, unit: '', days: [0, 1, 2, 3, 4, 5, 6], from: today(), to: '' } : undefined)} />목표로 관리하기</label>}
        {kpi && <>
          {!task?.builtin && <Field label="목표 방식"><Seg label="목표 방식" value={kpi.type} options={(Object.keys(KPI_NAME) as KpiType[]).map((x) => [x, KPI_NAME[x]])} onChange={(type) => { touch(true); k({ type, target: type === 'time' ? 10 : 0, unit: type === 'count' ? '개' : '' }) }} /><p className="hint">{KPI_HINT[kpi.type]}</p></Field>}
          {kpi.type === 'time' && <Field label="목표 시간"><NumberInput label="목표 시간" value={kpi.target} suffix="시간" onChange={(target) => k({ target })} /></Field>}
          {(kpi.type === 'count' || kpi.type === 'daily') && <Field label={kpi.type === 'daily' ? '하루 목표 (선택)' : '목표값'}><div className="row"><NumberInput label="목표값" value={kpi.target} onChange={(target) => k({ target })} /><input aria-label="단위" value={kpi.unit} placeholder="단위 (개, 분, 쪽)" onChange={(e) => k({ unit: e.target.value.trim() })} /></div>
            {kpi.type === 'daily' && <p className="hint">비워 두면 했는지만 봅니다. 단위를 ‘분’으로 하면 기록한 시간이 자동으로 쌓입니다.</p>}</Field>}
          {kpi.type === 'daily' && <Field label="요일"><div className="week">{WEEK.map((w, i) => <button key={w} type="button" aria-pressed={kpi.days.includes(i)} onClick={() => { touch(true); k({ days: kpi.days.includes(i) ? kpi.days.filter((d) => d !== i) : [...kpi.days, i].sort() }) }}>{w}</button>)}</div></Field>}
          {!task?.builtin && <Field label="기한"><div className="row"><input type="date" aria-label="시작일" value={kpi.from} onChange={(e) => k({ from: e.target.value })} /><span>–</span><input type="date" aria-label="종료일" value={kpi.to} onChange={(e) => k({ to: e.target.value })} /></div></Field>}
        </>}
        <Field label="기록할 때 받을 질문 (최대 5개)">
          {mantras.map((m, i) => <div className="row" key={i}><input aria-label={`질문 ${i + 1}`} value={m} placeholder="예: 가장 막혔던 부분은?" onChange={(e) => setMantras(mantras.map((x, j) => (j === i ? e.target.value : x)))} /><button type="button" className="icon" aria-label={`질문 ${i + 1} 삭제`} onClick={() => { touch(true); setMantras(mantras.filter((_, j) => j !== i)) }}>✕</button></div>)}
          {mantras.length < 5 && <button type="button" className="dashed" onClick={() => setMantras([...mantras, ''])}>질문 추가</button>}
        </Field>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
    </Sheet>
  )
}
