import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getLoadedVocab, loadVocabFor, mistakeBank, mistakePart5 } from '../lib/data'
import { MISTAKE_GROUPS, MISTAKE_LABEL, listMistakes, type Mistake, type MistakeGroup } from '../lib/weakness'
import { WHY_ADVICE, WHY_KEYS, WHY_LABEL } from '../lib/why'
import { useProgress } from '../store/ProgressContext'

function titleOf({ item }: Mistake): string {
  if (item.kind === 'vocab') return `${item.vocab.word}　${item.vocab.meaning_zh}`
  if (item.kind === 'p5') return item.question.sentence
  const q = item.question
  // Part 1/2/6 的題目文字都一樣,換成看得出是哪一題的內容
  if (q.part === 2) return q.script?.[0]?.text ?? q.prompt
  if (q.part === 1) return q.imageAlt ?? q.prompt
  return q.passageTitle ? `${q.passageTitle}：${q.prompt}` : q.prompt
}

export default function MistakesPage() {
  const { progress } = useProgress()
  const [vocab, setVocab] = useState(getLoadedVocab)
  const [ready, setReady] = useState(false)
  const [group, setGroup] = useState<'all' | MistakeGroup>('all')
  const [limit, setLimit] = useState(20)

  useEffect(() => {
    let cancelled = false
    void loadVocabFor(-1, Object.keys(progress.wrongItems)).then((v) => {
      if (cancelled) return
      setVocab(v)
      setReady(true)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const all = useMemo(() => listMistakes(progress, vocab, mistakePart5, mistakeBank()), [progress, vocab])
  const shown = all.filter((m) => group === 'all' || m.group === group)
  const reasons = WHY_KEYS.map((w) => ({ w, n: all.filter((m) => m.why === w).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)
  if (!ready) return <p className="p-6 text-muted">整理錯題中…</p>

  return (
    <section className="space-y-5 rounded-xl border border-line bg-surface p-5 md:p-8">
      <header className="space-y-1">
        <h1 className="text-2xl text-strong">錯題本</h1>
        <p className="text-base">答錯的題目會自動放進來。答對一次就少記一次，減到 0 就會從這裡消失。</p>
      </header>
      {all.length === 0 ? (
        <p className="rounded-xl bg-good-soft p-4 text-strong">目前沒有錯題，繼續保持！</p>
      ) : (
        <>
          {reasons.length > 0 && (
            <div className="space-y-3 rounded-xl bg-accent-soft p-4">
              <h2 className="text-strong">為什麼錯</h2>
              {reasons.map(({ w, n }, i) => (
                <div key={w} className="space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-strong">{WHY_LABEL[w]}：{n} 題</span>
                    <Link to={`/drill?kind=mistakes&key=why-${w}`} className="inline-flex min-h-11 items-center text-accent underline">重做這些</Link>
                  </div>
                  {i === 0 && <p>{WHY_ADVICE[w].text}<Link to={WHY_ADVICE[w].to} className="ml-1 text-accent underline">{WHY_ADVICE[w].label}</Link></p>}
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {(['all', ...MISTAKE_GROUPS] as const).map((g) => {
              const n = g === 'all' ? all.length : all.filter((m) => m.group === g).length
              if (n === 0) return null
              return (
                <button key={g} type="button" aria-pressed={group === g} onClick={() => { setGroup(g); setLimit(20) }}
                  className={`min-h-11 rounded-xl border px-4 text-strong ${group === g ? 'border-accent bg-accent-soft' : 'border-line bg-surface2'}`}>
                  {g === 'all' ? '全部' : MISTAKE_LABEL[g]}（{n}）
                </button>
              )
            })}
          </div>
          {shown.length > 0 && (
            <Link to={`/drill?kind=mistakes&key=${group}`} className="flex min-h-12 items-center justify-center rounded-xl bg-accent px-5 text-bg">
              重做 {Math.min(10, shown.length)} 題
            </Link>
          )}
          <ul className="space-y-2">
            {shown.slice(0, limit).map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-3 rounded-xl bg-bg px-4 py-3">
                <span className="min-w-0 break-words"><span className="block text-sm text-muted">{MISTAKE_LABEL[m.group]}</span><span className="text-strong">{titleOf(m)}</span></span>
                <span className="shrink-0 text-sm text-muted">還差 {m.count} 次</span>
              </li>
            ))}
          </ul>
          {shown.length > limit && <button type="button" onClick={() => setLimit((n) => n + 20)} className="min-h-11 w-full rounded-xl bg-surface2 text-strong">再看 20 題</button>}
        </>
      )}
    </section>
  )
}
