import { DOMAINS, type Domain, type SrsState, type Vocab } from '../types'
import { isWeak } from './srs'

export type Rng = () => number
export type SessionKind = 'new' | 'review' | 'weak' | 'boss'
export interface SessionItem {
  vocab: Vocab
  kind: SessionKind
  /** 本回合忘記過、排到最後再考一次的字 */
  retry?: boolean
}

/** 看過的字少於這個數量時,只從最常用的零基礎字開始 */
export const STARTER_WORDS = 150
/** 新字只從「還沒學的最常用字」前幾個裡挑 */
const FRONTIER = 40

/** 依等級回傳字庫分級(0=零基礎, 1=核心, 2=商務, 3=進階, 4=900+衝刺) */
export function stageOf(level: number): 0 | 1 | 2 | 3 | 4 {
  if (level <= 3) return 0
  if (level <= 10) return 1
  if (level <= 20) return 2
  if (level <= 30) return 3
  return 4
}

/** 依等級回傳階段：Lv1-10 → 1，Lv11-25 → 2，Lv26+ → 3 */
export function phaseOf(level: number): 1 | 2 | 3 {
  if (level <= 10) return 1
  if (level <= 25) return 2
  return 3
}

/** 各階段的領域配比（總和為 1） */
export function domainWeights(phase: 1 | 2 | 3): Record<Domain, number> {
  const w = Object.fromEntries(DOMAINS.map((d) => [d, 0])) as Record<Domain, number>
  if (phase === 1) {
    w.TOEIC_Core = 0.85
    w.Software_Dev = 0.075
    w.Hardware_Mfg = 0.075
  } else if (phase === 2) {
    w.TOEIC_Core = 0.55
    w.Software_Dev = 0.15
    w.Hardware_Mfg = 0.15
    w.Cyber_CS = 0.15
  } else {
    w.TOEIC_Core = 0.3
    for (const d of DOMAINS) if (d !== 'TOEIC_Core') w[d] = 0.14
  }
  return w
}

export interface PickOpts {
  level: number
  lockedDomain: Domain | null
  count: number
  /** 到期複習最多幾張(預設等於 count) */
  maxDue?: number
  /** 就算複習很多,也至少給幾個新字(預設 0) */
  minNew?: number
  now?: number
  rng?: Rng
}

function pickOne<T>(arr: T[], rng: Rng): T {
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))]
}

function isUnseen(id: string, srs: Record<string, SrsState>): boolean {
  const s = srs[id]
  return !s || s.seen === 0
}

/** 領域鎖定時,新字與 Boss 題只取該領域(到期複習與錯題加強不受限,避免其他領域單字被遺忘) */
const inLocked = (v: Vocab, locked: Domain | null | undefined): boolean => !locked || v.domains.includes(locked)

/**
 * 選出本批單字：先取到期複習字（依 due 由早到晚），再補未見過的新字。
 * 新字依階段領域配比加權抽樣；lockedDomain 時只取該領域。
 * 同階段（phase <= 目前階段）的字優先，該領域沒有才退回較高階段。
 */
export function pickVocab(all: Vocab[], srs: Record<string, SrsState>, opts: PickOpts): Vocab[] {
  const { level, lockedDomain, count } = opts
  const now = opts.now ?? Date.now()
  const rng = opts.rng ?? Math.random
  if (count <= 0) return []

  const byId = new Map(all.map((v) => [v.id, v]))
  const result: Vocab[] = []
  const used = new Set<string>()

  // 1. 到期複習字
  const due = Object.entries(srs)
    .filter(([id, s]) => s.seen > 0 && s.due <= now && byId.has(id))
    .sort((a, b) => a[1].due - b[1].due)
  for (const [id] of due) {
    if (result.length >= (opts.maxDue ?? count)) break
    used.add(id)
    result.push(byId.get(id)!)
  }

  // 2. 新字
  const phase = phaseOf(level)
  const maxStage = stageOf(level)
  const weights = domainWeights(phase)
  const pools = new Map<Domain, Vocab[]>()
  let domainsToUse: Domain[] = lockedDomain ? [lockedDomain] : DOMAINS
  const seenCount = Object.values(srs).filter((s) => s.seen > 0).length
  let starterPool: Vocab[] | null = null
  for (const d of domainsToUse) {
    const candidates = all.filter((v) => !used.has(v.id) && isUnseen(v.id, srs) && v.domains.includes(d))
    const byStage = candidates.filter((v) => v.stage === undefined || v.stage <= maxStage)
    const stagePool = byStage.length > 0 ? byStage : candidates
    const preferred = stagePool.filter((v) => v.phase <= phase)
    let pool = preferred.length > 0 ? preferred : stagePool
    // 有分級的字照「分級 → 使用頻率」由易到難學,不要整個分級隨機抽
    const lowest = Math.min(...pool.map((v) => v.stage ?? Infinity))
    if (Number.isFinite(lowest)) {
      const frontier = pool.filter((v) => v.stage === lowest).slice(0, FRONTIER)
      const starter = !lockedDomain && lowest === 0 && seenCount < STARTER_WORDS
      pool = starter ? frontier : [...frontier, ...pool.filter((v) => v.stage === undefined)]
      if (starter) starterPool = pool
    }
    pools.set(d, pool)
  }

  if (starterPool) domainsToUse = ['TOEIC_Core']

  const target = Math.max(count, result.length + (opts.minNew ?? 0))
  while (result.length < target) {
    const available = domainsToUse.filter((d) => (pools.get(d)?.length ?? 0) > 0)
    if (available.length === 0) break

    const weightOf = (d: Domain) => (lockedDomain ? 1 : weights[d])
    const total = available.reduce((sum, d) => sum + weightOf(d), 0)
    let domain: Domain
    if (total <= 0) {
      domain = pickOne(available, rng)
    } else {
      let r = rng() * total
      domain = available[available.length - 1]
      for (const d of available) {
        r -= weightOf(d)
        if (r < 0) {
          domain = d
          break
        }
      }
    }

    const pool = pools.get(domain)!
    const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length))
    const [picked] = pool.splice(idx, 1)
    // 同一字可能屬於多個領域，從所有池中移除
    for (const p of pools.values()) {
      const i = p.indexOf(picked)
      if (i >= 0) p.splice(i, 1)
    }
    used.add(picked.id)
    result.push(picked)
  }

  return result
}

