import { Plus, Star, X } from 'lucide-react'
import { useState } from 'react'
import { CATS, CAT_NAME, CLS_NAME } from './catalog'
import { ICON_CHOICES, TaskIcon } from './icons'
import { taskMap, tasks } from './logic'
import { uid } from './store'
import { addDays, today, WEEK } from './time'
import type { Area, Cat, Cls, Goal, Kpi, KpiType, Task } from './types'
import { Field, NumberInput, Seg, Sheet, useStore } from './ui'

export const KPI_NAME: Record<KpiType, string> = { time: '시간 달성', daily: '매일 하기', count: '수치 달성', task: '할 일 완료' }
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
  const [fav, setFav] = useState(!!task?.fav)
  const [icons, setIcons] = useState(false)
  const k = (p: Partial<Kpi>) => setKpi({ ...kpi!, ...p })

  const save = () => {
    const n = name.trim()
    if (!n) return setErr('이름을 적어 주세요.')
    if (tasks(store).some((t) => t.name === n && t.id !== task?.id)) return setErr('같은 이름의 과제가 이미 있습니다.')
    if (kpi && (kpi.type === 'time' || kpi.type === 'count') && !kpi.target) return setErr('목표값을 적어 주세요.')
    if (kpi?.type === 'daily' && !kpi.days.length) return setErr('요일을 하나 이상 골라 주세요.')
    if (kpi?.from && kpi.to && kpi.to < kpi.from) return setErr('종료일이 시작일보다 빠릅니다.')
    const listy = kpi?.type === 'task' ? { list: 'todo' as const, listLabel: task?.listLabel ?? '할 일' } : task?.builtin ? { list: task.list, listLabel: task.listLabel } : { list: undefined, listLabel: undefined }
    const next: Task = { ...(task ?? { id: uid() }), name: n, icon: icon.trim() || '▫️', cls, cat, fav, mantras: mantras.map((m) => m.trim()).filter(Boolean), kpi, goalId: cat === 'wage' && goal ? goal : undefined, ...listy }
    store.put('task', next)
    onClose(next)
  }
  const remove = () => {
    if (!confirm(`‘${task!.name}’ 과제를 숨길까요? 지난 기록은 그대로 남습니다.`)) return
    store.put('task', { ...task!, hidden: true })
    onClose()
  }
  const noun = area ? '행동' : '과제'
  const title = task ? `${noun} 수정` : area ? '새 행동 추가' : '과제 추가'
  const goals = store.list<Goal>('goal')
  return (
    <Sheet title={title} onClose={() => onClose()} touched={touched}
      footer={<>{task && <button className="link" onClick={remove}>숨기기</button>}<button className={task ? 'main' : 'main full'} onClick={save}>{task ? '저장' : '추가'}</button></>}>
      <div className={area ? 'under' : ''} onChange={() => touch(true)}>
        <Field label={`${noun}${area ? ' 이름' : '명'}`}><input aria-label="과제 이름" value={name} placeholder="예: 피아노 연습" onChange={(e) => setName(e.target.value)} />
          {!area && <label className="check"><input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} />즐겨찾기</label>}</Field>
        <Field label="아이콘"><button type="button" className="iconbox" aria-label="아이콘 고르기" aria-expanded={icons} onClick={() => setIcons(!icons)}><TaskIcon icon={icon} size={30} /></button>
          {icons && <><div className="iconpick">{ICON_CHOICES.map((x) => <button key={x} type="button" aria-label={`아이콘 ${x}`} aria-pressed={x === icon} onClick={() => { touch(true); setIcon(x); setIcons(false) }}><TaskIcon icon={x} /></button>)}</div>
            <input aria-label="이모지 아이콘" placeholder="다른 이모지 직접 넣기" maxLength={8} onChange={(e) => e.target.value.trim() && setIcon(e.target.value.trim())} /></>}</Field>
        {!area && !task?.builtin && <>
          <Field label="생산성"><div className="radios">{(Object.keys(CLS_NAME) as Cls[]).map((c) => <label className="check" key={c}><input type="radio" name="cls" checked={cls === c} onChange={() => { setCls(c); setCat(CATS[c][0]); if (c !== 'prod') setKpi(undefined) }} />{CLS_NAME[c]}</label>)}</div></Field>
          {cls !== 'none' && <Field label="카테고리 (필수 선택)"><Seg label="카테고리" value={cat} options={CATS[cls].map((c) => [c, CAT_NAME[c]])} onChange={setCat} /></Field>}
        </>}
        {cat === 'wage' && goals.length > 0 && <Field label="연결할 목표"><select aria-label="연결할 목표" value={goal} onChange={(e) => setGoal(e.target.value)}><option value="">없음</option>{goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>}

        {cls === 'prod' && !area && !task?.builtin && <div className="field"><label className="check"><input type="checkbox" checked={!!kpi} onChange={(e) => setKpi(e.target.checked ? { type: 'daily', target: 0, unit: '', days: [0, 1, 2, 3, 4, 5, 6], from: today(), to: '' } : undefined)} />{CAT_NAME[cat]} 화면에서 목표로 관리하기</label></div>}
        {kpi && <>
          {!task?.builtin && <Field label="수치화 방식"><Seg label="수치화 방식" value={kpi.type} options={(Object.keys(KPI_NAME) as KpiType[]).map((x) => [x, KPI_NAME[x]])} onChange={(type) => { touch(true); k({ type, target: type === 'time' ? 10 : 0, unit: type === 'count' ? '개' : '' }) }} /><p className="hint">{KPI_HINT[kpi.type]}</p></Field>}
          {kpi.type === 'time' && <Field label="목표 시간"><NumberInput label="목표 시간" value={kpi.target} suffix="시간" onChange={(target) => k({ target })} /></Field>}
          {(kpi.type === 'count' || kpi.type === 'daily') && <Field label={kpi.type === 'daily' ? '하루 목표 (선택)' : '목표값'}><div className="row"><NumberInput label="목표값" value={kpi.target} onChange={(target) => k({ target })} /><input aria-label="단위" value={kpi.unit} placeholder="단위 (개, 분, 쪽)" onChange={(e) => k({ unit: e.target.value.trim() })} /></div>
            {kpi.type === 'daily' && <p className="hint">비워 두면 했는지만 봅니다. 단위를 ‘분’으로 하면 기록한 시간이 자동으로 쌓입니다.</p>}</Field>}
          {kpi.type === 'daily' && <Field label="요일"><div className="week">{WEEK.map((w, i) => <button key={w} type="button" aria-pressed={kpi.days.includes(i)} onClick={() => { touch(true); k({ days: kpi.days.includes(i) ? kpi.days.filter((d) => d !== i) : [...kpi.days, i].sort() }) }}>{w}</button>)}</div></Field>}
          {!task?.builtin && <Field label="기한"><div className="row dates"><input type="date" aria-label="시작일" value={kpi.from} onChange={(e) => k({ from: e.target.value })} /><span>–</span><input type="date" aria-label="종료일" value={kpi.to} onChange={(e) => k({ to: e.target.value })} /></div></Field>}
        </>}
        <div className="field">
          <label className="check"><input type="checkbox" checked={mantras.length > 0} onChange={(e) => setMantras(e.target.checked ? [''] : [])} />만트라 추가하기</label>
          {mantras.length > 0 && <><p className="hint">기록할 때마다 스스로 답할 질문입니다. 5개까지 넣을 수 있습니다.</p>
            {mantras.map((m, i) => <div className="row" key={i}><input aria-label={`만트라 ${i + 1}`} value={m} placeholder="예: 가장 막혔던 부분은?" onChange={(e) => setMantras(mantras.map((x, j) => (j === i ? e.target.value : x)))} /><button type="button" className="icon" aria-label={`만트라 ${i + 1} 삭제`} onClick={() => { touch(true); setMantras(mantras.filter((_, j) => j !== i)) }}><X size={18} aria-hidden /></button></div>)}
            {mantras.length < 5 && <button type="button" className="round center" aria-label="만트라 더하기" onClick={() => setMantras([...mantras, ''])}><Plus size={18} aria-hidden /></button>}</>}
        </div>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
    </Sheet>
  )
}

