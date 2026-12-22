import type { UserProgress } from '../types'
import { isBeginner } from './daily'
import { LAB_SKILLS, MIN_SKILL, getLab, lastDays, summarizeDays, type LabSummary } from './lab'
import { learnedWordCount } from './gamify'
import { VOCAB_TARGET, stableWordCount } from './score'
import { todayStr } from './storage'

const DAY_MS = 86_400_000
/** 沒填考試日期時,先用 12 週來排 */
export const DEFAULT_WEEKS = 12
const utc = (ymd: string) => { const [y, m, d] = ymd.split('-').map(Number); return Date.UTC(y, m - 1, d) }
const shift = (ymd: string, days: number) => { const [y, m, d] = ymd.split('-').map(Number); return todayStr(new Date(y, m - 1, d + days)) }

/** 這一週的星期一 */
export function weekStart(today: string): string {
  return shift(today, -((new Date(utc(today)).getUTCDay() + 6) % 7))
}

export interface Goal { key: string; label: string; unit: string; to: string; goal: number; done: number; today: number }
export interface WeekPlan { from: string; weeksLeft: number; daysLeft: number | null; pointsPerWeek: number; goals: Goal[] }

/** 依考試日期、目標分數和目前程度,排出這一週要做多少 */
export function weekPlan(p: UserProgress, today: string = todayStr()): WeekPlan {
  const lab = getLab(p)
  const from = weekStart(today)
  const diff = lab.examDate ? Math.round((utc(lab.examDate) - utc(today)) / DAY_MS) : null
  const daysLeft = diff !== null && diff >= 0 ? diff : null
  const weeksLeft = daysLeft === null ? DEFAULT_WEEKS : Math.max(1, Math.ceil((daysLeft + 1) / 7))
  const pointsPerWeek = Math.round(Math.max(0, lab.target - p.estScore) / weeksLeft)
  // 今天算在內,這週還剩幾天可以分攤
  const spread = 7 - Math.round((utc(today) - utc(from)) / DAY_MS)
  const sum = summarizeDays(lab, from, today)
  const wordsBefore = Object.keys(lab.days).sort().filter((d) => d < from).map((d) => lab.days[d].words).at(-1) ?? 0
  const make = (key: string, label: string, unit: string, to: string, goal: number, done: number): Goal =>
    ({ key, label, unit, to, goal, done: Math.max(0, done), today: Math.ceil(Math.max(0, goal - Math.max(0, done)) / spread) })

  const needWords = Math.max(0, (VOCAB_TARGET * lab.target) / 990 - stableWordCount(p)) / weeksLeft
  const goals = [make('words', '學會新單字', '個', '/vocab', Math.round(Math.min(175, Math.max(35, needWords)) / 5) * 5, learnedWordCount(p) - wordsBefore)]
  if (isBeginner(p)) {
    goals.push(make('listening', '聽力', '題', '/listening', 20, sum.skills.listening.total))
    return { from, weeksLeft, daysLeft, pointsPerWeek, goals }
  }
  const total = pointsPerWeek > 20 ? 210 : pointsPerWeek > 10 ? 140 : 70
  const share = { listening: 0.4, reading: 0.25, grammar: 0.25, part6: 0.1 } as const
  const link = { listening: '/listening', reading: '/reading', grammar: '/part5', part6: '/part6' } as const
  for (const s of LAB_SKILLS) goals.push(make(s.key, s.label, '題', link[s.key], Math.round(total * share[s.key]), sum.skills[s.key].total))
  if (daysLeft !== null && weeksLeft <= 4) {
    goals.push(make('mock', '模擬考', '回', '/exam', 1, lab.exams.filter((e) => e.source === 'app' && e.date >= from && e.date <= today).length))
  }
  return { from, weeksLeft, daysLeft, pointsPerWeek, goals }
}

export interface WeekReport { now: LabSummary; before: LabSummary; changes: { label: string; from: number; to: number }[]; focus: { label: string; to: string; acc: number } | null }

/** 這週(到今天)和上週的比較;題數太少的不比,免得被運氣影響 */
export function weekReport(p: UserProgress, today: string = todayStr()): WeekReport {
  const lab = getLab(p)
  const from = weekStart(today)
  const now = summarizeDays(lab, from, today)
  const before = summarizeDays(lab, shift(from, -7), shift(from, -1))
  const pct = (x: { right: number; total: number }) => Math.round((x.right / x.total) * 100)
  const changes = LAB_SKILLS.filter((s) => now.skills[s.key].total >= MIN_SKILL && before.skills[s.key].total >= MIN_SKILL)
    .map((s) => ({ label: s.label, from: pct(before.skills[s.key]), to: pct(now.skills[s.key]) }))
  const month = lastDays(lab, 28, today)
  const link = { listening: '/listening', reading: '/reading', grammar: '/part5', part6: '/part6' } as const
  const low = LAB_SKILLS.filter((s) => month.skills[s.key].total >= MIN_SKILL).sort((a, b) => pct(month.skills[a.key]) - pct(month.skills[b.key]))[0]
  return { now, before, changes, focus: low ? { label: low.label, to: link[low.key], acc: pct(month.skills[low.key]) } : null }
}
