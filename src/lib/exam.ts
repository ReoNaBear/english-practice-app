import type { Part5Question, Vocab } from '../types'

export const EXAM_GRAMMAR = 20
export const EXAM_VOCAB = 20

export interface ExamItem {
  kind: 'grammar' | 'vocab'
  id: string
  /** 題幹:文法是含 ____ 的句子;單字是英文單字 */
  prompt: string
  options: string[]
  answerIndex: number
  /** 答錯時顯示的補充(文法解析 / 單字例句) */
  note: string
}

type Rng = () => number

function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 單字題:看英文單字,選正確中文意思;干擾項取自其他單字(意思不重複) */
export function vocabItem(v: Vocab, pool: readonly Vocab[], rng: Rng): ExamItem {
  const seen = new Set([v.meaning_zh])
  const distractors: string[] = []
  for (const o of shuffle(pool, rng)) {
    if (distractors.length >= 3) break
    if (o.id === v.id || seen.has(o.meaning_zh)) continue
    seen.add(o.meaning_zh)
    distractors.push(o.meaning_zh)
  }
  const options = shuffle([v.meaning_zh, ...distractors], rng)
  return {
    kind: 'vocab', id: v.id, prompt: v.word, options,
    answerIndex: options.indexOf(v.meaning_zh),
    note: `${v.word}(${v.part_of_speech}):${v.meaning_zh}`,
  }
}

function grammarItem(q: Part5Question): ExamItem {
  return {
    kind: 'grammar', id: q.id, prompt: q.sentence, options: [...q.options],
    answerIndex: q.answer_index, note: q.explanation_zh,
  }
}

/** 組一份段考:文法 + 單字,題目隨機、不看提示、作答中不顯示對錯 */
export function buildExam(
  grammar: readonly Part5Question[],
  vocab: readonly Vocab[],
  rng: Rng = Math.random,
): ExamItem[] {
  const g = shuffle(grammar, rng).slice(0, EXAM_GRAMMAR).map(grammarItem)
  const v = shuffle(vocab, rng).slice(0, EXAM_VOCAB).map((x) => vocabItem(x, vocab, rng))
  return [...g, ...v]
}
