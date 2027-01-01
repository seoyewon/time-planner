import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { AccountPage, Login } from './AccountPage'
import { AreaPage } from './AreaPage'
import { CalendarPanel } from './CalendarPanel'
import { configured } from './cloud'
import { Doodle, MENU } from './icons'
import { LogPanel } from './LogPanel'
import { settings } from './logic'
import { today } from './time'
import { TodayPage, TodayPanel } from './TodayPage'
import type { Area } from './types'
import { goHome, useLocal, useStore, useWide } from './ui'

const PAGES = [...MENU.map(([id]) => id), 'account']
const current = () => { const h = location.hash.slice(1); return PAGES.includes(h) ? h : '' }
interface Dates { log: string; plan: string; report: string }
type Panels = { dates: Dates; set: (k: keyof Dates) => (d: string) => void }

function Home() {
  return (
    <main className="home">
      <h1><Doodle name="logo" size={44} weight={1.5} />시간장부</h1>
      <div className="menu">{MENU.map(([id, name, icon]) => <a key={id} href={`#${id}`}><Doodle name={icon} size={76} weight={1.5} /><span>{name}</span></a>)}</div>
      <a className="main" href="#account">나의 계정</a>
    </main>
  )
}

/** 칸 사이를 끌거나 화살표 키로 너비를 바꾼다 */
function Divider({ label, onMove }: { label: string; onMove: (dx: number, from: number) => void }) {
  const at = useRef({ x: 0, w: 0 })
  const width = (el: Element) => el.previousElementSibling!.getBoundingClientRect().width
  return <div className="divider" role="separator" aria-orientation="vertical" aria-label={label} tabIndex={0}
    onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); at.current = { x: e.clientX, w: width(e.currentTarget) } }}
    onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) onMove(e.clientX - at.current.x, at.current.w) }}
    onKeyDown={(e) => { const n = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (n) { e.preventDefault(); onMove(n, width(e.currentTarget)) } }} />
}

/** 맥의 첫 화면: 시간기록, 목표와 오늘의 행동, 캘린더를 한 번에 본다 */
function Dashboard({ dates, set }: Panels) {
  const [cols, setCols] = useLocal<[number, number]>('tp:cols', [0, 0])
  const move = (i: 0 | 1) => (dx: number, from: number) => { const w = Math.round(Math.max(i ? 260 : 340, Math.min(innerWidth * .45, from + dx))); setCols(i ? [cols[0], w] : [w, cols[1]]) }
  const style = { '--a': cols[0] ? `min(${cols[0]}px, 42vw)` : undefined, '--b': cols[1] ? `min(${cols[1]}px, 32vw)` : undefined } as CSSProperties
  return (
    <main className="dash">
      <header className="topbar"><a href="#"><Doodle name="logo" size={34} weight={1.5} /><h1>시간장부</h1></a><a href="#account"><Doodle name="face" size={28} weight={1.4} />나의 계정</a></header>
      <div className="panes" style={style}>
        <LogPanel date={dates.log} setDate={set('log')} />
        <Divider label="시간기록과 가운데 칸 너비 조절" onMove={move(0)} />
        <div className="middle">
          <nav className="pane goals" aria-label="목표">{MENU.slice(3).map(([id, name, icon]) => <a key={id} href={`#${id}`}><Doodle name={icon} size={34} weight={1.5} />{name}</a>)}</nav>
          <TodayPanel date={dates.report} setDate={set('report')} />
        </div>
        <Divider label="가운데 칸과 캘린더 너비 조절" onMove={move(1)} />
        <CalendarPanel date={dates.plan} setDate={set('plan')} />
      </div>
    </main>
  )
}

export function App() {
  const { store, cloud } = useStore()
  const wide = useWide(), cfg = settings(store)
  const [page, setPage] = useState(current)
  const [dates, setDates] = useState<Dates>(() => ({ log: today(), plan: today(), report: today() }))
  const [, tick] = useState(0)
  const seen = useRef(today())
  const set: Panels['set'] = (k) => (d) => setDates((c) => ({ ...c, [k]: d }))
  useEffect(() => {
    // 켜 둔 채 날짜가 바뀌면 오늘이던 칸만 새 오늘로 넘기고, 빈 시간 표시도 갱신한다.
    const f = () => { const t = today(), old = seen.current; if (t !== old) { setDates((c) => Object.fromEntries(Object.entries(c).map(([k, d]) => [k, d === old ? t : d])) as unknown as Dates); seen.current = t } tick((n) => n + 1) }
    const nav = () => { setPage(current()); scrollTo(0, 0) }
    const id = setInterval(f, 60_000)
    document.addEventListener('visibilitychange', f)
    addEventListener('hashchange', nav)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); removeEventListener('hashchange', nav) }
  }, [])
  useEffect(() => { document.documentElement.classList.toggle('plain', cfg.font === 'plain') }, [cfg.font])

  if (configured && !cloud.owner) return <main className="gate"><h1><Doodle name="logo" size={48} weight={1.5} />시간장부</h1><p>내 시간의 가치를 기록하세요.</p>{store.dirty().length > 0 && <p className="hint">이 기기에 쓴 기록 {store.dirty().length}건은 로그인하면 함께 올라갑니다.</p>}<Login /></main>
  const first = page === '' || page === 'account'
  return (
    <>
      {store.error && <p className="error top" role="alert">{store.error}</p>}
      {cloud.state === 'login' && page !== 'account' && <a className="notice top" href="#account">로그인이 풀려 동기화가 멈췄습니다. 다시 로그인하기 ›</a>}
      {first && (wide && cfg.first !== 'menu' ? <Dashboard dates={dates} set={set} /> : <Home />)}
      {page === 'account' && <AccountPage onClose={goHome} />}
      {page === 'log' && <LogPanel full date={dates.log} setDate={set('log')} />}
      {page === 'plan' && <CalendarPanel full date={dates.plan} setDate={set('plan')} />}
      {page === 'report' && <TodayPage date={dates.report} setDate={set('report')} />}
      {(page === 'wage' || page === 'health' || page === 'happy') && <AreaPage key={page} area={page as Area} />}
    </>
  )
}
