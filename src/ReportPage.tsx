import { useState, type ReactNode } from 'react'
import { CAT_NAME } from './catalog'
import { amountOn, booksOf, clsOf, dayDone, entriesIn, moneyOf, signed, streak, tally, taskOf, tasks, totals } from './logic'
import { Money } from './LogPage'
import { days, dur, range, today, WEEK, weekday, type Period } from './time'
import type { Entry } from './types'
import { Bar, DateHead, Meter, StarRow, useStore } from './ui'

const mins = (e: Entry) => e.end - e.start
const sum = (es: Entry[]) => es.reduce((a, e) => a + mins(e), 0)
const times = (n: number) => `${n}회`
/** 한 기록에 여러 개를 골랐으면 각각 한 번으로 센다. */
const count = (es: Entry[], key: (e: Entry) => string | string[] | undefined) => tally(es.flatMap((e) => key(e) ?? []), (k) => k, () => 1)
const avg = (es: Entry[]) => { const r = es.filter((e) => e.rating); return r.length ? (r.reduce((a, e) => a + e.rating!, 0) / r.length).toFixed(1) : '' }

function Bars({ rows, fmt = dur, max = 6, tone = '' }: { rows: { name: string; v: number }[]; fmt?: (n: number) => string; max?: number; tone?: string }) {
  const top = Math.max(1, ...rows.map((r) => r.v)), all = rows.reduce((a, r) => a + r.v, 0)
  return <table className={`bars ${tone}`}><tbody>{rows.slice(0, max).map((r) => <tr key={r.name} title={`${r.name} ${fmt(r.v)}`}><th scope="row">{r.name}</th><td><i style={{ width: `${(r.v / top) * 100}%` }} /></td><td>{fmt(r.v)}</td><td>{Math.round((r.v / all) * 100)}%</td></tr>)}</tbody></table>
}
const Box = ({ title, sub, children, show }: { title: string; sub: string; children: ReactNode; show: boolean }) => show ? <section className="box"><h2>{title}</h2><p className="hint">{sub}</p>{children}</section> : null
const Tiles = ({ xs }: { xs: [string, ReactNode][] }) => <div className="tiles">{xs.map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
/** 둘로 나뉜 비율 막대. 이름과 수치는 막대 위에 글자로 적는다. */
function Split({ a, b }: { a: [string, number]; b: [string, number] }) {
  const all = a[1] + b[1], pa = all ? Math.round((a[1] / all) * 100) : 0
  return <div className="split"><p><span>{a[0]} <b>{pa}%</b></span><span>{b[0]} <b>{100 - pa}%</b></span></p><div aria-hidden>{a[1] > 0 && <i className="red" style={{ flex: a[1] }} />}{b[1] > 0 && <i className="blue" style={{ flex: b[1] }} />}</div></div>
}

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
  const last = b < today() ? b : today(), wk = days(...range('week', p === 'week' || p === 'day' ? date : last))
  const one = (k: string) => media.filter((e) => e.taskId === k)
  const books = tally(read, booksOf, mins)
  const good = es.filter((e) => (e.rating ?? 0) >= 4 && taskOf(store, e.taskId).cls === 'prod'), bad = es.filter((e) => e.rating && e.rating <= 3)
  const avgSleep = Math.round(sum(sleep) / Math.max(1, new Set(sleep.map((e) => e.date)).size))
  return (
    <>
      <main className="page">
        <DateHead period={p} date={date} onChange={setDate} />
        {!es.length && <p className="empty">이 기간에는 기록이 없습니다.</p>}
        <Box title="시간의 가치" sub={`기록한 ${used}일을 모두 더한 값입니다`} show={es.length > 0}>
          <p className="num-big"><Money n={t.net} /></p><small>벌어들인 {signed(t.plus)}, 잃은 {signed(t.minus)}</small>
          {t.prod + t.unprod > 0 && <Split a={['생산적', t.prod]} b={['비생산적', t.unprod]} />}<Tiles xs={[['생산적 시간', dur(t.prod)], ['비생산적 시간', dur(t.unprod)]]} /></Box>
        <Box title="시간을 쓴 곳" sub="카테고리와 과제별로 나눴습니다" show={es.length > 0}><Bars rows={byCat} max={10} /><h3>과제별</h3><Bars rows={spent(es)} max={8} /></Box>
        <Box title="가치를 많이 잃은 행동" sub="금액이 큰 순서입니다" show={cost.length > 0}><Bars tone="b" rows={cost} fmt={(n) => signed(-n)} max={5} /></Box>
        <Box title="수면" sub="잠든 시간과 그 이유" show={sleep.length > 0}><Tiles xs={[['하루 평균', dur(avgSleep)], ['평균 별점', avg(sleep) ? <><i className="star">★</i> {avg(sleep)}</> : '–']]} /><Bars rows={count(sleep, (e) => e.reasons).slice(0, 5)} fmt={times} /></Box>
        <Box title="섭취" sub="무엇을 먹는 데 시간을 썼나요?" show={eat.length + cook.length > 0}>
          {eat.length > 0 && <Split a={['건강', sum(pick('eat-good'))]} b={['비건강', sum(pick('eat-bad'))]} />}<Tiles xs={[['섭취 시간', dur(sum(eat))], ['준비 시간', dur(sum(cook))]]} />
          <div className="diet">{['eat-good', 'eat-bad'].map((id) => <div key={id}><h3>{id === 'eat-good' ? '건강 식단' : '비건강 식단'}</h3>{[...new Set(pick(id).map((e) => e.name ?? ''))].slice(-12).map((n) => <p key={n}>{n}<small>{avg(pick(id).filter((e) => e.name === n)) && <><i className="star">★</i> {avg(pick(id).filter((e) => e.name === n))}</>}</small></p>)}{!pick(id).length && <p><small>없음</small></p>}</div>)}</div></Box>
        <Box title="콘텐츠" sub="수면과 근무를 뺀 가용시간과 비교합니다" show={media.length > 0}>
          <Tiles xs={[['콘텐츠 시간', dur(sum(media))], ['가용시간의', awake > 0 ? `${Math.round((sum(media) / awake) * 100)}%` : '–']]} />
          {([['media-bad', '무의식적', 'b'], ['media-good', '의식적', 'r']] as const).map(([id, name, tone]) => one(id).length > 0 && <div key={id}><h3>{name} 콘텐츠 {avg(one(id)) && <><i className="star">★</i> {avg(one(id))}</>}</h3><Bars tone={tone} rows={tally(one(id), (e) => e.chips, mins)} /></div>)}</Box>
        <Box title="독서" sub="읽은 책과 시간" show={read.length > 0}><Tiles xs={[['총 독서시간', dur(sum(read))], ['읽은 책', `${books.length}권`]]} />{books.map((k) => { const r = avg(read.filter((e) => booksOf(e).includes(k.name))); return <p className="book" key={k.name}><b>{k.name}</b><span>{r && <><StarRow n={Math.round(Number(r))} /> {r}</>}</span><small>{dur(Math.round(k.v))}</small></p> })}</Box>
        <Box title="대화" sub="비생산적 대화의 종류" show={talk.length > 0}><Bars tone="b" rows={tally(talk, (e) => e.chips, mins)} /></Box>
        <Box title="감정" sub="자주 느낀 감정과 원인" show={feel.length > 0}><Bars rows={count(feel, (e) => e.emotion)} fmt={times} />{feel.some((e) => e.trigger) && <h3>감정 트리거</h3>}<Bars rows={count(feel.filter((e) => e.trigger), (e) => (e.triggers?.length ? e.triggers : e.trigger))} fmt={times} /></Box>
        <Box title="이동" sub="이동 루틴과 단순 이동" show={move.length > 0}><Bars rows={spent(move)} /></Box>
        <Box title="몰입 요소" sub="별점을 줄 때 고른 이유를 모았습니다" show={[...good, ...bad].some((e) => e.taskId !== 'sleep' && e.reasons?.length)}>{good.some((e) => e.reasons?.length) && <h3>도운 것</h3>}<Bars tone="r" rows={count(good.filter((e) => e.reasons), (e) => e.reasons)} max={5} fmt={times} />{bad.some((e) => e.reasons?.length && e.taskId !== 'sleep') && <h3>방해한 것</h3>}<Bars tone="b" rows={count(bad.filter((e) => e.reasons && e.taskId !== 'sleep'), (e) => e.reasons)} max={5} fmt={times} /></Box>
        <Box title="습관" sub={`매일 하기 행동, ${wk[0].slice(5).replace('-', '.')} – ${wk[6].slice(5).replace('-', '.')}`} show={habits.length > 0}>
          {habits.map((k) => { const plan = (d: string) => k.kpi!.days.includes(weekday(d)), past = wk.filter((d) => plan(d) && (d < today() || (d === today() && dayDone(store, k, d)))), ok = past.filter((d) => dayDone(store, k, d)).length
            return <div className="habit" key={k.id}><h3><b>{k.name}</b><small>연속 {streak(store, k)}일</small></h3><table><tbody>
              <tr><th scope="row">요일</th>{wk.map((d, i) => <td key={d}>{WEEK[i]}</td>)}</tr>
              {k.kpi!.target > 0 && <><tr><th scope="row">목표</th>{wk.map((d) => <td key={d}>{plan(d) ? k.kpi!.target : ''}</td>)}</tr><tr><th scope="row">결과</th>{wk.map((d) => <td key={d}>{d <= today() && plan(d) ? amountOn(store, k, d) : ''}</td>)}</tr></>}
              <tr><th scope="row">성공</th>{wk.map((d) => <td key={d}>{!past.includes(d) ? '' : dayDone(store, k, d) ? 'O' : <b className="plus">X</b>}</td>)}</tr></tbody></table>
              <Meter pct={past.length ? (ok / past.length) * 100 : 0} /></div> })}
        </Box>
      </main>
      <Bar>{([['day', '일간'], ['week', '주간'], ['month', '월간'], ['year', '연간']] as [Period, string][]).map(([v, n]) => <button key={v} className="word" aria-pressed={p === v} onClick={() => setP(v)}>{n}</button>)}</Bar>
    </>
  )
}
