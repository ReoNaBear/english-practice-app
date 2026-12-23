import type { ExamRecord, LabDay, LabExam, LabSkill, LabState, SrsState, UserProgress } from '../types'
import { todayStr } from './storage'

/** 長期學習實驗:每天的學習紀錄、考試紀錄與判讀 */

export const LAB_SKILLS: { key: LabSkill; label: string }[] = [
  { key: 'listening', label: '聽力' },
  { key: 'grammar', label: '文法 Part 5' },
  { key: 'part6', label: '短文填空 Part 6' },
  { key: 'reading', label: '閱讀 Part 7' },
]

/** 記得率依「隔了幾天」分組 */
export const RECALL_BUCKETS = ['隔 1–3 天', '隔 4–10 天', '隔 11–30 天', '隔 31 天以上']
export const DEFAULT_TARGET = 990
const DAY_MS = 86_400_000
/** 兩題之間隔太久就當作離開了,只算一小段時間 */
const IDLE_MS = 3 * 60_000
const IDLE_CREDIT_SEC = 15

export function emptyLab(): LabState {
  return { days: {}, exams: [], notes: {}, target: DEFAULT_TARGET }
}

export function getLab(p: Pick<UserProgress, 'lab'>): LabState {
  return p.lab ?? emptyLab()
}

/** 由題目 id 判斷屬於哪一種技能;單字另外用記得率衡量 */
export function skillOf(itemId: string | undefined): LabSkill | null {
  if (!itemId) return null
  if (/^l[1-4]_/.test(itemId)) return 'listening'
  if (itemId.startsWith('p5_')) return 'grammar'
  if (itemId.startsWith('p6_')) return 'part6'
  if (itemId.startsWith('read_') || itemId.startsWith('pp_')) return 'reading'
  return null
}

const emptyDay = (): LabDay => ({ q: {}, ret: [[0, 0], [0, 0], [0, 0], [0, 0]], sec: 0, last: 0, est: 0, words: 0 })

function withDay(p: UserProgress, now: Date, fn: (d: LabDay) => LabDay): UserProgress {
  const lab = getLab(p)
  const key = todayStr(now)
  return { ...p, lab: { ...lab, days: { ...lab.days, [key]: fn(lab.days[key] ?? emptyDay()) } } }
}

/** 每答一題記一筆:答對率、花的時間、當下的預估分數與已學單字數 */
export function logAnswer(p: UserProgress, itemId: string | undefined, correct: boolean, now: Date = new Date()): UserProgress {
  const skill = skillOf(itemId)
  return withDay(p, now, (d) => {
    const gap = d.last > 0 ? now.getTime() - d.last : Infinity
    const add = gap >= 0 && gap <= IDLE_MS ? gap / 1000 : IDLE_CREDIT_SEC
    const [r, t] = (skill && d.q[skill]) || [0, 0]
    return {
      ...d,
      q: skill ? { ...d.q, [skill]: [r + (correct ? 1 : 0), t + 1] } : d.q,
      sec: Math.round(d.sec + add),
      last: now.getTime(),
      est: p.estScore,
      words: Object.values(p.srs).filter((s) => s.reps >= 1).length,
    }
  })
}

/** 考試有自己的計時,直接寫入當天的學習秒數 */
export function setDaySeconds(p: UserProgress, sec: number, now: Date = new Date()): UserProgress {
  return withDay(p, now, (d) => ({ ...d, sec: Math.round(sec) }))
}

/** 單字複習:只算「之前答對過、至少隔了大半天」的字,這才是真正的記得率 */
export function logRecall(p: UserProgress, before: SrsState, correct: boolean, now: Date = new Date()): UserProgress {
  if (before.reps < 1) return p
  // 從 QR 還原的字沒有 lastSeen,用到期日與間隔反推
  const seenAt = before.lastSeen ?? before.due - before.interval * DAY_MS
  const days = (now.getTime() - seenAt) / DAY_MS
  if (seenAt <= 0 || days < 0.5) return p
  const b = days < 3.5 ? 0 : days < 10.5 ? 1 : days < 30.5 ? 2 : 3
  return withDay(p, now, (d) => ({
    ...d,
    ret: d.ret.map(([r, t], i): [number, number] => (i === b ? [r + (correct ? 1 : 0), t + 1] : [r, t])),
  }))
}

export function logExam(p: UserProgress, exam: LabExam): UserProgress {
  const lab = getLab(p)
  return { ...p, lab: { ...lab, exams: [...lab.exams, exam].sort((a, b) => a.date.localeCompare(b.date)) } }
}

export function examFromRecord(r: ExamRecord): LabExam {
  return {
    date: r.date, score: r.score, source: 'app',
    ...(r.listeningScore !== undefined ? { listening: r.listeningScore } : {}),
    ...(r.readingScore !== undefined ? { reading: r.readingScore } : {}),
  }
}

