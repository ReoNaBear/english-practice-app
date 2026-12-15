import type { ListeningSet, Part5Question, Part6Passage, Reading, Vocab } from '../types'

const load = <T,>(mods: Record<string, { default: T[] }>): T[] =>
  Object.keys(mods).sort().flatMap((k) => mods[k].default)

export const allVocab: Vocab[] = load<Vocab>(import.meta.glob('../data/vocab_*.json', { eager: true }))
export const allReading: Reading[] = load<Reading>(import.meta.glob('../data/reading_*.json', { eager: true }))
export const allPart5: Part5Question[] = load<Part5Question>(import.meta.glob('../data/part5_*.json', { eager: true }))
export const allPart6: Part6Passage[] = load<Part6Passage>(import.meta.glob('../data/part6_*.json', { eager: true }))
export const allListening: ListeningSet[] = load<ListeningSet>(import.meta.glob('../data/listening_*.json', { eager: true }))

export type VocabStage = 0 | 1 | 2 | 3 | 4
export interface VocabManifest {
  totalWords: number
  stages: Record<VocabStage, string[]>
}

const stageCache = new Map<VocabStage, Vocab[]>()
let manifestCache: VocabManifest | null = null

/** 讀取擴充字庫索引（public/data/vocab/manifest.json），不存在時回傳 null */
export async function loadVocabManifest(): Promise<VocabManifest | null> {
  if (manifestCache) return manifestCache
  if (typeof fetch !== 'function') return null
  try {
    const res = await fetch('./data/vocab/manifest.json')
    if (!res.ok) return null
    manifestCache = (await res.json()) as VocabManifest
    return manifestCache
  } catch {
    return null
  }
}

/** 依分級動態載入擴充字庫分片，並快取於記憶體避免重複下載 */
export async function loadVocabStage(stage: VocabStage): Promise<Vocab[]> {
  const cached = stageCache.get(stage)
  if (cached) return cached
  const manifest = await loadVocabManifest()
  const files = manifest?.stages[stage] ?? []
  if (files.length === 0) return []
  const chunks = await Promise.all(
    files.map(async (f) => {
      const res = await fetch(`./data/vocab/${f}`)
      return res.ok ? ((await res.json()) as Vocab[]) : []
    }),
  )
  const flat = chunks.flat()
  stageCache.set(stage, flat)
  return flat
}

/** 取得目前已載入的全部單字（基礎內建 + 已動態載入的分片，依 id 去重） */
export function getLoadedVocab(): Vocab[] {
  if (stageCache.size === 0) return allVocab
  const byId = new Map<string, Vocab>()
  for (const v of allVocab) byId.set(v.id, v)
  for (const list of stageCache.values()) {
    for (const v of list) byId.set(v.id, v)
  }
  return Array.from(byId.values())
}
