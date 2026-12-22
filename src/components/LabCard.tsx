import { useState, type FormEvent } from 'react'
import { useProgress } from '../store/ProgressContext'
import { LAB_SKILLS, MIN_SKILL, RECALL_BUCKETS, daysSinceBackup, getLab, insights, lastDays, logExam, toCsv, weekly } from '../lib/lab'
import { abilityScore } from '../lib/score'
import { todayStr } from '../lib/storage'
import type { LabState } from '../types'
import { DashCard } from './DashShared'

const WEEKS = 12
const W = 300
const H = 120
const L = 36
const R = 288
const T = 12
const B = 94
const field = 'mt-1 min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-strong'
const button = 'min-h-11 rounded-xl border border-line bg-surface2 px-4 text-strong hover:bg-accent-soft'
const md = (ymd: string) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8))}`
const pctOf = (x: { right: number; total: number }) => (x.total > 0 ? Math.round((x.right / x.total) * 100) : null)

interface Point { label: string; value: number | null }

/** 單一指標的每週折線圖;點一下或移過去可以看數字,沒資料的那週留空 */
function Trend({ title, unit, points, max, target }: { title: string; unit: string; points: Point[]; max?: number; target?: number }) {
  const [active, setActive] = useState<number | null>(null)
  const values = points.flatMap((p) => (p.value === null ? [] : [p.value]))
  const raw = Math.max(1, ...values)
  const step = 10 ** Math.floor(Math.log10(raw))
  const top = max ?? Math.max(10, Math.ceil(raw / step) * step)
  const x = (i: number) => L + ((R - L) * i) / (points.length - 1)
  const y = (v: number) => B - ((B - T) * Math.min(v, top)) / top
  const lastIdx = points.findLastIndex((p) => p.value !== null)
  const shown = active ?? lastIdx
  const cur = points[shown]
  let path = ''
  points.forEach((p, i) => {
    if (p.value !== null) path += `${i > 0 && points[i - 1].value !== null ? 'L' : 'M'}${x(i)},${y(p.value)}`
  })
  return (
    <figure className="min-w-0 rounded-xl bg-bg p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-strong">{title}</span>
        <span className="text-sm text-muted">
          {cur ? <>{cur.label}：<span className="text-base text-strong">{cur.value ?? '沒有紀錄'}{cur.value !== null && unit}</span></> : '還沒有資料'}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-auto w-full" role="img" aria-label={`${title}，最近 ${points.length} 週趨勢`} onPointerLeave={() => setActive(null)}>
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} style={{ stroke: 'var(--border)' }} />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" style={{ fill: 'var(--fg-muted)' }}>{Math.round(v)}</text>
          </g>
        ))}
        {target !== undefined && target <= top && (
          <line x1={L} x2={R} y1={y(target)} y2={y(target)} strokeDasharray="4 4" style={{ stroke: 'var(--fg-muted)' }} />
        )}
        {shown >= 0 && <line x1={x(shown)} x2={x(shown)} y1={T} y2={B} style={{ stroke: 'var(--border)' }} />}
        <path d={path} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" style={{ stroke: 'var(--accent)' }} />
        {points.map((p, i) => p.value !== null && (
          <circle key={i} cx={x(i)} cy={y(p.value)} r={i === shown ? 5 : 4} strokeWidth="2" style={{ fill: 'var(--accent)', stroke: 'var(--bg)' }} />
        ))}
        {[0, points.length - 1].map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i ? 'end' : 'start'} fontSize="11" style={{ fill: 'var(--fg-muted)' }}>{points[i].label}</text>
        ))}
        {points.map((p, i) => (
          <rect key={p.label} x={x(i) - (R - L) / points.length / 2} y="0" width={(R - L) / points.length} height={H} fill="transparent" onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />
        ))}
      </svg>
    </figure>
  )
}

function ExamForm({ onAdd }: { onAdd: (date: string, listening: number, reading: number) => void }) {
  const [date, setDate] = useState(todayStr())
  const [l, setL] = useState('')
  const [r, setR] = useState('')
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const nums = [Number(l), Number(r)]
    if (!date || date > todayStr()) return setError('請填考試當天的日期，不能是未來的日子。')
    if (nums.some((n) => !Number.isInteger(n) || n < 5 || n > 495 || n % 5 !== 0)) return setError('聽力和閱讀都是 5～495 分，而且是 5 的倍數。')
    setError('')
    onAdd(date, nums[0], nums[1])
    setL('')
    setR('')
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-4 sm:items-end">
      <label className="text-base">考試日期<input type="date" className={field} value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="text-base">聽力<input inputMode="numeric" className={field} value={l} onChange={(e) => setL(e.target.value)} /></label>
      <label className="text-base">閱讀<input inputMode="numeric" className={field} value={r} onChange={(e) => setR(e.target.value)} /></label>
      <button className={button}>記下成績</button>
      {error && <p role="alert" className="text-warn sm:col-span-4">{error}</p>}
    </form>
  )
}

export default function LabCard() {
  const { progress, update } = useProgress()
  const [note, setNote] = useState('')
  const lab = getLab(progress)
  const today = todayStr()
  const weeks = weekly(lab, WEEKS, today)
  const month = lastDays(lab, 28, today)
  const quarter = lastDays(lab, 90, today)
  const setLab = (fn: (l: LabState) => LabState) => update((p) => ({ ...p, lab: fn(getLab(p)) }))
  const series = (fn: (s: (typeof weeks)[number]['sum']) => number | null): Point[] => weeks.map((w) => ({ label: md(w.to), value: fn(w.sum) }))
  const official = lab.exams.filter((e) => e.source === 'official')
  const notes = Object.entries(lab.notes).sort((a, b) => b[0].localeCompare(a[0]))
  const backup = daysSinceBackup(lab, today)
  const left = lab.examDate ? Math.round((Date.parse(lab.examDate) - Date.parse(today)) / 86_400_000) : null

  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(lab)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `devtoeic_lab_${today.replace(/-/g, '')}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <DashCard title="我的英文實驗" hint="每次作答都會自動記錄，看看自己的方法到底有沒有效。">
      <div className="space-y-6">
        <ul className="space-y-2 rounded-xl bg-accent-soft p-4 leading-7 text-strong">
          {insights(lab, today).map((t) => <li key={t}>{t}</li>)}
          {left !== null && left >= 0 && <li>離考試還有 {left} 天，目標 {lab.target} 分，目前預估 {progress.estScore} 分。</li>}
          {backup >= 14 && <li>已經 {backup} 天沒有備份了，<a className="text-accent underline" href="#/save">去下載一份備份檔</a>，免得換手機或清瀏覽器時紀錄不見。</li>}
        </ul>

        <div className="grid gap-4 md:grid-cols-2">
          <Trend title="預估分數（虛線是目標）" unit=" 分" max={990} target={lab.target} points={series((s) => s.est)} />
          <Trend title="單字記得率" unit="%" max={100} points={series((s) => pctOf(s.recall))} />
          <Trend title="已學單字" unit=" 個" points={series((s) => s.words)} />
          <Trend title="每週學習時間" unit=" 分鐘" points={series((s) => (s.activeDays ? s.minutes : null))} />
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-strong">各題型答對率（近 4 週）</h3>
            <ul className="mt-2 space-y-1">
              {LAB_SKILLS.map((s) => {
                const x = month.skills[s.key]
                return <li key={s.key} className="flex justify-between gap-3"><span>{s.label}</span><span className="text-muted">{x.total < MIN_SKILL ? `再做 ${MIN_SKILL - x.total} 題就能看` : `${pctOf(x)}%（${x.total} 題）`}</span></li>
              })}
            </ul>
          </div>
          <div>
            <h3 className="text-strong">隔多久還記得單字（近 90 天）</h3>
            <ul className="mt-2 space-y-1">
              {RECALL_BUCKETS.map((b, i) => {
                const x = quarter.buckets[i]
                return <li key={b} className="flex justify-between gap-3"><span>{b}</span><span className="text-muted">{x.total ? `${pctOf(x)}%（${x.total} 次）` : '還沒有資料'}</span></li>
              })}
            </ul>
          </div>
        </div>

        <details className="rounded-xl border border-line p-4">
          <summary className="min-h-8 cursor-pointer text-strong">目標與正式多益成績</summary>
          <div className="mt-4 space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-base">目標分數
                <select className={field} value={lab.target} onChange={(e) => setLab((s) => ({ ...s, target: Number(e.target.value) }))}>
                  {[...new Set([400, 500, 600, 700, 800, 860, 900, 950, 990, lab.target])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} 分</option>)}
                </select>
              </label>
              <label className="text-base">預計考試日期
                <input type="date" className={field} value={lab.examDate ?? ''} onChange={(e) => setLab((s) => ({ ...s, examDate: e.target.value || undefined }))} />
              </label>
            </div>
            <p className="text-sm text-muted">填寫最近 60 天內的正式成績，預估分數就會照它校正。</p>
            <ExamForm onAdd={(date, listening, reading) => update((p) => logExam(p, { date, listening, reading, score: listening + reading, source: 'official',
              // 太久以前的成績不能代表現在的程度,只記錄不校正
              ...(Date.parse(today) - Date.parse(date) <= 60 * 86_400_000 ? { base: Math.round(abilityScore(p)) } : {}) }))} />
            {official.length > 0 && (
              <ul className="space-y-2">
                {official.map((e, i) => (
                  <li key={`${e.date}-${i}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-bg px-4 py-2">
                    <span>{e.date}：<span className="text-strong">{e.score} 分</span>（聽力 {e.listening}、閱讀 {e.reading}）</span>
                    <button className="min-h-11 text-muted underline" onClick={() => setLab((s) => ({ ...s, exams: s.exams.filter((x) => x !== e) }))}>刪掉這筆</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>

        <details className="rounded-xl border border-line p-4">
          <summary className="min-h-8 cursor-pointer text-strong">實驗筆記</summary>
          <form className="mt-4 space-y-3" onSubmit={(e) => {
            e.preventDefault()
            if (!note.trim()) return
            setLab((s) => ({ ...s, notes: { ...s.notes, [today]: [s.notes[today], note.trim()].filter(Boolean).join('\n') } }))
            setNote('')
          }}>
            <label className="block text-base">最近換了什麼讀法？之後可以對照上面的曲線。
              <textarea className={`${field} py-2`} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如：改成早上通勤時聽 Part 2" />
            </label>
            <button className={button}>記下來</button>
          </form>
          <ul className="mt-4 space-y-2">
            {notes.map(([d, t]) => (
              <li key={d} className="flex items-start justify-between gap-3 rounded-xl bg-bg px-4 py-2">
                <span className="min-w-0 whitespace-pre-line break-words"><span className="text-muted">{d}</span><br />{t}</span>
                <button className="min-h-11 shrink-0 text-muted underline" aria-label={`刪掉 ${d} 的筆記`} onClick={() => setLab((s) => ({ ...s, notes: Object.fromEntries(Object.entries(s.notes).filter(([k]) => k !== d)) }))}>刪掉</button>
              </li>
            ))}
          </ul>
        </details>

        <details className="rounded-xl border border-line p-4">
          <summary className="min-h-8 cursor-pointer text-strong">每週紀錄表</summary>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-right text-base">
              <thead className="text-muted"><tr>{['到這天為止', '天數', '分鐘', '預估分數', '已學單字', '記得率', ...LAB_SKILLS.map((s) => s.label)].map((h) => <th key={h} className="px-3 py-2 font-normal first:text-left">{h}</th>)}</tr></thead>
              <tbody>
                {[...weeks].reverse().map((w) => (
                  <tr key={w.to} className="border-t border-line">
                    <th className="px-3 py-2 text-left font-normal">{w.to}</th>
                    <td className="px-3">{w.sum.activeDays}</td><td className="px-3">{w.sum.minutes}</td><td className="px-3">{w.sum.est ?? '–'}</td><td className="px-3">{w.sum.words ?? '–'}</td>
                    {[w.sum.recall, ...LAB_SKILLS.map((s) => w.sum.skills[s.key])].map((x, i) => <td key={i} className="px-3">{x.total ? `${pctOf(x)}%` : '–'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <button className={button} onClick={download}>下載每日紀錄（Excel 可開）</button>
      </div>
    </DashCard>
  )
}
