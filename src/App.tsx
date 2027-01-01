import { useEffect, useRef, useState } from 'react'
import { AccountPage, Login } from './AccountPage'
import { AreaPage } from './AreaPage'
import { configured } from './cloud'
import { MENU } from './icons'
import { LogPage } from './LogPage'
import { PlanPage } from './PlanPage'
import { ReportPage } from './ReportPage'
import { today } from './time'
import type { Area } from './types'
import { useStore } from './ui'

const PAGES = [...MENU.map(([id]) => id), 'account']
const current = () => { const h = location.hash.slice(1); return PAGES.includes(h) ? h : '' }

function Home() {
  return (
    <main className="home">
      <h1>시간장부</h1>
      <div className="menu">{MENU.map(([id, name, Icon]) => <a key={id} href={`#${id}`}><Icon size={68} strokeWidth={1.1} aria-hidden /><span>{name}</span></a>)}</div>
      <a className="main" href="#account">나의 계정</a>
    </main>
  )
}

export function App() {
  const { store, cloud } = useStore()
  const [page, setPage] = useState(current)
  const [date, setDate] = useState(today())
  const [, tick] = useState(0)
  const seen = useRef(today())
  useEffect(() => {
    // 켜 둔 채 날짜가 바뀌면 오늘로 넘기고, 빈 시간 표시도 갱신한다.
    const f = () => { const t = today(); if (t !== seen.current) { setDate((d) => (d === seen.current ? t : d)); seen.current = t } tick((n) => n + 1) }
    const nav = () => { setPage(current()); scrollTo(0, 0) }
    const id = setInterval(f, 60_000)
    document.addEventListener('visibilitychange', f)
    addEventListener('hashchange', nav)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); removeEventListener('hashchange', nav) }
  }, [])

  if (configured && !cloud.owner) return <main className="gate"><h1>시간장부</h1><p>내 시간의 가치를 기록하세요.</p><Login /></main>
  return (
    <>
      {store.error && <p className="error top" role="alert">{store.error}</p>}
      {cloud.state === 'login' && page !== 'account' && <a className="notice top" href="#account">로그인이 풀려 동기화가 멈췄습니다. 다시 로그인하기 ›</a>}
      {page === '' && <Home />}
      {page === 'log' && <LogPage date={date} setDate={setDate} />}
      {page === 'plan' && <PlanPage date={date} setDate={setDate} />}
      {page === 'report' && <ReportPage />}
      {page === 'account' && <AccountPage />}
      {(page === 'wage' || page === 'health' || page === 'happy') && <AreaPage key={page} area={page as Area} />}
    </>
  )
}
