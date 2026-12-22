import { useRef, useState } from 'react'
import { pauseOthers } from '../lib/audio'
import type { MockQuestion } from '../lib/exam'
import ReportButton from './ReportButton'
import WhyWrong from './WhyWrong'
import SentenceListen from './SentenceListen'
import WordLookup, { Words } from './WordLookup'

export const LETTERS = ['A', 'B', 'C', 'D']

/** 題目的音檔、圖片、表格與文章;模考、弱點特訓和錯題檢討共用 */
export function QuestionMedia({ q, once }: { q: MockQuestion; once?: { played: boolean; onPlay: () => void } }) {
  const ref = useRef<HTMLAudioElement | null>(null)
  const [error, setError] = useState(false)
  const locked = once?.played ?? false
  return (
    <>
      {q.audio && (
        <div>
          <audio ref={ref} src={`./${q.audio}`} preload={once ? 'auto' : 'none'} />
          <button
            type="button"
            disabled={locked}
            onClick={() => {
              const el = ref.current
              if (!el || locked) return
              pauseOthers(el)
              el.currentTime = 0
              setError(false)
              // 播放失敗(例如斷線)就不算用掉這一次
              void el.play().then(() => once?.onPlay(), () => setError(true))
            }}
            className="min-h-11 rounded-xl bg-accent px-5 text-bg disabled:opacity-50"
          >
            {locked ? '音檔已播放（考場限 1 次）' : '播放音檔'}
          </button>
          {error && <p role="alert" className="mt-2 text-warn">音檔播不出來，確認網路後再按一次。</p>}
        </div>
      )}
      {q.image && <img src={`./${q.image}`} alt={q.imageAlt ?? 'Part 1 圖片'} className="w-full max-w-lg rounded-xl border border-line bg-bg" />}
      {q.chart && (
        <div className="overflow-x-auto rounded-xl border border-line bg-bg p-3 text-sm">
          <p className="mb-2 font-mono font-semibold text-strong">{q.chart.title}</p>
          <table className="w-full text-left">
            <thead><tr className="border-b border-line text-muted">{q.chart.headers.map((h) => <th key={h} className="px-2 py-1">{h}</th>)}</tr></thead>
            <tbody>
              {q.chart.rows.map((r, ri) => (
                <tr key={ri} className="border-b border-line/40 last:border-0">{r.map((c, ci) => <td key={ci} className="px-2 py-1 font-mono">{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {q.passageEn && (
        <div className="max-h-96 overflow-y-auto rounded-xl border border-line bg-bg p-4">
          {q.passageTitle && <p className="mb-2 text-sm font-medium text-muted">{q.passageTitle}</p>}
          {once
            ? <p className="whitespace-pre-line text-base leading-7 text-strong">{q.passageEn}</p>
            : <WordLookup><p className="whitespace-pre-line text-base leading-7 text-strong"><Words text={q.passageEn} /></p></WordLookup>}
        </div>
      )}
    </>
  )
}

/** Part 1/2/6 的題目文字都一樣,換成看得出是哪一題的內容 */
function reportTitle(q: MockQuestion): string {
  if (q.part === 1) return q.imageAlt ?? q.prompt
  if (q.part === 2) return q.script?.[0]?.text ?? q.prompt
  return q.passageTitle ? `${q.passageTitle}：${q.prompt}` : q.prompt
}

/** 解析、逐句精聽與文章翻譯 */
export function QuestionExplain({ q }: { q: MockQuestion }) {
  return (
    <div className="space-y-3">
      <p className="text-base leading-7">{q.note}</p>
      {q.script && (
        <details>
          <summary className="min-h-8 cursor-pointer text-accent">逐句精聽與原文</summary>
          <div className="mt-2">{q.audio && <SentenceListen key={q.audio} audio={q.audio} script={q.script} />}</div>
        </details>
      )}
      {q.passageZh && (
        <details>
          <summary className="min-h-8 cursor-pointer text-accent">文章翻譯</summary>
          <p className="mt-2 whitespace-pre-line rounded-xl bg-bg p-4 leading-7">{q.passageZh}</p>
        </details>
      )}
      <ReportButton key={q.id} id={q.id} title={reportTitle(q)} audio={!!q.audio} />
    </div>
  )
}

/** 特訓用的單題作答:選了馬上看對錯與解析 */
export function PracticeQuestionCard({ q, picked, onPick, onNext, isLast }: {
  q: MockQuestion; picked: number | null; onPick: (i: number) => void; onNext: () => void; isLast: boolean
}) {
  const [showText, setShowText] = useState(false)
  const hide = !!q.hideOptionTextBeforeAnswer && picked === null && !showText
  return (
    <section className="space-y-5 rounded-xl border border-line bg-surface p-5 md:p-6">
      <QuestionMedia q={q} />
      <p className="text-lg leading-8 text-strong">{q.prompt}</p>
      <div className="grid gap-3">
        {q.options.map((o, i) => {
          const cls = picked === null ? 'border-line bg-bg hover:bg-surface2' : i === q.answerIndex ? 'border-good bg-good-soft' : i === picked ? 'border-warn bg-warn-soft' : 'border-line bg-bg opacity-60'
          return (
            <button key={i} type="button" disabled={picked !== null} onClick={() => onPick(i)} className={`min-h-11 rounded-xl border px-4 py-2 text-left text-strong ${cls}`}>
              <span className="mr-2 font-mono text-muted">({LETTERS[i]})</span>{hide ? '先聽音檔再選' : o}
            </button>
          )
        })}
      </div>
      {hide && <button type="button" onClick={() => setShowText(true)} className="min-h-11 text-accent underline">聽不出來？看文字</button>}
      {picked !== null && (
        <>
          <p className={`rounded-xl px-4 py-3 text-strong ${picked === q.answerIndex ? 'bg-good-soft' : 'bg-warn-soft'}`}>
            {picked === q.answerIndex ? '答對了！' : `正確答案是 (${LETTERS[q.answerIndex]})，看一下解析。`}
          </p>
          {picked !== q.answerIndex && <WhyWrong id={q.id} audio={!!q.audio} />}
          <QuestionExplain q={q} />
          <div className="flex justify-end">
            <button type="button" onClick={onNext} className="min-h-12 rounded-xl bg-accent px-6 text-bg">{isLast ? '看本組摘要' : '下一題'}</button>
          </div>
        </>
      )}
    </section>
  )
}