/**
 * 把「舊字(複習)」與「新字」按比例均勻穿插,避免複習字全擠在最前面。
 * 各自保持原本的相對順序;只有一類時原樣回傳。
 */
export function interleave<T>(items: T[], isOld: (item: T) => boolean): T[] {
  const olds = items.filter(isOld)
  const news = items.filter((x) => !isOld(x))
  if (olds.length === 0 || news.length === 0) return items
  const out: T[] = []
  let o = 0
  let n = 0
  while (o < olds.length || n < news.length) {
    // 比較兩邊「已排出比例」,落後的一邊先出
    if (n >= news.length || (o < olds.length && o / olds.length <= n / news.length)) out.push(olds[o++])
    else out.push(news[n++])
  }
  return out
}

export interface SessionOpts extends PickOpts {
  /** 每幾張新字穿插一次錯題，預設 10 */
  weakEvery?: number
  /** 每次穿插的錯題數，預設 3 */
  weakPerBlock?: number
  /** 每幾題（非 boss）掉落一題 boss，預設 15 */
  bossEvery?: number
  /** 是否啟用 boss 題，預設 true */
  bossEnabled?: boolean
}

/**
 * 組出一回合練習。
 * - 基本內容為 pickVocab 的 count 張（new / review）。
 * - 每 weakEvery 張新字後強制穿插 weakPerBlock 張 isWeak 的歷史錯字（不足則略過，不重複）。
 * - 每 bossEvery 題（不含 boss 本身）掉落 1 題 boss（difficulty >= 4，不足則略過）。
 */
export function buildSession(all: Vocab[], srs: Record<string, SrsState>, opts: SessionOpts): SessionItem[] {
  const weakEvery = opts.weakEvery ?? 10
  const weakPerBlock = opts.weakPerBlock ?? 3
  const bossEvery = opts.bossEvery ?? 15
  const bossEnabled = opts.bossEnabled ?? true
  const rng = opts.rng ?? Math.random

  const base = interleave(pickVocab(all, srs, opts), (v) => !!srs[v.id] && srs[v.id].seen > 0)
  const baseIds = new Set(base.map((v) => v.id))
  const used = new Set(baseIds)
  const baseKind = (v: Vocab): SessionKind => (srs[v.id] && srs[v.id].seen > 0 ? 'review' : 'new')

  // 錯題池：isWeak，錯誤率高的優先，不在本回合基本內容中
  const weakPool = all
    .filter((v) => !baseIds.has(v.id) && srs[v.id] && isWeak(srs[v.id]))
    .sort((a, b) => {
      const ra = srs[a.id].lapses / srs[a.id].seen
      const rb = srs[b.id].lapses / srs[b.id].seen
      return rb - ra
    })
  const weakQueue = [...weakPool]

  // boss 池：difficulty >= 4，不在本回合
  const bossPool = bossEnabled ? all.filter((v) => v.difficulty >= 4 && !baseIds.has(v.id) && inLocked(v, opts.lockedDomain)) : []

  const out: SessionItem[] = []
  let newCount = 0
  let questionCount = 0

  for (const v of base) {
    const kind = baseKind(v)
    out.push({ vocab: v, kind })
    if (kind === 'new') newCount++
    questionCount++

    if (weakEvery > 0 && kind === 'new' && newCount % weakEvery === 0) {
      for (let i = 0; i < weakPerBlock && weakQueue.length > 0; i++) {
        const w = weakQueue.shift()!
        used.add(w.id)
        out.push({ vocab: w, kind: 'weak' })
        questionCount++
      }
    }

    if (bossEnabled && bossEvery > 0 && questionCount % bossEvery === 0) {
      const candidates = bossPool.filter((b) => !used.has(b.id))
      if (candidates.length > 0) {
        const boss = pickOne(candidates, rng)
        used.add(boss.id)
        out.push({ vocab: boss, kind: 'boss' })
      }
    }
  }

  return out
}
