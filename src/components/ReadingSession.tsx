import { useEffect, useRef, useState } from 'react'
import { useKept } from '../lib/keep'
import { useProgress } from '../store/ProgressContext'
import { answerXp, comboMessage, recordAnswer, wrongMessage } from '../lib/gamify'
import type { QuestionType, Reading } from '../types'
import PaceTimer from './PaceTimer'
import WhyWrong from './WhyWrong'
import ReportButton from './ReportButton'
import ReadingPassages from './ReadingPassages'

interface Props {
  reading: Reading
  /** 保留作答狀態的位置 */
  slot: string
  onExit: () => void
  onRetry: () => void
  /** 結束按鈕文字,預設「回地圖」(每日任務會改成「繼續下一項」) */
  exitLabel?: string
}

const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  detail_scan: '細節掃描題',
  sentence_insertion: '插入句子題',
  cross_passage: '雙篇交叉題',
  main_idea: '主旨題',
  inference: '推論題',
  vocab_in_context: '語境詞彙題',
}

/** 只有這三類題型顯示作答策略提示 */
const QUESTION_TYPE_HINT: Partial<Record<QuestionType, string>> = {
  detail_scan: '建議先看題目關鍵字,再回文章定位',
  sentence_insertion: '建議先完整讀完文章結構再作答',
  cross_passage: '建議先完整讀完文章結構再作答',
}

