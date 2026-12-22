import type { Part5Question } from '../types'
import { comboMessage, wrongMessage } from '../lib/gamify'
import { LETTERS } from './Part5Pick'
import PaceTimer from './PaceTimer'
import WhyWrong from './WhyWrong'
import ReportButton from './ReportButton'

export interface Answered {
  q: Part5Question
  chosen: number
  correct: boolean
  xp: number
  /** 這題花了幾秒 */
  sec?: number
}

/** 工程師 Debug 視角解析卡:考點標籤 + explanation_zh;答錯附 wrongMessage 與正確答案 */
export function DebugCard({ answered }: { answered: Answered }) {
  const { q, correct, chosen } = answered
  const right = q.options[q.answer_index]
  return (
    <div
      className={`rounded-xl border p-5 space-y-3 ${correct ? 'border-good bg-good-soft' : 'border-warn bg-warn-soft'}`}
      role="status"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-strong font-semibold">{correct ? '答對了' : '再看一下這個考點'}</span>
        <span className="text-sm text-muted">考點</span>
        <span className="rounded-full border border-line bg-surface px-3 py-0.5 font-mono text-sm text-strong">
          {q.tested}
        </span>
      </div>
      {!correct && (
        <div className="space-y-1">
          <p className="text-strong">{wrongMessage()}</p>
          <p className="text-fg">
            正確答案:<span className="font-mono text-strong">({LETTERS[q.answer_index]}) {right}</span>
            {chosen !== q.answer_index && (
              <span className="text-muted">　(你的選擇:<span className="font-mono">({LETTERS[chosen]})</span>)</span>
            )}
          </p>
        </div>
      )}
      <p className="leading-relaxed text-fg">{q.explanation_zh}</p>
    </div>
  )
}

interface QuizProps {
  answered: Answered | null
  question: Part5Question
  index: number
  total: number
  combo: number
  onPick: (i: number) => void
  onNext: () => void
  isLast: boolean
  /** 每題幾秒內要選好;預設 45 */
  limit?: number
}

/** 單題作答畫面:句子(空格以底線方塊呈現)+ 四個選項 + 作答後的解析卡 */
export default function Part5Quiz({ answered, question: q, index, total, combo, onPick, onNext, isLast, limit }: QuizProps) {
  const parts = q.sentence.split('____')
  const picked = answered !== null
  const pct = Math.round((index / total) * 100)

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted">
          <span>第 {index + 1} / {total} 題</span>
          <span>{combo >= 2 ? <span className="rounded-full bg-accent-soft px-3 py-0.5 text-strong">連擊 {combo}</span> : null}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-surface2" aria-hidden="true">
          <div className="h-full bg-accent transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="flex justify-end">
        <PaceTimer resetKey={q.id} active={!picked} limit={limit} />
      </div>

      <div className="rounded-xl border border-line bg-surface p-5 md:p-6">
        <p className="font-mono text-lg leading-loose text-strong">
          {parts.map((part, i) => (
            <span key={i}>
              {part}
              {i < parts.length - 1 && (
                <span
                  className={`mx-1 inline-flex min-w-20 items-center justify-center rounded-md border-b-2 px-2 align-baseline transition-colors duration-300 ${
                    picked ? 'border-good bg-good-soft' : 'border-accent bg-accent-soft'
                  }`}
                >
                  {picked ? q.options[q.answer_index] : ' '}
                </span>
              )}
            </span>
          ))}
        </p>
      </div>

      <div role="group" aria-label="選項" className="flex flex-col gap-3">
        {q.options.map((opt, i) => {
          const isRight = i === q.answer_index
          const isChosen = answered?.chosen === i
          let cls = 'border-line bg-surface hover:bg-surface2'
          if (picked) {
            if (isRight) cls = 'border-good bg-good-soft'
            else if (isChosen) cls = 'border-warn bg-warn-soft'
            else cls = 'border-line bg-surface opacity-60'
          }
          return (
            <button
              key={i}
              type="button"
              disabled={picked}
              onClick={() => onPick(i)}
              className={`flex min-h-12 w-full items-center gap-4 rounded-xl border px-4 py-3 text-left transition-colors duration-200 disabled:cursor-default ${cls}`}
            >
              <span className="w-8 shrink-0 font-mono text-muted">({LETTERS[i]})</span>
              <span className="flex-1 font-mono text-strong">{opt}</span>
              {picked && isRight && <span className="shrink-0 text-sm text-strong">正確答案</span>}
              {picked && isChosen && !isRight && <span className="shrink-0 text-sm text-strong">你的選擇</span>}
            </button>
          )
        })}
      </div>

      {answered && (
        <div className="space-y-4">
          <DebugCard answered={answered} />
          {!answered.correct && <WhyWrong id={q.id} />}
          <ReportButton key={q.id} id={q.id} title={q.sentence} />
          {answered.correct && combo >= 3 && (
            <p className="text-center text-muted">{comboMessage(combo)}</p>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onNext}
              className="min-h-12 rounded-xl bg-accent-soft px-6 font-semibold text-strong hover:bg-surface2"
            >
              {isLast ? '看本回合摘要' : '下一題'} <span className="font-mono text-sm text-muted">(Enter)</span>
            </button>
          </div>
        </div>
      )}

      {!picked && <p className="text-sm text-muted">鍵盤:1-4 或 A-D 選擇</p>}
    </section>
  )
}
