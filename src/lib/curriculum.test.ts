import { describe, expect, it } from 'vitest'
import { DOMAINS, type SrsState, type Vocab } from '../types'
import { newSrs } from './srs'
import { buildSession, domainWeights, phaseOf, pickVocab } from './curriculum'

const NOW = 1_000_000_000_000
const DAY = 24 * 60 * 60 * 1000

function makeVocab(i: number, opts: Partial<Vocab> = {}): Vocab {
  return {
    id: `vocab_${String(i).padStart(4, '0')}`,
    word: `w${i}`,
    phonetic: '',
    part_of_speech: 'noun',
    meaning_zh: '',
    domains: ['TOEIC_Core'],
    phase: 1,
    difficulty: 1,
    contexts: {
      toeic_business: { en: '', zh: '' },
      workplace_pro: { en: '', zh: '' },
      local_usage: { us_local: '', uk_local: '', slang_note_zh: '' },
    },
    ...opts,
  }
}

/** 固定序列的 rng，循環使用 */
function seqRng(values: number[]): () => number {
  let i = 0
  return () => values[i++ % values.length]
}

/** 每次都回傳 0（總是取第一個候選） */
const zeroRng = () => 0

describe('phaseOf', () => {
  it('maps level ranges to phases', () => {
    expect(phaseOf(1)).toBe(1)
    expect(phaseOf(10)).toBe(1)
    expect(phaseOf(11)).toBe(2)
    expect(phaseOf(25)).toBe(2)
    expect(phaseOf(26)).toBe(3)
    expect(phaseOf(99)).toBe(3)
  })
})

describe('domainWeights', () => {
  it.each([1, 2, 3] as const)('phase %i weights sum to 1', (phase) => {
    const w = domainWeights(phase)
    const sum = Object.values(w).reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 10)
    expect(Object.keys(w).sort()).toEqual([...DOMAINS].sort())
  })

  it('phase 1 matches the spec', () => {
    const w = domainWeights(1)
    expect(w.TOEIC_Core).toBe(0.85)
    expect(w.Software_Dev).toBe(0.075)
    expect(w.Hardware_Mfg).toBe(0.075)
    expect(w.Cyber_CS).toBe(0)
    expect(w.BioTech).toBe(0)
    expect(w.Healthcare).toBe(0)
  })

  it('phase 2 matches the spec', () => {
    const w = domainWeights(2)
    expect(w.TOEIC_Core).toBe(0.55)
    expect(w.Software_Dev).toBe(0.15)
    expect(w.Hardware_Mfg).toBe(0.15)
    expect(w.Cyber_CS).toBe(0.15)
    expect(w.BioTech).toBe(0)
    expect(w.Healthcare).toBe(0)
  })

  it('phase 3 matches the spec', () => {
    const w = domainWeights(3)
    expect(w.TOEIC_Core).toBe(0.3)
    for (const d of DOMAINS.filter((d) => d !== 'TOEIC_Core')) expect(w[d]).toBeCloseTo(0.14)
  })
})

