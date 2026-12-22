import { useEffect, useRef, useState } from 'react'
import WordLookup, { Words } from './WordLookup'
import { cuesOf, pauseOthers } from '../lib/audio'
import { checkDictation, stripLetter } from '../lib/dictation'
import { useKept } from '../lib/keep'
import type { ListeningLine } from '../types'

const btn = 'min-h-11 rounded-xl border px-4 text-strong'
const SPEEDS = [1, 0.75, 0.6] as const

/** 逐句精聽:單句重播、聽寫、看原文。換題時外面要給不同的 key */
export default function SentenceListen({ audio, script }: { audio: string; script: ListeningLine[] }) {
  const cues = cuesOf(audio)
  const ref = useRef<HTMLAudioElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const slot = `sentence:${audio}`
  const [speed, setSpeed] = useKept<number>(slot, 'speed', 1)
  const [shown, setShown] = useKept<number[]>(slot, 'shown', [])
  const [writing, setWriting] = useKept<number | null>(slot, 'writing', null)
  const [typed, setTyped] = useKept<Record<number, string>>(slot, 'typed', {})
  const [checked, setChecked] = useKept<number[]>(slot, 'checked', [])
  const [playing, setPlaying] = useState<number | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => () => window.clearInterval(timer.current), [])

  const play = (i: number) => {
    const el = ref.current
    const cue = cues?.[i]
    if (!el || !cue) return
    window.clearInterval(timer.current)
    pauseOthers(el)
    setError(false)
    el.currentTime = cue[0]
    el.playbackRate = speed
    setPlaying(i)
    void el.play().then(() => {
      window.clearInterval(timer.current)
      timer.current = window.setInterval(() => {
        if (el.currentTime >= cue[1] && !el.paused) el.pause()
        if (el.paused) { window.clearInterval(timer.current); setPlaying(null) }
      }, 30)
    }, (e: unknown) => {
      // 連按時前一次會被中斷,不是真的播不出來
      if (e instanceof DOMException && e.name === 'AbortError') return
      setPlaying(null)
      setError(true)
    })
  }
  const allShown = shown.length === script.length

  return (
    <section aria-label="逐句精聽" className="space-y-4 rounded-xl border border-line bg-bg p-4">
      <audio ref={ref} src={`./${audio}`} preload="none" />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">速度</span>
        {SPEEDS.map((s) => (
          <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)}
            className={`min-h-11 rounded-xl border px-3 font-mono text-sm text-strong ${speed === s ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}>{s}x</button>
        ))}
        <button type="button" onClick={() => setShown(allShown ? [] : script.map((_, i) => i))} className={`${btn} ml-auto border-line bg-surface2`}>
          {allShown ? '全部蓋起來' : '全部看原文'}
        </button>
      </div>
      {error && <p role="alert" className="text-warn">音檔播不出來，確認網路後再按一次。</p>}
      <WordLookup hint={shown.length > 0}>
        <ol className="space-y-3">
          {script.map((line, i) => {
            const open = shown.includes(i)
            const result = checked.includes(i) ? checkDictation(line.text, typed[i] ?? '') : null
            return (
              <li key={i} className="space-y-3 rounded-xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-full text-sm text-muted">第 {i + 1} 句</span>
                  <button type="button" disabled={!cues} aria-label={`播放第 ${i + 1} 句`} onClick={() => play(i)} className="min-h-11 rounded-xl bg-accent px-4 text-bg disabled:opacity-50">
                    {playing === i ? '播放中' : '播放'}
                  </button>
                  <button type="button" aria-expanded={writing === i} onClick={() => setWriting(writing === i ? null : i)} className={`${btn} ${writing === i ? 'border-accent bg-accent-soft' : 'border-line bg-surface2'}`}>聽寫</button>
                  <button type="button" aria-expanded={open} onClick={() => setShown((s) => (open ? s.filter((x) => x !== i) : [...s, i]))} className={`${btn} border-line bg-surface2`}>
                    {open ? '蓋起來' : '看原文'}
                  </button>
                </div>
                {writing === i && (
                  <div className="space-y-2">
                    <label className="block text-sm text-muted">把聽到的打出來，聽不出來的先跳過（共 {checkDictation(line.text, '').total} 個字）
                      <textarea value={typed[i] ?? ''} rows={2} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false}
                        onChange={(e) => { setTyped((t) => ({ ...t, [i]: e.target.value })); setChecked((c) => c.filter((x) => x !== i)) }}
                        className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2 text-lg text-strong" />
                    </label>
                    <button type="button" disabled={!(typed[i] ?? '').trim()} onClick={() => setChecked((c) => [...c.filter((x) => x !== i), i])} className="min-h-11 rounded-xl bg-accent-soft px-5 text-strong disabled:opacity-50">對答案</button>
                    {result && (
                      <div role="status" className="space-y-1">
                        <p className="text-strong">聽對 {result.right} / {result.total} 個字{result.right === result.total && '，全部聽出來了！'}</p>
                        <p className="text-lg leading-9">
                          {result.words.map((w, k) => (
                            <span key={k} className={`mr-1.5 inline-block rounded-md px-1 text-strong ${w.ok ? 'bg-good-soft' : 'bg-warn-soft underline'}`}>{w.text}</span>
                          ))}
                        </p>
                        {result.right < result.total && <p className="text-sm text-muted">有底線的是沒聽出來或拼錯的字，再播一次對照看看。</p>}
                        {result.extra.length > 0 && <p className="text-sm text-muted">原文沒有的字：{result.extra.join('、')}</p>}
                      </div>
                    )}
                  </div>
                )}
                {open && (
                  <div>
                    <p className="text-lg leading-8 text-strong">{line.text !== stripLetter(line.text) && line.text.slice(0, 3)}<Words text={stripLetter(line.text)} /></p>
                    <p className="text-muted">{line.zh}</p>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </WordLookup>
    </section>
  )
}