export function TaskList({ onClose }: { onClose: () => void }) {
  const { store } = useStore()
  const [cls, setCls] = useState<Cls | 'all' | 'hidden'>('all')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Task | true | null>(null)
  const all = [...taskMap(store).values()]
  const list = all.filter((t) => (cls === 'hidden' ? t.hidden : !t.hidden && (cls === 'all' || t.cls === cls)) && (t.name + CAT_NAME[t.cat]).includes(q.trim()))
  if (edit) return <TaskForm task={edit === true ? undefined : edit} onClose={() => setEdit(null)} />
  return (
    <Sheet title="과제 설정" onClose={onClose}>
      <button className="dashed strong" onClick={() => setEdit(true)}>+ 과제 추가하기</button>
      <Seg label="분류" value={cls} options={[['all', '전체'], ...(Object.keys(CLS_NAME) as Cls[]).map((c) => [c, CLS_NAME[c]] as [Cls, string]), ...(all.some((t) => t.hidden) ? [['hidden', '숨김'] as ['hidden', string]] : [])]} onChange={setCls} />
      <input type="search" aria-label="과제 검색" placeholder="과제명, 카테고리 검색" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.map((t) => <div className="row" key={t.id}><button className="taskrow" onClick={() => (t.hidden ? store.put('task', { ...t, hidden: false }) : setEdit(t))}><TaskIcon icon={t.icon} />{t.name}<small>{t.hidden ? '다시 보이기' : CAT_NAME[t.cat]}</small></button>
        {!t.hidden && <button className={`icon fav ${t.fav ? 'on' : ''}`} aria-label={`${t.name} 즐겨찾기`} aria-pressed={!!t.fav} onClick={() => store.put('task', { ...t, fav: !t.fav })}><Star size={20} fill="currentColor" strokeWidth={0} aria-hidden /></button>}</div>)}
      {!list.length && <p className="empty">해당하는 과제가 없습니다.</p>}
    </Sheet>
  )
}
