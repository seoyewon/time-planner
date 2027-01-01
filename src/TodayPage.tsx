import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useState } from 'react'
import { Detail } from './AreaPage'
import { CAT_NAME } from './catalog'
import { TaskIcon } from './icons'
import { actionsOn, checkId, checksOn, dayDone, itemsOf, progress, tasks, todosOf, weekOf } from './logic'
import { uid } from './store'
import { TaskForm } from './TaskForm'
import { addDays, dateLabel, days, range, shift, toDate, today, WEEK, weekday, weekStart } from './time'
import type { Log, Task } from './types'
import { Donut, Expand, PageHead, Sheet, Tabs, useLocal, useStore, useWide } from './ui'

/** 오늘의 행동: 대시보드 가운데 칸과 전체 화면이 함께 쓴다 */
export function TodayPanel({ date, setDate, full }: { date: string; setDate: (d: string) => void; full?: boolean }) {
  const { store } = useStore()
  const [open, setOpen] = useState<Task | null>(null)
  const [form, setForm] = useState(false)
  const now = today(), acts = actionsOn(store, date).map((t) => ({ t, ok: dayDone(store, t, date) })), ok = acts.filter((x) => x.ok).length
  /** 체크만으로 끝낼 수 있는 행동은 바로 바꾸고, 양이나 목록이 필요한 행동은 창을 연다 */
  const toggle = (t: Task, done: boolean) => {
    const items = t.list === 'daily' ? itemsOf(store, t.id) : [], checks = checksOn(store, t.id, date), logs = store.list<Log>('log').filter((l) => l.taskId === t.id && l.date === date)
    if (date > now || t.kpi!.type !== 'daily' || t.kpi!.target || t.list === 'todo') return setOpen(t)
    if (!done) return items.length ? store.put('check', ...items.filter((i) => !checks.some((c) => c.itemId === i.id)).map((i) => ({ id: checkId(i.id, date), itemId: i.id, taskId: t.id, date }))) : store.put('log', { id: uid(), taskId: t.id, date, value: 1 })
    const mine = [...checks.filter((c) => !c.entryId), ...logs].map((x) => x.id)
    if (mine.length) store.del(...mine)
    else setOpen(t)
  }
  return (
    <section className={`pane todaypane ${full ? 'full' : ''}`} aria-label="오늘의 행동">
      {!full && <><Expand to="report" name="오늘의 행동" /><h2>오늘의 행동</h2></>}
      <div className="ring"><button aria-label="전날 행동" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={22} strokeWidth={1.6} aria-hidden /></button>
        <Donut size={130} width={12} label={`${acts.length}개 중 ${ok}개 완료`} slices={[{ name: '완료', v: ok, color: '#111' }, { name: '남음', v: acts.length - ok, color: '#e4e4e4' }]}><b>{ok}</b><small>/ {acts.length}</small></Donut>
        <button aria-label="다음날 행동" onClick={() => setDate(addDays(date, 1))}><ChevronRight size={22} strokeWidth={1.6} aria-hidden /></button></div>
      <p className="ringnote">{date !== now && <button className="link" onClick={() => setDate(now)}>{dateLabel(date)}</button>} {acts.length ? Math.round((ok / acts.length) * 100) : 0}% · {acts.length - ok}개 남음</p>
      <div className="acts">{acts.map(({ t, ok }) => <div key={t.id} className={ok ? 'ok' : ''}><button aria-label={`${t.name} ${ok ? '완료 취소' : '완료'}`} aria-pressed={ok} onClick={() => toggle(t, ok)}>{ok ? <Check size={19} strokeWidth={2.4} aria-hidden /> : <X size={19} strokeWidth={1.8} aria-hidden />}</button><button onClick={() => setOpen(t)}>{t.name}</button></div>)}
        {!acts.length && <p className="empty">이 날 할 행동이 없습니다.</p>}</div>
      <button className="dashed tall" onClick={() => setForm(true)}>오늘의 행동 추가</button>
      {open && <Sheet title={open.name} onClose={() => setOpen(null)}><Detail t={open} date={date > now ? now : date} /></Sheet>}
      {form && <TaskForm action onClose={() => setForm(false)} />}
    </section>
  )
}

const Step = ({ label, prev, next }: { label: string; prev: () => void; next: () => void }) => <div className="stepper"><button aria-label="이전" onClick={prev}><ChevronLeft size={18} aria-hidden /></button><b>{label}</b><button aria-label="다음" onClick={next}><ChevronRight size={18} aria-hidden /></button></div>

function Gantt() {
  const { store } = useStore()
  const xs = tasks(store).filter((t) => t.kpi?.from && t.kpi.to && !t.state).sort((a, b) => a.kpi!.from.localeCompare(b.kpi!.from))
  if (!xs.length) return <p className="empty">시작일과 마감일이 있는 진행중인 행동이 없습니다.</p>
  const a = range('month', xs[0].kpi!.from)[0], b = range('month', xs.reduce((m, t) => (t.kpi!.to > m ? t.kpi!.to : m), ''))[1]
  const whole = days(a, b).length, at = (d: string) => ((toDate(d).getTime() - toDate(a).getTime()) / 864e5 / whole) * 100, months: string[] = []
  for (let m = a; m <= b; m = shift('month', m, 1)) months.push(m)
  const now = today()
  return (
    <div className="ganttbox"><div className="gantt" style={{ minWidth: 150 + months.length * 110 }}>
      <div className="ghead"><span /><div>{months.map((m) => <i key={m} style={{ left: `${at(m)}%` }}>{m.slice(0, 4)}.{+m.slice(5, 7)}</i>)}</div></div>
      {xs.map((t) => { const p = progress(store, t), k = t.kpi!; return <div key={t.id}><span>{t.name}</span><div>{months.map((m) => <i key={m} className="gline" style={{ left: `${at(m)}%` }} />)}{now >= a && now <= b && <i className="gnow" style={{ left: `${at(now)}%` }} />}
        <div className="gbar" title={`${t.name} ${k.from} ~ ${k.to}`} style={{ left: `${at(k.from)}%`, width: `${at(addDays(k.to, 1)) - at(k.from)}%` }}><i style={{ width: `${p.pct ?? 0}%` }} /></div></div><small>{p.pct === null ? p.note : `${p.pct}%`}</small></div> })}
    </div></div>
  )
}

