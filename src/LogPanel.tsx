import { ArrowUpRight, ChevronLeft, ChevronRight, Download, Plus, Search as Glass, Settings, SquarePlus } from 'lucide-react'
import { useState } from 'react'
import { EntryForm, type Draft } from './EntryForm'
import { TaskIcon } from './icons'
import { clsOf, csv, entriesIn, entriesOn, gaps, moneyOf, multOf, searchText, settings, signed, taskOf, titleOf, totals } from './logic'
import { Report } from './Report'
import { TaskList } from './TaskForm'
import { actualBlocks, Timebox } from './Timebox'
import { addDays, dateLabel, dur, fullDate, hm, nowMin, periodLabel, range, today, type Period } from './time'
import type { Entry, Plan } from './types'
import { DateBox, DateInput, DatePick, download, Expand, HomeKey, SearchBox, Seg, Sheet, StarRow, Tabs, useLocal, useStore } from './ui'

export const Money = ({ n }: { n: number }) => <span className={n > 0 ? 'plus' : n < 0 ? 'minus' : ''}>{signed(n)}</span>

export function EntryCard({ e, onClick }: { e: Entry; onClick?: () => void }) {
  const { store } = useStore()
  const t = taskOf(store, e.taskId), min = e.end - e.start, title = titleOf(t, e), mult = multOf(t, e.rating)
  const tags = [
    e.emotion, ...(title === t.name ? e.chips ?? [] : []), e.value ? `${e.value.toLocaleString()}${t.kpi?.unit ?? ''}` : '',
    e.checks?.length ? `말 점검 ${e.checks.length}` : '',
  ].filter(Boolean)
  const lines = [
    e.name, t.id !== 'r-move' && e.done?.length ? `✓ ${e.done.map((d) => d.title).join(', ')}` : '',
    [...(e.triggers ?? []), ...(e.reasons ?? [])].join(', '), e.fact, e.answers?.filter((a) => a.a).map((a) => a.a).join(' / '), e.memo,
  ].filter(Boolean)
  return (
    <button className="entry" onClick={onClick}>
      <span className="clock"><b>{hm(e.start)}</b><i>~ {hm(e.end)}</i></span>
      <TaskIcon icon={t.icon} size={24} />
      <span className="main-col"><b>{title}{tags.map((x) => <em className="tag" key={x}>{x}</em>)}</b>{lines.map((l, i) => <small key={i}>{l}</small>)}</span>
      <span className="side"><em className="pill">{dur(min)}</em>{e.rating ? <StarRow n={e.rating} /> : null}{clsOf(t, min) !== 'none' && e.wage > 0 && <span className="won"><Money n={moneyOf(t, e)} />{mult !== 1 && <small> (×{mult})</small>}</span>}</span>
    </button>
  )
}

type Mode = Period | 'custom'
interface Filter { p: Mode; date: string; from: string; to: string; q: string; memo: boolean; name: boolean }
const span = (f: Filter): [string, string] => (f.p === 'custom' ? [f.from || '2000-01-01', f.to || today()] : range(f.p, f.date))
const spanName = (f: Filter) => f.p === 'day' ? fullDate(f.date) : f.p === 'custom' ? `${f.from ? fullDate(f.from, false) : '처음'} – ${f.to ? fullDate(f.to, false) : '오늘'}` : periodLabel(f.p, f.date)
const match = (store: ReturnType<typeof useStore>['store'], f: Filter) => {
  const k = f.q.trim().toLowerCase(), [a, b] = span(f)
  const es = f.p === 'custom' ? store.list<Entry>('entry').filter((e) => e.date >= a && e.date <= b).sort((x, y) => x.date.localeCompare(y.date) || x.start - y.start) : entriesIn(store, a, b)
  return es.filter((e) => {
    const t = taskOf(store, e.taskId)
    return (!f.memo || e.memo) && (!k || (f.name ? t.name.toLowerCase() : searchText(t, e)).includes(k))
  })
}

