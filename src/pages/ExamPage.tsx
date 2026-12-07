import { useState } from 'react'
import { Link } from 'react-router-dom'
import { allPart5, allVocab } from '../lib/data'
import { buildExam, type ExamItem } from '../lib/exam'
import { EXAM_PASS_ACC, applyExam, daysUntilExam, scoreCap } from '../lib/score'
import { todayStr } from '../lib/storage'
import { useProgress } from '../store/ProgressContext'

const LETTERS = ['A', 'B', 'C', 'D']

/** 段考:文法 20 題 + 單字 20 題。作答中不顯示對錯、不能看解析;結束後才公布,過關才重新估計分數上限 */
export default function ExamPage() {
  const { progress, update } = useProgress()
  const [items, setItems] = useState<ExamItem[] | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const wait = daysUntilExam(progress, todayStr())

  const start = () => {
    setItems(buildExam(allPart5, allVocab))
    setAnswers([])
    setDone(false)
  }

  const pick = (i: number) => {
    if (!items) return
    const next = [...answers, i]
    setAnswers(next)
    if (next.length < items.length) return
    const correct = next.filter((a, k) => a === items[k].answerIndex).length
    update((p) => applyExam(p, correct, items.length, todayStr()))
    setDone(true)
  }

  if (!items) {
    return (
      <section className="space-y-5 rounded-xl border border-line bg-surface p-6 md:p-8">
        <h1 className="text-2xl text-strong">段考</h1>
        <p className="text-base leading-7">
          文法 20 題 + 單字 20 題,共 40 題。作答中不會告訴你對錯,也沒有提示,跟真的考試一樣。
          答對 {Math.round(EXAM_PASS_ACC * 100)}% 以上算通過,通過才會重新評估你的預估分數上限(目前上限 {scoreCap(progress)} 分)。
        </p>
        <p className="text-base text-muted">
          沒通過也沒關係,不會扣分,隔 2 天可以再考;通過後隔 7 天可以再考。
        </p>
        {wait > 0 ? (
          <p className="rounded-xl bg-surface2 p-4 text-base">還要等 {wait} 天才能考下一次,先去練習吧。</p>
        ) : (
          <button onClick={start} className="min-h-11 rounded-xl bg-accent px-6 text-bg">開始段考</button>
        )}
        <Link to="/" className="block text-base text-muted underline">回總覽</Link>
      </section>
    )
  }

  if (done) {
    const right = answers.map((a, k) => a === items[k].answerIndex)
    const correct = right.filter(Boolean).length
    const part = (kind: ExamItem['kind']) => {
      const idx = items.map((it, k) => (it.kind === kind ? k : -1)).filter((k) => k >= 0)
      return `${idx.filter((k) => right[k]).length} / ${idx.length}`
    }
    const exam = progress.exam
    const wrong = items.map((it, k) => ({ it, k })).filter(({ k }) => !right[k])
    return (
      <section className="space-y-5">
        <div className={`rounded-xl border p-6 ${exam?.passed ? 'border-good bg-good-soft' : 'border-line bg-surface'}`}>
          <h1 className="text-2xl text-strong">{exam?.passed ? '段考通過了!' : '這次還差一點'}</h1>
          <p className="mt-2 text-base leading-7">
            答對 {correct} / {items.length}({Math.round((correct / items.length) * 100)}%)。文法 {part('grammar')}、單字 {part('vocab')}。
          </p>
          <p className="mt-2 text-base leading-7">
            {exam?.passed
              ? `段考換算約 ${exam.score} 分,預估分數上限調整為 ${exam.cap} 分。`
              : `要答對 ${Math.round(EXAM_PASS_ACC * 100)}% 才算通過,預估分數上限先維持 ${scoreCap(progress)} 分。看一下錯的題目,多練幾天再來。`}
          </p>
        </div>
        {wrong.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg text-strong">答錯的題目</h2>
            {wrong.map(({ it, k }) => (
              <div key={k} className="space-y-2 rounded-xl border border-line bg-surface p-4">
                <p className="font-mono text-strong">{it.prompt}</p>
                <p className="text-base">
                  正確答案:({LETTERS[it.answerIndex]}) {it.options[it.answerIndex]}
                  {answers[k] !== undefined && `　你選的:(${LETTERS[answers[k]]})`}
                </p>
                <p className="text-sm leading-6 text-muted">{it.note}</p>
              </div>
            ))}
          </div>
        )}
        <Link to="/" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-6 text-bg">回總覽</Link>
      </section>
    )
  }

  const idx = answers.length
  const q = items[idx]
  return (
    <section className="space-y-5 rounded-xl border border-line bg-surface p-6 md:p-8">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>{q.kind === 'grammar' ? '文法' : '單字'}・第 {idx + 1} / {items.length} 題</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface2">
        <div className="h-full bg-accent" style={{ width: `${Math.round((idx / items.length) * 100)}%` }} />
      </div>
      <p className="font-mono text-xl leading-9 text-strong">
        {q.kind === 'grammar' ? q.prompt.replace('____', '＿＿＿＿') : q.prompt}
      </p>
      {q.kind === 'vocab' && <p className="text-sm text-muted">選出最正確的中文意思</p>}
      <div className="grid gap-3">
        {q.options.map((o, i) => (
          <button
            key={i}
            onClick={() => pick(i)}
            className="min-h-11 rounded-xl border border-line bg-bg px-4 py-2 text-left text-strong hover:bg-surface2"
          >
            <span className="mr-2 font-mono text-muted">({LETTERS[i]})</span>
            {o}
          </button>
        ))}
      </div>
    </section>
  )
}
