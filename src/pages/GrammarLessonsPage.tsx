import { clearKept, useKept } from '../lib/keep'
import { Link } from 'react-router-dom'
import { GRAMMAR_LESSONS, type GrammarLesson } from '../data/grammar_lessons'
import { addXp, checkBadges, touchStreak } from '../lib/gamify'
import { useProgress } from '../store/ProgressContext'
import SpeechButton from '../components/SpeechButton'

const LETTERS = ['A', 'B', 'C', 'D']

interface DailyProps { slot?: string; nextLabel: string; onDone: () => void }

/** 每日任務用:自動接續下一個還沒完成的單元 */
export function DailyLesson({ daily }: { daily: DailyProps }) {
  const { progress } = useProgress()
  // 進來時就決定單元,過關後或離開再回來都不會跳到下一單元
  const [lessonId] = useKept(
    `${daily.slot ?? 'daily:lesson'}:pick`, 'lessonId',
    () => (GRAMMAR_LESSONS.find((l) => !(progress.grammarLessonsDone ?? []).includes(l.id)) ?? GRAMMAR_LESSONS[0]).id,
  )
  const lesson = GRAMMAR_LESSONS.find((l) => l.id === lessonId) ?? GRAMMAR_LESSONS[0]
  return <LessonView lesson={lesson} daily={daily} />
}

function LessonView({ lesson, onBack, daily }: { lesson: GrammarLesson; onBack?: () => void; daily?: DailyProps }) {
  const { progress, update } = useProgress()
  const slot = `${daily ? daily.slot ?? 'daily:lesson' : 'lesson'}:${lesson.id}`
  const [answers, setAnswers] = useKept<(number | null)[]>(slot, 'answers', () => lesson.quiz.map(() => null))
  const [savedDone, setSavedDone] = useKept(slot, 'savedDone', false)

  const doneSet = new Set(progress.grammarLessonsDone ?? [])
  const alreadyDone = doneSet.has(lesson.id)
  const allAnswered = answers.every((a) => a !== null)
  const correctCount = answers.filter((a, i) => a === lesson.quiz[i].answerIndex).length
  const passed = allAnswered && correctCount >= 2

  const pick = (qi: number, oi: number) => {
    if (answers[qi] !== null) return
    const next = answers.map((a, i) => (i === qi ? oi : a))
    setAnswers(next)
    const finished = next.every((a) => a !== null)
    const score = next.filter((a, i) => a === lesson.quiz[i].answerIndex).length
    if (finished && score >= 2 && !savedDone) {
      setSavedDone(true)
      update((p) => {
        const prev = p.grammarLessonsDone ?? []
        const list = prev.includes(lesson.id) ? prev : [...prev, lesson.id]
        const { progress: withXp } = addXp(touchStreak(p), prev.includes(lesson.id) ? 10 : 30)
        return checkBadges({ ...withXp, grammarLessonsDone: list })
      })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {onBack && (
          <button type="button" onClick={onBack} className="min-h-11 rounded-xl border border-line bg-surface px-4 text-sm text-strong">
            ← 回單元列表
          </button>
        )}
        {(alreadyDone || savedDone) && (
          <span className="rounded-lg bg-good-soft px-3 py-1 text-sm text-strong">✓ 已完成本單元</span>
        )}
      </div>

      <section className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <p className="text-sm text-muted">單元 {lesson.order} / {GRAMMAR_LESSONS.length}</p>
        <h1 className="text-2xl text-strong">{lesson.title}</h1>
        <p className="text-base leading-7 text-fg">{lesson.summary}</p>

        <div className="space-y-2 rounded-xl bg-bg p-4">
          <h2 className="text-base font-medium text-strong">核心公式</h2>
          <ul className="list-disc space-y-1 pl-5 text-base text-fg">
            {lesson.formulas.map((f) => <li key={f}>{f}</li>)}
          </ul>
        </div>

        <div className="rounded-xl bg-warn-soft p-4">
          <p className="text-sm font-medium text-warn">多益高頻陷阱</p>
          <p className="mt-1 text-base text-fg">{lesson.trap_zh}</p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-medium text-strong">例句</h2>
          {lesson.examples.map((ex) => (
            <div key={ex.en} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-bg p-3">
              <div>
                <p className="font-mono text-base text-strong">{ex.en}</p>
                <p className="mt-1 text-sm text-fg">{ex.zh}</p>
              </div>
              <SpeechButton text={ex.en} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <h2 className="text-xl text-strong">即時檢核（答對 2/3 題過關）</h2>
        {lesson.quiz.map((q, qi) => {
          const chosen = answers[qi]
          return (
            <div key={q.sentence} className="space-y-3 rounded-xl border border-line bg-bg p-4">
              <p className="font-mono text-base text-strong">
                {qi + 1}. {q.sentence.replace('____', '＿＿＿＿')}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, oi) => {
                  const isRight = oi === q.answerIndex
                  const cls =
                    chosen === null
                      ? 'border-line bg-surface hover:bg-surface2'
                      : isRight
                        ? 'border-good bg-good-soft'
                        : chosen === oi
                          ? 'border-warn bg-warn-soft'
                          : 'border-line bg-surface opacity-60'
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={chosen !== null}
                      onClick={() => pick(qi, oi)}
                      className={`min-h-11 rounded-xl border px-3 py-2 text-left text-base text-strong ${cls}`}
                    >
                      <span className="mr-2 font-mono text-muted">({LETTERS[oi]})</span>
                      <span className="font-mono">{opt}</span>
                    </button>
                  )
                })}
              </div>
              {chosen !== null && (
                <p className={`text-sm leading-6 ${chosen === q.answerIndex ? 'text-strong' : 'text-warn'}`}>
                  {q.explanation_zh}
                </p>
              )}
            </div>
          )
        })}

        {allAnswered && (
          <div className={`rounded-xl p-4 ${passed ? 'bg-good-soft text-strong' : 'bg-warn-soft text-warn'}`}>
            {passed ? (
              <p className="text-base">過關！答對 {correctCount} / {lesson.quiz.length} 題，可以進下一單元或直接去刷 Part 5。</p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-base">答對 {correctCount} / {lesson.quiz.length} 題，還差一點，再看一次公式重測吧。</p>
                <button
                  type="button"
                  onClick={() => setAnswers(lesson.quiz.map(() => null))}
                  className="min-h-11 rounded-xl bg-surface px-4 text-sm text-strong"
                >
                  再測一次
                </button>
              </div>
            )}
          </div>
        )}
        {allAnswered && daily && (
          <button
            type="button"
            onClick={daily.onDone}
            className={`min-h-11 w-full rounded-xl px-4 ${passed ? 'bg-accent text-bg' : 'border border-line bg-surface text-strong'}`}
          >
            {passed ? daily.nextLabel : '這單元明天再看一次,先往下'}
          </button>
        )}
      </section>
    </div>
  )
}

