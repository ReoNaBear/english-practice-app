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

export interface MockPaper {
  listening: MockQuestion[]
  reading: MockQuestion[]
  listeningMinutes: number
  readingMinutes: number
  /** 以前做過的題數;越多,分數越可能偏高 */
  repeated: number
}

const paper = (listening: MockQuestion[], reading: MockQuestion[], seen: Record<string, number>): MockPaper => ({
  listening, reading,
  listeningMinutes: Math.max(5, Math.round((listening.length / 100) * 45)),
  readingMinutes: Math.max(10, Math.round((reading.length / 100) * 75)),
  repeated: [...listening, ...reading].filter((q) => seen[q.setId]).length,
})

type Group = { difficulty: number; questions: MockQuestion[] }
/** 難易比例:[1–2 級, 3 級, 4–5 級] */
type Mix = [number, number, number]
const band = (g: Group) => (g.difficulty <= 2 ? 0 : g.difficulty === 3 ? 1 : 2)

/** 依難易比例選出剛好 n 題:每一級都先選沒做過的,再選最久以前做的;整組一起選,湊不齊才截斷最後一組 */
function pickGroups(groups: Group[], n: number, mix: Mix, seen: Record<string, number>, rng: Rng): MockQuestion[] {
  const order = shuffle(groups, rng).sort((a, b) => (seen[a.questions[0].setId] ?? 0) - (seen[b.questions[0].setId] ?? 0))
  const picked = new Set<Group>()
  let left = n
  const take = (list: Group[], quota: number) => {
    for (const g of list) {
      const size = g.questions.length
      if (picked.has(g) || size > quota || size > left) continue
      picked.add(g)
      quota -= size
      left -= size
    }
    return quota
  }
  const isNew = (g: Group) => !seen[g.questions[0].setId]
  const hard = Math.round(n * mix[2])
  const easy = Math.round(n * mix[0])
  ;[easy, n - easy - hard, hard].forEach((quota, b) => {
    const list = order.filter((g) => band(g) === b)
    const short = take(list.filter(isNew), quota)
    // 這一級的新題全用完了,才拿做過的來補
    if (list.every((g) => picked.has(g) || !isNew(g))) take(list, short)
  })
  take(order.filter(isNew), left)
  if (order.every((g) => picked.has(g) || !isNew(g))) take(order, left)
  const rest = left > 0 ? order.find((g) => !picked.has(g)) : undefined
  // 和正式考試一樣,由淺到深
  const out = [...picked].sort((a, b) => band(a) - band(b)).flatMap((g) => g.questions)
  return rest ? [...out, ...rest.questions.slice(0, left)] : out
}

/** 組出全真/半回多益模擬考;難易比例固定,優先抽沒做過的題目(seen:題組 id → 最近作答日) */
export function buildMockExam(
  data: {
    listening: readonly ListeningSet[]
    part5: readonly Part5Question[]
    part6: readonly Part6Passage[]
    reading: readonly Reading[]
  },
  mode: MockMode,
  rng: Rng = Math.random,
  seen: Record<string, number> = {},
): MockPaper {
  const full = mode === 'full'
  const listen = (part: 1 | 2 | 3 | 4, n: number, mix: Mix) =>
    pickGroups(data.listening.filter((s) => s.part === part).map((s) => ({ difficulty: s.difficulty, questions: listeningQuestions(s) })), n, mix, seen, rng)
  const group = <T extends { difficulty: number }>(list: readonly T[], fn: (x: T) => MockQuestion[]): Group[] =>
    list.map((x) => ({ difficulty: x.difficulty, questions: fn(x) }))

  // 各大題題數比照正式多益:聽力 6 / 25 / 39 / 30、閱讀 30 / 16 / 54(半回約一半)
  const listening = [
    ...listen(1, full ? 6 : 3, [1, 0, 0]),
    ...listen(2, full ? 25 : 11, [0.7, 0.3, 0]),
    ...listen(3, full ? 39 : 21, [0.2, 0.4, 0.4]),
    ...listen(4, full ? 30 : 15, [0.2, 0.4, 0.4]),
  ]
  const reading = [
    ...pickGroups(group(data.part5, (q) => [part5Question(q)]), full ? 30 : 15, [0.3, 0.4, 0.3], seen, rng),
    ...pickGroups(group(data.part6, part6Questions), full ? 16 : 8, [0.25, 0.25, 0.5], seen, rng),
    ...pickGroups(group(data.reading, readingQuestions), full ? 54 : 27, [0.2, 0.3, 0.5], seen, rng),
  ]
  return paper(listening, reading, seen)
}

export type AnchorForm = 'A' | 'B'
export interface AnchorData { listening: ListeningSet[]; part5: Part5Question[]; part6: Part6Passage[]; reading: Reading[] }

/** 量尺模考:題目與順序固定,平常練習完全碰不到,用來比較兩次考試之間真的進步多少 */
export function buildAnchorExam(data: AnchorData): MockPaper {
  return paper(
    data.listening.flatMap(listeningQuestions),
    [...data.part5.map(part5Question), ...data.part6.flatMap(part6Questions), ...data.reading.flatMap(readingQuestions)],
    {},
  )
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
