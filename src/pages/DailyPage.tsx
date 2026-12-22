import { useState } from 'react'
import { Link } from 'react-router-dom'
import { allReading } from '../lib/data'
import { useProgress } from '../store/ProgressContext'
import { clearKept, useKept } from '../lib/keep'
import { todayStr } from '../lib/storage'
import { DAILY_LABEL, dailyPlan, isBeginner, loadDaily, pickDailyReading, saveDaily } from '../lib/daily'
import { getLab, newWordFactor } from '../lib/lab'
import VocabPage, { DAILY_VOCAB_SIZE } from './VocabPage'
import ReadingPage from './ReadingPage'
import ListeningPage from './ListeningPage'
import Part5Page from './Part5Page'
import PhonicsPage from './PhonicsPage'
import { DailyLesson } from './GrammarLessonsPage'

/** 每日任務:依程度安排(見 dailyPlan),一項做完按「繼續」就接著下一項(口說不含在內) */
export default function DailyPage() {
  const { progress, update } = useProgress()
  const [{ step, plan }, setDaily] = useState(() => loadDaily() ?? { step: 0, plan: dailyPlan(progress) })
  const [day] = useState(() => todayStr())
  const slotOf = (s: string) => `daily:${day}:${s}`
  // 閱讀題目當天第一次進來就決定,做完一關或離開再回來都不會中途換題
  const [readingId, setReadingId] = useKept(`daily-reading:${day}`, 'id', () => pickDailyReading(allReading, progress.readingDone)?.id ?? null)
  const reading = allReading.find((r) => r.id === readingId)
  const steps = plan.filter((s) => s !== 'reading' || reading)

  const go = (n: number) => {
    saveDaily(n, plan)
    setDaily({ step: n, plan })
  }

  /** 再做一輪:清掉剛才的作答,重新出題 */
  const again = () => {
    clearKept('daily:')
    const plan = dailyPlan(progress)
    setReadingId(pickDailyReading(allReading, progress.readingDone)?.id ?? null)
    saveDaily(0, plan)
    setDaily({ step: 0, plan })
  }

  if (step >= steps.length) {
    return (
      <section className="space-y-5 rounded-xl border border-line bg-good-soft p-6 md:p-8">
        <h1 className="text-2xl text-strong">今天的任務全部完成</h1>
        <p className="text-base leading-7">
          {steps.map((s) => DAILY_LABEL[s]).join('、')}都做完了,辛苦啦。想再多練可以回總覽挑,不想練就好好休息。
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-5 text-bg">回總覽</Link>
          <Link to="/shadow" className="inline-flex min-h-11 items-center rounded-xl bg-surface2 px-5 text-strong">
            睡前跟讀(口說)
          </Link>
          {Object.keys(progress.wrongItems).length > 0 && (
            <Link to="/mistakes" className="inline-flex min-h-11 items-center rounded-xl bg-surface2 px-5 text-strong">重做錯題</Link>
          )}
          <button onClick={again} className="min-h-11 rounded-xl border border-line px-5 text-fg">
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
  const skipBasics = () => {
    const p = { ...progress, skipBasics: true }
    update((x) => ({ ...x, skipBasics: true }))
    setDaily({ step: 0, plan: dailyPlan(p) })
  }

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
              {s === 'vocab' ? `(約 ${Math.round(DAILY_VOCAB_SIZE * newWordFactor(getLab(progress)))} 張)` : ''}
            </li>
          ))}
        </ol>
        {step === 0 && isBeginner(progress) && (
          <button onClick={skipBasics} className="mt-2 min-h-11 text-sm text-muted underline">
            我已經有基礎,直接練多益題
          </button>
        )}
      </header>

      {current === 'phonics' && <PhonicsPage key="phonics" daily={{ slot: slotOf('phonics'), nextLabel, onDone }} />}
      {current === 'lesson' && <DailyLesson key="lesson" daily={{ slot: slotOf('lesson'), nextLabel, onDone }} />}
      {current === 'vocab' && <VocabPage key="vocab" daily={{ slot: slotOf('vocab'), nextLabel, onDone }} />}
      {current === 'listening' && <ListeningPage key="listening" daily={{ slot: slotOf('listening'), nextLabel, onDone }} />}
      {current === 'reading' && reading && (
        <ReadingPage key="reading" daily={{ slot: slotOf('reading'), readingId: reading.id, nextLabel, onDone }} />
      )}
      {current === 'grammar' && <Part5Page key="grammar" daily={{ slot: slotOf('grammar'), nextLabel, onDone }} />}
    </div>
  )
}