export default function GrammarLessonsPage() {
  const { progress } = useProgress()
  const [activeId, setActiveId] = useKept<string | null>('lesson', 'activeId', null)
  const doneSet = new Set(progress.grammarLessonsDone ?? [])
  const active = GRAMMAR_LESSONS.find((l) => l.id === activeId)

  if (active) {
    return <LessonView lesson={active} onBack={() => { clearKept('lesson:'); setActiveId(null) }} />
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl text-strong">基礎文法系統課（12 單元）</h1>
          <Link to="/part5" className="text-sm text-muted underline">去刷 Part 5 文法題</Link>
        </div>
        <p className="text-base text-fg">
          已完成 {doneSet.size} / {GRAMMAR_LESSONS.length} 單元。先搞懂句型與詞性規則，再做 Part 5 才不會靠語感亂猜。
        </p>
      </header>

      <div className="grid gap-3 md:grid-cols-2">
        {GRAMMAR_LESSONS.map((l) => {
          const done = doneSet.has(l.id)
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => setActiveId(l.id)}
              className="min-h-11 space-y-2 rounded-xl border border-line bg-surface p-4 text-left hover:bg-surface2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm text-muted">Unit {String(l.order).padStart(2, '0')}</span>
                {done ? (
                  <span className="rounded-lg bg-good-soft px-2 py-0.5 text-xs text-strong">✓ 已完成</span>
                ) : (
                  <span className="rounded-lg bg-surface2 px-2 py-0.5 text-xs text-muted">未學習</span>
                )}
              </div>
              <h2 className="text-lg text-strong">{l.title}</h2>
              <p className="line-clamp-2 text-sm text-fg">{l.summary}</p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