/** 合併兩份實驗紀錄(從存檔碼匯入時用,存檔碼只帶最近的每日紀錄) */
export function mergeLab(local: LabState | undefined, incoming: LabState | undefined): LabState | undefined {
  if (!local || !incoming) return incoming ?? local
  const key = (e: LabExam) => `${e.date}|${e.source}|${e.score}`
  const exams = new Map([...local.exams, ...incoming.exams].map((e) => [key(e), e]))
  return {
    ...local, ...incoming,
    days: { ...local.days, ...incoming.days },
    notes: { ...local.notes, ...incoming.notes },
    exams: [...exams.values()].sort((a, b) => a.date.localeCompare(b.date)),
  }
}

// ---------- 統計 ----------

export interface LabSummary {
  /** 有學習的天數 */
  activeDays: number
  minutes: number
  questions: number
  skills: Record<LabSkill, { right: number; total: number }>
  recall: { right: number; total: number }
  buckets: { right: number; total: number }[]
  /** 期間最後一天的預估分數;沒有資料為 null */
  est: number | null
  words: number | null
}

const shift = (ymd: string, days: number): string => {
  const [y, m, d] = ymd.split('-').map(Number)
  return todayStr(new Date(y, m - 1, d + days))
}

/** 統計 from ~ to(含頭尾)這段期間 */
export function summarizeDays(lab: LabState, from: string, to: string): LabSummary {
  const out: LabSummary = {
    activeDays: 0, minutes: 0, questions: 0,
    skills: { listening: { right: 0, total: 0 }, grammar: { right: 0, total: 0 }, part6: { right: 0, total: 0 }, reading: { right: 0, total: 0 } },
    recall: { right: 0, total: 0 }, buckets: RECALL_BUCKETS.map(() => ({ right: 0, total: 0 })), est: null, words: null,
  }
  let sec = 0
  for (const key of Object.keys(lab.days).sort()) {
    if (key < from || key > to) continue
    const d = lab.days[key]
    out.activeDays++
    sec += d.sec
    for (const { key: s } of LAB_SKILLS) {
      const [r, t] = d.q[s] ?? [0, 0]
      out.skills[s].right += r
      out.skills[s].total += t
      out.questions += t
    }
    d.ret.forEach(([r, t], i) => {
      out.buckets[i].right += r
      out.buckets[i].total += t
      out.recall.right += r
      out.recall.total += t
    })
    out.est = d.est
    out.words = d.words
  }
  out.minutes = Math.round(sec / 60)
  return out
}

export const lastDays = (lab: LabState, n: number, today: string = todayStr(), skip = 0): LabSummary =>
  summarizeDays(lab, shift(today, -(n - 1) - skip), shift(today, -skip))

/** 最近 n 週,每週一筆(最舊的在前) */
export function weekly(lab: LabState, n: number, today: string = todayStr()): { from: string; to: string; sum: LabSummary }[] {
  return Array.from({ length: n }, (_, i) => {
    const to = shift(today, -(n - 1 - i) * 7)
    const from = shift(to, -6)
    return { from, to, sum: summarizeDays(lab, from, to) }
  })
}

/** 至少要這麼多筆才下判斷,免得被運氣影響 */
export const MIN_RECALL = 30
export const MIN_SKILL = 20
const ratio = (x: { right: number; total: number }) => (x.total > 0 ? x.right / x.total : 0)

/** 依最近兩週的記得率調整每日新字量:忘太多就放慢,記得很牢就加快 */
export function newWordFactor(lab: LabState, today: string = todayStr()): number {
  const { recall } = lastDays(lab, 14, today)
  if (recall.total < MIN_RECALL) return 1
  const r = ratio(recall)
  if (r < 0.7) return 0.5
  if (r < 0.8) return 0.75
  if (r > 0.93) return 1.25
  return 1
}