function fmt(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function ReadingSession({ reading: fresh, slot, onExit, onRetry, exitLabel = '回地圖' }: Props) {
  const { update } = useProgress()
  // 選項順序每次開 App 都會重洗,所以連題目一起留著,答案才對得上
  const [reading] = useKept(slot, 'reading', fresh)
  /** 已經讀了幾秒;離開頁面的時間不算 */
  const [spent, setSpent] = useKept(slot, 'spent', 0)
  const [startedAt] = useState(() => Date.now() - spent * 1000)
  const [finished, setFinished] = useKept(slot, 'finished', false)
  const [showZh, setShowZh] = useKept(slot, 'showZh', false)
  const [showHi, setShowHi] = useKept(slot, 'showHi', false)
  const [examMode, setExamMode] = useKept(slot, 'examMode', false)
  const [qIdx, setQIdx] = useKept(slot, 'qIdx', 0)
  const [picked, setPicked] = useKept<number | null>(slot, 'picked', null)
  const [results, setResults] = useKept<boolean[]>(slot, 'results', [])
  const [combo, setCombo] = useKept(slot, 'combo', 0)
  const [xpGained, setXpGained] = useKept(slot, 'xpGained', 0)
  const questionRef = useRef<HTMLElement>(null)

  const total = reading.questions.length
  // 模擬考場模式僅在作答中生效;題目作答後或結算時自動恢復所有輔助
  const examActive = examMode && !finished && picked === null
  const correctCount = results.filter(Boolean).length
  const lastCorrect = picked !== null && picked === reading.questions[qIdx]?.answer_index

  // 計時器:結算後停止
  useEffect(() => {
    if (finished) return
    const id = window.setInterval(() => setSpent(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => window.clearInterval(id)
  }, [finished, startedAt, setSpent])

  const elapsed = spent
  const overtime = elapsed > reading.estimated_seconds
  const q = reading.questions[qIdx]

  function choose(i: number) {
    if (!q || picked !== null || finished) return
    const correct = i === q.answer_index
    const nextCombo = correct ? combo + 1 : 0
    const nextResults = [...results, correct]
    const isLast = nextResults.length === total
    const best = nextResults.filter(Boolean).length

    update((p) => {
      let next = recordAnswer(p, {
        correct,
        domains: reading.domains,
        combo: nextCombo,
        itemId: `${reading.id}:${q.q_id}`,
        typeKey: q.question_type,
      })
      if (isLast) {
        const old = p.readingDone[reading.id]
        next = {
          ...next,
          readingDone: {
            ...next.readingDone,
            [reading.id]: { best: Math.max(old?.best ?? 0, best), total },
          },
        }
      }
      return next
    })

    setPicked(i)
    setResults(nextResults)
    setCombo(nextCombo)
    setXpGained((x) => x + answerXp({ correct, combo: nextCombo }))
  }

  function nextQuestion() {
    setQIdx((i) => i + 1)
    setPicked(null)
    questionRef.current?.scrollIntoView({ block: 'start' })
  }

  function finish() {
    setSpent(Math.floor((Date.now() - startedAt) / 1000))
    setFinished(true)
  }

  const toggleBase = 'min-h-11 rounded-xl border px-4 text-base transition-colors duration-300'
  const toggleOn = 'border-accent bg-accent-soft text-strong'
  const toggleOff = 'border-line bg-surface text-fg hover:bg-surface2'
  const questionHint = q?.question_type ? QUESTION_TYPE_HINT[q.question_type] : undefined

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="font-mono text-sm text-muted">{reading.id}</p>
          <h2 className="text-xl text-strong">{reading.title}</h2>
        </div>
        <div className="flex shrink-0 flex-wrap items-start justify-end gap-2">
          <button
            aria-pressed={examMode}
            onClick={() => setExamMode((v) => !v)}
            className={`${toggleBase} ${examMode ? toggleOn : toggleOff}`}
          >
            模擬考場模式
          </button>
          <button onClick={onExit} className="min-h-11 shrink-0 rounded-xl px-3 text-fg hover:bg-surface2">
            回地圖
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-lg px-3 py-1 font-mono text-sm transition-colors duration-300 ${
            overtime ? 'bg-warn-soft text-strong' : 'bg-surface2 text-fg'
          }`}
        >
          已用 {fmt(elapsed)} / 約 {fmt(reading.estimated_seconds)}
        </span>
        {overtime && <span className="text-sm text-muted">已超過預估時間,慢慢讀沒關係</span>}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          aria-pressed={showZh}
          onClick={() => setShowZh((v) => !v)}
          className={`${toggleBase} ${showZh ? toggleOn : toggleOff}`}
        >
          顯示中文翻譯
        </button>
        {!examActive && (
          <button
            aria-pressed={showHi}
            onClick={() => setShowHi((v) => !v)}
            className={`${toggleBase} ${showHi ? toggleOn : toggleOff}`}
          >
            長難句主幹標示
          </button>
        )}
      </div>
      {examMode && (
        <p className="text-sm leading-6 text-muted">
          {examActive
            ? '模擬考場中:已隱藏標示輔助且文章無法選字,作答後自動恢復。'
            : '作答後已恢復所有輔助。'}
        </p>
      )}

      <ReadingPassages
        passages={reading.passages}
        showZh={showZh}
        showHighlights={showHi && !examActive}
        examMode={examActive}
      />

      {total === 0 && <div className="text-base text-fg">此關尚無題目。</div>}

      {finished && (
        <section className="space-y-4 rounded-xl border border-line bg-surface p-5 md:p-6">
          <h3 className="text-xl text-strong">本關結算</h3>
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-surface2 p-3">
              <dt className="text-sm text-muted">答對</dt>
              <dd className="text-lg text-strong">
                {correctCount} / {total}
              </dd>
            </div>
            <div className="rounded-xl bg-surface2 p-3">
              <dt className="text-sm text-muted">用時</dt>
              <dd className="font-mono text-lg text-strong">{fmt(elapsed)}</dd>
            </div>
            <div className="rounded-xl bg-surface2 p-3">
              <dt className="text-sm text-muted">獲得 XP</dt>
              <dd className="font-mono text-lg text-strong">+{xpGained}</dd>
            </div>
          </dl>
          <p className="text-base leading-7 text-fg">
            {correctCount === total ? '全部答對,好厲害!' : '答錯的題目再看一次解析,下次就會更穩。'}
          </p>
          {total > 0 && (
            <p className="rounded-xl bg-surface2 p-4 text-base leading-7">
              平均每題 {Math.round(elapsed / total)} 秒（含讀文章）。正式考試的閱讀大約要 60 秒一題，
              {elapsed / total <= 60 ? '這個速度來得及寫完。' : '先求看懂，之後再慢慢加快。'}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button onClick={onExit} className="min-h-11 rounded-xl bg-accent-soft px-5 text-strong">
              {exitLabel}
            </button>
            <button onClick={onRetry} className="min-h-11 rounded-xl border border-line bg-surface2 px-5 text-fg">
              再玩一次
            </button>
          </div>
        </section>
      )}

      {!finished && total > 0 && q && (
        <section ref={questionRef} className="space-y-4 rounded-xl border border-line bg-surface p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <p className="text-sm text-muted">
                第 {qIdx + 1} 題 / 共 {total} 題
              </p>
              {q.question_type && (
                <span className="inline-block rounded-md bg-surface2 px-2 py-0.5 text-sm text-muted">
                  {QUESTION_TYPE_LABEL[q.question_type]}
                </span>
              )}
              {questionHint && (
                <p className="rounded-xl bg-accent-soft px-4 py-3 text-base leading-7 text-strong">
                  提示:{questionHint}
                </p>
              )}
            </div>
            <PaceTimer resetKey={qIdx} active={picked === null} />
          </div>
          <p className="text-lg leading-8 text-strong">{q.question_en}</p>

          <div className="space-y-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer_index
              const isPicked = picked === i
              let cls = 'border-line bg-surface2 text-fg hover:bg-surface'
              if (picked !== null) {
                if (isAnswer) cls = 'border-good bg-good-soft text-strong'
                else if (isPicked) cls = 'border-warn bg-warn-soft text-strong'
                else cls = 'border-line bg-surface2 text-fg opacity-80'
              }
              return (
                <button
                  key={i}
                  disabled={picked !== null}
                  onClick={() => choose(i)}
                  className={`min-h-11 w-full rounded-xl border px-4 py-3 text-left text-base leading-7 transition-colors duration-300 disabled:cursor-default ${cls}`}
                >
                  <span className="mr-2 font-mono text-muted">{String.fromCharCode(65 + i)}.</span>
                  {opt}
                </button>
              )
            })}
          </div>

          {picked !== null && (
            <div className="space-y-3">
              <div
                className={`rounded-xl px-4 py-3 text-base leading-7 text-strong ${
                  lastCorrect ? 'bg-good-soft' : 'bg-warn-soft'
                }`}
              >
                {lastCorrect ? comboMessage(combo) : wrongMessage()}
              </div>
              <p className="text-base leading-7 text-fg">{q.explanation_zh}</p>
              {q.paraphrase_mapping && (
                <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
                  <div className="space-y-1 rounded-xl bg-surface2 p-4">
                    <p className="text-sm text-muted">文章原文講法</p>
                    <p className="font-mono text-base leading-7 text-strong">
                      {q.paraphrase_mapping.passage_phrase}
                    </p>
                  </div>
                  <div aria-hidden="true" className="hidden items-center justify-center text-lg text-muted md:flex">
                    ↔
                  </div>
                  <div className="space-y-1 rounded-xl bg-surface2 p-4">
                    <p className="text-sm text-muted">正確選項換句話說</p>
                    <p className="font-mono text-base leading-7 text-strong">
                      {q.paraphrase_mapping.option_phrase}
                    </p>
                  </div>
                </div>
              )}
              {!lastCorrect && <WhyWrong id={`${reading.id}:${q.q_id}`} />}
              <ReportButton key={q.q_id} id={`${reading.id}:${q.q_id}`} title={`${reading.title}：${q.question_en}`} />
              {qIdx + 1 < total ? (
                <button onClick={nextQuestion} className="min-h-11 rounded-xl bg-accent-soft px-5 text-strong">
                  下一題
                </button>
              ) : (
                <button onClick={finish} className="min-h-11 rounded-xl bg-accent-soft px-5 text-strong">
                  看結算
                </button>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
