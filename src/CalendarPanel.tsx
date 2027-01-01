import { ArrowLeftRight, ArrowUpRight, ChevronLeft, ChevronRight, Eye, EyeOff, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { SOFT } from './catalog'
import { EntryForm, type Draft } from './EntryForm'
import { EventForm, StampForm } from './EventForm'
import { TaskIcon } from './icons'
import { clsOf, entriesOn, happens, taskOf } from './logic'
import { PlanForm, Templates } from './PlanForm'
import { actualBlocks, Timebox } from './Timebox'
import { addDays, dateLabel, days, fullDate, hm, MONTHS, nowMin, range, shift, today, toDate, WEEK, weekday, weekStart, ymd, type Period } from './time'
import type { Event, Plan, Stamp } from './types'
import { DatePick, Expand, HomeKey, useLocal, useStore } from './ui'

const TILT = [-4, 3, -2, 5, -3, 2, -5, 4, -1]
/** 오려 붙인 듯 글자마다 조금씩 기울인 월 이름 */
const Cut = ({ text }: { text: string }) => <span className="cut" role="img" aria-label={text}>{[...text].map((c, i) => <i key={i} aria-hidden style={{ transform: `translateY(${(i * 7) % 5 - 2}%) rotate(${TILT[i % 9]}deg)` }}>{c}</i>)}</span>
const StampMark = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden><path d="M4.8 4.8a1.35 1.35 0 0 1 2.4 0a1.35 1.35 0 0 0 2.4 0a1.35 1.35 0 0 1 2.4 0a1.35 1.35 0 0 0 2.4 0a1.35 1.35 0 0 1 2.4 0a1.35 1.35 0 0 0 2.4 0a1.35 1.35 0 0 1 0 2.4a1.35 1.35 0 0 0 0 2.4a1.35 1.35 0 0 1 0 2.4a1.35 1.35 0 0 0 0 2.4a1.35 1.35 0 0 1 0 2.4a1.35 1.35 0 0 0 0 2.4a1.35 1.35 0 0 1 -2.4 0a1.35 1.35 0 0 0 -2.4 0a1.35 1.35 0 0 1 -2.4 0a1.35 1.35 0 0 0 -2.4 0a1.35 1.35 0 0 1 -2.4 0a1.35 1.35 0 0 0 -2.4 0a1.35 1.35 0 0 1 0 -2.4a1.35 1.35 0 0 0 0 -2.4a1.35 1.35 0 0 1 0 -2.4a1.35 1.35 0 0 0 0 -2.4a1.35 1.35 0 0 1 0 -2.4a1.35 1.35 0 0 0 0 -2.4z" /></svg>

interface Bar { e: Event; col: number; span: number; lane: number }
/** 한 주의 일정을 겹치지 않는 줄에 놓는다. 여러 날 일정은 한 막대로 잇는다 */
function lanes(evs: Event[], week: string[]): Bar[] {
  const runs = evs.flatMap((e) => {
    const on = week.map((d, i) => (happens(e, d) ? i : -1)).filter((i) => i >= 0)
    return !on.length ? [] : e.repeat ? on.map((col) => ({ e, col, span: 1 })) : [{ e, col: on[0], span: on.length }]
  }).sort((a, b) => b.span - a.span || a.e.order - b.e.order)
  const out: Bar[] = []
  for (const r of runs) {
    let lane = 0
    while (out.some((o) => o.lane === lane && o.col < r.col + r.span && r.col < o.col + o.span)) lane++
    out.push({ ...r, lane })
  }
  return out
}

interface Spot { date: string; left: number; top: number }

/** 캘린더: 대시보드 오른쪽 칸과 전체 화면이 함께 쓴다 */
export function CalendarPanel({ date, setDate, full }: { date: string; setDate: (d: string) => void; full?: boolean }) {
  const { store } = useStore()
  const [view, setView] = useLocal<Period>('tp:view', 'month')
  const [diary, setDiary] = useLocal('tp:diary', true)
  const [swap, setSwap] = useState(false)
  const [spot, setSpot] = useState<Spot | null>(null)
  const [event, setEvent] = useState<(Partial<Event> & { from: string }) | null>(null)
  const [stamp, setStamp] = useState('')
  const [draft, setDraft] = useState<(Partial<Plan> & { date: string }) | null>(null)
  const [log, setLog] = useState<Draft | null>(null)
  const [tpl, setTpl] = useState<'save' | 'apply' | null>(null)
  const pane = useRef<HTMLElement>(null), strip = useRef<HTMLDivElement>(null)
  const now = today(), d0 = toDate(date), [a, b] = range(view, date)
  const events = store.list<Event>('event').filter((e) => diary || !e.diary), stamps = store.list<Stamp>('stamp')
  const plans = [...store.list<Plan>('plan')].sort((x, y) => x.start - y.start), mine = plans.filter((p) => p.date === date)
  const go = (v: Period) => { setView(v); setSpot(null) }

  useEffect(() => {
    const t = strip.current?.querySelector<HTMLElement>('.now-cell')
    if (view === 'year' && t) { strip.current!.scrollLeft = t.offsetLeft - 220; strip.current!.scrollTop = swap ? t.offsetTop - 120 : 0 }
  }, [view, swap])

  const tap = (d: string) => (e: MouseEvent<HTMLElement>) => {
    const p = pane.current!.getBoundingClientRect(), r = e.currentTarget.getBoundingClientRect(), w = Math.min(318, p.width - 16)
    setSpot({ date: d, left: Math.max(8, Math.min(p.width - w - 8, r.left - p.left + 8)), top: Math.max(8, Math.min(p.height - 300, r.top - p.top + 40)) })
  }
  const toggle = (e: Event, d: string) => store.put('event', { ...e, done: e.done?.includes(d) ? e.done.filter((x) => x !== d) : [...(e.done ?? []), d] })
  const marks = (d: string) => { const xs = stamps.filter((s) => s.date === d); return xs.length > 0 && <span className="stamped">{xs.slice(0, 3).map((s) => <TaskIcon key={s.id} icon={s.icon} size={24} />)}</span> }
  const num = (d: string, grey = false) => <b className={`daynum ${d === now ? 'today' : grey ? 'grey' : ''}`}>{toDate(d).getDate()}</b>
  const label = (d: string) => { const n = events.filter((e) => happens(e, d)).length; return `${dateLabel(d)}${n ? ` 일정 ${n}개` : ''}` }

  const Week7 = ({ week, max, month }: { week: string[]; max: number; month?: string }) => {
    const bars = lanes(events, week)
    return (
      <div className="wk">
        {week.map((d) => <button key={d} className="day" aria-label={label(d)} onClick={tap(d)}>{marks(d)}{num(d, !!month && d.slice(0, 7) !== month)}</button>)}
        <div className="bars7" aria-hidden>{bars.filter((x) => x.lane < max).map((x) => <span key={x.e.id + x.col} className={`ev ${x.e.diary ? 'diary' : ''} ${x.span === 1 && x.e.done?.includes(week[x.col]) ? 'struck' : ''}`} style={{ gridColumn: `${x.col + 1} / span ${x.span}`, gridRow: x.lane + 1, background: x.e.color }}>{x.e.title}</span>)}
          {week.map((d, i) => { const more = bars.filter((x) => x.lane >= max && x.col <= i && i < x.col + x.span).length; return more > 0 && <span key={d} className="ev more" style={{ gridColumn: i + 1, gridRow: max + 1 }}>+{more}</span> })}</div>
      </div>
    )
  }

  const tool = (name: string, icon: ReactNode, on: () => void, pressed?: boolean) => <button className="tool" aria-label={name} aria-pressed={pressed} onClick={on}>{icon}</button>
  const prev = tool('이전', <ChevronLeft size={19} aria-hidden />, () => { setSpot(null); setDate(shift(view, date, -1)) }), next = tool('다음', <ChevronRight size={19} aria-hidden />, () => { setSpot(null); setDate(shift(view, date, 1)) })
  const home = <button className="tool word" onClick={() => setDate(now)}>오늘</button>
  const turn = (name: string) => tool(name, <ArrowLeftRight size={17} aria-hidden />, () => setSwap(!swap), swap)
  const extra = <><button className="tool word" aria-pressed={diary} aria-label={diary ? '일기 숨기기' : '일기 보이기'} onClick={() => setDiary(!diary)}>일기{diary ? <Eye size={13} aria-hidden /> : <EyeOff size={13} aria-hidden />}</button>{tool('스탬프 추가', <StampMark />, () => setStamp(date.slice(0, 7) === now.slice(0, 7) ? now : date))}</>
  const title = <DatePick date={date} onChange={setDate} className="calname"><Cut text={MONTHS[d0.getMonth()]} /><small>{d0.getFullYear()}</small></DatePick>
  const names = <div className="wknames" aria-hidden>{WEEK.map((w) => <span key={w}>{w}</span>)}</div>

  const first = weekStart(a), weeks = view === 'month' ? Array.from({ length: Math.ceil((days(first, b).length) / 7) }, (_, i) => days(addDays(first, i * 7), addDays(first, i * 7 + 6))) : []
  const free = 1440 - mine.reduce((s, p) => s + p.end - p.start, 0), last = mine.reduce((m, p) => Math.max(m, p.end), 0), yesterday = addDays(date, -1)
  const onTap = (m: number) => {
    const until = mine.filter((p) => p.start >= m).reduce((s, p) => Math.min(s, p.start), 1440), from = mine.filter((p) => p.start <= m && p.end > m).reduce((s, p) => Math.max(s, p.end), m)
    if (from < 1440) setDraft({ date, start: from, end: Math.min(from + 60, until > from ? until : 1440) })
  }

  return (
    <section ref={pane} className={`pane cal v-${view} ${full ? 'full' : ''}`} aria-label="캘린더">
      {!full && <Expand to="plan" name="캘린더" />}
      <header className="calhead">
        {view === 'day' ? <DatePick date={date} onChange={setDate} className="dayname"><strong>{d0.getMonth() + 1}.{String(d0.getDate()).padStart(2, '0')}</strong><small>({WEEK[weekday(date)]})</small></DatePick> : view === 'year' ? <span /> : title}
        <div className="tools">{prev}{view === 'year' ? <DatePick date={date} onChange={setDate} className="tool word">{d0.getFullYear()}</DatePick> : home}
          {(view === 'month' || view === 'year') && extra}{view === 'year' && turn('가로세로 바꾸기')}{next}{view === 'week' && turn('예상과 기록 바꿔 보기')}{view === 'day' && turn('어제 기록 보기')}</div>
      </header>

      {view === 'month' && <>{names}<div className="weeks">{weeks.map((w) => <Week7 key={w[0]} week={w} month={date.slice(0, 7)} max={weeks.length > 5 ? 2 : 3} />)}</div></>}

      {view === 'week' && <>{names}<div className="weeks one"><Week7 week={days(a, b)} max={3} month={date.slice(0, 7)} /></div>
        <div className="weekcols">{days(a, b).map((d) => {
          const past = d < now !== swap
          return <div key={d}>
            <button className="dashed" onClick={() => (past ? setLog({ date: d }) : setDraft({ date: d }))}>{past ? '시간기록 추가' : '예상일정 추가'}</button>
            {past ? entriesOn(store, d).map((e) => { const t = taskOf(store, e.taskId); return <button key={e.id} className="mini" style={{ background: SOFT[clsOf(t, e.end - e.start)], minHeight: 34 + Math.min(90, (e.end - e.start) / 6) }} onClick={() => setLog(e)}><small>{hm(e.start)}</small>{t.name}</button> })
              : plans.filter((p) => p.date === d).map((p) => <button key={p.id} className="mini" style={{ background: p.color, minHeight: 34 + Math.min(90, (p.end - p.start) / 6) }} onClick={() => setDraft(p)}><small>{hm(p.start)}</small>{taskOf(store, p.taskId).name}</button>)}
          </div> })}</div></>}

      {view === 'day' && <>
        <p className="left">남은 시간: <b>{Math.floor(free / 60)}h {String(free % 60).padStart(2, '0')}m</b></p>
        <div className="planday">
          <div>
            <div className="colhead">{swap ? `어제 기록 ${yesterday.slice(5).replace('-', '.')}` : '예상 일정'}</div>
            {swap ? <Timebox blocks={actualBlocks(store, yesterday)} /> : <div className="planlist">
              {mine.map((p) => <button key={p.id} className="planrow" onClick={() => setDraft(p)}><span className="clock">{hm(p.start)}<i>–</i>{hm(p.end)}</span><span><b>{taskOf(store, p.taskId).name}</b>{p.todos?.map((x) => <small key={x.id}>{store.get<{ done?: string }>(x.id)?.done ? '☑' : '☐'} {x.title}</small>)}{p.memo && <small>{p.memo}</small>}</span></button>)}
              {!mine.length && <p className="empty">예상 일정이 없습니다.</p>}
              {last < 1440 && <button className="planrow add" onClick={() => setDraft({ date, start: last, end: Math.min(1440, last + 60) })}><Plus size={14} aria-hidden />일정 추가</button>}
            </div>}
            <div className="tpl"><button className="dashed" onClick={() => setTpl('apply')}>템플릿 적용</button><button className="ghost" onClick={() => setTpl('save')}>템플릿 저장</button></div>
          </div>
          <div>{full ? <div className="colhead">타임박스</div> : <a className="colhead" href="#plan">타임박스<ArrowUpRight size={12} aria-hidden /></a>}<Timebox blocks={mine} onTap={onTap} onBlock={(id) => setDraft(mine.find((p) => p.id === id)!)} now={date === now ? nowMin() : undefined} /></div>
        </div></>}

      {view === 'year' && <div className="strip" ref={strip}><div className={`year ${swap ? 'turned' : ''}`}>{MONTHS.map((m, i) => {
        const at = (r: number, c: number): CSSProperties => (swap ? { gridRow: c, gridColumn: r } : { gridRow: r, gridColumn: c }), head = ymd(new Date(d0.getFullYear(), i, 1))
        return [<button key={m} className="mon" style={at(i + 1, 1)} aria-label={`${i + 1}월 보기`} onClick={() => { setDate(head); go('month') }}><Cut text={m.slice(0, 3)} /></button>,
          ...days(...range('month', head)).map((d, j) => <button key={d} className={`ycell ${weekday(d) > 4 ? 'rest' : ''} ${d === now ? 'now-cell' : ''}`} style={at(i + 1, j + 2)} aria-label={label(d)} onClick={tap(d)}>{num(d)}{marks(d)}{events.filter((e) => e.year && happens(e, d)).slice(0, 2).map((e) => <span key={e.id} className="ev" style={{ background: e.color }}>{e.title}</span>)}</button>)]
      })}</div></div>}

      <nav className="bar words" aria-label="보기">{full && <HomeKey />}{([['month', 'Month'], ['week', 'Week'], ['day', 'Day'], ['year', 'Year']] as [Period, string][]).map(([v, n]) => <button key={v} className="word" aria-pressed={view === v} onClick={() => go(v)}>{n}</button>)}</nav>

      {spot && <DayPop spot={spot} events={store.list<Event>('event').filter((e) => happens(e, spot.date))} onClose={() => setSpot(null)} onToggle={toggle} onEdit={setEvent} onStamp={() => setStamp(spot.date)} onDay={() => { setDate(spot.date); go('day') }} />}
      {event && <EventForm event={event} onClose={() => setEvent(null)} />}
      {stamp && <StampForm date={stamp} onClose={() => setStamp('')} />}
      {draft && <PlanForm draft={draft} onClose={() => setDraft(null)} onLog={(d) => { setDraft(null); setLog(d) }} />}
      {log && <EntryForm draft={log} onClose={() => setLog(null)} />}
      {tpl && <Templates mode={tpl} date={date} onClose={() => setTpl(null)} />}
    </section>
  )
}

/** 날짜 칸을 누르면 그 옆에 뜨는 작은 창 */
function DayPop({ spot, events, onClose, onToggle, onEdit, onStamp, onDay }: { spot: Spot; events: Event[]; onClose: () => void; onToggle: (e: Event, d: string) => void; onEdit: (e: Partial<Event> & { from: string }) => void; onStamp: () => void; onDay: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current!.focus()
    const out = (e: PointerEvent) => { const t = e.target as Element; if (!box.current?.contains(t) && !t.closest('dialog, .day, .ycell')) onClose() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose() }
    addEventListener('pointerdown', out); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc) }
  }, [spot.date])
  return (
    <div ref={box} className="pop" role="dialog" aria-label={`${dateLabel(spot.date)} 일정`} tabIndex={-1} style={{ left: spot.left, top: spot.top }}>
      <header><b>{fullDate(spot.date, false)}</b><button className="link" onClick={onDay}>하루 보기</button><button className="icon" aria-label="일정 창 닫기" onClick={onClose}><X size={18} aria-hidden /></button></header>
      <div>{events.map((e) => <div className="check" key={e.id}><input type="checkbox" aria-label={`${e.title} 완료`} checked={!!e.done?.includes(spot.date)} onChange={() => onToggle(e, spot.date)} /><button className={e.done?.includes(spot.date) ? 'struck' : ''} onClick={() => onEdit(e)}>{e.color && <i className="dot" style={{ background: e.color }} />}{e.title}</button></div>)}
        {!events.length && <p className="hint">할 일 / 일정 없음</p>}</div>
      <button className="dashed" onClick={() => onEdit({ from: spot.date })}>할 일/일정 추가</button>
      <button className="dashed" onClick={onStamp}>스탬프 추가</button>
    </div>
  )
}
