import type { Part5Question, Reading, Vocab } from '../types'

const load = <T,>(mods: Record<string, { default: T[] }>): T[] =>
  Object.keys(mods).sort().flatMap((k) => mods[k].default)

export const allVocab: Vocab[] = load<Vocab>(import.meta.glob('../data/vocab_*.json', { eager: true }))
export const allReading: Reading[] = load<Reading>(import.meta.glob('../data/reading_*.json', { eager: true }))
export const allPart5: Part5Question[] = load<Part5Question>(import.meta.glob('../data/part5_*.json', { eager: true }))
