import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { allListening, allPart5, allPart6, allReading, allVocab } from '../lib/data'
import { buildExam, buildMockExam, scoreMockExam, type ExamItem, type MockMode, type MockQuestion } from '../lib/exam'
import { EXAM_PASS_ACC, applyExam, daysUntilExam, scoreCap } from '../lib/score'
import { todayStr } from '../lib/storage'
import { useProgress } from '../store/ProgressContext'

const LETTERS = ['A', 'B', 'C', 'D']

function fmtClock(sec: number): string {
  const s = Math.max(0, sec)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

type ExamKind = 'quick' | MockMode

interface MockState {
  questions: MockQuestion[]
  listeningCount: number
  listeningSec: number
  readingSec: number
  answers: number[]
  secLeft: number
  playedIds: Record<string, boolean>
  done: boolean
}

export default function ExamPage() {
  const { progress, update } = useProgress()
  const [kind, setKind] = useState<ExamKind | null>(null)
  const [items, setItems] = useState<ExamItem[] | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const [mock, setMock] = useState<MockState | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const wait = daysUntilExam(progress, todayStr())

  const startQuick = () => {
    setKind('quick')
    setItems(buildExam(allPart5, allVocab))
    setAnswers([])
    setDone(false)
    setMock(null)
  }

  const startMock = (mode: MockMode) => {
    const built = buildMockExam(
      { listening: allListening, part5: allPart5, part6: allPart6, reading: allReading },
      mode,
    )
    const questions = [...built.listening, ...built.reading]
    const lSec = built.listeningMinutes * 60
    const rSec = built.readingMinutes * 60
    setKind(mode)
    setItems(null)
    setMock({
      questions,
      listeningCount: built.listening.length,
      listeningSec: lSec,
      readingSec: rSec,
      answers: [],
      secLeft: built.listening.length > 0 ? lSec : rSec,
      playedIds: {},
      done: false,
    })
  }

  // 模考倒數計時器（時間歸零自動進入下一區或自動交卷）
  useEffect(() => {
    if (!mock || mock.done) return
    const timer = window.setInterval(() => {
      setMock((prev) => {
        if (!prev || prev.done) return prev
        if (prev.secLeft > 1) return { ...prev, secLeft: prev.secLeft - 1 }
        const inListening = prev.answers.length < prev.listeningCount
        if (inListening) {
          const padded = [...prev.answers, ...Array<number>(prev.listeningCount - prev.answers.length).fill(-1)]
          return { ...prev, answers: padded, secLeft: prev.readingSec }
        }
        return { ...prev, secLeft: 0 }
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [mock?.done])

  // Reading 時間歸零時自動結算
  useEffect(() => {
    if (!mock || mock.done || mock.secLeft > 0) return
    if (mock.answers.length >= mock.listeningCount) {
      const padded = [...mock.answers, ...Array<number>(mock.questions.length - mock.answers.length).fill(-1)]
      finishMock(padded, mock)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mock?.secLeft, mock?.done])

  const finishMock = (finalAnswers: number[], state: MockState) => {
    const lSlice = state.questions.slice(0, state.listeningCount)
    const rSlice = state.questions.slice(state.listeningCount)
    const lCorrect = lSlice.filter((q, i) => finalAnswers[i] === q.answerIndex).length
    const rCorrect = rSlice.filter((q, i) => finalAnswers[state.listeningCount + i] === q.answerIndex).length
    const scored = scoreMockExam(lCorrect, lSlice.length, rCorrect, rSlice.length)
    const totalCorrect = lCorrect + rCorrect
    update((p) =>
      applyExam(p, totalCorrect, state.questions.length, todayStr(), {
        listeningScore: scored.listeningScore,
        readingScore: scored.readingScore,
      }),
    )
    setMock({ ...state, answers: finalAnswers, done: true })
  }

  const pickQuick = (i: number) => {
    if (!items) return
    const next = [...answers, i]
    setAnswers(next)
    if (next.length < items.length) return
    const correct = next.filter((a, k) => a === items[k].answerIndex).length
    update((p) => applyExam(p, correct, items.length, todayStr()))
    setDone(true)
  }

  const pickMock = (i: number) => {
    if (!mock || mock.done) return
    const next = [...mock.answers, i]
    if (next.length >= mock.questions.length) {
      finishMock(next, mock)
      return
    }
    const enteringReading = next.length === mock.listeningCount
    setMock({
      ...mock,
      answers: next,
      secLeft: enteringReading ? mock.readingSec : mock.secLeft,
    })
  }

  if (kind === null) {
    return (
      <section className="space-y-6 rounded-xl border border-line bg-surface p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl text-strong">模擬考與段考中心</h1>
          <Link to="/" className="text-sm text-muted underline">回總覽</Link>
        </div>
        <p className="text-base leading-7 text-fg">
          作答中不顯示對錯與提示，目前預估分數上限：<span className="font-mono text-strong">{scoreCap(progress)}</span> 分
          （通過 {Math.round(EXAM_PASS_ACC * 100)}% 以上可解鎖更高上限，最高 990 分）。
        </p>

        {wait > 0 ? (
          <p className="rounded-xl bg-surface2 p-4 text-base">還要等 {wait} 天才能再次計分段考，先去各模組衝刺練習吧。</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            <button
              type="button"
              onClick={() => startMock('full')}
              className="min-h-11 space-y-1 rounded-xl bg-accent p-4 text-left text-bg"
            >
              <div className="text-lg font-medium">全真模擬考</div>
              <div className="text-xs opacity-90">Listening + Reading（最高 200 題 / 990 量表）</div>
            </button>
            <button
              type="button"
              onClick={() => startMock('half')}
              className="min-h-11 space-y-1 rounded-xl border border-line bg-surface2 p-4 text-left text-strong hover:bg-bg"
            >
              <div className="text-lg font-medium">半回速測模考</div>
              <div className="text-xs text-muted">Listening + Reading（最高 100 題 / 雙科診斷）</div>
            </button>
            <button
              type="button"
              onClick={startQuick}
              className="min-h-11 space-y-1 rounded-xl border border-line bg-bg p-4 text-left text-strong hover:bg-surface2"
            >
              <div className="text-lg font-medium">快速段考（40 題）</div>
              <div className="text-xs text-muted">文法 20 題 + 單字 20 題</div>
            </button>
          </div>
        )}
      </section>
    )
  }

  // ---------- 全真 / 半回模考進行中與結果 ----------
  if (mock !== null) {
    if (mock.done) {
      const lSlice = mock.questions.slice(0, mock.listeningCount)
      const rSlice = mock.questions.slice(mock.listeningCount)
      const lCorrect = lSlice.filter((q, i) => mock.answers[i] === q.answerIndex).length
      const rCorrect = rSlice.filter((q, i) => mock.answers[mock.listeningCount + i] === q.answerIndex).length
      const scored = scoreMockExam(lCorrect, lSlice.length, rCorrect, rSlice.length)
      const byPart = ([1, 2, 3, 4, 5, 6, 7] as const)
        .map((pt) => {
          const list = mock.questions.map((q, idx) => ({ q, idx })).filter(({ q }) => q.part === pt)
          const ok = list.filter(({ q, idx }) => mock.answers[idx] === q.answerIndex).length
          return { part: pt, ok, total: list.length }
        })
        .filter((x) => x.total > 0)
      const wrong = mock.questions.map((q, idx) => ({ q, idx })).filter(({ q, idx }) => mock.answers[idx] !== q.answerIndex)

      return (
        <section className="space-y-6">
          <div className="space-y-4 rounded-xl border border-line bg-surface p-6">
            <h1 className="text-2xl text-strong">模擬考診斷報告</h1>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-accent-soft p-4">
                <p className="text-xs text-muted">模擬總分</p>
                <p className="font-mono text-3xl text-strong">{scored.total}</p>
              </div>
              <div className="rounded-xl bg-bg p-4">
                <p className="text-xs text-muted">Listening</p>
                <p className="font-mono text-2xl text-strong">{scored.listeningScore}</p>
              </div>
              <div className="rounded-xl bg-bg p-4">
                <p className="text-xs text-muted">Reading</p>
                <p className="font-mono text-2xl text-strong">{scored.readingScore}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-base font-medium text-strong">各題型正確率拆解</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {byPart.map((b) => (
                  <div key={b.part} className="flex items-center justify-between rounded-xl border border-line bg-bg px-3 py-2 text-sm">
                    <span className="text-strong">Part {b.part}</span>
                    <span className="font-mono text-muted">
                      {b.ok} / {b.total}（{Math.round((b.ok / b.total) * 100)}%）
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link to="/listening" className="min-h-11 inline-flex items-center rounded-xl bg-surface2 px-4 text-sm text-strong">加強聽力</Link>
              <Link to="/part5" className="min-h-11 inline-flex items-center rounded-xl bg-surface2 px-4 text-sm text-strong">加強 Part 5</Link>
              <Link to="/part6" className="min-h-11 inline-flex items-center rounded-xl bg-surface2 px-4 text-sm text-strong">加強 Part 6</Link>
              <Link to="/reading" className="min-h-11 inline-flex items-center rounded-xl bg-surface2 px-4 text-sm text-strong">加強 Part 7</Link>
            </div>
          </div>

          {wrong.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg text-strong">錯題檢討（{wrong.length} 題）</h2>
              {wrong.map(({ q, idx }) => (
                <div key={q.id + idx} className="space-y-2 rounded-xl border border-line bg-surface p-4">
                  <div className="text-xs text-muted">Part {q.part}</div>
                  <p className="font-mono text-strong">{q.prompt}</p>
                  <p className="text-sm">
                    正解：({LETTERS[q.answerIndex]}) {q.options[q.answerIndex]}
                    {mock.answers[idx] !== undefined && `　你選：(${LETTERS[mock.answers[idx]]})`}
                  </p>
                  <p className="text-sm text-muted">{q.note}</p>
                </div>
              ))}
            </div>
          )}

          <Link to="/" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-6 text-bg">回總覽</Link>
        </section>
      )
    }

    const idx = mock.answers.length
    const q = mock.questions[idx]
    const played = !!mock.playedIds[q.id]
    return (
      <section className="space-y-5 rounded-xl border border-line bg-surface p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>
            {q.section === 'listening' ? 'Listening' : 'Reading'} · Part {q.part} · 第 {idx + 1} / {mock.questions.length} 題
          </span>
          <span className="font-mono text-strong">剩餘 {fmtClock(mock.secLeft)}</span>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-surface2">
          <div className="h-full bg-accent" style={{ width: `${Math.round((idx / mock.questions.length) * 100)}%` }} />
        </div>

        {q.audio && (
          <div className="space-y-3">
            <audio ref={audioRef} src={`./${q.audio}`} preload="none" />
            <button
              type="button"
              disabled={played}
              onClick={() => {
                if (!audioRef.current || played) return
                audioRef.current.currentTime = 0
                void audioRef.current.play()
                setMock((m) => (m ? { ...m, playedIds: { ...m.playedIds, [q.id]: true } } : m))
              }}
              className="min-h-11 rounded-xl bg-accent px-5 text-bg disabled:opacity-40"
            >
              {played ? '音檔已播放（考場限 1 次）' : '播放聽力音檔'}
            </button>
          </div>
        )}

        {q.image && (
          <img src={`./${q.image}`} alt={q.imageAlt ?? 'Part 1 圖片'} className="w-full max-w-lg rounded-xl border border-line bg-bg" />
        )}

        {q.chart && (
          <div className="overflow-x-auto rounded-xl border border-line bg-bg p-3 text-sm">
            <p className="mb-2 font-mono font-semibold text-strong">{q.chart.title}</p>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-muted">
                  {q.chart.headers.map((h) => <th key={h} className="px-2 py-1">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {q.chart.rows.map((r, ri) => (
                  <tr key={ri} className="border-b border-line/40 last:border-0">
                    {r.map((c, ci) => <td key={ci} className="px-2 py-1 font-mono">{c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {q.passageEn && (
          <div className="max-h-72 overflow-y-auto rounded-xl border border-line bg-bg p-4">
            {q.passageTitle && <p className="mb-2 text-sm font-medium text-muted">{q.passageTitle}</p>}
            <p className="whitespace-pre-line font-mono text-sm leading-7 text-strong">{q.passageEn}</p>
          </div>
        )}

        <p className="font-mono text-xl leading-8 text-strong">{q.prompt.replace('____', '＿＿＿＿')}</p>

        <div className="grid gap-3">
          {q.options.map((o, i) => (
            <button
              key={i}
              type="button"
              onClick={() => pickMock(i)}
              className="min-h-11 rounded-xl border border-line bg-bg px-4 py-2 text-left text-strong hover:bg-surface2"
            >
              <span className="mr-2 font-mono text-muted">({LETTERS[i]})</span>
              {q.hideOptionTextBeforeAnswer ? '依音檔作答' : o}
            </button>
          ))}
        </div>
      </section>
    )
  }

  // ---------- 40 題快速段考 ----------
  if (!items) return null

  if (done) {
    const right = answers.map((a, k) => a === items[k].answerIndex)
    const correct = right.filter(Boolean).length
    const part = (k: ExamItem['kind']) => {
      const idx = items.map((it, m) => (it.kind === k ? m : -1)).filter((m) => m >= 0)
      return `${idx.filter((m) => right[m]).length} / ${idx.length}`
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
            onClick={() => pickQuick(i)}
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
