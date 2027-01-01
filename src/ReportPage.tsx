import { useState, type ReactNode } from 'react'
import { CAT_NAME } from './catalog'
import { amountOn, booksOf, clsOf, dayDone, entriesIn, moneyOf, signed, streak, tally, taskOf, tasks, totals } from './logic'
import { Money } from './LogPage'
import { days, dur, range, today, WEEK, weekday, weekStart, type Period } from './time'
import type { Entry } from './types'
import { DateNav, Seg, useStore } from './ui'

const mins = (e: Entry) => e.end - e.start
const sum = (es: Entry[]) => es.reduce((a, e) => a + mins(e), 0)
const times = (n: number) => `${n}회`
/** 한 기록에 여러 개를 골랐으면 각각 한 번으로 센다. */
const count = (es: Entry[], key: (e: Entry) => string | string[] | undefined) => tally(es.flatMap((e) => key(e) ?? []), (k) => k, () => 1)
const avg = (es: Entry[]) => { const r = es.filter((e) => e.rating); return r.length ? (r.reduce((a, e) => a + e.rating!, 0) / r.length).toFixed(1) : '' }

function Bars({ rows, fmt = dur, max = 6 }: { rows: { name: string; v: number }[]; fmt?: (n: number) => string; max?: number }) {
  const top = Math.max(1, ...rows.map((r) => r.v)), all = rows.reduce((a, r) => a + r.v, 0)
  return <table className="bars"><tbody>{rows.slice(0, max).map((r) => <tr key={r.name} title={`${r.name} ${fmt(r.v)}`}><th scope="row">{r.name}</th><td><i style={{ width: `${(r.v / top) * 100}%` }} /></td><td>{fmt(r.v)}</td><td>{Math.round((r.v / all) * 100)}%</td></tr>)}</tbody></table>
}
const Box = ({ title, children, show }: { title: string; children: ReactNode; show: boolean }) => show ? <section className="box"><h2>{title}</h2>{children}</section> : null

