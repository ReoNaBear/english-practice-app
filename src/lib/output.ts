import type { OutputTask } from '../data/output_tasks'
import type { UserProgress } from '../types'
import { checkBadges, recordAnswer } from './gamify'

export const wordCount = (s: string): number => (s.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length

/** 指定的字有沒有用到;常見的規則變化(-s、-ed、-ing)也算 */
export function usesWord(text: string, word: string): boolean {
  const stem = word.replace(/e$/, '')
  return new RegExp(`\\b(?:${word}(?:s|es|ed)?|${stem}(?:ed|ing))\\b`, 'i').test(text)
}

/** 電腦能確定的小地方;文法和內容仍要自己對照 */
export function writingHints(text: string, task: Pick<OutputTask, 'words' | 'kind'>, minWords = 0): string[] {
  const t = text.trim()
  const out: string[] = []
  const n = wordCount(t)
  if (n < minWords) out.push(`目前 ${n} 個字，建議至少 ${minWords} 個字。`)
  for (const w of task.words ?? []) if (!usesWord(t, w)) out.push(`還沒用到 ${w}。`)
  // a.m.、etc. 這類縮寫的點不是句尾
  if (/(?:^|[.!?]\s+)[a-z]/.test(t.replace(/\b(?:[a-z]\.[a-z]|etc|vs|no)\./gi, ''))) out.push('有句子的第一個字母沒有大寫。')
  if (/\bi\b(?!\.)/.test(t)) out.push('「我」的 I 永遠要大寫。')
  if (task.kind !== 'email' && t && !/[.!?]["”]?$/.test(t)) out.push('最後少了句點。')
  if (/\b([a-z]+)\s+\1\b/i.test(t.replace(/\b(had had|that that)\b/gi, ''))) out.push('有連續重複的字。')
  return out
}

/** 完成一題:算進今天的練習,並記下做過幾次 */
export function finishOutput(p: UserProgress, id: string, now: Date = new Date()): UserProgress {
  const next = checkBadges(recordAnswer(p, { correct: true, domains: [], combo: 0 }, now))
  return { ...next, outputDone: { ...p.outputDone, [id]: (p.outputDone?.[id] ?? 0) + 1 } }
}