function Query({ from, report, onClose, onApply }: { from: Filter; report: boolean; onClose: () => void; onApply: (f: Filter) => void }) {
  const { store } = useStore()
  const [f, setF] = useState(from)
  const set = (x: Partial<Filter>) => setF({ ...f, ...x })
  const bad = f.p === 'custom' && !!f.from && !!f.to && f.to < f.from
  return (
    <Sheet title={report ? '레포트 조회' : '타임라인 조회'} onClose={onClose} footer={<button className="main full" disabled={bad} onClick={() => onApply(f)}>조회</button>}>
      <span className="label">보기</span>
      <div className="even"><Seg label="기간" value={f.p} options={[['day', '일간'], ['week', '주간'], ['month', '월간'], ['year', '연간'], ['custom', '직접 조회']]} onChange={(p) => set({ p })} /></div>
      {f.p === 'custom' ? <div className="pair"><div><span className="label">시작</span><DateInput label="조회 시작일" value={f.from} onChange={(v) => set({ from: v })} /></div><div><span className="label">마감</span><DateInput label="조회 마감일" value={f.to} onChange={(v) => set({ to: v })} /></div></div>
        : <DateBox period={f.p} date={f.date} onChange={(date) => set({ date })} />}
      {bad && <p className="error" role="alert">마감일이 시작일보다 빠릅니다.</p>}
      {!report && <div className="filter"><div className="lab"><b>필터</b><button className="link" onClick={() => set({ q: '', memo: false, name: false })}>필터 해제</button></div>
        <SearchBox label="검색어" hint="과제명·메모 검색" value={f.q} onChange={(q) => set({ q })} onEnter={() => bad || onApply(f)} />
        <div className="checks"><label className="check"><input type="checkbox" checked={f.memo} onChange={(e) => set({ memo: e.target.checked })} />메모만 보기</label><label className="check"><input type="checkbox" checked={f.name} onChange={(e) => set({ name: e.target.checked })} />과제명만 검색하기</label></div>
        <div className="end"><Download size={15} strokeWidth={1.6} aria-hidden /><button className="link" onClick={() => download(`시간기록_${span(f).join('_')}.csv`, csv(store, match(store, f)), 'text/csv')}>내보내기</button></div></div>}
    </Sheet>
  )
}

