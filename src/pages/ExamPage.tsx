import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { allListening, allPart5, allPart6, allReading, allVocab, anchors, loadVocabFor } from '../lib/data'
import MockExam, { type MockState } from '../components/MockExam'
import AnchorCard from '../components/AnchorCard'
import { stageOf } from '../lib/curriculum'
import { recordExamAnswers } from '../lib/gamify'
import { buildAnchorExam, buildExam, buildMockExam, part5Question, type AnchorForm, type ExamItem, type MockMode } from '../lib/exam'
import { EXAM_PASS_ACC, HALF_MAX_CAP, QUICK_MAX_CAP, applyExam, daysUntilExam, scoreCap } from '../lib/score'
import { seenMap } from '../lib/seen'
import { loadMock, saveMock, todayStr } from '../lib/storage'
import { useDropWhenDone, useKept } from '../lib/keep'
import { useProgress } from '../store/ProgressContext'

const LETTERS = ['A', 'B', 'C', 'D']

type ExamKind = 'quick' | MockMode

export default function ExamPage() {
  const { progress, update } = useProgress()
  const [items, setItems] = useKept<ExamItem[] | null>('exam-quick', 'items', null)
  const [answers, setAnswers] = useKept<number[]>('exam-quick', 'answers', [])
  const [done, setDone] = useKept('exam-quick', 'done', false)
  // 快速段考做到一半離開,回來直接接著考
  const [kind, setKind] = useState<ExamKind | null>(items ? 'quick' : null)
  useDropWhenDone('exam-quick', done)
  const [mock, setMock] = useState<MockState | null>(null)
  const [saved, setSaved] = useState<MockState | null>(null)
  const [counted, setCounted] = useKept('exam-quick', 'counted', true)
  /** 實際作答的時間;離開頁面的時間不算 */
  const [spentMs, setSpentMs] = useKept('exam-quick', 'spentMs', 0)
  const since = useRef(Date.now())
  const [loading, setLoading] = useState(false)
  const wait = daysUntilExam(progress, todayStr())

  // 模考考到一半離開,回來直接接著考(計時從這一刻繼續)
  useEffect(() => {
    let cancelled = false
    void loadMock<MockState>().then((m) => {
      if (cancelled) return
      setSaved(m)
      if (!m || items) return
      setKind(m.mode)
      setMock(m)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const startQuick = async () => {
    setLoading(true)
    // 考目前程度以內的單字,不會一開始就考到進階字
    const stage = stageOf(progress.level)
    const pool = (await loadVocabFor(stage, [])).filter((v) => v.stage !== undefined && v.stage <= stage)
    setLoading(false)
    setKind('quick')
    setItems(buildExam(allPart5, pool.length >= 100 ? pool : allVocab))
    setAnswers([])
    setDone(false)
    setCounted(wait === 0)
    setSpentMs(0)
    since.current = Date.now()
  }

  const startMock = (mode: MockMode, form?: AnchorForm) => {
    const b = form
      ? buildAnchorExam(anchors[form])
      : buildMockExam({ listening: allListening, part5: allPart5, part6: allPart6, reading: allReading }, mode, Math.random, seenMap(progress))
    const questions = [...b.listening, ...b.reading]
    setKind(mode)
    setMock({
      mode, ...(form ? { form } : {}), repeated: b.repeated, counted: !form && wait === 0, questions, listeningCount: b.listening.length, readingSec: b.readingMinutes * 60, section: 'listening', idx: 0,
      answers: questions.map(() => null), flags: [], played: [], secLeft: b.listeningMinutes * 60, spentSec: 0,
    })
  }

  const pickQuick = (i: number) => {
    if (!items) return
    const next = [...answers, i]
    const spent = spentMs + (Date.now() - since.current)
    since.current = Date.now()
    setSpentMs(spent)
    setAnswers(next)
    if (next.length < items.length) return
    const correct = next.filter((a, k) => a === items[k].answerIndex).length
    update((p) => {
      const base = counted ? applyExam(p, correct, items.length, todayStr(), undefined, QUICK_MAX_CAP) : p
      const qs = items.map((it) => {
        const g = it.kind === 'grammar' ? allPart5.find((q) => q.id === it.id) : undefined
        return g ? part5Question(g) : { id: it.id, domains: [], part: 7 as const }
      })
      return recordExamAnswers(base, qs, next, (k) => next[k] === items[k].answerIndex, Math.min(3600, spent / 1000))
    })
    setDone(true)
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

        {saved && (
          <div className="space-y-3 rounded-xl bg-accent-soft p-4 text-strong">
            <p>上次的{saved.form ? `量尺 ${saved.form} 卷` : saved.mode === 'full' ? '全真模擬考' : '半回模考'}還沒考完，已作答 {saved.answers.filter((a) => a !== null).length} / {saved.questions.length} 題，剩餘時間也保留著。</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => { setKind(saved.mode); setMock(saved) }} className="min-h-11 rounded-xl bg-accent px-5 text-bg">接著考</button>
              <button type="button" onClick={() => { void saveMock(null); setSaved(null) }} className="min-h-11 rounded-xl border border-line bg-surface px-5">不考了，丟掉這份</button>
            </div>
          </div>
        )}
        {wait > 0 && <p className="rounded-xl bg-surface2 p-4 text-base">再過 {wait} 天才能考下一次計分的段考。現在也可以考，只當練習：錯題和弱點照樣記錄，但不調整預估分數上限。</p>}
        {!saved && (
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
              <div className="text-xs text-muted">Listening + Reading（100 題，最高解鎖到 {HALF_MAX_CAP} 分）</div>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void startQuick()}
              className="min-h-11 space-y-1 rounded-xl border border-line bg-bg p-4 text-left text-strong hover:bg-surface2"
            >
              <div className="text-lg font-medium">快速段考（40 題）</div>
              <div className="text-xs text-muted">文法 20 題 + 單字 20 題，最高解鎖到 {QUICK_MAX_CAP} 分</div>
            </button>
          </div>
        )}
        {!saved && <AnchorCard onStart={(form) => startMock('half', form)} />}
      </section>
    )
  }

  if (mock) return <MockExam initial={mock} onExit={() => { setMock(null); setSaved(null); setKind(null); void loadMock<MockState>().then(setSaved) }} />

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
        <div className={`rounded-xl border p-6 ${counted && exam?.passed ? 'border-good bg-good-soft' : 'border-line bg-surface'}`}>
          <h1 className="text-2xl text-strong">{!counted ? '練習完成' : exam?.passed ? '段考通過了!' : '這次還差一點'}</h1>
          <p className="mt-2 text-base leading-7">
            答對 {correct} / {items.length}({Math.round((correct / items.length) * 100)}%)。文法 {part('grammar')}、單字 {part('vocab')}。
          </p>
          <p className="mt-2 text-base leading-7">
            {!counted
              ? '這次是練習,不影響段考與預估分數上限。錯題已經放進錯題本。'
              : exam?.passed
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
        <button type="button" onClick={() => { setItems(null); setAnswers([]); setKind(null) }} className="min-h-11 underline">不考了</button>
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
