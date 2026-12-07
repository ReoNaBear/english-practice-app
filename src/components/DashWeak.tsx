import { Link } from 'react-router-dom'
import { useProgress } from '../store/ProgressContext'
import { topWeaknesses } from '../lib/weakness'
import { DashCard } from './DashShared'

export default function DashWeak() {
  const { progress } = useProgress()
  const weak = topWeaknesses(progress, 3)

  return (
    <DashCard title="Top 3 弱點診斷" hint="依錯誤率排序,樣本數達 5 題才會列入">
      {weak.length === 0 ? (
        <p className="rounded-xl bg-surface2 p-4 text-base text-fg">再多練一些題目就能分析弱點</p>
      ) : (
        <ol className="space-y-5">
          {weak.map((w) => {
            const pct = Math.round(w.errorRate * 100)
            return (
              <li key={`${w.kind}:${w.key}`} className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="min-w-0 break-all text-base text-strong">
                    {w.kind === 'type' ? <span className="font-mono">{w.label}</span> : w.label}
                  </span>
                  <span className="font-mono text-sm text-muted">
                    錯誤率 <span className="text-strong">{pct}%</span>・{w.total} 題
                  </span>
                </div>
                <div
                  className="h-3 w-full overflow-hidden rounded-full bg-surface2"
                  role="img"
                  aria-label={`${w.label} 錯誤率 ${pct}%`}
                >
                  <div className="h-full rounded-full bg-warn transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
                </div>
                <Link
                  to={`/drill?kind=${w.kind}&key=${encodeURIComponent(w.key)}`}
                  className="inline-flex min-h-11 items-center rounded-xl bg-accent-soft px-4 text-base text-strong hover:bg-surface2"
                >
                  立即特訓此弱點(10 題)
                </Link>
              </li>
            )
          })}
        </ol>
      )}
    </DashCard>
  )
}
