import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import SpeechButton from './SpeechButton'
import { getLoadedVocab, loadVocabFor } from '../lib/data'
import { extraMeaning, indexVocab, lookupWord, splitWords } from '../lib/lookup'
import { newSrs, queueNow } from '../lib/srs'
import { useProgress } from '../store/ProgressContext'
import type { Vocab } from '../types'

/** 內建字庫只有一小部分,整份載完會超過這個數量 */
const FULL_SIZE = 5000
let cache: { size: number; index: Map<string, Vocab> } | null = null
function getIndex(): Map<string, Vocab> {
  const pool = getLoadedVocab()
  if (cache?.size !== pool.length) cache = { size: pool.length, index: indexVocab(pool) }
  return cache.index
}

/** 可以點的英文;要放在 WordLookup 裡面 */
export function Words({ text }: { text: string }) {
  return splitWords(text).map((t, i) =>
    t.word ? <span key={i} data-word={t.text} className="cursor-pointer rounded-sm active:bg-accent-soft">{t.text}</span> : t.text)
}

/** 包住文章,點裡面的單字就在畫面下方顯示意思 */
export default function WordLookup({ children, hint = true }: { children: ReactNode; hint?: boolean }) {
  const [word, setWord] = useState<string | null>(null)
  const onClick = (e: MouseEvent) => {
    // 正在反白選字時不要跳出來
    if (window.getSelection()?.toString()) return
    const hit = (e.target as HTMLElement).closest?.('[data-word]')
    if (hit instanceof HTMLElement && hit.dataset.word) setWord(hit.dataset.word)
  }
  return (
    <>
      <div onClick={onClick}>
        {children}
        {hint && <p className="mt-3 text-sm text-muted">點英文單字可以看意思。</p>}
      </div>
      {word && <WordSheet key={word} word={word} onClose={() => setWord(null)} />}
    </>
  )
}

function WordSheet({ word, onClose }: { word: string; onClose: () => void }) {
  const { progress, update } = useProgress()
  const [ready, setReady] = useState(() => getLoadedVocab().length > FULL_SIZE)

  useEffect(() => {
    let cancelled = false
    void loadVocabFor(4, []).then(() => { if (!cancelled) setReady(true) })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { cancelled = true; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  const found = ready ? lookupWord(word, getIndex()) : []
  const extra = extraMeaning(word)
  const missing = getLoadedVocab().length <= FULL_SIZE
    ? '字庫還沒下載完，連上網路後再點一次。'
    : /^[A-Z]/.test(word) ? '字庫沒有這個字，可能是人名、地名或公司名。' : '字庫沒有這個字。'

  return (
    <div role="dialog" aria-label={`${word} 的意思`}
      className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 mx-auto max-h-[45vh] max-w-xl space-y-3 overflow-y-auto rounded-xl border border-accent bg-surface p-4 shadow-lg md:bottom-4">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 break-words text-xl text-strong">{word}</p>
        <div className="flex shrink-0 gap-2">
          <SpeechButton text={word} />
          <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-line bg-surface2 px-4 text-strong">關閉</button>
        </div>
      </div>
      {!ready && !extra && <p role="status" className="text-muted">查詢中…</p>}
      {extra && <p className="text-strong">{extra}</p>}
      {ready && !extra && found.length === 0 && <p>{missing}</p>}
      {found.map((v) => {
        const s = progress.srs[v.id]
        const queued = !!s && s.seen > 0 && s.due <= Date.now()
        return (
          <div key={v.id} className="flex items-start justify-between gap-3 border-t border-line pt-3">
            <div className="min-w-0">
              {v.word.toLowerCase() !== word.toLowerCase() && <p className="text-strong">原形是 {v.word}</p>}
              <p className="text-sm text-muted">{v.phonetic}</p>
              <p className="leading-7 text-strong">{v.meaning_zh}</p>
            </div>
            <button type="button" disabled={queued}
              onClick={() => update((p) => ({ ...p, srs: { ...p.srs, [v.id]: queueNow(p.srs[v.id] ?? newSrs()) } }))}
              className="min-h-11 shrink-0 rounded-xl bg-accent-soft px-4 text-strong disabled:opacity-60">
              {queued ? '已在複習' : '加入複習'}
            </button>
          </div>
        )
      })}
    </div>
  )
}
