import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import SpeechButton from '../components/SpeechButton'
import { getLoadedVocab, loadVocabFor } from '../lib/data'
import { markKnown, newSrs, queueNow } from '../lib/srs'
import { searchWords, wordStatus, type WordFilter } from '../lib/wordSearch'
import { useProgress } from '../store/ProgressContext'
import type { SrsState, Vocab } from '../types'

const FILTERS: { id: WordFilter; label: string }[] = [
  { id: 'all', label: '全部' }, { id: 'learning', label: '學習中' }, { id: 'weak', label: '常忘記' }, { id: 'known', label: '記住了' },
]
const STATUS = { new: '還沒學', learning: '學習中', weak: '常忘記', known: '記住了' }
const small = 'min-h-11 rounded-xl border border-line bg-surface2 px-4 text-strong hover:bg-accent-soft disabled:opacity-60'

function dueText(s: SrsState): string {
  const days = Math.ceil((s.due - Date.now()) / 86_400_000)
  return days <= 0 ? '下次練單字就會出現' : `${days} 天後複習`
}

export default function WordsPage() {
  const { progress, update } = useProgress()
  const [pool, setPool] = useState<Vocab[]>(getLoadedVocab)
  const [ready, setReady] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<WordFilter>('all')
  const [limit, setLimit] = useState(30)
  const q = useDeferredValue(query)

  useEffect(() => {
    let cancelled = false
    void loadVocabFor(4, []).then((v) => { if (!cancelled) { setPool(v); setReady(true) } })
    return () => { cancelled = true }
  }, [])

  const found = useMemo(() => searchWords(pool, progress.srs, q, filter), [pool, progress.srs, q, filter])
  const change = (id: string, fn: (s: SrsState) => SrsState) => update((p) => ({ ...p, srs: { ...p.srs, [id]: fn(p.srs[id] ?? newSrs()) } }))

  return (
    <section className="space-y-5 rounded-xl border border-line bg-surface p-5 md:p-8">
      <h1 className="text-2xl text-strong">查單字</h1>
      <label className="block">輸入英文或中文
        <input type="search" value={query} autoCapitalize="none" autoComplete="off" onChange={(e) => { setQuery(e.target.value); setLimit(30) }} placeholder="例如 invoice 或 發票"
          className="mt-1 min-h-12 w-full rounded-xl border border-line bg-bg px-4 text-lg text-strong" />
      </label>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => { setFilter(f.id); setLimit(30) }}
            className={`min-h-11 rounded-xl border px-4 text-strong ${filter === f.id ? 'border-accent bg-accent-soft' : 'border-line bg-surface2'}`}>{f.label}</button>
        ))}
      </div>
      <p role="status" className="text-sm text-muted">
        {!ready ? '字庫載入中…' : !q.trim() && filter === 'all' ? `可以查 ${pool.length.toLocaleString()} 個字` : `找到 ${found.length} 個字`}
      </p>
      <ul className="space-y-3">
        {found.slice(0, limit).map((v) => {
          const s = progress.srs[v.id]
          const status = wordStatus(s)
          const ex = v.contexts?.toeic_business
          return (
            <li key={v.id} className="space-y-3 rounded-xl bg-bg p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-xl text-strong">{v.word} <span className="text-sm text-muted">{v.phonetic}</span></p>
                  <p>{v.meaning_zh}</p>
                </div>
                <SpeechButton text={v.word} />
              </div>
              {ex && <p className="leading-7 text-strong">{ex.en}<span className="block text-muted">{ex.zh}</span></p>}
              <p className="text-sm text-muted">{STATUS[status]}{status !== 'new' && s && `・${dueText(s)}`}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!!s && s.seen > 0 && s.due <= Date.now()} onClick={() => change(v.id, queueNow)} className={small}>加入複習</button>
                {status !== 'known' && <button type="button" onClick={() => change(v.id, markKnown)} className={small}>這個我會了</button>}
              </div>
            </li>
          )
        })}
      </ul>
      {found.length > limit && <button type="button" onClick={() => setLimit((n) => n + 30)} className="min-h-11 w-full rounded-xl bg-surface2 text-strong">再看 30 個</button>}
    </section>
  )
}
