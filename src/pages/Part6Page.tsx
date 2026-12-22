import { clearKept, useKept } from '../lib/keep'
import { Link } from 'react-router-dom'
import { allPart6 } from '../lib/data'
import { answerXp, checkBadges, comboMessage, recordAnswer, wrongMessage } from '../lib/gamify'
import ReportButton from '../components/ReportButton'
import WhyWrong from '../components/WhyWrong'
import WordLookup, { Words } from '../components/WordLookup'
import { useProgress } from '../store/ProgressContext'
import type { Part6Passage } from '../types'

const LETTERS = ['A', 'B', 'C', 'D']
const KIND_LABEL = {
  grammar: '文法題',
  vocab: '詞彙題',
  sentence_insertion: '句子插入題',
} as const

function PassageSession({ passage: fresh, onBack }: { passage: Part6Passage; onBack: () => void }) {
  const { update } = useProgress()
  const slot = `part6:${fresh.id}`
  // 選項順序每次開 App 都會重洗,所以連題目一起留著,答案才對得上
  const [passage] = useKept(slot, 'passage', fresh)
  const [answers, setAnswers] = useKept<(number | null)[]>(slot, 'answers', [null, null, null, null])
  const [showZh, setShowZh] = useKept(slot, 'showZh', false)
  const [combo, setCombo] = useKept(slot, 'combo', 0)

  const allDone = answers.every((a) => a !== null)
  const correctCount = answers.filter((a, i) => a === passage.questions[i].answer_index).length

  const choose = (qi: number, oi: number) => {
    if (answers[qi] !== null) return
    const q = passage.questions[qi]
    const ok = oi === q.answer_index
    const nextCombo = ok ? combo + 1 : 0
    const nextAnswers = answers.map((a, i) => (i === qi ? oi : a))
    setAnswers(nextAnswers)
    setCombo(nextCombo)

    const finished = nextAnswers.every((a) => a !== null)
    const best = nextAnswers.filter((a, i) => a === passage.questions[i].answer_index).length

    update((p) => {
      const r = recordAnswer(p, {
        correct: ok,
        domains: passage.domains,
        combo: nextCombo,
        itemId: `${passage.id}_${q.q_id}`,
        typeKey: `part6_${q.kind}`,
      })
      const prevDone = p.part6Done ?? {}
      const prevBest = prevDone[passage.id]?.best ?? 0
      const part6Done = finished
        ? { ...prevDone, [passage.id]: { best: Math.max(prevBest, best), total: passage.questions.length } }
        : prevDone
      return checkBadges({ ...r, part6Done })
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="min-h-11 rounded-xl border border-line bg-surface px-4 text-sm text-strong">
          ← 回 Part 6 列表
        </button>
        <span className="text-sm text-muted">{passage.doc_type} · 難度 {passage.difficulty}/5</span>
      </div>

      <article className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl text-strong">{passage.title}</h1>
          <button
            type="button"
            onClick={() => setShowZh((s) => !s)}
            className="min-h-11 rounded-xl border border-line bg-surface2 px-3 text-sm text-strong"
          >
            {showZh ? '隱藏中文翻譯' : '顯示中文翻譯'}
          </button>
        </div>

        <WordLookup>
          <p className="whitespace-pre-line font-mono text-base leading-8 text-strong"><Words text={passage.content_en} /></p>
        </WordLookup>

        {showZh && (
          <p className="whitespace-pre-line rounded-xl bg-bg p-4 text-sm leading-7 text-fg">
            {passage.content_zh}
          </p>
        )}
      </article>

      <section className="space-y-4">
        {passage.questions.map((q, qi) => {
          const picked = answers[qi]
          const isRight = picked === q.answer_index
          return (
            <div key={q.q_id} className="space-y-3 rounded-xl border border-line bg-surface p-5">
              <div className="flex items-center justify-between text-sm text-muted">
                <span className="font-mono text-strong">空格 [{q.blank_num}]</span>
                <span>{KIND_LABEL[q.kind]}</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, oi) => {
                  const rightOpt = oi === q.answer_index
                  const cls =
                    picked === null
                      ? 'border-line bg-bg hover:bg-surface2'
                      : rightOpt
                        ? 'border-good bg-good-soft'
                        : picked === oi
                          ? 'border-warn bg-warn-soft'
                          : 'border-line bg-bg opacity-60'
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={picked !== null}
                      onClick={() => choose(qi, oi)}
                      className={`min-h-11 rounded-xl border px-3 py-2 text-left text-base text-strong ${cls}`}
                    >
                      <span className="mr-2 font-mono text-muted">({LETTERS[oi]})</span>
                      <span className="font-mono">{opt}</span>
                    </button>
                  )
                })}
              </div>
              {picked !== null && (
                <div className="space-y-1 border-t border-line pt-3">
                  <p className={`text-sm font-medium ${isRight ? 'text-strong' : 'text-warn'}`}>
                    {isRight ? `${comboMessage(combo)}（+${answerXp({ correct: true, combo })} XP）` : wrongMessage()}
                  </p>
                  <p className="text-sm leading-6 text-fg">{q.explanation_zh}</p>
                  {!isRight && <WhyWrong id={`${passage.id}_${q.q_id}`} />}
                  <ReportButton id={`${passage.id}_${q.q_id}`} title={`${passage.title}：空格 [${q.blank_num}]`} />
                </div>
              )}
            </div>
          )
        })}
      </section>

      {allDone && (
        <section className="space-y-4 rounded-xl border border-good bg-good-soft p-6">
          <h2 className="text-xl text-strong">本篇完成！答對 {correctCount} / {passage.questions.length} 題</h2>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => { setAnswers([null, null, null, null]); setCombo(0) }}
              className="min-h-11 rounded-xl bg-surface px-5 text-strong"
            >
              重新練習本篇
            </button>
            <button type="button" onClick={onBack} className="min-h-11 rounded-xl bg-accent px-5 text-bg">
              回 Part 6 列表
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

export default function Part6Page() {
  const { progress } = useProgress()
  const [activeId, setActiveId] = useKept<string | null>('part6', 'activeId', null)
  const doneMap = progress.part6Done ?? {}
  const active = allPart6.find((p) => p.id === activeId)

  if (active) return <PassageSession passage={active} onBack={() => { clearKept('part6:'); setActiveId(null) }} />

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl text-strong">段落填空（多益 Part 6）</h1>
          <Link to="/" className="text-sm text-muted underline">回總覽</Link>
        </div>
        <p className="text-base text-fg">
          每篇 4 個空格，包含文法、詞彙與「上下文句子插入題」，訓練整段閱讀的邏輯連貫度。
        </p>
      </header>

      <div className="grid gap-3 md:grid-cols-2">
        {allPart6.map((p) => {
          const done = doneMap[p.id]
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveId(p.id)}
              className="min-h-11 space-y-2 rounded-xl border border-line bg-surface p-4 text-left hover:bg-surface2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg bg-surface2 px-2 py-0.5 text-xs text-muted">{p.doc_type}</span>
                {done ? (
                  <span className="rounded-lg bg-good-soft px-2 py-0.5 text-xs text-strong">
                    最佳 {done.best}/{done.total}
                  </span>
                ) : (
                  <span className="text-xs text-muted">未挑戰</span>
                )}
              </div>
              <h2 className="text-lg text-strong">{p.title}</h2>
              <p className="text-sm text-muted">難度 {p.difficulty} / 5 · 4 題</p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
