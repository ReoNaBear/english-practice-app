import { useState } from 'react'
import { useKept } from '../lib/keep'
import { Link } from 'react-router-dom'
import { AFFIX_RULES, CONSONANTS, MINIMAL_PAIRS, VOWELS, type PhonicsItem } from '../data/phonics'
import { useProgress } from '../store/ProgressContext'
import { touchStreak } from '../lib/gamify'
import { useSpeech } from '../lib/useSpeech'
import SpeechButton from '../components/SpeechButton'

type Tab = 'vowels' | 'consonants' | 'affixes' | 'quiz'

function PhonicsGroup({ items }: { items: PhonicsItem[] }) {
  return (
    <div className="space-y-4">
      {items.map((item) => (
        <article key={item.symbol} className="space-y-3 rounded-xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-mono text-xl text-strong">{item.symbol}</h2>
            <span className="text-sm text-muted">{item.name}</span>
          </div>
          <p className="text-base leading-7 text-fg">{item.tip_zh}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {item.examples.map((ex) => (
              <div key={ex.word} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-bg px-3 py-2">
                <div>
                  <span className="font-mono text-base text-strong">{ex.word}</span>{' '}
                  <span className="font-mono text-sm text-muted">{ex.phonetic}</span>
                  <p className="text-sm text-fg">{ex.zh}</p>
                </div>
                <SpeechButton text={ex.word} />
              </div>
            ))}
          </div>
        </article>
      ))}
    </div>
  )
}

function EarQuiz({ slot }: { slot: string }) {
  const { speak, supported } = useSpeech()
  const [idx, setIdx] = useKept(slot, 'idx', 0)
  const [targetSide, setTargetSide] = useKept<'a' | 'b'>(slot, 'targetSide', () => (Math.random() < 0.5 ? 'a' : 'b'))
  const [picked, setPicked] = useKept<'a' | 'b' | null>(slot, 'picked', null)
  const [score, setScore] = useKept(slot, 'score', 0)

  const pair = MINIMAL_PAIRS[idx % MINIMAL_PAIRS.length]
  const target = pair[targetSide]

  const next = () => {
    setIdx((i) => i + 1)
    setTargetSide(Math.random() < 0.5 ? 'a' : 'b')
    setPicked(null)
  }

  const choose = (side: 'a' | 'b') => {
    if (picked !== null) return
    setPicked(side)
    if (side === targetSide) setScore((s) => s + 1)
  }

  return (
    <section className="space-y-5 rounded-xl border border-line bg-surface p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl text-strong">聽音辨字小測驗</h2>
        <span className="font-mono text-sm text-muted">累計答對 {score} 題</span>
      </div>
      <p className="text-base text-fg">考點：{pair.focus_zh}。先點「播放題目」，再選出你聽到的單字。</p>

      {!supported ? (
        <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn">此瀏覽器不支援語音播放，請改用 Chrome / Edge / Safari。</p>
      ) : (
        <button
          type="button"
          onClick={() => void speak(target.word)}
          className="min-h-11 rounded-xl bg-accent px-5 text-base text-bg"
        >
          播放題目發音
        </button>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {(['a', 'b'] as const).map((side) => {
          const opt = pair[side]
          const isTarget = side === targetSide
          const style =
            picked === null
              ? 'border-line bg-bg hover:bg-surface2'
              : isTarget
                ? 'border-good bg-good-soft'
                : picked === side
                  ? 'border-warn bg-warn-soft'
                  : 'border-line bg-bg opacity-60'
          return (
            <button
              key={side}
              type="button"
              onClick={() => choose(side)}
              className={`min-h-11 rounded-xl border p-4 text-left ${style}`}
            >
              <div className="font-mono text-lg text-strong">{opt.word}</div>
              {picked !== null && (
                <div className="mt-1 text-sm text-fg">
                  <span className="font-mono text-muted">{opt.phonetic}</span> · {opt.zh}
                </div>
              )}
            </button>
          )
        })}
      </div>

      {picked !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className={picked === targetSide ? 'text-base text-strong' : 'text-base text-warn'}>
            {picked === targetSide ? '聽對了！' : `這題念的是 ${target.word}（${target.zh}）`}
          </p>
          <button type="button" onClick={next} className="min-h-11 rounded-xl bg-accent px-5 text-bg">
            下一組
          </button>
        </div>
      )}
    </section>
  )
}

const DAILY_TABS: Tab[] = ['vowels', 'consonants', 'affixes', 'quiz']

export default function PhonicsPage({ daily }: { daily?: { slot?: string; nextLabel: string; onDone: () => void } } = {}) {
  const { progress, update } = useProgress()
  const slot = daily ? daily.slot ?? 'daily:phonics' : 'phonics'
  const [lessonIdx] = useState(() => Math.min(DAILY_TABS.length - 1, progress.phonicsDone ?? 0))
  const [tab, setTab] = useKept<Tab>(slot, 'tab', daily ? DAILY_TABS[lessonIdx] : 'vowels')
  const finishDaily = () => {
    update((p) => ({ ...touchStreak(p), phonicsDone: Math.max(p.phonicsDone ?? 0, lessonIdx + 1) }))
    daily?.onDone()
  }
  const tabs: { id: Tab; label: string }[] = [
    { id: 'vowels', label: '母音辨析' },
    { id: 'consonants', label: '易混淆子音' },
    { id: 'affixes', label: '字首字尾拼讀' },
    { id: 'quiz', label: '聽音辨字測驗' },
  ]

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl text-strong">發音與音標入門</h1>
          {!daily && <Link to="/" className="text-sm text-muted underline">回總覽</Link>}
        </div>
        {daily && <p className="text-base text-strong">第 {lessonIdx + 1} / {DAILY_TABS.length} 課。每個字按喇叭聽一次，再跟著念兩次。</p>}
        <p className="text-base text-fg">
          完全從零開始沒關係！先把多益最常聽錯的母音、子音與字首字尾拆解摸熟，之後背單字與聽力才不會事倍功半。
        </p>
      </header>

      {!daily && <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-11 rounded-xl px-4 text-sm ${
              tab === t.id ? 'bg-accent text-bg' : 'border border-line bg-surface text-strong hover:bg-surface2'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>}

      {tab === 'vowels' && <PhonicsGroup items={VOWELS} />}
      {tab === 'consonants' && <PhonicsGroup items={CONSONANTS} />}
      {tab === 'affixes' && (
        <div className="space-y-4">
          {AFFIX_RULES.map((r) => (
            <article key={r.affix} className="space-y-3 rounded-xl border border-line bg-surface p-5">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-accent-soft px-2 py-1 text-xs text-strong">{r.kind}</span>
                <h2 className="font-mono text-xl text-strong">{r.affix}</h2>
              </div>
              <p className="text-base text-fg">核心意思：{r.meaning_zh}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {r.examples.map((ex) => (
                  <div key={ex.word} className="flex items-center justify-between rounded-xl border border-line bg-bg px-3 py-2">
                    <div>
                      <span className="font-mono text-base text-strong">{ex.word}</span>
                      <p className="text-sm text-fg">{ex.zh}</p>
                    </div>
                    <SpeechButton text={ex.word} />
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
      {tab === 'quiz' && <EarQuiz slot={slot} />}

      {daily && (
        <button type="button" onClick={finishDaily} className="min-h-11 w-full rounded-xl bg-accent px-4 text-bg">
          {daily.nextLabel}
        </button>
      )}
    </div>
  )
}
