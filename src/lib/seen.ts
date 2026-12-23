import type { UserProgress } from '../types'

/** 題目 id → 題組 id(同一段音檔或同一篇文章) */
export const setIdOf = (itemId: string): string => itemId.replace(/[:_]q\d+$/, '')

export const dayNumber = (now: Date): number => Math.floor(now.getTime() / 86_400_000)

/** 每個做過的題組最近是哪一天做的;舊版沒有記日期的,從完成紀錄和錯題推回來,當作很久以前 */
export function seenMap(p: Pick<UserProgress, 'seenSets' | 'readingDone' | 'part6Done' | 'wrongItems'>): Record<string, number> {
  const old = [...Object.keys(p.readingDone), ...Object.keys(p.part6Done ?? {}), ...Object.keys(p.wrongItems).map(setIdOf)]
  return { ...Object.fromEntries(old.map((id) => [id, 1])), ...p.seenSets }
}

const ID = /^(.+_)(\d{2,3})$/

/** 存檔碼用:同一類題組壓成一串位元,幾百題只佔幾十個字(不含日期) */
export function packSeen(seen: Record<string, number>): Record<string, string> {
  const bits: Record<string, number[]> = {}
  for (const id of Object.keys(seen)) {
    const m = ID.exec(id)
    if (!m) continue
    const n = Number(m[2])
    const key = `${m[1]}${m[2].length}`
    const a = (bits[key] ??= [])
    while (a.length <= n >> 3) a.push(0)
    a[n >> 3] |= 1 << (n & 7)
  }
  return Object.fromEntries(Object.entries(bits).map(([k, a]) => [k, btoa(String.fromCharCode(...a))]))
}

export function unpackSeen(packed: Record<string, unknown>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [key, b64] of Object.entries(packed)) {
    if (typeof b64 !== 'string') continue
    const bin = atob(b64)
    for (let n = 0; n < bin.length * 8; n++) {
      if (bin.charCodeAt(n >> 3) & (1 << (n & 7))) out[key.slice(0, -1) + String(n).padStart(Number(key.slice(-1)), '0')] = 1
    }
  }
  return out
}
