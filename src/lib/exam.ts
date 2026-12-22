import type { Domain, ListeningLine, ListeningSet, Part5Question, Part6Passage, Reading, Vocab } from '../types'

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

export type MockMode = 'full' | 'half'

export interface MockQuestion {
  /** 與各練習頁記錄錯題用的 id 相同 */
  id: string
  /** 同一組題目(同一段音檔或同一篇文章)的 id */
  setId: string
  /** 題型統計用的鍵,與各練習頁相同 */
  typeKey?: string
  domains: Domain[]
  section: 'listening' | 'reading'
  part: 1 | 2 | 3 | 4 | 5 | 6 | 7
  prompt: string
  options: string[]
  answerIndex: number
  note: string
  audio?: string
  image?: string
  imageAlt?: string
  chart?: { title: string; headers: string[]; rows: string[][] }
  passageTitle?: string
  passageEn?: string
  passageZh?: string
  script?: ListeningLine[]
  hideOptionTextBeforeAnswer?: boolean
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
    note: `${v.word}${v.contexts ? `(${v.part_of_speech})` : ''}:${v.meaning_zh}`,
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

const base = (q: { options: string[]; answer_index: number; explanation_zh: string }) => ({
  options: [...q.options], answerIndex: q.answer_index, note: q.explanation_zh,
})

export function listeningQuestions(s: ListeningSet): MockQuestion[] {
  return s.questions.map((q) => ({
    ...base(q), id: `${s.id}_${q.q_id}`, setId: s.id, typeKey: `listening_p${s.part}`, domains: s.domains,
    section: 'listening', part: s.part, prompt: q.question_en, audio: s.audio, image: s.image, imageAlt: s.image_alt,
    chart: s.chart, script: s.script, hideOptionTextBeforeAnswer: s.part <= 2,
  }))
}

export function part5Question(q: Part5Question): MockQuestion {
  return { ...base(q), id: q.id, setId: q.id, typeKey: q.tested, domains: q.domains, section: 'reading', part: 5, prompt: q.sentence }
}

export function part6Questions(p: Part6Passage): MockQuestion[] {
  return p.questions.map((q) => ({
    ...base(q), id: `${p.id}_${q.q_id}`, setId: p.id, typeKey: `part6_${q.kind}`, domains: p.domains, section: 'reading',
    part: 6, prompt: `空格 [${q.blank_num}]`, passageTitle: p.title, passageEn: p.content_en, passageZh: p.content_zh,
  }))
}

export function readingQuestions(r: Reading): MockQuestion[] {
  const join = (k: 'content_en' | 'content_zh') => r.passages.map((p, i) => `[${p.type} ${i + 1}]\n${p[k]}`).join('\n\n')
  const passageEn = join('content_en')
  const passageZh = join('content_zh')
  return r.questions.map((q) => ({
    ...base(q), id: `${r.id}:${q.q_id}`, setId: r.id, typeKey: q.question_type, domains: r.domains, section: 'reading',
    part: 7, prompt: q.question_en, passageTitle: r.title, passageEn, passageZh,
  }))
}

/** 依目標題數上限組出全真/半回多益模擬考（聽力 Part 1-4 + 閱讀 Part 5-7） */
export function buildMockExam(
  data: {
    listening: readonly ListeningSet[]
    part5: readonly Part5Question[]
    part6: readonly Part6Passage[]
    reading: readonly Reading[]
  },
  mode: MockMode,
  rng: Rng = Math.random,
): { listening: MockQuestion[]; reading: MockQuestion[]; listeningMinutes: number; readingMinutes: number } {
  const factor = mode === 'full' ? 1 : 0.5
  // 聽力各大題題數比照正式多益:6 / 25 / 39 / 30(半回 3 / 11 / 21 / 15)
  const lTargets = mode === 'full' ? { 1: 6, 2: 25, 3: 39, 4: 30 } : { 1: 3, 2: 11, 3: 21, 4: 15 }
  const p5Target = Math.round(30 * factor)
  const p6Sets = Math.round(4 * factor)
  const p7Target = Math.round(54 * factor)

  const listening: MockQuestion[] = []
  const lCount = { 1: 0, 2: 0, 3: 0, 4: 0 }
  const sortedL = [...shuffle(data.listening, rng)].sort((a, b) => a.part - b.part)
  for (const s of sortedL) {
    for (const q of listeningQuestions(s)) {
      if (lCount[s.part] >= lTargets[s.part]) break
      lCount[s.part]++
      listening.push(q)
    }
  }

  const reading: MockQuestion[] = [
    ...shuffle(data.part5, rng).slice(0, p5Target).map(part5Question),
    ...shuffle(data.part6, rng).slice(0, p6Sets).flatMap(part6Questions),
    ...shuffle(data.reading, rng).flatMap(readingQuestions).slice(0, p7Target),
  ]

  const listeningMinutes = Math.max(5, Math.round((listening.length / 100) * 45))
  const readingMinutes = Math.max(10, Math.round((reading.length / 100) * 75))
  return { listening, reading, listeningMinutes, readingMinutes }
}

const round5 = (n: number) => Math.round(n / 5) * 5
const sectionFromAcc = (correct: number, total: number): number => {
  if (total <= 0) return 0
  const adj = Math.max(0, (correct / total - 0.25) / 0.75)
  return Math.min(495, Math.max(0, round5(495 * adj)))
}

export function scoreMockExam(lCorrect: number, lTotal: number, rCorrect: number, rTotal: number) {
  const listeningScore = sectionFromAcc(lCorrect, lTotal)
  const readingScore = sectionFromAcc(rCorrect, rTotal)
  return { listeningScore, readingScore, total: Math.min(990, listeningScore + readingScore) }
}
