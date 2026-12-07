import { useProgress } from '../store/ProgressContext'
import { estScoreFromLevel } from '../lib/gamify'
import { todayStr } from '../lib/storage'
import { DOMAINS } from '../types'
import { DOMAIN_LABEL, DashCard } from './DashShared'

const MAX_LV = 40
const SCORE_MIN = 300
const SCORE_MAX = 900
const MILESTONES = [1, 10, 25, 40]

// ---------- 1. 預估分數成長曲線 ----------

const CW = 320
const CH = 220
const PL = 44
const PR = 16
const PT = 28
const PB = 36

export function DashScoreCurve() {
  const { progress } = useProgress()
  const lv = Math.min(MAX_LV, Math.max(1, progress.level))

  const xOf = (l: number) => PL + ((l - 1) / (MAX_LV - 1)) * (CW - PL - PR)
  const yOf = (s: number) => {
    const c = Math.min(SCORE_MAX, Math.max(SCORE_MIN, s))
    return PT + (1 - (c - SCORE_MIN) / (SCORE_MAX - SCORE_MIN)) * (CH - PT - PB)
  }

  const levels = Array.from({ length: MAX_LV }, (_, i) => i + 1)
  const line = levels
    .map((l, i) => `${i === 0 ? 'M' : 'L'}${xOf(l).toFixed(1)} ${yOf(estScoreFromLevel(l)).toFixed(1)}`)
    .join(' ')
  const area = `${line} L${xOf(MAX_LV).toFixed(1)} ${yOf(SCORE_MIN)} L${xOf(1).toFixed(1)} ${yOf(SCORE_MIN)} Z`

  const cx = xOf(lv)
  const cy = yOf(progress.estScore)

  return (
    <DashCard title="預估多益分數曲線" hint={`目前 Lv.${progress.level},預估 ${progress.estScore} 分`}>
      <svg viewBox={`0 0 ${CW} ${CH}`} className="h-auto w-full" role="img" aria-label="預估多益分數成長曲線,300 到 860">
        {[300, 500, 700, 900].map((s) => (
          <g key={s}>
            <line x1={PL} x2={CW - PR} y1={yOf(s)} y2={yOf(s)} strokeDasharray="3 4" style={{ stroke: 'var(--border)' }} />
            <text x={PL - 8} y={yOf(s)} dominantBaseline="middle" textAnchor="end" fontSize={12} style={{ fill: 'var(--fg-muted)' }}>
              {s}
            </text>
          </g>
        ))}
        <path d={area} style={{ fill: 'var(--accent-soft)', opacity: 0.6 }} />
        <path d={line} fill="none" strokeWidth={2.5} strokeLinejoin="round" style={{ stroke: 'var(--accent)' }} />
        {MILESTONES.map((m) => {
          const s = estScoreFromLevel(m)
          const anchor = m === 1 ? 'start' : m === MAX_LV ? 'end' : 'middle'
          return (
            <g key={m}>
              <circle cx={xOf(m)} cy={yOf(s)} r={3.5} style={{ fill: 'var(--surface)', stroke: 'var(--accent)' }} strokeWidth={2} />
              <text x={xOf(m)} y={yOf(s) - 12} textAnchor={anchor} fontSize={12} style={{ fill: 'var(--fg-strong)' }}>
                Lv.{m} · {s}
              </text>
            </g>
          )
        })}
        <circle cx={cx} cy={cy} r={6} strokeWidth={2.5} style={{ fill: 'var(--good)', stroke: 'var(--surface)' }} />
        <text x={cx} y={CH - 8} textAnchor="middle" fontSize={12} style={{ fill: 'var(--fg-strong)' }}>
          你在這裡
        </text>
      </svg>
      <p className="mt-2 text-base text-muted">成長路線:Lv.1 約 300 分,Lv.40 約 860 分,之後持續加分。</p>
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
