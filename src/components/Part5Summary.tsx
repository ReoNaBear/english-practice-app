import { useState } from 'react'
import { DebugCard, type Answered } from './Part5Quiz'
import ReportButton from './ReportButton'
import { LETTERS } from './Part5Pick'

interface SummaryProps {
  results: Answered[]
  total: number
  onAgain: () => void
  /** 限時模式的每題秒數 */
  limit?: number
  /** 每日任務模式:改顯示「繼續」按鈕 */
  next?: { label: string; onClick: () => void }
}

/** 回合結束摘要:答對數、XP、各考點答對情況,答錯題可再看解析 */
export default function Part5Summary({ results, total, onAgain, next, limit }: SummaryProps) {
  const correct = results.filter((r) => r.correct).length
  const xp = results.reduce((s, r) => s + r.xp, 0)
  const accuracy = results.length ? Math.round((correct / results.length) * 100) : 0

  const byTag = new Map<string, { right: number; total: number }>()
  for (const r of results) {
    const cur = byTag.get(r.q.tested) ?? { right: 0, total: 0 }
    byTag.set(r.q.tested, { right: cur.right + (r.correct ? 1 : 0), total: cur.total + 1 })
  }
  const wrong = results.filter((r) => !r.correct)
  const secs = results.flatMap((r) => (r.sec === undefined ? [] : [r.sec]))

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold text-strong">本回合摘要</h2>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="答對" value={`${correct} / ${total}`} />
        <Stat label="XP" value={`+${xp}`} />
        <Stat label="準確率" value={`${accuracy}%`} />
      </div>

      {limit !== undefined && secs.length > 0 && (
        <p className="rounded-xl bg-accent-soft p-4 text-strong">
          平均每題 {Math.round(secs.reduce((a, b) => a + b, 0) / secs.length)} 秒，
          {secs.every((s) => s <= limit) ? `全部都在 ${limit} 秒內，速度很好。` : `有 ${secs.filter((s) => s > limit).length} 題超過 ${limit} 秒。考試時遇到這種題，先選一個再往下。`}
        </p>
      )}

      <div className="rounded-xl border border-line bg-surface p-5 space-y-3">
        <h3 className="font-semibold text-strong">各考點</h3>
        {byTag.size === 0 ? (
          <p className="text-muted">尚無作答紀錄</p>
        ) : (
          <ul className="space-y-2">
            {[...byTag.entries()].map(([tag, v]) => (
              <li key={tag} className="flex items-center justify-between gap-3">
                <span className="font-mono text-sm text-strong">{tag}</span>
                <span className={`shrink-0 text-sm ${v.right === v.total ? 'text-good' : 'text-fg'}`}>
                  {v.right} / {v.total} 題答對
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {wrong.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-semibold text-strong">答錯的題目</h3>
          {wrong.map((r) => (
            <WrongItem key={r.q.id} answered={r} />
          ))}
        </div>
      )}

      <div className="flex justify-center pt-2">
        <button
          type="button"
          onClick={next ? next.onClick : onAgain}
          className="min-h-12 rounded-xl bg-accent-soft px-8 font-semibold text-strong hover:bg-surface2"
        >
          {next ? next.label : '再來一回合'}
        </button>
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 text-center">
      <div className="text-sm text-muted">{label}</div>
      <div className="font-mono text-xl text-strong">{value}</div>
    </div>
  )
}

function WrongItem({ answered }: { answered: Answered }) {
  const [open, setOpen] = useState(false)
  const { q } = answered
  return (
    <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
      <p className="font-mono text-strong leading-relaxed">
        {q.sentence.replace('____', `[${q.options[q.answer_index]}]`)}
      </p>
      <p className="text-sm text-fg">
        正確答案:<span className="font-mono">({LETTERS[q.answer_index]}) {q.options[q.answer_index]}</span>
      </p>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="min-h-12 rounded-xl border border-line bg-surface2 px-4 text-strong hover:bg-surface"
      >
        {open ? '收起解析' : '再看一次解析'}
      </button>
      {open && <><DebugCard answered={answered} /><ReportButton id={answered.q.id} title={answered.q.sentence} /></>}
    </div>
  )
}
