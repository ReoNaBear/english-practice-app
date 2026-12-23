import { listeningQuestions, part6Questions, readingQuestions, type AnchorData, type AnchorForm, type MockQuestion } from './exam'
import { shuffleSet, shuffleQuestion } from './shuffleOptions'
import paraphraseData from '../data/paraphrase.json'
import type { ListeningSet, Part5Question, Part6Passage, Reading, Vocab } from '../types'

const load = <T,>(mods: Record<string, { default: T[] }>): T[] =>
  Object.keys(mods).sort().flatMap((k) => mods[k].default)

export const allVocab: Vocab[] = load<Vocab>(import.meta.glob('../data/vocab_*.json', { eager: true }))
export const allReading: Reading[] = load<Reading>(import.meta.glob('../data/reading_*.json', { eager: true })).map((r) => shuffleSet(r))
export const allPart5: Part5Question[] = load<Part5Question>(import.meta.glob('../data/part5_*.json', { eager: true })).map((q) => shuffleQuestion(q))
export const allPart6: Part6Passage[] = load<Part6Passage>(import.meta.glob('../data/part6_*.json', { eager: true })).map((p) => shuffleSet(p))
export const allListening: ListeningSet[] = load<ListeningSet>(import.meta.glob('../data/listening_*.json', { eager: true }))
  // Part 1/2 的 (A)(B)(C) 是音檔念出來的,順序不能動
  .map((s) => (s.part >= 3 ? shuffleSet(s) : s))

/** 量尺模考的題目。只給量尺模考和考後的錯題本用,不可以放進一般練習或隨機抽題 */
const anchorFiles = import.meta.glob<{ default: unknown[] }>('../data/anchor/*.json', { eager: true })
const anchorOf = <T,>(kind: string, form: AnchorForm): T[] => anchorFiles[`../data/anchor/${kind}_${form.toLowerCase()}.json`].default as T[]
const anchorData = (form: AnchorForm): AnchorData => ({
  listening: anchorOf('listening', form), part5: anchorOf('part5', form), part6: anchorOf('part6', form), reading: anchorOf('reading', form),
})
export const anchors: Record<AnchorForm, AnchorData> = { A: anchorData('A'), B: anchorData('B') }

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

/** 載入到 maxStage 為止的字庫;若有學過或答錯的字不在裡面(例如從查單字加入的),就把其他級也載入 */
export async function loadVocabFor(maxStage: number, ids: Iterable<string>): Promise<Vocab[]> {
  const all: VocabStage[] = [0, 1, 2, 3, 4]
  await Promise.allSettled(all.filter((s) => s <= maxStage).map(loadVocabStage))
  const loaded = getLoadedVocab()
  const have = new Set(loaded.map((v) => v.id))
  for (const id of ids) {
    if (!id.startsWith('vocab_') || have.has(id)) continue
    await Promise.allSettled(all.map(loadVocabStage))
    return getLoadedVocab()
  }
  return loaded
}

/** 同義詞替換:用特訓頁練,錯題也會進錯題本 */
const paraphrases: MockQuestion[] = paraphraseData.map((q) => ({
  id: q.id, setId: q.id, typeKey: 'paraphrase', domains: ['TOEIC_Core'], section: 'reading', part: 7,
  prompt: `和「${q.phrase}」意思最接近的是？`, options: q.options, answerIndex: q.answer_index,
  note: `${q.note}。`, passageEn: q.text, passageZh: q.zh,
}))

let bank: MockQuestion[] | null = null
/** 聽力、Part 6、閱讀的所有題目(Part 5 有自己的題型,不在這裡) */
export function questionBank(): MockQuestion[] {
  bank ??= [...allListening.flatMap(listeningQuestions), ...allPart6.flatMap(part6Questions), ...allReading.flatMap(readingQuestions), ...paraphrases]
  return bank
}

/** 錯題本查題目用:一般題庫加上量尺模考(考過之後可以檢討) */
export const mistakePart5: Part5Question[] = [...allPart5, ...anchors.A.part5, ...anchors.B.part5]
let lookup: MockQuestion[] | null = null
export function mistakeBank(): MockQuestion[] {
  lookup ??= [...questionBank(), ...[anchors.A, anchors.B].flatMap((a) => [...a.listening.flatMap(listeningQuestions), ...a.part6.flatMap(part6Questions), ...a.reading.flatMap(readingQuestions)])]
  return lookup
}
