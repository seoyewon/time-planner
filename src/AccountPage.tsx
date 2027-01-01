import { useState } from 'react'
import { configured } from './cloud'
import { settings, won } from './logic'
import { today } from './time'
import type { Settings } from './types'
import { Bar, download, Field, NumberInput, Seg, useStore } from './ui'

export function Login() {
  const { cloud } = useStore()
  const [email, setEmail] = useState(cloud.email)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <form className="login" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { await cloud.login(email.trim(), pw) } catch (x: any) { setErr(x.message) } setBusy(false) }}>
      <Field label="이메일"><input type="email" aria-label="이메일" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="비밀번호"><input type="password" aria-label="비밀번호" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="main" disabled={busy}>{busy ? '로그인 중…' : '로그인'}</button>
    </form>
  )
}

const STATE = { off: '이 기기에만 저장 중', idle: '동기화됨', busy: '동기화 중…', offline: '오프라인, 연결되면 자동으로 올립니다', login: '다시 로그인해 주세요', error: '동기화하지 못했습니다' }

export function AccountPage() {
  const { store, cloud } = useStore()
  const s = settings(store)
  const [mode, setMode] = useState<'calc' | 'direct'>('calc')
  const [income, setIncome] = useState(s.income)
  const [hours, setHours] = useState(s.hours)
  const [wage, setWage] = useState(s.wage)
  const [emojis, setEmojis] = useState(s.emojis.join(' '))
  const [msg, setMsg] = useState('')
  const save = (p: Partial<Settings>) => store.put('settings', { ...s, ...p, id: 'settings' })
  const calc = hours > 0 ? Math.round(income / hours) : 0
  const waiting = store.dirty().length
  return (
    <>
      <main className="page under">
      <header className="head"><h1>나의 계정</h1></header>
      <section className="box"><h2>나의 시급</h2>
        <div className="even"><Seg label="입력 방법" value={mode} options={[['calc', '나의 시급 계산하기'], ['direct', '직접 입력하기']]} onChange={setMode} /></div>
        {mode === 'calc' ? <><Field label="월 근로소득"><NumberInput label="월 근로소득" value={income} suffix="원" onChange={setIncome} /></Field><Field label="월 노동시간"><NumberInput label="월 노동시간" value={hours} suffix="시간" onChange={setHours} /></Field>
          <button className="main full" disabled={!calc} onClick={() => { save({ income, hours, wage: calc }); setWage(calc) }}>계산하기</button></>
          : <><Field label="시급"><NumberInput label="시급" value={wage} suffix="원" onChange={setWage} /></Field><button className="main full" disabled={!wage} onClick={() => save({ wage })}>저장하기</button></>}
        <p className="mywage">나의 시급 <b>{s.wage ? won(s.wage) : '아직 없음'}</b></p>
        <p className="hint">바꾼 시급은 앞으로의 기록에만 적용됩니다.</p></section>

      <section className="box"><h2>빠른 이모지</h2><p className="hint">메모 칸 옆에 놓일 이모지를 띄어쓰기로 구분해 적으세요. 6개까지 보입니다.</p>
        <input aria-label="빠른 이모지" value={emojis} onChange={(e) => setEmojis(e.target.value)} onBlur={() => { const v = emojis.split(/\s+/).filter(Boolean).slice(0, 6); if (v.join() !== s.emojis.join()) save({ emojis: v }) }} /></section>

      <section className="box"><h2>동기화</h2><p><b>{STATE[cloud.state]}</b>{cloud.state === 'error' && <> ({cloud.message})</>}</p>
        {!configured && <p className="hint">클라우드 연결 전입니다. 지금 쓴 기록은 나중에 로그인하면 함께 올라갑니다.</p>}
        {configured && <><p className="hint">{cloud.email}{cloud.lastSync > 0 && `, 마지막 동기화 ${new Date(cloud.lastSync).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}`}{waiting > 0 && `, 대기 ${waiting}건`}</p>
          {cloud.state === 'login' ? <Login /> : <div className="row two"><button className="ghost" onClick={() => cloud.sync()}>지금 동기화</button>
            <button className="ghost" onClick={() => confirm(waiting ? `아직 올리지 못한 기록 ${waiting}건이 사라집니다. 그래도 로그아웃할까요?` : '로그아웃하면 이 기기에서 기록이 지워집니다. 클라우드에는 남습니다.') && cloud.logout()}>로그아웃</button></div>}</>}</section>

      <section className="box"><h2>백업</h2><div className="row two"><button className="ghost" onClick={() => download(`시간장부_백업_${today()}.json`, JSON.stringify(store.export()), 'application/json')}>내보내기</button>
        <label className="ghost">가져오기<input type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f || !confirm('백업 내용을 지금 기록에 합칠까요? 같은 기록은 백업 내용으로 바뀝니다.')) return; try { setMsg(`${store.import(JSON.parse(await f.text()))}건을 가져왔습니다.`) } catch (x: any) { setMsg(`가져오지 못했습니다. ${x.message}`) } }} /></label></div>{msg && <p role="status">{msg}</p>}</section>

      <section className="box"><h2>아이폰에서 앱처럼 쓰기</h2><p>Safari로 이 주소를 연 뒤 공유 버튼에서 ‘홈 화면에 추가’를 누르세요. 로그인은 홈 화면 앱에서 해야 합니다.</p></section>
      </main>
      <Bar />
    </>
  )
}
