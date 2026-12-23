import type { LabExam } from '../types'

export const ANCHOR_GAP_DAYS = 90
/** 兩份 100 題的考試,光靠手氣就可能差到這麼多分,小於它不當作進步 */
export const ANCHOR_NOISE = 100

const day = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`) / 86_400_000

/** 量尺模考目前的進度;wait 是建議再等幾天才考 B 卷 */
export function anchorStatus(exams: readonly LabExam[], today: string): { a?: LabExam; b?: LabExam; wait: number } {
  const a = exams.find((e) => e.form === 'A')
  const b = exams.find((e) => e.form === 'B')
  return { a, b, wait: a && !b ? Math.max(0, ANCHOR_GAP_DAYS - (day(today) - day(a.date))) : 0 }
}
