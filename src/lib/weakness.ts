import type { MockQuestion } from './exam'
import { DOMAINS, type Domain, type Part5Question, type UserProgress, type Vocab, type WrongWhy } from '../types'

// 弱點分析與特訓出題(純函式,不依賴 React)

/** 樣本不足門檻:作答數低於此值的領域/題型不列入弱點 */
export const MIN_SAMPLE = 5

const DOMAIN_LABEL: Record<Domain, string> = {
  TOEIC_Core: '多益核心',
  Software_Dev: '軟體開發',
  Hardware_Mfg: '硬體製造',
  Cyber_CS: '資安資工',
  BioTech: '生物科技',
  Healthcare: '醫療保健',
}

/** 程式內部題型代號的中文名稱;Part 5 的考點本來就是中文,直接顯示 */
const TYPE_LABEL: Record<string, string> = {
  listening_p1: '聽力 Part 1 照片描述', listening_p2: '聽力 Part 2 應答問題', listening_p3: '聽力 Part 3 簡短對話', listening_p4: '聽力 Part 4 簡短獨白',
  part6_grammar: 'Part 6 文法', part6_vocab: 'Part 6 單字', part6_sentence_insertion: 'Part 6 句子插入',
  detail_scan: '閱讀細節題', sentence_insertion: '閱讀插入句子題', cross_passage: '閱讀多篇對照題', main_idea: '閱讀主旨題',
  inference: '閱讀推論題', vocab_in_context: '閱讀詞彙題', paraphrase: '同義詞替換',
}
export const typeLabel = (key: string): string => TYPE_LABEL[key] ?? key

export interface WeakItem {
  kind: 'domain' | 'type'
  /** domain 為 Domain 代碼;type 為題型鍵(Part5 的 tested 或閱讀的 question_type) */
  key: string
  label: string
  /** 錯誤率 0~1 */
  errorRate: number
  total: number
}

/** 合併 domainStats 與 typeStats,忽略樣本不足者,依錯誤率由高到低取前 n 名 */
export function topWeaknesses(progress: UserProgress, n = 3): WeakItem[] {
  const items: WeakItem[] = []

  for (const d of DOMAINS) {
    const s = progress.domainStats[d]
    if (!s || s.total < MIN_SAMPLE) continue
    items.push({
      kind: 'domain',
      key: d,
      label: DOMAIN_LABEL[d],
      errorRate: 1 - s.right / s.total,
      total: s.total,
    })
  }

  for (const [key, s] of Object.entries(progress.typeStats)) {
    if (s.total < MIN_SAMPLE) continue
    items.push({ kind: 'type', key, label: typeLabel(key), errorRate: 1 - s.right / s.total, total: s.total })
  }

  items.sort((a, b) => b.errorRate - a.errorRate || b.total - a.total)
  return items.slice(0, Math.max(0, n))
}

export type DrillItem = { kind: 'p5'; question: Part5Question } | { kind: 'q'; question: MockQuestion } | { kind: 'vocab'; vocab: Vocab }

