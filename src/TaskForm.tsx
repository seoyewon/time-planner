import { Plus, Star, X } from 'lucide-react'
import { useState } from 'react'
import { CATS, CAT_NAME, CLS_NAME, COLORS } from './catalog'
import { Badges } from './EntryForm'
import { ICON_CHOICES, TaskIcon } from './icons'
import { taskMap, tasks } from './logic'
import { uid } from './store'
import { addDays, today, WEEK } from './time'
import type { Area, Cat, Cls, Goal, Kpi, KpiType, Task } from './types'
import { DateInput, Field, NumberInput, SearchBox, Seg, Sheet, useStore } from './ui'

export const KPI_NAME: Record<KpiType, string> = { time: '시간 목표', daily: '매일 하기', task: '할 일 완료', count: '목표 도달' }
const KPI_HINT: Record<KpiType, string> = {
  time: '기록한 시간이 쌓여 진행률이 오릅니다.', daily: '정한 요일마다 반복합니다.',
  count: '한 만큼 숫자를 더해 목표에 다가갑니다.', task: '목록을 만들고 체크한 만큼 진행률이 오릅니다.',
}

/** 과제 추가·수정. area가 있으면 목표 화면에서 여는 '행동 추가', action이면 카테고리도 고르는 '행동 추가'로 동작한다. */
export function TaskForm({ task, area, action, goalId, onClose }: { task?: Task; area?: Area; action?: boolean; goalId?: string; onClose: (saved?: Task) => void }) {
  const { store } = useStore()
  const [name, setName] = useState(task?.name ?? '')
  const [icon, setIcon] = useState(task?.icon ?? '🎯')
  const [cls, setCls] = useState<Cls>(task?.cls ?? 'prod')
  const [cat, setCat] = useState<Cat>(task?.cat ?? area ?? 'wage')
  const [goal, setGoal] = useState(task?.goalId ?? goalId ?? '')
  const [mantras, setMantras] = useState(task?.mantras ?? [])
  const [kpi, setKpi] = useState<Kpi | undefined>(task?.kpi ?? (area || action ? { type: action ? 'daily' : 'time', target: action ? 0 : 10, unit: '', days: [0, 1, 2, 3, 4, 5, 6], from: today(), to: action ? '' : addDays(today(), 30) } : undefined))
  const [err, setErr] = useState('')
  const [touched, touch] = useState(false)
  const [fav, setFav] = useState(!!task?.fav)
  const [icons, setIcons] = useState(false)
  const [color, setColor] = useState(task?.color ?? '')
  const [palette, setPalette] = useState(false)
  const [state, setState] = useState<'todo' | 'doing' | 'done'>(task?.state ?? 'doing')
  const k = (p: Partial<Kpi>) => setKpi({ ...kpi!, ...p })

  const save = () => {
    const n = name.trim()
    if (!n) return setErr('이름을 적어 주세요.')
    if (tasks(store).some((t) => t.name === n && t.id !== task?.id)) return setErr('같은 이름의 과제가 이미 있습니다.')
    if (kpi && (kpi.type === 'time' || kpi.type === 'count') && !kpi.target) return setErr('목표값을 적어 주세요.')
    if (kpi?.type === 'daily' && !kpi.days.length) return setErr('요일을 하나 이상 골라 주세요.')
    if (kpi?.from && kpi.to && kpi.to < kpi.from) return setErr('종료일이 시작일보다 빠릅니다.')
    const listy = kpi?.type === 'task' ? { list: 'todo' as const, listLabel: task?.listLabel ?? '할 일' } : task?.builtin ? { list: task.list, listLabel: task.listLabel } : { list: undefined, listLabel: undefined }
    const next: Task = { ...(task ?? { id: uid() }), name: n, icon: icon.trim() || '▫️', cls, cat, fav, color: color || undefined, state: kpi && state !== 'doing' ? state : undefined, mantras: mantras.map((m) => m.trim()).filter(Boolean), kpi, goalId: cat === 'wage' && goal ? goal : undefined, ...listy }
    store.put('task', next)
    onClose(next)
  }
  const remove = () => {
    if (!confirm(`‘${task!.name}’ 과제를 숨길까요? 지난 기록은 그대로 남습니다.`)) return
    store.put('task', { ...task!, hidden: true })
    onClose()
  }
  const act = area || action, noun = act ? '행동' : '과제'
  const title = task ? `${noun} 수정` : act ? '새 행동 추가' : '과제 추가'
  const goals = store.list<Goal>('goal')
  return (
    <Sheet title={title} onClose={() => onClose()} touched={touched}
      footer={<>{task && <button className="link" onClick={remove}>숨기기</button>}<button className="main" onClick={save}>{task ? '저장' : '추가'}</button></>}>
      <div onChange={() => touch(true)}>
        <Field label={`${noun}${act ? ' 이름' : '명'}`}><input aria-label="과제 이름" value={name} placeholder="예: 피아노 연습" onChange={(e) => setName(e.target.value)} />
          {!act && <label className="check"><input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} />즐겨찾기</label>}</Field>
        <Field label="아이콘"><button type="button" className="iconbox" aria-label="아이콘 고르기" aria-expanded={icons} onClick={() => setIcons(!icons)}><TaskIcon icon={icon} size={30} /></button>
          {icons && <><div className="iconpick">{ICON_CHOICES.map((x) => <button key={x} type="button" aria-label={`아이콘 ${x}`} aria-pressed={x === icon} onClick={() => { touch(true); setIcon(x); setIcons(false) }}><TaskIcon icon={x} /></button>)}</div>
            <input aria-label="이모지 아이콘" placeholder="다른 이모지 직접 넣기" maxLength={8} onChange={(e) => e.target.value.trim() && setIcon(e.target.value.trim())} /></>}</Field>
        {!act && <div className="field inline colorline"><b>과제색</b><button type="button" className="color" aria-label="과제색 고르기" aria-expanded={palette} style={{ background: color || '#f0f0ee' }} onClick={() => setPalette(!palette)} />
          {palette && <div className="chips">{COLORS.map((c, i) => <button key={c} type="button" className="color" aria-label={`색 ${i + 1}`} aria-pressed={c === color} style={{ background: c }} onClick={() => { touch(true); setColor(c); setPalette(false) }} />)}</div>}</div>}
        {!area && !task?.builtin && <>
          {!action && <Field label="생산성"><div className="radios">{(Object.keys(CLS_NAME) as Cls[]).map((c) => <label className="check" key={c}><input type="radio" name="cls" checked={cls === c} onChange={() => { setCls(c); setCat(CATS[c][0]); if (c !== 'prod') setKpi(undefined) }} />{CLS_NAME[c]}</label>)}</div></Field>}
          {cls !== 'none' && <Field label="카테고리 (필수 선택)"><div className="square"><Seg label="카테고리" value={cat} options={CATS[cls].map((c) => [c, CAT_NAME[c]])} onChange={setCat} /></div></Field>}
        </>}
        {cat === 'wage' && goals.length > 0 && <Field label="연결할 목표"><select aria-label="연결할 목표" value={goal} onChange={(e) => setGoal(e.target.value)}><option value="">없음</option>{goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>}

        {cls === 'prod' && !act && !task?.builtin && <div className="field"><label className="check"><input type="checkbox" checked={!!kpi} onChange={(e) => setKpi(e.target.checked ? { type: 'daily', target: 0, unit: '', days: [0, 1, 2, 3, 4, 5, 6], from: today(), to: '' } : undefined)} />{CAT_NAME[cat]} 화면에서 목표로 관리하기</label></div>}
        {kpi && <>
          {!task?.builtin && <Field label="수치화 방식"><div className="radios four">{(Object.keys(KPI_NAME) as KpiType[]).map((type) => <label className="check" key={type}><input type="radio" name="kpi" checked={kpi.type === type} onChange={() => k({ type, target: type === 'time' ? 10 : 0, unit: type === 'count' ? '개' : '' })} />{KPI_NAME[type]}</label>)}</div><p className="hint">{KPI_HINT[kpi.type]}</p></Field>}
          {kpi.type === 'time' && <Field label="목표 시간"><NumberInput label="목표 시간" value={kpi.target} suffix="시간" onChange={(target) => k({ target })} /></Field>}
          {(kpi.type === 'count' || kpi.type === 'daily') && <Field label={kpi.type === 'daily' ? '하루 목표 (선택)' : '목표값'}><div className="row"><NumberInput label="목표값" value={kpi.target} onChange={(target) => k({ target })} /><input aria-label="단위" value={kpi.unit} placeholder="단위 (개, 분, 쪽)" onChange={(e) => k({ unit: e.target.value.trim() })} /></div>
            {kpi.type === 'daily' && <p className="hint">비워 두면 했는지만 봅니다. 단위를 ‘분’으로 하면 기록한 시간이 자동으로 쌓입니다.</p>}</Field>}
          {kpi.type === 'daily' && <Field label="요일"><div className="week">{WEEK.map((w, i) => <button key={w} type="button" aria-pressed={kpi.days.includes(i)} onClick={() => { touch(true); k({ days: kpi.days.includes(i) ? kpi.days.filter((d) => d !== i) : [...kpi.days, i].sort() }) }}>{w}</button>)}</div></Field>}
          {!task?.builtin && <Field label="기한"><div className="pair"><div><span className="label">시작일</span><DateInput label="시작일" value={kpi.from} onChange={(from) => { touch(true); k({ from }) }} /></div><div><span className="label">마감일</span><DateInput label="마감일" value={kpi.to} onChange={(to) => { touch(true); k({ to }) }} /></div></div>
            <div className="chips mid">{([['오늘', 0], ['+14일', 14], ['+30일', 30], ['평생', -1]] as const).map(([n, add]) => { const to = add < 0 ? '' : addDays(kpi.from || today(), add); return <button key={n} type="button" className="chip soft" aria-pressed={kpi.to === to} onClick={() => { touch(true); k({ from: kpi.from || today(), to }) }}>{n}</button> })}</div></Field>}
          <Field label="진행 상태"><div className="even"><Seg label="진행 상태" value={state} options={[['todo', '진행 전'], ['doing', '진행중'], ['done', '완료']]} onChange={(v) => { touch(true); setState(v) }} /></div></Field>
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
  const list = all.filter((t) => (cls === 'hidden' ? t.hidden : !t.hidden && (cls === 'all' || t.cls === cls)) && (t.name + CAT_NAME[t.cat]).includes(q.trim())).sort((x, y) => Number(!!y.fav) - Number(!!x.fav) || Number(!!y.kpi) - Number(!!x.kpi))
  if (edit) return <TaskForm task={edit === true ? undefined : edit} onClose={() => setEdit(null)} />
  return (
    <Sheet title="과제 설정" onClose={onClose}>
      <button className="dashed strong" onClick={() => setEdit(true)}>과제 추가하기</button>
      <div className="even dark"><Seg label="분류" value={cls} options={[['all', '전체'], ...(Object.keys(CLS_NAME) as Cls[]).map((c) => [c, CLS_NAME[c]] as [Cls, string]), ...(all.some((t) => t.hidden) ? [['hidden', '숨김'] as ['hidden', string]] : [])]} onChange={setCls} /></div>
      <SearchBox label="과제 검색" hint="과제명·카테고리 검색" value={q} onChange={setQ} />
      {list.length > 0 && <div className="tasklist">{list.map((t) => <div className="row" key={t.id}><button className="taskrow" onClick={() => (t.hidden ? store.put('task', { ...t, hidden: false }) : setEdit(t))}><TaskIcon icon={t.icon} size={44} />{t.name}<small>{t.hidden ? '다시 보이기' : <><Badges t={t} />{CAT_NAME[t.cat]}</>}</small></button>
        {!t.hidden && <button className={`icon fav ${t.fav ? 'on' : ''}`} aria-label={`${t.name} 즐겨찾기`} aria-pressed={!!t.fav} onClick={() => store.put('task', { ...t, fav: !t.fav })}><Star size={18} fill="currentColor" strokeWidth={0} aria-hidden /></button>}</div>)}</div>}
      {!list.length && <p className="empty">해당하는 과제가 없습니다.</p>}
    </Sheet>
  )
}
