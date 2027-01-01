import { useState } from 'react'
import { EntryForm, type Draft } from './EntryForm'
import { clsOf, csv, entriesIn, entriesOn, gaps, moneyOf, multOf, searchText, settings, signed, taskOf, titleOf, totals } from './logic'
import { dateLabel, dur, hm, nowMin, range, today, type Period } from './time'
import type { Entry } from './types'
import { DateNav, download, Field, Seg, Sheet, starText, useStore } from './ui'

export const Money = ({ n }: { n: number }) => <span className={n > 0 ? 'plus' : n < 0 ? 'minus' : ''}>{signed(n)}</span>

export function EntryCard({ e, onClick }: { e: Entry; onClick?: () => void }) {
  const { store } = useStore()
  const t = taskOf(store, e.taskId), min = e.end - e.start, title = titleOf(t, e), mult = multOf(t, e.rating)
  const lines = [
    [e.emotion, ...(e.triggers ?? [])].filter(Boolean).join(', '),
    title === t.name ? e.chips?.join(', ') : '', e.name,
    t.id !== 'r-move' && e.done?.length ? `✓ ${e.done.map((d) => d.title).join(', ')}` : '',
    e.value ? `수행값 ${e.value}${t.kpi?.unit ?? ''}` : '',
    e.checks?.length ? `지킨 것: ${e.checks.join(', ')}` : '', e.reasons?.join(', '), e.fact, e.memo,
  ].filter(Boolean)
  return (
    <button className="entry" onClick={onClick}>
      <span className="clock">{hm(e.start)}<br />{hm(e.end)}</span>
      <span className="main-col"><b><span className="emo">{t.icon}</span>{title}</b>{e.rating ? <small className="rate" aria-label={`별점 ${e.rating}점`}>{starText(e.rating)}</small> : null}{lines.map((l, i) => <small key={i}>{l}</small>)}</span>
      <span className="side"><small>{dur(min)}</small>{clsOf(t, min) !== 'none' && e.wage > 0 && <Money n={moneyOf(t, e)} />}{mult !== 1 && <small>×{mult}</small>}</span>
    </button>
  )
}

function Search({ onClose, onOpen }: { onClose: () => void; onOpen: (e: Entry) => void }) {
  const { store } = useStore()
  const [p, setP] = useState<Period>('month')
  const [date, setDate] = useState(today())
  const [q, setQ] = useState('')
  const [memoOnly, setMemo] = useState(false)
  const [nameOnly, setName] = useState(false)
  const k = q.trim().toLowerCase()
  const hit = entriesIn(store, ...range(p, date)).filter((e) => {
    const t = taskOf(store, e.taskId)
    return (!memoOnly || e.memo) && (!k || (nameOnly ? t.name.toLowerCase() : searchText(t, e)).includes(k))
  })
  const sum = totals(store, hit)
  return (
    <Sheet title="기록 찾기" onClose={onClose} footer={<button className="ghost" disabled={!hit.length} onClick={() => download(`시간기록_${range(p, date).join('_')}.csv`, csv(store, hit), 'text/csv')}>결과 내보내기 (CSV)</button>}>
      <Seg label="기간" value={p} options={[['day', '일간'], ['week', '주간'], ['month', '월간'], ['year', '연간']]} onChange={setP} />
      <DateNav period={p} date={date} onChange={setDate} />
      <Field label="검색어"><input type="search" aria-label="검색어" value={q} placeholder="과제, 메모, 책 제목" onChange={(e) => setQ(e.target.value)} /></Field>
      <div className="row"><label className="check"><input type="checkbox" checked={memoOnly} onChange={(e) => setMemo(e.target.checked)} />메모 있는 것만</label><label className="check"><input type="checkbox" checked={nameOnly} onChange={(e) => setName(e.target.checked)} />과제명만 검색</label></div>
      <p className="hint">{hit.length}건, {dur(sum.prod + sum.unprod + sum.none)}, {signed(sum.net)}</p>
      {[...hit].reverse().slice(0, 200).map((e, i, a) => <div key={e.id}>{a[i - 1]?.date !== e.date && <h3>{dateLabel(e.date)}</h3>}<EntryCard e={e} onClick={() => onOpen(e)} /></div>)}
      {hit.length > 200 && <p className="hint">최근 200건만 보여 줍니다. 기간이나 검색어를 좁혀 보세요.</p>}
    </Sheet>
  )
}

export function LogPage({ date, setDate, go }: { date: string; setDate: (d: string) => void; go: (tab: string) => void }) {
  const { store } = useStore()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [search, setSearch] = useState(false)
  const es = entriesOn(store, date), sum = totals(store, es), now = today()
  const until = date < now ? 1440 : date === now ? nowMin() : 0
  const holes = gaps(es, until).filter(([a, b]) => b - a >= 5)
  const rows = [...es.map((e) => ({ at: e.start, e })), ...holes.map((g) => ({ at: g[0], g }))].sort((a, b) => a.at - b.at)
  const empty = gaps(es, until).reduce((a, [x, y]) => a + y - x, 0)
  return (
    <>
      <div className="top"><DateNav period="day" date={date} onChange={setDate} /><button className="icon" aria-label="기록 찾기" onClick={() => setSearch(true)}>⌕</button></div>
      <section className="summary">
        <div><small>{date === now ? '오늘의 가치' : '하루의 가치'}</small><strong className="hero"><Money n={sum.net} /></strong></div>
        <dl><dt>생산적</dt><dd>{dur(sum.prod)}</dd><dt>비생산적</dt><dd>{dur(sum.unprod)}</dd><dt>빈 시간</dt><dd>{dur(empty)}</dd></dl>
      </section>
      {!settings(store).wage && <button className="notice" onClick={() => go('settings')}>시급을 입력하면 시간이 금액으로 보입니다. 설정하기 ›</button>}
      <div className="list">
        {rows.map((r) => 'e' in r ? <EntryCard key={r.e.id} e={r.e} onClick={() => setDraft(r.e)} />
          : <button key={`g${r.at}`} className="gap" onClick={() => setDraft({ date, start: r.g[0], end: r.g[1] })}><span>{hm(r.g[0])}–{hm(r.g[1])}</span>{dur(r.g[1] - r.g[0])} 비어 있음<b>＋</b></button>)}
        {!rows.length && <p className="empty">아직 기록이 없습니다.</p>}
      </div>
      <button className="fab" aria-label="시간 기록하기" onClick={() => setDraft({ date, start: es.reduce((a, e) => Math.max(a, e.end), 0) % 1440 })}>＋</button>
      {search && <Search onClose={() => setSearch(false)} onOpen={setDraft} />}
      {draft && <EntryForm draft={draft} onClose={() => setDraft(null)} />}
    </>
  )
}
