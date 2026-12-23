import Dexie from 'dexie'
import { computeEstScore } from './score'
import { DOMAINS, SAVE_VERSION, type Domain, type UserProgress } from '../types'

export function todayStr(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function defaultProgress(): UserProgress {
  const domainStats = Object.fromEntries(DOMAINS.map((d) => [d, { right: 0, total: 0 }])) as Record<Domain, { right: number; total: number }>
  return {
    version: SAVE_VERSION, xp: 0, level: 1, estScore: 0, streak: 0, lastActiveDate: '',
    freezeShields: 0, srs: {}, readingDone: {}, part5Stats: { answered: 0, correct: 0 },
    listeningStats: { answered: 0, correct: 0 }, part6Done: {}, grammarLessonsDone: [],
    companion: { name: '小橘', spent: 0, unlocked: [], equipped: [], pets: 0 },
    heatmap: {}, domainStats, badges: [], typeStats: {}, wrongItems: {},
    settings: { theme: 'system', lockedDomain: null, speech: { accent: 'en-US', rate: 1 } }, milestonesShown: [],
  }
}

/** 以預設值補齊缺漏欄位(含 settings 巢狀),讓舊存檔向後相容 */
export function mergeProgress(v: Partial<UserProgress>): UserProgress {
  const d = defaultProgress()
  const merged = {
    ...d, ...v,
    listeningStats: { ...d.listeningStats!, ...v.listeningStats },
    part6Done: { ...d.part6Done, ...v.part6Done },
    grammarLessonsDone: Array.isArray(v.grammarLessonsDone) ? v.grammarLessonsDone : d.grammarLessonsDone,
    companion: { ...d.companion!, ...v.companion },
    settings: { ...d.settings, ...v.settings, speech: { ...d.settings.speech, ...v.settings?.speech } },
    typeStats: { ...d.typeStats, ...v.typeStats },
    wrongItems: { ...d.wrongItems, ...v.wrongItems },
  } as UserProgress
  // 預估分數改為看實力:舊存檔載入時重算一次
  return { ...merged, estScore: computeEstScore(merged) }
}

class DB extends Dexie {
  kv!: Dexie.Table<{ key: string; value: unknown }, string>
  constructor() {
    super('devtoeic')
    this.version(1).stores({ kv: 'key' })
  }
}
const db = new DB()

export async function kvGet<T>(key: string): Promise<T | undefined> {
  return (await db.kv.get(key))?.value as T | undefined
}
export async function kvPut(key: string, value: unknown): Promise<void> {
  if (value === undefined) await db.kv.delete(key)
  else await db.kv.put({ key, value })
}

export async function loadProgress(): Promise<UserProgress> {
  const row = await db.kv.get('progress')
  return row ? mergeProgress(row.value as Partial<UserProgress>) : defaultProgress()
}
export async function saveProgress(p: UserProgress): Promise<void> {
  await db.kv.put({ key: 'progress', value: p })
}

/** 考到一半的模擬考,存在本機,下次可以接著考 */
export async function loadMock<T>(): Promise<T | null> {
  try {
    return ((await db.kv.get('mock'))?.value as T | undefined) ?? null
  } catch {
    return null
  }
}
export async function saveMock(value: unknown): Promise<void> {
  try {
    if (value === null) await db.kv.delete('mock')
    else await db.kv.put({ key: 'mock', value })
  } catch {
    /* 無法儲存時仍可繼續考,只是離開後不能接續 */
  }
}