/** 시간기록: 대시보드 왼쪽 칸과 전체 화면이 함께 쓴다 */
export function LogPanel({ date, setDate, full }: { date: string; setDate: (d: string) => void; full?: boolean }) {
  const { store } = useStore()
  const [tab, setTab] = useLocal<'line' | 'box' | 'report'>('tp:tab', 'line')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [query, setQuery] = useState(false)
  const [list, setList] = useState(false)
  const [filter, setFilter] = useState<Filter | null>(null)
  const report = tab === 'report', now = today(), es = entriesOn(store, date), until = date < now ? 1440 : date === now ? nowMin() : 0
  const holes = es.length ? gaps(es, until).filter(([a, b]) => b - a >= 5) : []
  const rows = [...es.map((e) => ({ at: e.start, e })), ...holes.map((g) => ({ at: g[0], g }))].sort((a, b) => a.at - b.at)
  const show = tab === 'box' ? null : filter, hit = show ? match(store, show) : es, sum = totals(store, hit)
  const last = es.reduce((a, e) => Math.max(a, e.end), 0) % 1440
  const apply = (f: Filter) => {
    setQuery(false)
    if (f.p !== 'custom') setDate(f.date)
    setFilter(f.p === 'day' && !f.q.trim() && !f.memo ? null : f)
  }
  const tap = (m: number) => {
    const before = es.filter((e) => e.start <= m && e.end > m).reduce((a, e) => Math.max(a, e.end), m), next = es.filter((e) => e.start >= before).reduce((a, e) => Math.min(a, e.start), 1440)
    if (before < 1440) setDraft({ date, start: before, end: Math.min(before + 30, next) })
  }
  const jump = (view: string) => { localStorage.setItem('tp:view', JSON.stringify(view)); location.hash = 'plan' }
  return (
    <section className={`pane log ${full ? 'full' : ''}`} aria-label="시간기록">
      {!full && <Expand to="log" name="시간기록" />}
      <div className="loghead">
        <Tabs label="보기" value={tab} options={[['line', '타임라인'], ['box', '타임박스'], ['report', '레포트']]} onChange={setTab} />
        <div className="sums">
          <div><small>{report ? '레포트' : '시간 사용내역'}</small>
            {show ? <b>{spanName(show)}{show.q.trim() && <em>‘{show.q.trim()}’</em>}</b>
              : <div className="daystep"><DatePick date={date} onChange={setDate}><b>{fullDate(date)}</b></DatePick><button aria-label="이전" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={16} aria-hidden /></button><button aria-label="다음" onClick={() => setDate(addDays(date, 1))}><ChevronRight size={16} aria-hidden /></button>{date !== now && <button className="tiny" onClick={() => setDate(now)}>오늘</button>}</div>}</div>
          <div>{show ? <button className="link" onClick={() => setFilter(null)}>조회 끝내기</button> : <small>총 기록</small>}<b>{hm(hit.reduce((a, e) => a + e.end - e.start, 0))}</b></div>
        </div>
      </div>
      <div className="scroll">
        {tab === 'line' && <div className="list">
          {hit.length > 0 && <p className="sumline">{show && <span>{hit.length}건</span>}<span>생산적 <b>{dur(sum.prod)}</b></span><span>비생산적 <b>{dur(sum.unprod)}</b></span>{settings(store).wage || sum.net ? <b className="net"><Money n={sum.net} /></b> : <a className="net" href="#account">시급 입력하기</a>}</p>}
          {show ? [...hit].reverse().slice(0, 300).map((e, i, a) => <div key={e.id}>{a[i - 1]?.date !== e.date && <h3>{dateLabel(e.date)}</h3>}<EntryCard e={e} onClick={() => setDraft(e)} /></div>)
            : rows.map((r) => 'e' in r ? <EntryCard key={r.e.id} e={r.e} onClick={() => setDraft(r.e)} />
              : <button key={`g${r.at}`} className="gap" onClick={() => setDraft({ date, start: r.g[0], end: r.g[1] })}>{hm(r.g[0])} ~ {hm(r.g[1])}<span>{dur(r.g[1] - r.g[0])} 비어 있음</span><Plus size={15} aria-hidden /></button>)}
          {show && hit.length > 300 && <p className="hint">최근 300건만 보여 줍니다. 기간이나 검색어를 좁혀 보세요.</p>}
          {!(show ? hit : rows).length && <p className="nothing">{show ? '조건에 맞는 기록이 없습니다.' : `${date === now ? '오늘' : '이 날'} 기록이 없습니다.`}</p>}
        </div>}
        {tab === 'box' && <div className="boxes">
          <div><button className="colhead" onClick={() => jump('day')}>예상<ArrowUpRight size={12} aria-hidden /></button><Timebox blocks={store.list<Plan>('plan').filter((p) => p.date === date)} /></div>
          <div>{full ? <span className="colhead">실제</span> : <a className="colhead" href="#log">실제<ArrowUpRight size={12} aria-hidden /></a>}<Timebox blocks={actualBlocks(store, date)} onTap={tap} onBlock={(id) => setDraft(es.find((e) => e.id === id)!)} now={date === now ? nowMin() : undefined} /></div>
        </div>}
        {report && <Report {...(show ? { p: show.p === 'custom' ? 'year' : show.p, a: span(show)[0], b: span(show)[1] } : { p: 'day', a: date, b: date })} es={show?.p === 'custom' ? hit : undefined} />}
      </div>
      <nav className="bar" aria-label="메뉴">
        {full && <HomeKey />}
        <button aria-label="과제 설정" onClick={() => setList(true)}><Settings size={22} strokeWidth={1.5} aria-hidden /></button>
        <button aria-label="시간 기록하기" className="plusbtn" onClick={() => setDraft({ date, start: last })}><span><SquarePlus size={22} strokeWidth={1.6} aria-hidden /></span></button>
        <button aria-label={report ? '레포트 조회' : '타임라인 조회'} onClick={() => setQuery(true)}><Glass size={22} strokeWidth={1.5} aria-hidden /></button>
      </nav>
      {query && <Query report={report} from={filter ?? { p: 'day', date, from: date, to: date, q: '', memo: false, name: false }} onClose={() => setQuery(false)} onApply={apply} />}
      {list && <TaskList onClose={() => setList(false)} />}
      {draft && <EntryForm draft={draft} onClose={() => setDraft(null)} />}
    </section>
  )
}