export interface DrillOpts {
  allVocab: Vocab[]
  allPart5: Part5Question[]
  /** 選填:聽力、Part 6、閱讀題,讓這些題型的弱點也能特訓 */
  allQuestions?: MockQuestion[]
  progress: UserProgress
  count?: number
  rng?: () => number
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 依分數由高到低取前 count 筆;同分者依(已打亂的)原順序決定,達到隨機打破平手 */
function topByScore<T>(items: T[], score: (x: T) => number, count: number, rng: () => number): T[] {
  return shuffle(items, rng)
    .sort((a, b) => score(b) - score(a))
    .slice(0, count)
}

/**
 * 依弱點種類產生特訓題組。
 * - domain:該領域的 Part5 題與單字,依 wrongItems 次數排序;單字未熟練(無 SRS 紀錄、
 *   reps<2 或曾忘記)額外加權。
 * - type:該題型(Part5 的 tested)的 Part5 題,依 wrongItems 次數排序。
 * 回傳結果順序隨機混合,不修改輸入。
 */
export function buildDrill(weak: WeakItem, opts: DrillOpts): DrillItem[] {
  const { allVocab, allPart5, progress } = opts
  const count = opts.count ?? 10
  const rng = opts.rng ?? Math.random
  const wrong = (id: string) => progress.wrongItems[id] ?? 0

  if (weak.kind === 'type') {
    const pool = allPart5.filter((q) => q.tested === weak.key)
    if (pool.length === 0) {
      const others = (opts.allQuestions ?? []).filter((q) => q.typeKey === weak.key)
      return topByScore(others, (q) => wrong(q.id) + (progress.seenSets?.[q.setId] ? 0 : 0.5), count, rng).map((question) => ({ kind: 'q' as const, question }))
    }
    const picked = topByScore(pool, (q) => wrong(q.id), count, rng)
    return shuffle(picked, rng).map((question) => ({ kind: 'p5' as const, question }))
  }

  const domain = weak.key as Domain
  const cands: { item: DrillItem; score: number }[] = []

  for (const question of allPart5) {
    if (!question.domains.includes(domain)) continue
    cands.push({ item: { kind: 'p5', question }, score: wrong(question.id) })
  }

  for (const vocab of allVocab) {
    if (!vocab.domains.includes(domain)) continue
    const s = progress.srs[vocab.id]
    const unfamiliar = !s || s.reps < 2 || s.lapses > 0
    cands.push({ item: { kind: 'vocab', vocab }, score: wrong(vocab.id) + (unfamiliar ? 0.5 : 0) })
  }

  const picked = topByScore(cands, (c) => c.score, count, rng).map((c) => c.item)
  return shuffle(picked, rng)
}

// ---------- 錯題本 ----------

export type MistakeGroup = 'listening' | 'grammar' | 'part6' | 'reading' | 'vocab'
export const MISTAKE_LABEL: Record<MistakeGroup, string> = {
  listening: '聽力', grammar: '文法 Part 5', part6: '短文填空 Part 6', reading: '閱讀 Part 7', vocab: '單字',
}
export const MISTAKE_GROUPS = Object.keys(MISTAKE_LABEL) as MistakeGroup[]

export function mistakeGroup(id: string): MistakeGroup | null {
  if (id.startsWith('vocab_')) return 'vocab'
  if (/^l[1-4]_/.test(id)) return 'listening'
  if (id.startsWith('p5_')) return 'grammar'
  if (id.startsWith('p6_')) return 'part6'
  if (id.startsWith('read_') || id.startsWith('pp_')) return 'reading'
  return null
}

export interface Mistake { id: string; group: MistakeGroup; count: number; item: DrillItem; why?: WrongWhy }

/** 目前還沒補起來的錯題,錯越多次排越前面;題庫裡已經沒有的題目不列 */
export function listMistakes(
  progress: Pick<UserProgress, 'wrongItems' | 'wrongWhy'>, vocab: Vocab[], part5: Part5Question[], questions: MockQuestion[],
): Mistake[] {
  const items = new Map<string, DrillItem>([
    ...vocab.map((v): [string, DrillItem] => [v.id, { kind: 'vocab', vocab: v }]),
    ...questions.map((q): [string, DrillItem] => [q.id, { kind: 'q', question: q }]),
    ...part5.map((q): [string, DrillItem] => [q.id, { kind: 'p5', question: q }]),
  ])
  return Object.entries(progress.wrongItems)
    .flatMap(([id, count]) => {
      const group = mistakeGroup(id)
      const item = items.get(id)
      return group && item && count > 0 ? [{ id, group, count, item, ...(progress.wrongWhy?.[id] ? { why: progress.wrongWhy[id] } : {}) }] : []
    })
    .sort((a, b) => b.count - a.count)
}
