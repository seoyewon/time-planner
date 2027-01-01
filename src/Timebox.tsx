import { clsOf, entriesOn, taskOf } from './logic'
import { SOFT } from './catalog'
import type { Store } from './store'
import { hm } from './time'
import { useStore } from './ui'

export type Block = { id: string; start: number; end: number; taskId: string; color: string }
/** 그날 실제로 한 일을 분류 색으로 칠한 칸 */
export const actualBlocks = (s: Store, date: string): Block[] => entriesOn(s, date).map((e) => ({ ...e, color: SOFT[clsOf(taskOf(s, e.taskId), e.end - e.start)] }))

/** 한 줄이 한 시간, 한 칸이 5분인 하루 표 */
export function Timebox({ blocks, onTap, onBlock, now }: { blocks: Block[]; onTap?: (min: number) => void; onBlock?: (id: string) => void; now?: number }) {
  const { store } = useStore()
  return (
    <div className="tb">
      <div className="mins" aria-hidden>{Array.from({ length: 12 }, (_, i) => <span key={i}>{i * 5 + 5}</span>)}</div>
      <div className="hours" aria-hidden>{Array.from({ length: 24 }, (_, h) => <span key={h}>{String(h).padStart(2, '0')}</span>)}</div>
      <div className="grid" onClick={(e) => {
        if (!onTap || e.target !== e.currentTarget) return
        const r = e.currentTarget.getBoundingClientRect()
        const h = Math.min(23, Math.floor(((e.clientY - r.top) / r.height) * 24)), m = Math.floor(((e.clientX - r.left) / r.width) * 12) * 5
        onTap(h * 60 + Math.min(55, Math.max(0, m)))
      }}>
        <div className="cells" aria-hidden>{Array.from({ length: 288 }, (_, i) => <i key={i} />)}</div>
        {blocks.flatMap((b) => Array.from({ length: Math.ceil(b.end / 60) - Math.floor(b.start / 60) }, (_, i) => {
          const h = Math.floor(b.start / 60) + i, from = Math.max(b.start, h * 60) - h * 60, to = Math.min(b.end, h * 60 + 60) - h * 60
          const first = i === 0 && to - from >= 25 || (i === 1 && 60 - (b.start % 60) < 25) || (i === 0 && b.end <= (h + 1) * 60)
          const t = taskOf(store, b.taskId)
          return <button key={b.id + h} tabIndex={i ? -1 : 0} aria-hidden={i > 0} aria-label={`${hm(b.start)}–${hm(b.end)} ${t.name}`} className="blk" disabled={!onBlock} onClick={() => onBlock?.(b.id)}
            style={{ top: `${(h / 24) * 100}%`, left: `${(from / 60) * 100}%`, width: `${((to - from) / 60) * 100}%`, background: b.color }}>{first ? t.name : ''}</button>
        }))}
        {now !== undefined && <i className="now" style={{ top: `${(Math.floor(now / 60) / 24) * 100}%`, left: `${((now % 60) / 60) * 100}%` }} />}
      </div>
    </div>
  )
}
