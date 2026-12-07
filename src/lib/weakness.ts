import { DOMAINS, type Domain, type Part5Question, type UserProgress, type Vocab } from '../types'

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
    items.push({ kind: 'type', key, label: key, errorRate: 1 - s.right / s.total, total: s.total })
  }

  items.sort((a, b) => b.errorRate - a.errorRate || b.total - a.total)
  return items.slice(0, Math.max(0, n))
}

export type DrillItem = { kind: 'p5'; question: Part5Question } | { kind: 'vocab'; vocab: Vocab }

export interface DrillOpts {
  allVocab: Vocab[]
  allPart5: Part5Question[]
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
