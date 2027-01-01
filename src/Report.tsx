import type { ReactNode } from 'react'
import { CAT_NAME, TONE } from './catalog'
import { Doodle } from './icons'
import { actionsOn, amountOn, booksOf, clsOf, dayDone, entriesIn, moneyOf, signed, streak, tally, taskOf, tasks, totals } from './logic'
import { Money } from './LogPanel'
import { days, dur, fullDate, range, today, WEEK, weekday, type Period } from './time'
import type { Cat, Entry, Plan } from './types'
import { Donut, Meter, StarRow, useStore } from './ui'

const mins = (e: Entry) => e.end - e.start
const sum = (es: Entry[]) => es.reduce((a, e) => a + mins(e), 0)
const times = (n: number) => `${n}회`
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0)
/** 한 기록에 여러 개를 골랐으면 각각 한 번으로 센다. */
const count = (es: Entry[], key: (e: Entry) => string | string[] | undefined) => tally(es.flatMap((e) => key(e) ?? []), (k) => k, () => 1)
const avg = (es: Entry[]) => { const r = es.filter((e) => e.rating); return r.length ? (r.reduce((a, e) => a + e.rating!, 0) / r.length).toFixed(1) : '' }

function Bars({ rows, fmt = dur, max = 6, tone = '' }: { rows: { name: string; v: number }[]; fmt?: (n: number) => string; max?: number; tone?: string }) {
  const top = Math.max(1, ...rows.map((r) => r.v)), all = rows.reduce((a, r) => a + r.v, 0)
  return <table className={`bars ${tone}`}><tbody>{rows.slice(0, max).map((r) => <tr key={r.name} title={`${r.name} ${fmt(r.v)}`}><th scope="row">{r.name}</th><td><i style={{ width: `${(r.v / top) * 100}%` }} /></td><td>{fmt(r.v)}</td><td>{pct(r.v, all)}%</td></tr>)}</tbody></table>
}
const Box = ({ title, sub, children, show = true }: { title: string; sub: string; children: ReactNode; show?: boolean }) => show ? <section className="box"><header><h2>{title}</h2><small>{sub}</small></header>{children}</section> : null
const Tiles = ({ xs }: { xs: [name: string, value: ReactNode, color?: string][] }) => <div className="tiles">{xs.map(([k, v, c]) => <div key={k}><small>{c && <i className="dot" style={{ background: c }} />}{k}</small><b>{v}</b></div>)}</div>
/** 둘로 나뉜 비율 막대. 이름과 수치는 막대 위에 글자로 적는다. */
function Split({ a, b }: { a: [string, number]; b: [string, number] }) {
  const pa = pct(a[1], a[1] + b[1])
  return <div className="split"><p><span>{a[0]} <b>{pa}%</b></span><span>{b[0]} <b>{100 - pa}%</b></span></p><div aria-hidden>{a[1] > 0 && <i style={{ flex: a[1], background: TONE.prod }} />}{b[1] > 0 && <i style={{ flex: b[1], background: TONE.unprod }} />}</div></div>
}
const AXES: Cat[] = ['wage', 'health', 'happy', 'pleasure', 'harm', 'drop']
/** 여섯 카테고리에 쓴 시간을 한눈에 보는 그물 */
function Radar({ of }: { of: (c: Cat) => number }) {
  const top = Math.max(1, ...AXES.map(of)), at = (i: number, k: number) => { const t = (i / 6) * 2 * Math.PI; return [160 + 78 * k * Math.sin(t), 112 - 78 * k * Math.cos(t)] }
  const ring = (f: (i: number) => number) => AXES.map((_, i) => at(i, f(i)).join()).join(' ')
  return (
    <svg className="radar" viewBox="0 0 320 228" role="img" aria-label={AXES.map((c) => `${CAT_NAME[c]} ${dur(of(c))}`).join(', ')}>
      {[1 / 3, 2 / 3, 1].map((k) => <polygon key={k} points={ring(() => k)} fill="none" stroke="#dcdcdc" />)}
      {AXES.map((c, i) => { const [x, y] = at(i, 1); return <line key={c} x1="160" y1="112" x2={x} y2={y} stroke="#e8e8e8" /> })}
      <polygon points={ring((i) => of(AXES[i]) / top)} fill="#1111" stroke="#111" strokeWidth="2" strokeLinejoin="round" />
      {AXES.map((c, i) => { const [x, y] = at(i, 1.17); return <text key={c} x={x} y={y + (i === 0 ? -6 : i === 3 ? 10 : 0)} textAnchor={i % 3 === 0 ? 'middle' : i < 3 ? 'start' : 'end'}><tspan>{CAT_NAME[c]}</tspan><tspan x={x} dy="1.05em" className="sub">{dur(of(c))}</tspan></text> })}
    </svg>
  )
}

