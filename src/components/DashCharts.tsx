import { useProgress } from '../store/ProgressContext'
import { Link } from 'react-router-dom'
import { abilityParts, abilityScore, daysUntilExam, scoreCap, stableWordCount } from '../lib/score'
import { todayStr } from '../lib/storage'
import { DOMAINS } from '../types'
import { DOMAIN_LABEL, DashCard } from './DashShared'

const SCORE_MIN = 300
const SCORE_MAX = 900

// ---------- 1. 預估分數(看實力) ----------

function Meter({ label, value, note }: { label: string; value: number; note: string }) {
  const pct = Math.round(value * 100)
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-base">
        <span className="text-strong">{label}</span>
        <span className="font-mono text-muted">{pct}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-1 h-3 overflow-hidden rounded-full bg-surface2">
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-sm text-muted">{note}</p>
    </div>
  )
}

export function DashScoreCurve() {
  const { progress } = useProgress()
  const parts = abilityParts(progress)
  const ability = Math.round(abilityScore(progress))
  const cap = scoreCap(progress)
  const wait = daysUntilExam(progress, todayStr())
  const exam = progress.exam
  const capped = ability > cap

  return (
    <DashCard title="預估多益分數" hint={`目前預估 ${progress.estScore} 分`}>
      <div className="space-y-4">
        <Meter label="單字穩定度" value={parts.vocab} note={`已穩定記住 ${stableWordCount(progress)} 個字(連續答對 3 次以上)`} />
        <Meter label="文法正確率" value={parts.grammar} note={`累計 ${progress.part5Stats.answered} 題;題數越多越準`} />
        <Meter label="閱讀正確率" value={parts.reading} note={`已完成 ${Object.keys(progress.readingDone).length} 關;多做幾關更準`} />
      </div>

      <div className="mt-5 rounded-xl bg-surface2 p-4 text-base leading-7">
        <p>
          實力推算 <span className="font-mono text-strong">{ability}</span> 分
          ・目前上限 <span className="font-mono text-strong">{cap}</span> 分
          {capped && '(被上限擋住了,通過段考就能往上調)'}
        </p>
        <p className="mt-1 text-muted">
          {exam
            ? `上次段考:${exam.date},答對 ${Math.round(exam.acc * 100)}%,${exam.passed ? '有通過' : '沒通過'}。`
            : '還沒考過段考。通過第一次段考,上限才會重新評估。'}
        </p>
        <Link
          to="/exam"
          className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-accent px-5 text-bg hover:opacity-90"
        >
          {wait === 0 ? '去考段考' : `段考 ${wait} 天後開放`}
        </Link>
      </div>
      <p className="mt-2 text-sm text-muted">
        這是用你練習的結果推算的參考值,不是真的考試成績。分數範圍 {SCORE_MIN}–{SCORE_MAX}。
      </p>
    </DashCard>
  )
}

// ---------- 2. 六大領域雷達圖 ----------

const RS = 340
const RC = 170
const RR = 100
const angleOf = (i: number) => ((-90 + i * 60) * Math.PI) / 180
const pointOf = (i: number, f: number): [number, number] => [
  RC + RR * f * Math.cos(angleOf(i)),
  RC + RR * f * Math.sin(angleOf(i)),
]

