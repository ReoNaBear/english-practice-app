import type { QuestionReport, ReportReason } from '../types'

export const REPORT_REASONS: Record<ReportReason, string> = {
  audio: '音檔怪怪的', answer: '答案不合理', text: '解析或中文看不懂', other: '其他',
}
export const NOTE_MAX = 200

/** 整理成可以直接貼給別人看的文字 */
export function reportsToText(reports: Record<string, QuestionReport>): string {
  const rows = Object.entries(reports).sort((a, b) => a[1].at.localeCompare(b[1].at))
  return [
    `DevTOEIC 怪怪的題目（${rows.length} 題）`,
    ...rows.map(([id, r]) => `- ${id}｜${r.why.map((w) => REPORT_REASONS[w]).join('、')}｜${r.title}${r.note ? `｜備註：${r.note}` : ''}`),
  ].join('\n')
}