export function ReportPage() {
  const { store } = useStore()
  const [p, setP] = useState<Period>('week')
  const [date, setDate] = useState(today())
  const [a, b] = range(p, date)
  const es = entriesIn(store, a, b), t = totals(store, es)
  const pick = (...ids: string[]) => es.filter((e) => ids.includes(e.taskId))
  const sleep = pick('sleep'), eat = pick('eat-good', 'eat-bad'), cook = pick('cook-good', 'cook-bad'), media = pick('media-good', 'media-bad'), read = pick('read'), talk = pick('talk-bad'), feel = pick('feel-good', 'feel-bad'), move = pick('r-move', 'move')
  const used = new Set(es.map((e) => e.date)).size
  const awake = used * 1440 - sum(sleep) - sum(pick('work'))
  const spent = (x: Entry[]) => tally(x, (e) => taskOf(store, e.taskId).name, mins)
  const byCat = tally(es, (e) => { const k = taskOf(store, e.taskId); return clsOf(k, mins(e)) !== k.cls ? CAT_NAME.harm : k.cls === 'none' ? k.name : CAT_NAME[k.cat] }, mins)
  const cost = tally(es.filter((e) => moneyOf(taskOf(store, e.taskId), e) < 0), (e) => taskOf(store, e.taskId).name, (e) => -moneyOf(taskOf(store, e.taskId), e))
  const habits = tasks(store).filter((k) => k.kpi?.type === 'daily' && (!k.builtin || days(a, b).some((d) => d <= today() && dayDone(store, k, d))))
  const wk = days(weekStart(p === 'week' ? date : b < today() ? b : today()), range('week', p === 'week' ? date : b < today() ? b : today())[1])
  const one = (k: string) => media.filter((e) => e.taskId === k)
  const books = tally(read, booksOf, mins)
  const good = es.filter((e) => (e.rating ?? 0) >= 4 && taskOf(store, e.taskId).cls === 'prod'), bad = es.filter((e) => e.rating && e.rating <= 3)
  return (
    <>
      <div className="top"><DateNav period={p} date={date} onChange={setDate} /></div>
      <Seg label="기간" value={p} options={[['day', '일간'], ['week', '주간'], ['month', '월간'], ['year', '연간']]} onChange={setP} />
      {!es.length && <p className="empty">이 기간에는 기록이 없습니다.</p>}
      {es.length > 0 && <section className="summary"><div><small>이 기간의 가치</small><strong className="hero"><Money n={t.net} /></strong><small>벌어들인 {signed(t.plus)}, 잃은 {signed(t.minus)}</small></div><dl><dt>생산적</dt><dd>{dur(t.prod)}</dd><dt>비생산적</dt><dd>{dur(t.unprod)}</dd><dt>기록한 날</dt><dd>{used}일</dd></dl></section>}
      <Box title="시간을 쓴 곳" show={es.length > 0}><Bars rows={byCat} max={10} /><h3>과제별</h3><Bars rows={spent(es)} max={8} /></Box>
      <Box title="가치를 가장 많이 잃은 행동" show={cost.length > 0}><Bars rows={cost} fmt={(n) => signed(-n)} max={5} /></Box>
      <Box title="수면" show={sleep.length > 0}><p>기록한 날 기준 하루 평균 <b>{dur(Math.round(sum(sleep) / new Set(sleep.map((e) => e.date)).size))}</b>{avg(sleep) && <>, 평균 별점 <b>{avg(sleep)}</b></>}</p><Bars rows={count(sleep, (e) => e.reasons).slice(0, 5)} fmt={times} /></Box>
      <Box title="섭취" show={eat.length + cook.length > 0}><p>섭취 <b>{dur(sum(eat))}</b>, 준비 <b>{dur(sum(cook))}</b></p>{['eat-good', 'eat-bad'].map((id) => { const x = pick(id); return x.length > 0 && <div key={id}><h3>{taskOf(store, id).name} {x.length}건</h3><ul>{x.slice(-12).reverse().map((e) => <li key={e.id}>{e.name}<small>{e.rating ? `★ ${e.rating}` : ''}</small></li>)}</ul></div> })}</Box>
      <Box title="콘텐츠" show={media.length > 0}><p>총 <b>{dur(sum(media))}</b>{awake > 0 && <>, 수면과 근무를 뺀 시간의 <b>{Math.round((sum(media) / awake) * 100)}%</b></>}</p>{['media-good', 'media-bad'].map((id) => one(id).length > 0 && <div key={id}><h3>{taskOf(store, id).name}{avg(one(id)) && ` ★ ${avg(one(id))}`}</h3><Bars rows={tally(one(id), (e) => e.chips, mins)} /></div>)}</Box>
      <Box title="독서" show={read.length > 0}><p>총 <b>{dur(sum(read))}</b>, 책 <b>{books.length}</b>권</p><ul>{books.map((k) => <li key={k.name}>{k.name}<small>{[dur(Math.round(k.v)), avg(read.filter((e) => booksOf(e).includes(k.name))) && `★ ${avg(read.filter((e) => booksOf(e).includes(k.name)))}`].filter(Boolean).join(', ')}</small></li>)}</ul></Box>
      <Box title="대화" show={talk.length > 0}><p>비생산적 대화의 종류</p><Bars rows={tally(talk, (e) => e.chips, mins)} /></Box>
      <Box title="감정" show={feel.length > 0}><Bars rows={count(feel, (e) => e.emotion)} fmt={times} />{feel.some((e) => e.trigger) && <h3>원인</h3>}<Bars rows={count(feel.filter((e) => e.trigger), (e) => (e.triggers?.length ? e.triggers : e.trigger))} fmt={times} /></Box>
      <Box title="이동" show={move.length > 0}><Bars rows={spent(move)} /></Box>
      <Box title="집중을 도운 것과 방해한 것" show={[...good, ...bad].some((e) => e.taskId !== 'sleep' && e.reasons?.length)}>{good.some((e) => e.reasons?.length) && <h3>도운 것</h3>}<Bars rows={count(good.filter((e) => e.reasons), (e) => e.reasons)} max={5} fmt={times} />{bad.some((e) => e.reasons?.length && e.taskId !== 'sleep') && <h3>방해한 것</h3>}<Bars rows={count(bad.filter((e) => e.reasons && e.taskId !== 'sleep'), (e) => e.reasons)} max={5} fmt={times} /></Box>
      <Box title="반복 행동" show={habits.length > 0}>
        <div className="scroll"><table className="habit"><thead><tr><th scope="col">{wk[0].slice(5).replace('-', '.')} 주</th>{WEEK.map((w) => <th key={w} scope="col">{w}</th>)}<th scope="col">연속</th></tr></thead>
          <tbody>{habits.map((k) => <tr key={k.id}><th scope="row">{k.name}{k.kpi!.target > 0 && <small>목표 {k.kpi!.target}{k.kpi!.unit}</small>}</th>{wk.map((d) => <td key={d}>{d > today() || !k.kpi!.days.includes(weekday(d)) ? '' : <>{k.kpi!.target > 0 && <small>{amountOn(store, k, d)}</small>}{dayDone(store, k, d) ? 'O' : 'X'}</>}</td>)}<td>{streak(store, k)}일</td></tr>)}</tbody></table></div>
      </Box>
    </>
  )
}