export function DashRadar() {
  const { progress } = useProgress()
  const stats = DOMAINS.map((d) => {
    const s = progress.domainStats[d] ?? { right: 0, total: 0 }
    const pct = s.total > 0 ? Math.round((s.right / s.total) * 100) : 0
    return { d, total: s.total, pct }
  })
  const ringPoints = (f: number) => DOMAINS.map((_, i) => pointOf(i, f).join(',')).join(' ')
  const dataPoints = stats.map((s, i) => pointOf(i, s.pct / 100).join(',')).join(' ')

  return (
    <DashCard title="六大領域能力雷達圖" hint="數值為各領域正確率,尚未作答的領域顯示 0。">
      <svg viewBox={`0 0 ${RS} ${RS}`} className="mx-auto h-auto w-full max-w-sm" role="img" aria-label="六大領域正確率雷達圖">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <polygon key={f} points={ringPoints(f)} fill="none" style={{ stroke: 'var(--border)' }} />
        ))}
        {DOMAINS.map((d, i) => {
          const [x, y] = pointOf(i, 1)
          return <line key={d} x1={RC} y1={RC} x2={x} y2={y} style={{ stroke: 'var(--border)' }} />
        })}
        <polygon points={dataPoints} fillOpacity={0.22} strokeWidth={2} strokeLinejoin="round" style={{ fill: 'var(--accent)', stroke: 'var(--accent)' }} />
        {stats.map((s, i) => {
          const [x, y] = pointOf(i, s.pct / 100)
          return <circle key={s.d} cx={x} cy={y} r={3.5} style={{ fill: 'var(--accent)' }} />
        })}
        {DOMAINS.map((d, i) => {
          const c = Math.cos(angleOf(i))
          const sn = Math.sin(angleOf(i))
          const x = RC + (RR + 26) * c
          const y = RC + (RR + 26) * sn
          const anchor = c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle'
          return (
            <text key={d} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={13} style={{ fill: 'var(--fg-strong)' }}>
              {DOMAIN_LABEL[d]}
            </text>
          )
        })}
      </svg>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {stats.map((s) => (
          <li key={s.d} className="flex items-center justify-between gap-3 rounded-xl bg-bg px-4 py-3 text-base">
            <span className="text-strong">{DOMAIN_LABEL[s.d]}</span>
            <span className="font-mono text-muted">
              {s.pct}% · {s.total} 題
            </span>
          </li>
        ))}
      </ul>
    </DashCard>
  )
}

// ---------- 3. 學習熱力圖(近 20 週) ----------

const WEEKS = 20
const CELL = 12
const GAP = 3
const LEVEL_CLASS = ['bg-surface2', 'bg-accent/25', 'bg-accent/45', 'bg-accent/65', 'bg-accent/85']

function heatLevel(n: number): number {
  if (n <= 0) return 0
  if (n < 5) return 1
  if (n < 10) return 2
  if (n < 20) return 3
  return 4
}

export function DashHeatmap() {
  const { progress } = useProgress()
  const now = new Date()
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  // 每欄為一週(週日起),最右欄為本週
  type Cell = { key: string; count: number; future: boolean; date: Date }
  const grid: Cell[][] = []
  let total = 0
  for (let r = 0; r < 7; r++) {
    const row: Cell[] = []
    for (let w = 0; w < WEEKS; w++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() - (WEEKS - 1 - w) * 7 + r)
      const key = todayStr(date)
      const count = progress.heatmap[key] ?? 0
      const future = date > todayMid
      if (!future) total += count
      row.push({ key, count, future, date })
    }
    grid.push(row)
  }

  // 月份標籤:每欄(週)的週日若換月,標上月份
  const monthLabels = Array.from({ length: WEEKS }, (_, w) => {
    const d = grid[0][w].date
    const prev = w > 0 ? grid[0][w - 1].date : null
    return !prev || prev.getMonth() !== d.getMonth() ? `${d.getMonth() + 1}月` : ''
  })

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: `repeat(${WEEKS}, ${CELL}px)`,
    gap: GAP,
  } as const

  return (
    <DashCard title="學習熱力圖" hint={`近 ${WEEKS} 週共作答 ${total} 題。滑過格子可看日期與題數。`}>
      <div className="overflow-x-auto pb-1">
        <div className="inline-block">
          <div style={{ ...gridStyle, marginBottom: 6 }}>
            {monthLabels.map((m, w) => (
              <span key={w} className="whitespace-nowrap text-sm text-muted">
                {m}
              </span>
            ))}
          </div>
          <div style={{ ...gridStyle, gridTemplateRows: `repeat(7, ${CELL}px)` }}>
            {grid.flatMap((row) =>
              row.map((c) => (
                <div
                  key={c.key}
                  title={c.future ? '' : `${c.key} · ${c.count} 題`}
                  className={`rounded-[3px] ${c.future ? '' : LEVEL_CLASS[heatLevel(c.count)]}`}
                />
              )),
            )}
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 text-sm text-muted">
        <span>少</span>
        {LEVEL_CLASS.map((c) => (
          <span key={c} className={`size-3 rounded-[3px] ${c}`} />
        ))}
        <span>多</span>
      </div>
    </DashCard>
  )
}
