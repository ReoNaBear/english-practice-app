import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

/**
 * 保留做到一半的練習:換頁簽、重新整理或 App 被手機關掉,回來都能接著做。
 * 同一個練習的狀態放在同一格(slot),一起存、一起過期,不會只剩一半。
 */
const PREFIX = 'devtoeic_keep:'
/** 放太久就不接了,重新出題比較合適 */
const MAX_AGE_MS = 3 * 86_400_000

interface Slot { at: number; v: Record<string, unknown> }
const memory = new Map<string, Slot>()

function readSlot(slot: string): Slot | null {
  let s = memory.get(slot) ?? null
  if (!s) {
    try {
      const raw = JSON.parse(localStorage.getItem(PREFIX + slot) ?? 'null') as Slot | null
      if (raw && typeof raw.at === 'number' && raw.v && typeof raw.v === 'object') s = raw
    } catch {
      /* 讀不到就當作沒有 */
    }
  }
  if (!s) return null
  if (Date.now() - s.at > MAX_AGE_MS) {
    dropSlot(slot)
    return null
  }
  memory.set(slot, s)
  return s
}

function writeField(slot: string, field: string, value: unknown): void {
  const next: Slot = { at: Date.now(), v: { ...readSlot(slot)?.v, [field]: value } }
  memory.set(slot, next)
  try {
    localStorage.setItem(PREFIX + slot, JSON.stringify(next))
  } catch {
    /* 空間不足或被封鎖時,至少這次開著的期間還記得 */
  }
}

/** 看一下某個練習留著什麼,不影響內容 */
export function peekKept(slot: string): Record<string, unknown> {
  return readSlot(slot)?.v ?? {}
}

/** 哪些練習做到一半(回傳頁面路徑) */
export function unfinishedPaths(): Set<string> {
  const round = peekKept('vocab').round as { done?: boolean } | null | undefined
  const quick = peekKept('exam-quick')
  const checks: [string, boolean][] = [
    ['/vocab', !!round && !round.done],
    ['/listening', !!peekKept('listening').queue],
    ['/part5', peekKept('part5').phase === 'play'],
    ['/part6', !!peekKept('part6').activeId],
    ['/reading', !!peekKept('reading').active],
    ['/grammar', !!peekKept('lesson').activeId],
    ['/drill?kind=type&key=paraphrase', ((peekKept('drill:type:paraphrase').idx as number | undefined) ?? 0) > 0],
    ['/output', !!peekKept('output').activeId],
    ['/exam', !!quick.items && !quick.done],
  ]
  return new Set(checks.filter(([, on]) => on).map(([path]) => path))
}

/** 只清掉這一格 */
function dropSlot(slot: string): void {
  memory.delete(slot)
  try {
    localStorage.removeItem(PREFIX + slot)
  } catch {
    /* 無法使用儲存空間時略過 */
  }
}

/** 清掉開頭符合的練習;不給參數就全部清掉 */
export function clearKept(prefix = ''): void {
  for (const k of [...memory.keys()]) if (k.startsWith(prefix)) memory.delete(k)
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX + prefix)) localStorage.removeItem(k)
  } catch {
    /* 無法使用儲存空間時略過 */
  }
}

/** 清掉過期的練習,不讓舊資料一直占空間 */
export function pruneKept(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) readSlot(k.slice(PREFIX.length))
  } catch {
    /* 無法使用儲存空間時略過 */
  }
}

/** 用法和 useState 一樣,但離開頁面再回來時會還原 */
export function useKept<T>(slot: string, field: string, init: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const kept = readSlot(slot)
    if (kept && field in kept.v) return kept.v[field] as T
    return typeof init === 'function' ? (init as () => T)() : init
  })
  useEffect(() => writeField(slot, field, value), [slot, field, value])
  return [value, setValue]
}

/** 已經做完的練習,離開頁面後就清掉,下次進來重新開始 */
export function useDropWhenDone(slot: string, done: boolean): void {
  const ref = useRef(done)
  useEffect(() => { ref.current = done }, [done])
  useEffect(() => () => { if (ref.current) dropSlot(slot) }, [slot])
}
