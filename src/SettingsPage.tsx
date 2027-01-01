import { useState } from 'react'
import { CAT_NAME, CLS_NAME } from './catalog'
import { configured } from './cloud'
import { settings, taskMap, won } from './logic'
import { TaskForm } from './TaskForm'
import { today } from './time'
import type { Cls, Settings, Task } from './types'
import { download, Field, NumberInput, Seg, Sheet, useStore } from './ui'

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

function TaskList({ onClose }: { onClose: () => void }) {
  const { store } = useStore()
  const [cls, setCls] = useState<Cls | 'all' | 'hidden'>('all')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Task | true | null>(null)
  const list = [...taskMap(store).values()].filter((t) => (cls === 'hidden' ? t.hidden : !t.hidden && (cls === 'all' || t.cls === cls)) && (t.name + CAT_NAME[t.cat]).includes(q.trim()))
  if (edit) return <TaskForm task={edit === true ? undefined : edit} onClose={() => setEdit(null)} />
  return (
    <Sheet title="과제 관리" onClose={onClose} footer={<button className="main" onClick={() => setEdit(true)}>과제 추가</button>}>
      <input type="search" aria-label="과제 검색" placeholder="과제명, 카테고리 검색" value={q} onChange={(e) => setQ(e.target.value)} />
      <Seg label="분류" value={cls} options={[['all', '전체'], ...(Object.keys(CLS_NAME) as Cls[]).map((c) => [c, CLS_NAME[c]] as [Cls, string]), ['hidden', '숨김']]} onChange={setCls} />
      {list.map((t) => <div className="row" key={t.id}><button className="taskrow" onClick={() => (t.hidden ? store.put('task', { ...t, hidden: false }) : setEdit(t))}><span className="emo">{t.icon}</span>{t.name}<small>{t.hidden ? '다시 보이기' : CAT_NAME[t.cat]}</small></button>
        {!t.hidden && <button className={`icon fav ${t.fav ? 'on' : ''}`} aria-label={`${t.name} 즐겨찾기`} aria-pressed={!!t.fav} onClick={() => store.put('task', { ...t, fav: !t.fav })}>★</button>}</div>)}
      {!list.length && <p className="empty">해당하는 과제가 없습니다.</p>}
    </Sheet>
  )
}

export function SettingsPage() {
  const { store, cloud } = useStore()
  const s = settings(store)
  const [mode, setMode] = useState<'calc' | 'direct'>('calc')
  const [income, setIncome] = useState(s.income)
  const [hours, setHours] = useState(s.hours)
  const [wage, setWage] = useState(s.wage)
  const [emojis, setEmojis] = useState(s.emojis.join(' '))
  const [list, setList] = useState(false)
  const [msg, setMsg] = useState('')
  const save = (p: Partial<Settings>) => store.put('settings', { ...s, ...p, id: 'settings' })
  const calc = hours > 0 ? Math.round(income / hours) : 0
  const waiting = store.dirty().length
  return (
    <>
      <div className="top"><h1>설정</h1></div>
      <section className="box"><h2>나의 시급</h2><p className="big">{s.wage ? won(s.wage) : '아직 없음'}</p>
        <Seg label="입력 방법" value={mode} options={[['calc', '계산하기'], ['direct', '직접 입력']]} onChange={setMode} />
        {mode === 'calc' ? <><Field label="월 근로소득"><NumberInput label="월 근로소득" value={income} suffix="원" onChange={setIncome} /></Field><Field label="월 노동시간"><NumberInput label="월 노동시간" value={hours} suffix="시간" onChange={setHours} /></Field>
          <button className="main" disabled={!calc} onClick={() => { save({ income, hours, wage: calc }); setWage(calc) }}>{calc ? `${won(calc)}으로 저장` : '저장'}</button></>
          : <><Field label="시급"><NumberInput label="시급" value={wage} suffix="원" onChange={setWage} /></Field><button className="main" disabled={!wage} onClick={() => save({ wage })}>저장</button></>}
        <p className="hint">바꾼 시급은 앞으로의 기록에만 적용됩니다.</p></section>

      <section className="box"><h2>동기화</h2><p><b>{STATE[cloud.state]}</b>{cloud.state === 'error' && <> ({cloud.message})</>}</p>
        {!configured && <p className="hint">클라우드 연결 전입니다. 지금 쓴 기록은 나중에 로그인하면 함께 올라갑니다.</p>}
        {configured && <><p className="hint">{cloud.email}{cloud.lastSync > 0 && `, 마지막 동기화 ${new Date(cloud.lastSync).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}`}{waiting > 0 && `, 대기 ${waiting}건`}</p>
          {cloud.state === 'login' ? <Login /> : <div className="row two"><button className="ghost" onClick={() => cloud.sync()}>지금 동기화</button>
            <button className="ghost" onClick={() => confirm(waiting ? `아직 올리지 못한 기록 ${waiting}건이 사라집니다. 그래도 로그아웃할까요?` : '로그아웃하면 이 기기에서 기록이 지워집니다. 클라우드에는 남습니다.') && cloud.logout()}>로그아웃</button></div>}</>}</section>

      <section className="box"><h2>과제</h2><button className="ghost" onClick={() => setList(true)}>과제 추가, 수정, 즐겨찾기</button>
        <Field label="빠른 이모티콘 (띄어쓰기로 구분)"><input aria-label="빠른 이모티콘" value={emojis} onChange={(e) => setEmojis(e.target.value)} onBlur={() => { const v = emojis.split(/\s+/).filter(Boolean).slice(0, 8); if (v.join() !== s.emojis.join()) save({ emojis: v }) }} /></Field></section>

      <section className="box"><h2>백업</h2><div className="row two"><button className="ghost" onClick={() => download(`시간장부_백업_${today()}.json`, JSON.stringify(store.export()), 'application/json')}>내보내기</button>
        <label className="ghost">가져오기<input type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f || !confirm('백업 내용을 지금 기록에 합칠까요? 같은 기록은 백업 내용으로 바뀝니다.')) return; try { setMsg(`${store.import(JSON.parse(await f.text()))}건을 가져왔습니다.`) } catch (x: any) { setMsg(`가져오지 못했습니다. ${x.message}`) } }} /></label></div>{msg && <p role="status">{msg}</p>}</section>

      <section className="box"><h2>아이폰에서 앱처럼 쓰기</h2><p>Safari로 이 주소를 연 뒤 공유 버튼에서 ‘홈 화면에 추가’를 누르세요. 로그인은 홈 화면 앱에서 해야 합니다.</p></section>
      {list && <TaskList onClose={() => setList(false)} />}
    </>
  )
}