describe('pickVocab', () => {
  it('returns empty for count 0 or empty library', () => {
    const all = [makeVocab(1)]
    expect(pickVocab(all, {}, { level: 1, lockedDomain: null, count: 0, now: NOW })).toEqual([])
    expect(pickVocab([], {}, { level: 1, lockedDomain: null, count: 5, now: NOW })).toEqual([])
  })

  it('returns fewer than count when the library is too small', () => {
    const all = [makeVocab(1), makeVocab(2)]
    const out = pickVocab(all, {}, { level: 1, lockedDomain: null, count: 10, now: NOW, rng: zeroRng })
    expect(out.map((v) => v.id).sort()).toEqual(['vocab_0001', 'vocab_0002'])
  })

  it('returns due review words before new words', () => {
    const all = [makeVocab(1), makeVocab(2), makeVocab(3)]
    const srs: Record<string, SrsState> = {
      vocab_0002: { ...newSrs(), seen: 1, due: NOW - 1000 },
      vocab_0003: { ...newSrs(), seen: 1, due: NOW + DAY }, // not yet due
    }
    const out = pickVocab(all, srs, { level: 1, lockedDomain: null, count: 2, now: NOW, rng: zeroRng })
    expect(out[0].id).toBe('vocab_0002')
    expect(out[1].id).toBe('vocab_0001')
  })

  it('orders due reviews by due time ascending', () => {
    const all = [makeVocab(1), makeVocab(2), makeVocab(3)]
    const srs: Record<string, SrsState> = {
      vocab_0001: { ...newSrs(), seen: 1, due: NOW - 1 },
      vocab_0002: { ...newSrs(), seen: 1, due: NOW - 100 },
      vocab_0003: { ...newSrs(), seen: 1, due: NOW - 50 },
    }
    const out = pickVocab(all, srs, { level: 1, lockedDomain: null, count: 3, now: NOW, rng: zeroRng })
    expect(out.map((v) => v.id)).toEqual(['vocab_0002', 'vocab_0003', 'vocab_0001'])
  })

  it('never returns the same word twice', () => {
    const all = Array.from({ length: 30 }, (_, i) => makeVocab(i + 1, { domains: ['TOEIC_Core', 'Software_Dev'] }))
    const out = pickVocab(all, {}, { level: 1, lockedDomain: null, count: 30, now: NOW })
    expect(new Set(out.map((v) => v.id)).size).toBe(out.length)
    expect(out.length).toBe(30)
  })

  it('skips words already seen and not due', () => {
    const all = [makeVocab(1), makeVocab(2)]
    const srs: Record<string, SrsState> = { vocab_0001: { ...newSrs(), seen: 1, due: NOW + DAY } }
    const out = pickVocab(all, srs, { level: 1, lockedDomain: null, count: 5, now: NOW, rng: zeroRng })
    expect(out.map((v) => v.id)).toEqual(['vocab_0002'])
  })

  it('lockedDomain restricts new words to that domain', () => {
    const all = [
      ...Array.from({ length: 5 }, (_, i) => makeVocab(i + 1, { domains: ['TOEIC_Core'] })),
      ...Array.from({ length: 5 }, (_, i) => makeVocab(i + 10, { domains: ['Cyber_CS'], phase: 2 })),
    ]
    const out = pickVocab(all, {}, { level: 30, lockedDomain: 'Cyber_CS', count: 5, now: NOW, rng: seqRng([0.1, 0.5, 0.9]) })
    expect(out).toHaveLength(5)
    expect(out.every((v) => v.domains.includes('Cyber_CS'))).toBe(true)
  })

  it('lockedDomain with no matching words returns empty', () => {
    const all = [makeVocab(1, { domains: ['TOEIC_Core'] })]
    expect(pickVocab(all, {}, { level: 1, lockedDomain: 'BioTech', count: 3, now: NOW })).toEqual([])
  })

  it('lockedDomain does not block due review words', () => {
    const all = [makeVocab(1, { domains: ['TOEIC_Core'] })]
    const srs: Record<string, SrsState> = { vocab_0001: { ...newSrs(), seen: 1, due: NOW - 1 } }
    const out = pickVocab(all, srs, { level: 1, lockedDomain: 'BioTech', count: 3, now: NOW })
    expect(out.map((v) => v.id)).toEqual(['vocab_0001'])
  })

  it('phase 1 draws mostly from TOEIC_Core when unweighted by lock', () => {
    const all = [
      ...Array.from({ length: 200 }, (_, i) => makeVocab(i + 1, { domains: ['TOEIC_Core'] })),
      ...Array.from({ length: 200 }, (_, i) => makeVocab(i + 201, { domains: ['Software_Dev'] })),
    ]
    let rngState = 42
    const rng = () => {
      rngState = (rngState * 1103515245 + 12345) & 0x7fffffff
      return rngState / 0x80000000
    }
    const out = pickVocab(all, {}, { level: 1, lockedDomain: null, count: 100, now: NOW, rng })
    const core = out.filter((v) => v.domains.includes('TOEIC_Core')).length
    expect(core).toBeGreaterThan(70)
  })

  it('prefers words at or below the current phase', () => {
    const all = [
      makeVocab(1, { phase: 1 }),
      makeVocab(2, { phase: 3 }),
      makeVocab(3, { phase: 2 }),
    ]
    const out = pickVocab(all, {}, { level: 5, lockedDomain: null, count: 1, now: NOW, rng: zeroRng })
    expect(out[0].phase).toBe(1)
  })

  it('falls back to higher phase words when no lower-phase word is available', () => {
    const all = [makeVocab(1, { phase: 3 })]
    const out = pickVocab(all, {}, { level: 1, lockedDomain: null, count: 1, now: NOW, rng: zeroRng })
    expect(out.map((v) => v.id)).toEqual(['vocab_0001'])
  })
})

