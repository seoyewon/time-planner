import { useEffect, useRef, useState } from 'react'
import { configured } from './cloud'
import { GoalPage } from './GoalPage'
import { LogPage } from './LogPage'
import { PlanPage } from './PlanPage'
import { ReportPage } from './ReportPage'
import { Login, SettingsPage } from './SettingsPage'
import { today } from './time'
import { useStore } from './ui'

const TABS = [['log', '기록', '◷'], ['plan', '계획', '▤'], ['goal', '목표', '◎'], ['report', '리포트', '▥'], ['settings', '설정', '⚙︎']] as const

export function App() {
  const { store, cloud } = useStore()
  const [tab, setTab] = useState(() => TABS.find(([id]) => `#${id}` === location.hash)?.[0] as string ?? 'log')
  const [date, setDate] = useState(today())
  const [, tick] = useState(0)
  const seen = useRef(today())
  useEffect(() => {
    // 켜 둔 채 날짜가 바뀌면 오늘로 넘기고, 빈 시간 표시도 갱신한다.
    const f = () => { const t = today(); if (t !== seen.current) { setDate((d) => (d === seen.current ? t : d)); seen.current = t } tick((n) => n + 1) }
    const id = setInterval(f, 60_000)
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f) }
  }, [])
  const go = (t: string) => { setTab(t); history.replaceState(null, '', `#${t}`); scrollTo(0, 0) }

  if (configured && !cloud.owner) return <main className="gate"><h1>시간장부</h1><p>내 시간의 가치를 기록하세요.</p><Login /></main>
  return (
    <>
      <nav aria-label="메뉴">{TABS.map(([id, name, icon]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><span aria-hidden>{icon}</span>{name}</button>)}</nav>
      <main>
        {store.error && <p className="error" role="alert">{store.error}</p>}
        {cloud.state === 'login' && tab !== 'settings' && <button className="notice" onClick={() => go('settings')}>로그인이 풀려 동기화가 멈췄습니다. 다시 로그인하기 ›</button>}
        {tab === 'log' && <LogPage date={date} setDate={setDate} go={go} />}
        {tab === 'plan' && <PlanPage date={date} setDate={setDate} />}
        {tab === 'goal' && <GoalPage />}
        {tab === 'report' && <ReportPage />}
        {tab === 'settings' && <SettingsPage />}
      </main>
    </>
  )
}
