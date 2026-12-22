import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useDropWhenDone, useKept } from '../lib/keep'
import { useProgress } from '../store/ProgressContext'
import { allPart5 } from '../lib/data'
import { answerXp, checkBadges, recordAnswer } from '../lib/gamify'
import type { Part5Question } from '../types'
import { ROUND_SIZE, pickPart5, pushRecent, readRecent } from '../components/Part5Pick'
import Part5Quiz, { type Answered } from '../components/Part5Quiz'
import Part5Summary from '../components/Part5Summary'

type Phase = 'intro' | 'play' | 'done'

const KEYS: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 }

export default function Part5Page({ daily }: { daily?: { slot?: string; nextLabel: string; onDone: () => void } } = {}) {
  const { progress, update } = useProgress()
  const slot = daily ? daily.slot ?? 'daily:grammar' : 'part5'
  const [phase, setPhase] = useKept<Phase>(slot, 'phase', 'intro')
  const [questions, setQuestions] = useKept<Part5Question[]>(slot, 'questions', [])
  const [results, setResults] = useKept<Answered[]>(slot, 'results', [])
  const [index, setIndex] = useKept(slot, 'index', 0)
  const [combo, setCombo] = useKept(slot, 'combo', 0)

  useDropWhenDone(slot, !daily && phase === 'done')

  useEffect(() => {
    if (daily && phase === 'intro' && allPart5.length > 0) start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const answered = results[index] ?? null
  const question = questions[index]

  const start = () => {
    setQuestions(pickPart5(allPart5, progress.level, readRecent(), ROUND_SIZE))
    setResults([])
    setIndex(0)
    setCombo(0)
    setPhase('play')
  }

  const pick = (i: number) => {
    if (!question || answered) return
    const correct = i === question.answer_index
    const nextCombo = correct ? combo + 1 : 0
    const ans: Answered = { q: question, chosen: i, correct, xp: answerXp({ correct, combo: nextCombo }) }
    update((p) => {
      const r = recordAnswer(p, {
        correct, domains: question.domains, combo: nextCombo,
        itemId: question.id, typeKey: question.tested,
      })
      return checkBadges({
        ...r,
        part5Stats: {
          answered: p.part5Stats.answered + 1,
          correct: p.part5Stats.correct + (correct ? 1 : 0),
        },
      })
    })
    pushRecent(question.id)
    setCombo(nextCombo)
    setResults((r) => [...r, ans])
  }

  const next = () => {
    if (!answered) return
    if (index + 1 < questions.length) setIndex(index + 1)
    else setPhase('done')
  }

  // 鍵盤:1-4 / A-D 選擇,Enter 進下一題
  useEffect(() => {
    if (phase !== 'play') return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Enter') {
        if (answered) {
          e.preventDefault()
          next()
        }
        return
      }
      const idx = KEYS[e.key.toLowerCase()]
      if (idx !== undefined && !answered) {
        e.preventDefault()
        pick(idx)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (phase === 'intro') {
    return (
      <section className="space-y-6 py-6">
        <h1 className="text-2xl font-semibold text-strong">文法練習(多益 Part 5)</h1>
        <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
          <p className="text-lg text-strong">10 題一回合,約 5 分鐘</p>
          <p className="leading-relaxed">
            每題都有解析,會告訴你空格要填哪種詞性或時態。
            題目難度會跟著你的等級走。
          </p>
          <p className="text-sm text-muted">作答時可用鍵盤 1-4 或 A-D 選擇,Enter 進下一題。</p>
          <p className="text-sm">
            <Link to="/grammar" className="text-strong underline">
              還不熟詞性或時態規則？先上 12 單元基礎文法系統課 →
            </Link>
          </p>
        </div>
        {allPart5.length === 0 ? (
          <p className="text-muted">目前沒有題庫資料</p>
        ) : (
          <button
            type="button"
            onClick={start}
            className="min-h-12 w-full rounded-xl bg-accent-soft px-6 text-lg font-semibold text-strong hover:bg-surface2 md:w-auto"
          >
            開始速刷
          </button>
        )}
      </section>
    )
  }

  if (phase === 'done') {
    return (
      <Part5Summary
        results={results}
        total={questions.length}
        onAgain={start}
        next={daily ? { label: daily.nextLabel, onClick: daily.onDone } : undefined}
      />
    )
  }

  if (!question) return null
  return (
    <div className="space-y-2">
    {!daily && (
      <div className="flex justify-end">
        <button type="button" onClick={() => setPhase('intro')} className="min-h-11 text-sm text-muted underline">結束本輪</button>
      </div>
    )}
    <Part5Quiz
      answered={answered}
      question={question}
      index={index}
      total={questions.length}
      combo={combo}
      onPick={pick}
      onNext={next}
      isLast={index + 1 >= questions.length}
    />
    </div>
  )
}
