import { useState } from 'react'
import { Link } from 'react-router-dom'
import { allReading } from '../lib/data'
import { useProgress } from '../store/ProgressContext'
import { DAILY_LABEL, DAILY_STEPS, loadDailyStep, pickDailyReading, saveDailyStep } from '../lib/daily'
import VocabPage, { DAILY_VOCAB_SIZE } from './VocabPage'
import ReadingPage from './ReadingPage'
import ListeningPage from './ListeningPage'
import Part5Page from './Part5Page'

/** 每日任務:單字 → 閱讀 → 文法,一項做完按「繼續」就接著下一項(口說不含在內) */
export default function DailyPage() {
  const { progress } = useProgress()
  const [step, setStep] = useState(() => loadDailyStep())
  // 閱讀題目在進入本頁時就決定,做完一關後不會中途換題
  const [reading] = useState(() => pickDailyReading(allReading, progress.readingDone))
  const steps = DAILY_STEPS.filter((s) => s !== 'reading' || reading)

  const go = (n: number) => {
    saveDailyStep(n)
    setStep(n)
  }

  if (step >= steps.length) {
    return (
      <section className="space-y-5 rounded-xl border border-line bg-good-soft p-6 md:p-8">
        <h1 className="text-2xl text-strong">今天的任務全部完成</h1>
        <p className="text-base leading-7">
          單字、閱讀、文法都做完了,辛苦啦。想再多練可以回總覽挑,不想練就好好休息。
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-5 text-bg">回總覽</Link>
          <Link to="/shadow" className="inline-flex min-h-11 items-center rounded-xl bg-surface2 px-5 text-strong">
            睡前跟讀(口說)
          </Link>
          <button onClick={() => go(0)} className="min-h-11 rounded-xl border border-line px-5 text-fg">
            再做一輪
          </button>
        </div>
      </section>
    )
  }

  const current = steps[step]
  const nextName = steps[step + 1] ? DAILY_LABEL[steps[step + 1]] : null
  const nextLabel = nextName ? `繼續:${nextName}` : '完成今日任務'
  const onDone = () => go(step + 1)

  return (
    <div className="space-y-5">
      <header className="rounded-xl border border-line bg-surface p-4">
        <p className="text-sm text-muted">今日任務 · 第 {step + 1} / {steps.length} 項</p>
        <ol className="mt-2 flex flex-wrap gap-2">
          {steps.map((s, i) => (
            <li
              key={s}
              className={`rounded-lg px-3 py-1 text-sm ${
                i < step ? 'bg-good-soft text-strong' : i === step ? 'bg-accent-soft text-strong' : 'bg-surface2 text-muted'
              }`}
            >
              {i < step ? '✓ ' : ''}{DAILY_LABEL[s]}
              {s === 'vocab' ? `(${DAILY_VOCAB_SIZE} 張)` : ''}
            </li>
          ))}
        </ol>
      </header>

      {current === 'vocab' && <VocabPage key="vocab" daily={{ nextLabel, onDone }} />}
      {current === 'listening' && <ListeningPage key="listening" daily={{ nextLabel, onDone }} />}
      {current === 'reading' && reading && (
        <ReadingPage key="reading" daily={{ readingId: reading.id, nextLabel, onDone }} />
      )}
      {current === 'grammar' && <Part5Page key="grammar" daily={{ nextLabel, onDone }} />}
    </div>
  )
}