const daily = (t: Task) => t.kpi?.type === 'daily' && !t.state
function Results() {
  const { store } = useStore()
  const [at, setAt] = useState(weekStart(today()))
  return (
    <>
      <Step label={`${at.replace(/-/g, '.')} ~ ${addDays(at, 6).replace(/-/g, '.')}`} prev={() => setAt(addDays(at, -7))} next={() => setAt(addDays(at, 7))} />
      {tasks(store).filter(daily).map((t) => <div className="result" key={t.id}><h3>{t.name}</h3><table><thead><tr><th scope="col">요일</th>{WEEK.map((w) => <th scope="col" key={w}>{w}</th>)}</tr></thead><tbody><tr><th scope="row">성공</th>{weekOf(store, t, at).map((d) => { const miss = d.on && !d.done && !d.future && !d.today; return <td key={d.date} className={miss ? 'miss' : ''}>{d.done ? 'O' : miss ? 'X' : ''}</td> })}</tr></tbody></table></div>)}
    </>
  )
}

function AllTodos() {
  const { store } = useStore()
  const wide = useWide(), now = today()
  const [id, setId] = useState('')
  const left = (t: Task) => (t.list === 'todo' ? todosOf(store, t.id).filter((x) => !x.done).length : itemsOf(store, t.id).length - checksOn(store, t.id, now).length)
  const xs = tasks(store).filter((t) => t.list), t = xs.find((x) => x.id === id) ?? (wide ? xs[0] : undefined)
  const box = (x: Task) => <div className="todobox"><header><b>{x.name}</b><small>{CAT_NAME[x.cat]} · 남음 {left(x)}</small></header><Detail key={x.id} t={x} /></div>
  return (
    <>
      <p className="todohead">남은 할 일 {xs.reduce((n, x) => n + left(x), 0)}개 · 목록 {xs.length}개</p>
      <div className="todos"><div>{xs.map((x) => <div key={x.id}><button aria-pressed={x === t} onClick={() => setId(x.id === id && !wide ? '' : x.id)}><TaskIcon icon={x.icon} size={26} />{x.name}<small>{left(x) || ''}</small></button>{!wide && x === t && box(x)}</div>)}</div>{wide && t && box(t)}</div>
    </>
  )
}

function Tracker() {
  const { store } = useStore()
  const [at, setAt] = useState(range('month', today())[0])
  const ds = days(...range('month', at)), d = toDate(at), now = today()
  return (
    <>
      <Step label={`${d.getFullYear()}/${d.getMonth() + 1}`} prev={() => setAt(shift('month', at, -1))} next={() => setAt(shift('month', at, 1))} />
      <div className="trackbox"><table className="track"><thead><tr><th />{ds.map((x) => <th key={x} scope="col">{+x.slice(8)}</th>)}</tr></thead><tbody>{tasks(store).filter((t) => t.kpi && !t.state).map((t) => <tr key={t.id}><th scope="row">{t.name}</th>{ds.map((x) => { const ok = x <= now && dayDone(store, t, x), on = t.kpi!.type !== 'daily' || t.kpi!.days.includes(weekday(x)); return <td key={x}><i className={ok ? 'ok' : on ? '' : 'off'} title={`${t.name} ${dateLabel(x)}${ok ? ' 완료' : ''}`} /></td> })}</tr>)}</tbody></table></div>
    </>
  )
}

type Tab = 'today' | 'gantt' | 'result' | 'todos' | 'track'
const TABS: Record<Tab, [en: string, name: string]> = { today: ["TODAY'S ACTIONS", '오늘의 행동'], gantt: ['GANTT CHART', '간트 차트'], result: ['SUCCESS · FAIL', '성공·실패표'], todos: ['ALL TODOS', '전체 할 일'], track: ['ACTION TRACKER', '행동 트래커'] }
export function TodayPage({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const [tab, setTab] = useLocal<Tab>('tp:today', 'today')
  return (
    <main className="area">
      <PageHead en={TABS[tab][0]} title={TABS[tab][1]} />
      <div className="five"><Tabs className="grey" label="진행상황 보기" value={tab} options={(Object.keys(TABS) as Tab[]).map((k) => [k, TABS[k][1]])} onChange={setTab} /></div>
      <div className={`tabbody t-${tab}`}>{tab === 'today' ? <TodayPanel full date={date} setDate={setDate} /> : tab === 'gantt' ? <Gantt /> : tab === 'result' ? <Results /> : tab === 'todos' ? <AllTodos /> : <Tracker />}</div>
    </main>
  )
}
