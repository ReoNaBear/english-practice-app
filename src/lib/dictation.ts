const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
  'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']

/** 音檔會念出選項代號,聽寫時不用寫 */
export const stripLetter = (text: string) => text.replace(/^[A-D]\. /, '')

/** 大小寫、標點、撇號不計較;9 和 nine 算一樣 */
function normalize(word: string): string {
  const w = word.toLowerCase().replace(/[^a-z0-9]/g, '')
  return /^\d+$/.test(w) && Number(w) < NUM.length ? NUM[Number(w)] : w
}
const tokens = (text: string) => text.split(/[\s\-–—]+/).filter((w) => normalize(w))

export interface DictationResult { words: { text: string; ok: boolean }[]; right: number; total: number; extra: string[] }

/** 比對聽寫:漏一個字不會讓後面全部算錯(最長共同子序列) */
export function checkDictation(answer: string, typed: string): DictationResult {
  const a = tokens(stripLetter(answer))
  const b = tokens(typed)
  const len = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      len[i][j] = normalize(a[i]) === normalize(b[j]) ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1])
  const words = a.map((text) => ({ text, ok: false }))
  const extra: string[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (normalize(a[i]) === normalize(b[j])) { words[i].ok = true; i++; j++ }
    else if (len[i + 1][j] >= len[i][j + 1]) i++
    else extra.push(b[j++])
  }
  extra.push(...b.slice(j))
  return { words, right: words.filter((w) => w.ok).length, total: words.length, extra }
}