describe('buildSession', () => {
  const library = (n: number, opts: Partial<Vocab> = {}) =>
    Array.from({ length: n }, (_, i) => makeVocab(i + 1, { domains: ['TOEIC_Core'], ...opts }))

  it('returns empty when there is nothing to pick', () => {
    expect(buildSession([], {}, { level: 1, lockedDomain: null, count: 10, now: NOW })).toEqual([])
  })

  it('labels new words as new when there are no reviews', () => {
    const out = buildSession(library(3), {}, { level: 1, lockedDomain: null, count: 3, now: NOW, bossEnabled: false, rng: zeroRng })
    expect(out.map((i) => i.kind)).toEqual(['new', 'new', 'new'])
  })

  it('labels due reviews as review', () => {
    const all = library(2)
    const srs: Record<string, SrsState> = { vocab_0001: { ...newSrs(), seen: 1, due: NOW - 1 } }
    const out = buildSession(all, srs, { level: 1, lockedDomain: null, count: 2, now: NOW, bossEnabled: false, rng: zeroRng })
    expect(out[0]).toMatchObject({ kind: 'review' })
    expect(out[0].vocab.id).toBe('vocab_0001')
    expect(out[1].kind).toBe('new')
  })

  it('no weak words available: no weak items inserted', () => {
    const out = buildSession(library(25), {}, { level: 1, lockedDomain: null, count: 25, now: NOW, bossEnabled: false, rng: zeroRng })
    expect(out).toHaveLength(25)
    expect(out.some((i) => i.kind === 'weak')).toBe(false)
  })

  it('inserts up to 3 weak words after every 10 new words', () => {
    const all = library(40)
    // 5 個錯題放在 BioTech，不在 TOEIC 鎖定池中，因此不會被選為新字
    const extra = Array.from({ length: 5 }, (_, i) => makeVocab(100 + i, { domains: ['BioTech'] }))
    const lib = [...all, ...extra]
    const srs: Record<string, SrsState> = {}
    for (const v of extra) srs[v.id] = { ...newSrs(), seen: 4, lapses: 2, due: NOW + DAY }

    const out = buildSession(lib, srs, { level: 1, lockedDomain: 'TOEIC_Core', count: 20, now: NOW, bossEnabled: false, rng: zeroRng })
    const weak = out.filter((i) => i.kind === 'weak')
    expect(weak).toHaveLength(5) // 20 new -> 2 blocks, 3 + 2 (pool only has 5)
    // 第一個區塊：10 新字之後應該緊跟 3 張 weak
    const newIdxs = out.map((i, idx) => (i.kind === 'new' ? idx : -1)).filter((i) => i >= 0)
    const after10 = out.slice(newIdxs[9] + 1, newIdxs[9] + 4).map((i) => i.kind)
    expect(after10).toEqual(['weak', 'weak', 'weak'])
    // 錯題不重複
    expect(new Set(weak.map((i) => i.vocab.id)).size).toBe(weak.length)
  })

  it('weak items come only from isWeak words', () => {
    const extra = [makeVocab(200, { domains: ['BioTech'] }), makeVocab(201, { domains: ['BioTech'] })]
    const srs: Record<string, SrsState> = {
      vocab_0200: { ...newSrs(), seen: 5, lapses: 0, due: NOW + DAY }, // not weak
      vocab_0201: { ...newSrs(), seen: 5, lapses: 3, due: NOW + DAY }, // weak
    }
    const out = buildSession([...library(10), ...extra], srs, {
      level: 1, lockedDomain: 'TOEIC_Core', count: 10, now: NOW, bossEnabled: false, rng: zeroRng,
    })
    const weak = out.filter((i) => i.kind === 'weak').map((i) => i.vocab.id)
    expect(weak).toEqual(['vocab_0201'])
  })

  it('inserts a boss (difficulty >= 4) every 15 questions', () => {
    const all = [
      ...library(30),
      makeVocab(900, { difficulty: 4, domains: ['TOEIC_Core'] }),
      makeVocab(901, { difficulty: 5, domains: ['TOEIC_Core'] }),
    ]
    const out = buildSession(all, {}, { level: 1, lockedDomain: 'TOEIC_Core', count: 30, now: NOW, rng: zeroRng })
    const bossIdx = out.map((i, idx) => (i.kind === 'boss' ? idx : -1)).filter((i) => i >= 0)
    expect(bossIdx.length).toBeGreaterThanOrEqual(1)
    for (const idx of bossIdx) expect(out[idx].vocab.difficulty).toBeGreaterThanOrEqual(4)
    expect(out[15].kind).toBe('boss')
  })

  it('no boss when no difficulty >= 4 words exist', () => {
    const out = buildSession(library(30), {}, { level: 1, lockedDomain: null, count: 30, now: NOW, rng: zeroRng })
    expect(out.some((i) => i.kind === 'boss')).toBe(false)
  })

  it('bossEnabled false disables boss items', () => {
    const all = [...library(30), makeVocab(900, { difficulty: 5 })]
    const out = buildSession(all, {}, { level: 1, lockedDomain: null, count: 30, now: NOW, bossEnabled: false, rng: zeroRng })
    expect(out.some((i) => i.kind === 'boss')).toBe(false)
  })

  it('never duplicates a word within a session', () => {
    const all = [
      ...library(30),
      makeVocab(900, { difficulty: 5, domains: ['TOEIC_Core'] }),
    ]
    const srs: Record<string, SrsState> = { vocab_0005: { ...newSrs(), seen: 5, lapses: 4, due: NOW - 1 } }
    const out = buildSession(all, srs, { level: 1, lockedDomain: 'TOEIC_Core', count: 30, now: NOW, rng: zeroRng })
    const ids = out.map((i) => i.vocab.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('領域鎖定(回歸)', () => {
  const mk = (id: string, domains: Vocab['domains'], difficulty: Vocab['difficulty'] = 1): Vocab => ({
    id, word: id, phonetic: '/x/', part_of_speech: 'noun', meaning_zh: 'x', domains, phase: 1, difficulty,
    contexts: { toeic_business: { en: 'a', zh: 'a' }, workplace_pro: { en: 'a', zh: 'a' }, local_usage: { us_local: 'a', uk_local: 'a', slang_note_zh: 'a' } },
  })
  it('Boss 題不會混入其他領域(曾漏掉 bossPool)', () => {
    const sw = Array.from({ length: 25 }, (_, i) => mk(`sw${i}`, ['Software_Dev'], i >= 22 ? 5 : 1))
    const other = [mk('hw_boss1', ['Hardware_Mfg'], 5), mk('hw_boss2', ['Hardware_Mfg'], 5)]
    const items = buildSession([...sw, ...other], {}, { level: 1, lockedDomain: 'Software_Dev', count: 20, rng: () => 0.5 })
    expect(items.some((it) => it.kind === 'boss')).toBe(true)
    expect(items.every((it) => it.vocab.domains.includes('Software_Dev'))).toBe(true)
  })
})

import { interleave } from './curriculum'
describe('interleave', () => {
  it('舊字與新字均勻穿插,不會舊字全在前面', () => {
    const items = ['o1', 'o2', 'o3', 'o4', 'n1', 'n2', 'n3', 'n4']
    const out = interleave(items, (x) => x.startsWith('o'))
    expect(out).toEqual(['o1', 'n1', 'o2', 'n2', 'o3', 'n3', 'o4', 'n4'])
  })
  it('只有一類時原樣回傳', () => {
    expect(interleave(['n1', 'n2'], (x) => x.startsWith('o'))).toEqual(['n1', 'n2'])
  })
})