/** 레포트: a부터 b까지. es를 주면 그 기록만 본다(직접 조회) */
export function Report({ p, a, b, es: given }: { p: Period; a: string; b: string; es?: Entry[] }) {
  const { store } = useStore()
  const now = today(), es = given ?? entriesIn(store, a, b), t = totals(store, es)
  const start = given && es[0] && a < es[0].date ? es[0].date : a, last = b < now ? b : now, span = start <= last && (!given || es.length) ? days(start, last) : []
  const sub = p === 'day' ? fullDate(a) : `${fullDate(start, false)} – ${fullDate(b, false)}`
  const pick = (...ids: string[]) => es.filter((e) => ids.includes(e.taskId))
  const sleep = pick('sleep'), work = pick('work'), eat = pick('eat-good', 'eat-bad'), cook = pick('cook-good', 'cook-bad'), media = pick('media-good', 'media-bad'), read = pick('read'), talk = pick('talk-good', 'talk-bad'), feel = pick('feel-good', 'feel-bad'), move = pick('r-move', 'move')
  const used = new Set(es.map((e) => e.date)).size
  const whole = Math.max(p === 'day' ? 1440 : span.length * 1440, sum(es)), rest = Math.max(0, whole - sum(es)), other = t.none - sum(sleep) - sum(work)
  const parts: [string, number, string][] = [['생산적', t.prod, TONE.prod], ['비생산', t.unprod, TONE.unprod], ['근무', sum(work), TONE.work], ['수면', sum(sleep), TONE.sleep], ...(other > 0 ? [['그 외', other, '#a8a8a4'] as [string, number, string]] : []), ['기록 안함', es.length ? rest : 0, TONE.none]]
  const awake = used * 1440 - sum(sleep) - sum(work)
  const spent = (x: Entry[]) => tally(x, (e) => taskOf(store, e.taskId).name, mins)
  const inCat = (c: Cat) => es.reduce((n, e) => { const k = taskOf(store, e.taskId); return n + ((clsOf(k, mins(e)) !== k.cls ? 'harm' : k.cat) === c ? mins(e) : 0) }, 0)
  const cost = tally(es.filter((e) => moneyOf(taskOf(store, e.taskId), e) < 0), (e) => taskOf(store, e.taskId).name, (e) => -moneyOf(taskOf(store, e.taskId), e))
  const rated = es.filter((e) => e.rating)
  const hours = Array.from({ length: 24 }, (_, h) => {
    const n = { prod: 0, unprod: 0, work: 0, sleep: 0, none: 0 }
    for (const e of es) { const m = Math.min(e.end, h * 60 + 60) - Math.max(e.start, h * 60); if (m > 0) n[e.taskId === 'sleep' ? 'sleep' : e.taskId === 'work' ? 'work' : clsOf(taskOf(store, e.taskId), mins(e))] += m / Math.max(1, used) }
    return n
  })
  const acts = p === 'year' ? [] : span.flatMap((d) => actionsOn(store, d).map((k) => ({ k, ok: dayDone(store, k, d) }))), ok = acts.filter((x) => x.ok).length
  const habits = p === 'year' ? [] : tasks(store).filter((k) => k.kpi?.type === 'daily' && (!k.builtin || span.some((d) => dayDone(store, k, d)))), wk = days(...range('week', p === 'week' || p === 'day' ? a : last))
  const one = (k: string) => media.filter((e) => e.taskId === k), books = tally(read, booksOf, mins)
  const good = es.filter((e) => (e.rating ?? 0) >= 4 && e.taskId !== 'sleep' && clsOf(taskOf(store, e.taskId), mins(e)) === 'prod' && e.reasons?.length), bad = es.filter((e) => e.rating && e.rating <= 3 && e.taskId !== 'sleep' && e.reasons?.length)
  const plans = store.list<Plan>('plan').filter((x) => x.date >= start && x.date <= last)
  const kept = (x: Plan) => es.filter((e) => e.date === x.date && e.taskId === x.taskId).reduce((n, e) => n + Math.max(0, Math.min(e.end, x.end) - Math.max(e.start, x.start)), 0)
  const planned = plans.reduce((n, x) => n + x.end - x.start, 0), done = plans.reduce((n, x) => n + kept(x), 0)
  return (
    <div className="report">
      <Box title="한 장 요약" sub={sub}>
        <p className="cap">하루 구성</p>
        <Donut size={190} width={38} names label={parts.map(([n, v]) => `${n} ${pct(v, whole)}%`).join(', ')} slices={parts.map(([name, v, color]) => ({ name, v, color }))}><b>{dur(sum(es))}</b><small>{pct(sum(es), whole)}% 기록</small></Donut>
        <Tiles xs={parts.map(([n, v, c]) => [n, `${dur(n === '기록 안함' ? rest : v)} · ${pct(n === '기록 안함' ? rest : v, whole)}%`, c])} />
        <div className="worth"><div><small>생산적 가치</small><b className="plus">{signed(t.plus)}</b></div><div><small>비생산 가치</small><b className="minus">{signed(t.minus)}</b></div><div><small>합</small><b><Money n={t.net} /></b></div></div>
      </Box>
      <Box title="시간의 방향" sub="어디로 흘렀나요?" show={t.prod + t.unprod > 0}>
        <Radar of={inCat} />
        <div className="scores">{(['wage', 'health', 'happy'] as const).map((c) => <div key={c}><Doodle name={c} size={30} /><small>{CAT_NAME[c]}</small><b>{dur(inCat(c))}</b><Meter pct={pct(inCat(c), t.prod)} /></div>)}</div>
        <Split a={['생산적', t.prod]} b={['비생산적', t.unprod]} /></Box>
      <Box title="시간을 쓴 곳" sub="오래 쓴 순서" show={es.length > 0}><Bars rows={spent(es)} max={8} /></Box>
      <Box title="가치를 많이 잃은 행동" sub="금액이 큰 순서" show={cost.length > 0}><Bars tone="b" rows={cost} fmt={(n) => signed(-n)} max={5} /></Box>
      <Box title={p === 'day' ? '이날의 별점' : '별점'} sub={`${rated.length}건 평가`} show={rated.length > 0}>
        <p className="bigstar"><b>{avg(es)}</b><StarRow n={Math.round(Number(avg(es)))} /></p>
        {[5, 4, 3, 2, 1].map((n) => { const xs = rated.filter((e) => e.rating === n); return xs.length > 0 && <div className="bystar" key={n}><span className="star">★ {n}</span><p>{spent(xs).slice(0, 6).map((x) => <span key={x.name}>{x.name} <small>{dur(x.v)}</small></span>)}</p></div> })}</Box>
      <Box title="하루 시간 분포" sub={p === 'day' ? '시간대별로 한 일' : '기록한 날의 하루 평균'} show={es.length > 0}>
        <div className="hours24" role="img" aria-label="시간대별 분포, 표는 타임박스 참고">{hours.map((h, i) => <div key={i} title={`${i}시: ${(['prod', 'unprod', 'work', 'sleep', 'none'] as const).filter((k) => h[k] >= 1).map((k) => `${{ prod: '생산적', unprod: '비생산적', work: '근무', sleep: '수면', none: '그 외' }[k]} ${Math.round(h[k])}분`).join(', ') || '기록 없음'}`}><span>{(['none', 'sleep', 'work', 'unprod', 'prod'] as const).map((k) => h[k] > 0 && <i key={k} style={{ height: `${(h[k] / 60) * 100}%`, background: k === 'none' ? '#a8a8a4' : TONE[k] }} />)}</span><small>{i % 3 ? '' : i}</small></div>)}</div>
        <p className="legend">{([['생산적', TONE.prod], ['비생산적', TONE.unprod], ['근무', TONE.work], ['수면', TONE.sleep]]).map(([n, c]) => <span key={n}><i className="dot" style={{ background: c }} />{n}</span>)}</p></Box>
      <Box title="수면 기록" sub="잠든 시간과 그 이유" show={sleep.length > 0}><Tiles xs={[['하루 평균', dur(Math.round(sum(sleep) / Math.max(1, new Set(sleep.map((e) => e.date)).size)))], ['평균 별점', avg(sleep) ? <><i className="star">★</i> {avg(sleep)}</> : '–']]} /><Bars rows={count(sleep, (e) => e.reasons)} max={5} fmt={times} /></Box>
      <Box title="섭취 기록" sub="먹는 데 쓴 시간" show={eat.length + cook.length > 0}>
        {eat.length > 0 && <Split a={['건강', sum(pick('eat-good'))]} b={['비건강', sum(pick('eat-bad'))]} />}<Tiles xs={[['섭취 시간', dur(sum(eat))], ['준비 시간', dur(sum(cook))]]} />
        <div className="diet">{['eat-good', 'eat-bad'].map((id) => <div key={id}><h3>{id === 'eat-good' ? '건강 식단' : '비건강 식단'}</h3>{[...new Set(pick(id).map((e) => e.name ?? ''))].slice(-12).map((n) => <p key={n}>{n}<small>{avg(pick(id).filter((e) => e.name === n)) && <><i className="star">★</i> {avg(pick(id).filter((e) => e.name === n))}</>}</small></p>)}{!pick(id).length && <p><small>없음</small></p>}</div>)}</div></Box>
      <Box title="이동" sub="이동 루틴과 단순 이동" show={move.length > 0}><Bars rows={spent(move)} /></Box>
      <Box title="콘텐츠·미디어 소비" sub="수면과 근무를 뺀 가용시간과 비교" show={media.length > 0}>
        <Tiles xs={[['콘텐츠 시간', dur(sum(media))], ['가용시간의', awake > 0 ? `${pct(sum(media), awake)}%` : '–']]} />
        {([['media-bad', '무의식적', 'b'], ['media-good', '의식적', 'r']] as const).map(([id, name, tone]) => one(id).length > 0 && <div key={id}><h3>{name} 콘텐츠 {avg(one(id)) && <><i className="star">★</i> {avg(one(id))}</>}</h3><Bars tone={tone} rows={tally(one(id), (e) => e.chips, mins)} /></div>)}</Box>
      <Box title="대화" sub="나눈 시간과 종류" show={talk.length > 0}><Split a={['생산적', sum(pick('talk-good'))]} b={['비생산적', sum(pick('talk-bad'))]} /><Bars tone="b" rows={tally(pick('talk-bad'), (e) => e.chips, mins)} /></Box>
      <Box title="독서 기록" sub="읽은 책과 시간" show={read.length > 0}><Tiles xs={[['총 독서시간', dur(sum(read))], ['읽은 책', `${books.length}권`]]} />{books.map((k) => { const r = avg(read.filter((e) => booksOf(e).includes(k.name))); return <p className="book" key={k.name}><b>{k.name}</b><span>{r && <><StarRow n={Math.round(Number(r))} /> {r}</>}</span><small>{dur(Math.round(k.v))}</small></p> })}</Box>
      <Box title="감정" sub="자주 느낀 감정과 원인" show={feel.length > 0}><Bars rows={count(feel, (e) => e.emotion)} fmt={times} />{feel.some((e) => e.trigger) && <h3>감정 트리거</h3>}<Bars rows={count(feel.filter((e) => e.trigger), (e) => (e.triggers?.length ? e.triggers : e.trigger))} fmt={times} /></Box>
      <Box title="오늘의 행동" sub={`${acts.length}개 중 ${ok}개`} show={acts.length > 0}>
        <Donut size={130} width={12} label={`${acts.length}개 중 ${ok}개 완료`} slices={[{ name: '한 것', v: ok, color: '#111' }, { name: '안 한 것', v: acts.length - ok, color: '#e4e4e4' }]}><b>{ok}</b><small>/ {acts.length}</small></Donut>
        {p === 'day' && <div className="diet">{[false, true].map((v) => <div key={String(v)}><h3>{v ? '한 것' : '안 한 것'}</h3>{acts.filter((x) => x.ok === v).map((x) => <p key={x.k.id}>{x.k.name}</p>)}{!acts.some((x) => x.ok === v) && <p><small>없음</small></p>}</div>)}</div>}</Box>
      <Box title="루틴 점검" sub={`${wk[0].slice(5).replace('-', '.')} – ${wk[6].slice(5).replace('-', '.')}`} show={habits.length > 0}>
        {habits.map((k) => { const plan = (d: string) => k.kpi!.days.includes(weekday(d)), past = wk.filter((d) => plan(d) && (d < now || (d === now && dayDone(store, k, d)))), hit = past.filter((d) => dayDone(store, k, d)).length
          return <div className="habit" key={k.id}><h3><b>{k.name}</b><small>연속 {streak(store, k)}일</small></h3><table><tbody>
            <tr><th scope="row">요일</th>{wk.map((d, i) => <td key={d}>{WEEK[i]}</td>)}</tr>
            {k.kpi!.target > 0 && <><tr><th scope="row">목표</th>{wk.map((d) => <td key={d}>{plan(d) ? k.kpi!.target : ''}</td>)}</tr><tr><th scope="row">결과</th>{wk.map((d) => <td key={d}>{d <= now && plan(d) ? amountOn(store, k, d) : ''}</td>)}</tr></>}
            <tr><th scope="row">성공</th>{wk.map((d) => <td key={d}>{!past.includes(d) ? '' : dayDone(store, k, d) ? 'O' : <b className="plus">X</b>}</td>)}</tr></tbody></table>
            <Meter pct={pct(hit, past.length)} /></div> })}</Box>
      <Box title="집중 분석" sub="별점을 줄 때 고른 이유" show={good.length + bad.length > 0}>{good.length > 0 && <h3>도운 것</h3>}<Bars tone="r" rows={count(good, (e) => e.reasons)} max={5} fmt={times} />{bad.length > 0 && <h3>방해한 것</h3>}<Bars tone="b" rows={count(bad, (e) => e.reasons)} max={5} fmt={times} /></Box>
      <Box title="계획 이행" sub="예상 일정을 그 시간에 지킨 비율" show={planned > 0}>
        <p className="num-big">{pct(done, planned)}<em>% ({dur(done)} / {dur(planned)})</em></p><Meter pct={pct(done, planned)} />
        {p === 'day' && plans.map((x) => <p className="book" key={x.id}><b>{taskOf(store, x.taskId).name}</b><small>{dur(kept(x))} / {dur(x.end - x.start)}</small></p>)}</Box>
    </div>
  )
}
