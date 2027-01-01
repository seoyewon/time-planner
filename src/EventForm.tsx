import { useState } from 'react'
import { MARKS } from './catalog'
import { STAMPS, TaskIcon } from './icons'
import { settings } from './logic'
import { uid } from './store'
import { addDays, fullDate, today } from './time'
import type { Event, Stamp } from './types'
import { Area, DateInput, DatePick, Field, Seg, Sheet, useStore } from './ui'

/** 캘린더의 할 일·일정 */
export function EventForm({ event, onClose }: { event: Partial<Event> & { from: string }; onClose: () => void }) {
  const { store } = useStore()
  const [e, setE] = useState(event)
  const [touched, touch] = useState(false)
  const set = (x: Partial<Event>) => { touch(true); setE({ ...e, ...x }) }
  const bad = !!e.to && e.to < e.from, now = today(), next = addDays(now, 1)
  const save = () => { store.put('event', { ...e, id: e.id ?? uid(), title: e.title!.trim(), to: e.to || undefined, order: e.order ?? Date.now() }); onClose() }
  return (
    <Sheet title={fullDate(event.from, false)} onClose={onClose} touched={touched} footer={<>{e.id && <button className="link" onClick={() => { if (confirm(`‘${event.title}’을(를) 삭제할까요?`)) { store.del(e.id!); onClose() } }}>삭제</button>}<button className="main" disabled={!e.title?.trim() || !e.from || bad} onClick={save}>{e.id ? '저장' : '추가'}</button></>}>
      <Field label="할 일 / 일정 이름" right={<div className="emos">{settings(store).emojis.slice(0, 6).map((m, i) => <button key={i} type="button" className="sq" aria-label={`${m} 넣기`} onClick={() => set({ title: (e.title ?? '') + m })}>{m}</button>)}</div>}>
        <Area label="일정 이름" hint="할 일/일정 입력" rows={2} value={e.title ?? ''} onChange={(title) => set({ title })} />
        <label className="check"><input type="checkbox" checked={!!e.diary} onChange={(x) => set({ diary: x.target.checked || undefined })} />캘린더일기</label></Field>
      <div className="field inline"><span className="label">형광펜</span><div className="marks" role="group" aria-label="형광펜">{MARKS.map(([c, n]) => <button key={n} type="button" aria-label={n} aria-pressed={(e.color ?? '') === c} className={c ? '' : 'nomark'} style={{ background: c || undefined }} onClick={() => set({ color: c || undefined })} />)}</div></div>
      <Field label="기간"><div className="pair"><div><span className="label">시작일</span><DateInput label="시작일" value={e.from} onChange={(from) => set({ from: from || event.from })} /></div><div><span className="label">마감일</span><DateInput label="마감일" value={e.to ?? ''} onChange={(to) => set({ to: to || undefined })} /></div></div>
        {bad && <p className="error" role="alert">마감일이 시작일보다 빠릅니다.</p>}
        <div className="chips">{([['오늘', now], ['내일', next]] as const).map(([n, d]) => <button key={n} type="button" className="chip soft" aria-pressed={e.from === d} onClick={() => set({ from: d, to: undefined })}>{n}</button>)}</div>
        <div className="checks"><label className="check"><input type="checkbox" checked={!!e.repeat} onChange={(x) => set({ repeat: x.target.checked ? 'week' : undefined })} />반복</label><label className="check"><input type="checkbox" checked={!!e.year} onChange={(x) => set({ year: x.target.checked || undefined })} />연간 달력에 표시</label></div>
        {e.repeat && <><Seg label="반복 주기" value={e.repeat} options={[['day', '매일'], ['week', '매주'], ['month', '매월'], ['year', '매년']]} onChange={(repeat) => set({ repeat })} /><p className="hint">마감일을 비워 두면 계속 반복합니다.</p></>}</Field>
    </Sheet>
  )
}

export function StampForm({ date: first, onClose }: { date: string; onClose: () => void }) {
  const { store } = useStore()
  const [date, setDate] = useState(first)
  const [group, setGroup] = useState(STAMPS[0][0])
  const [icon, setIcon] = useState('')
  const mine = store.list<Stamp>('stamp').filter((s) => s.date === date)
  return (
    <Sheet title="날짜 스탬프" onClose={onClose} footer={<button className="main" disabled={!icon} onClick={() => { store.put('stamp', { id: uid(), date, icon }); onClose() }}>추가</button>}>
      <div className="datebox"><div><DatePick date={date} onChange={setDate}>{fullDate(date)}</DatePick></div></div>
      {mine.length > 0 && <Field label="이 날의 스탬프 (누르면 지웁니다)"><div className="iconpick">{mine.map((s) => <button key={s.id} type="button" aria-label={`${s.icon} 스탬프 지우기`} onClick={() => store.del(s.id)}><TaskIcon icon={s.icon} size={34} /></button>)}</div></Field>}
      <div className="even"><Seg label="분류" value={group} options={STAMPS.map(([n]) => [n, n])} onChange={setGroup} /></div>
      <div className="stamps">{STAMPS.find(([n]) => n === group)![1].map((x) => <button key={x} type="button" aria-label={`${x} 스탬프`} aria-pressed={x === icon} onClick={() => setIcon(x)}><TaskIcon icon={x} size={46} /></button>)}</div>
    </Sheet>
  )
}