/** 用白話說明資料代表什麼、下一步可以怎麼做 */
export function insights(lab: LabState, today: string = todayStr()): string[] {
  const out: string[] = []
  const week = lastDays(lab, 7, today)
  const two = lastDays(lab, 14, today)
  const month = lastDays(lab, 28, today)
  const before = lastDays(lab, 28, today, 28)

  if (week.activeDays === 0) return ['這週還沒有紀錄。做完今天的任務，資料就會自動記下來。']
  if (week.activeDays <= 3 && Object.keys(lab.days).length >= 7) out.push(`這週學了 ${week.activeDays} 天。每天 10 分鐘，會比週末一次讀完更不容易忘。`)

  if (two.recall.total < MIN_RECALL) {
    out.push(`單字記得率還在收集資料（${two.recall.total}/${MIN_RECALL} 筆），先照每日任務走就好。`)
  } else {
    const pct = Math.round(ratio(two.recall) * 100)
    const f = newWordFactor(lab, today)
    if (f < 1) out.push(`最近兩週單字記得率 ${pct}%，有點忘得快，每日任務已經自動減少新字，先把舊的記牢。`)
    else if (f > 1) out.push(`最近兩週單字記得率 ${pct}%，記得很牢，每日任務已經自動多給一些新字。`)
    else out.push(`最近兩週單字記得率 ${pct}%，新字的量剛剛好，維持這個步調。`)
  }

  const enough = LAB_SKILLS.filter((s) => month.skills[s.key].total >= MIN_SKILL)
  if (enough.length >= 2) {
    const low = enough.reduce((a, b) => (ratio(month.skills[a.key]) <= ratio(month.skills[b.key]) ? a : b))
    out.push(`最近四週最需要加強的是「${low.label}」，答對 ${Math.round(ratio(month.skills[low.key]) * 100)}%。`)
  }
  for (const s of enough) {
    if (before.skills[s.key].total < MIN_SKILL) continue
    const a = month.skills[s.key]
    const b = before.skills[s.key]
    const diff = Math.round((ratio(a) - ratio(b)) * 100)
    // 差距要大過隨機誤差才下結論(兩比例檢定,約 95% 信心)
    const pool = (a.right + b.right) / (a.total + b.total)
    const noise = 196 * Math.sqrt(pool * (1 - pool) * (1 / a.total + 1 / b.total))
    if (Math.abs(diff) < Math.max(5, noise)) continue
    if (diff > 0) out.push(`「${s.label}」比前四週進步 ${diff} 個百分點，差距夠大，不太像是運氣，現在的讀法可以繼續。`)
    else out.push(`「${s.label}」比前四週低 ${-diff} 個百分點，可能是題目變難，也可以回頭看看錯題。`)
  }

  const official = lab.exams.filter((e) => e.source === 'official').at(-1)
  const near = official && Object.keys(lab.days).sort().filter((d) => d <= official.date).at(-1)
  if (official && near) {
    const gap = lab.days[near].est - official.score
    out.push(
      Math.abs(gap) <= 50
        ? `正式成績 ${official.score} 分，和當時 app 的預估只差 ${Math.abs(gap)} 分，預估算準。`
        : `正式成績 ${official.score} 分，當時 app 預估 ${lab.days[near].est} 分，${gap > 0 ? '估得太高' : '估得太低'}，${official.base !== undefined ? '之後的預估已經照正式成績校正。' : '看預估分數時記得打個折扣。'}`,
    )
  }
  return out
}

/** 每日紀錄匯出成 CSV,可以用 Excel 開 */
export function toCsv(lab: LabState): string {
  const head = ['日期', '分鐘', '預估分數', '已學單字', ...LAB_SKILLS.flatMap((s) => [`${s.label}答對`, `${s.label}題數`]), ...RECALL_BUCKETS.flatMap((b) => [`${b}記得`, `${b}次數`]), '考試成績', '考試來源', '本週筆記']
  const dates = [...new Set([...Object.keys(lab.days), ...lab.exams.map((e) => e.date), ...Object.keys(lab.notes)])].sort()
  // 開頭是 = + - @ 的文字,Excel 會當成公式執行,前面補一個單引號
  const cell = (v: string | number) => (typeof v === 'number' ? String(v) : `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`)
  const rows = dates.map((date) => {
    const d = lab.days[date]
    const ex = lab.exams.filter((e) => e.date === date)
    const row: (string | number)[] = [
      date, d ? Math.round(d.sec / 60) : '', d ? d.est : '', d ? d.words : '',
      ...LAB_SKILLS.flatMap((s): (string | number)[] => d?.q[s.key] ?? ['', '']),
      ...RECALL_BUCKETS.flatMap((_, i): (string | number)[] => d?.ret[i] ?? ['', '']),
      ex.map((e) => e.score).join(' / '), ex.map((e) => (e.source === 'official' ? '正式多益' : e.form ? `量尺 ${e.form} 卷` : 'app 段考')).join(' / '), lab.notes[date] ?? '',
    ]
    return row.map(cell).join(',')
  })
  return `\ufeff${[head.map(cell).join(','), ...rows].join('\r\n')}\r\n`
}

/** 距離上次備份幾天;從沒備份過就從第一筆紀錄算起。沒有資料回傳 0 */
export function daysSinceBackup(lab: LabState, today: string = todayStr()): number {
  const from = lab.backupAt ?? Object.keys(lab.days).sort()[0]
  if (!from) return 0
  const idx = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY_MS }
  return Math.max(0, idx(today) - idx(from))
}
