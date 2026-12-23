import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { scoreMockExam, type AnchorForm, type MockMode, type MockQuestion } from '../lib/exam'
import { recordExamAnswers } from '../lib/gamify'
import { logExam } from '../lib/lab'
import { HALF_MAX_CAP, applyExam } from '../lib/score'
import { saveMock, todayStr } from '../lib/storage'
import { useProgress } from '../store/ProgressContext'
import { LETTERS, QuestionExplain, QuestionMedia } from './QuestionParts'

export interface MockState {
  mode: MockMode
  /** 量尺模考的卷別 */
  form?: AnchorForm
  /** 以前做過的題數 */
  repeated?: number
  /** 計入段考(會調整預估分數上限);等待期間只能當練習 */
  counted: boolean
  questions: MockQuestion[]
  listeningCount: number
  readingSec: number
  section: 'listening' | 'reading'
  idx: number
  answers: (number | null)[]
  flags: number[]
  /** 播過音檔的題組 */
  played: string[]
  secLeft: number
  spentSec: number
}

/** 兩次計時相差超過這個秒數,代表手機睡著了,當作暫停 */
const SLEEP_SEC = 90

function fmtClock(sec: number): string {
  const s = Math.max(0, sec)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

const isRight = (s: MockState, i: number) => s.answers[i] === s.questions[i].answerIndex

function grade(s: MockState) {
  const count = (from: number, to: number) => s.questions.slice(from, to).filter((_, k) => isRight(s, from + k)).length
  const l = count(0, s.listeningCount)
  const r = count(s.listeningCount, s.questions.length)
  return { correct: l + r, ...scoreMockExam(l, s.listeningCount, r, s.questions.length - s.listeningCount) }
}

export default function MockExam({ initial, onExit }: { initial: MockState; onExit: () => void }) {
  const { update } = useProgress()
  const [s, setS] = useState(initial)
  const [done, setDone] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const last = useRef(Date.now())
  const finished = useRef(false)

  const from = s.section === 'listening' ? 0 : s.listeningCount
  const to = s.section === 'listening' ? s.listeningCount : s.questions.length

  useEffect(() => {
    if (done) return
    last.current = Date.now()
    const timer = window.setInterval(() => {
      const gap = Math.round((Date.now() - last.current) / 1000)
      if (gap < 1) return
      last.current = Date.now()
      const used = gap > SLEEP_SEC ? 1 : gap
      setS((p) => ({ ...p, secLeft: Math.max(0, p.secLeft - used), spentSec: p.spentSec + used }))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [done])

  // 作答、換題都馬上存;計時每 15 秒存一次
  const tick = Math.floor(s.secLeft / 15)
  useEffect(() => {
    if (!finished.current) void saveMock(s)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.answers, s.idx, s.section, s.flags, s.played, tick])

  const toReading = () => {
    setConfirming(false)
    setS((p) => ({ ...p, section: 'reading', idx: p.listeningCount, secLeft: p.readingSec }))
    window.scrollTo?.({ top: 0 })
  }
  const submit = () => {
    if (finished.current) return
    finished.current = true
    const g = grade(s)
    update((p) => {
      const base = s.form
        ? logExam(p, { date: todayStr(), score: g.total, source: 'app', listening: g.listeningScore, reading: g.readingScore, form: s.form })
        : s.counted
        ? applyExam(p, g.correct, s.questions.length, todayStr(), { listeningScore: g.listeningScore, readingScore: g.readingScore }, s.mode === 'half' ? HALF_MAX_CAP : 990)
        : p
      return recordExamAnswers(base, s.questions, s.answers, (i) => isRight(s, i), s.spentSec)
    })
    void saveMock(null)
    setDone(true)
    window.scrollTo?.({ top: 0 })
  }

  // 時間到:聽力自動進閱讀,閱讀自動交卷
  useEffect(() => {
    if (done || s.secLeft > 0) return
    if (s.section === 'listening') toReading()
    else submit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.secLeft, s.section, done])

  if (done) return <Report s={s} />

  const q = s.questions[s.idx]
  const go = (idx: number) => { setConfirming(false); setS((p) => ({ ...p, idx })) }
  const pick = (i: number) => setS((p) => ({ ...p, answers: p.answers.map((a, k) => (k === p.idx ? i : a)) }))
  const flagged = s.flags.includes(s.idx)
  const blank = s.answers.slice(from, to).filter((a) => a === null).length
  const endLabel = s.section === 'listening' ? '結束聽力，開始閱讀' : '交卷'

  return (
    <section className="space-y-5 rounded-xl border border-line bg-surface p-5 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>{s.section === 'listening' ? '聽力' : '閱讀'}・Part {q.part}・第 {s.idx - from + 1} / {to - from} 題{s.form ? `・量尺 ${s.form} 卷` : !s.counted && '・練習'}</span>
        <span className="font-mono text-base text-strong">剩餘 {fmtClock(s.secLeft)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface2">
        <div className="h-full bg-accent" style={{ width: `${Math.round(((to - from - blank) / (to - from)) * 100)}%` }} />
      </div>

      <QuestionMedia q={q} once={{ played: s.played.includes(q.setId), onPlay: () => setS((p) => ({ ...p, played: [...p.played, q.setId] })) }} />
      <p className="text-xl leading-8 text-strong">{q.prompt.replace('____', '＿＿＿＿')}</p>
      <div className="grid gap-3" role="radiogroup" aria-label="選項">
        {q.options.map((o, i) => (
          <button key={i} type="button" role="radio" aria-checked={s.answers[s.idx] === i} onClick={() => pick(i)}
            className={`min-h-11 rounded-xl border px-4 py-2 text-left text-strong ${s.answers[s.idx] === i ? 'border-accent bg-accent-soft' : 'border-line bg-bg hover:bg-surface2'}`}>
            <span className="mr-2 font-mono text-muted">({LETTERS[i]})</span>{q.hideOptionTextBeforeAnswer ? '依音檔作答' : o}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button type="button" disabled={s.idx <= from} onClick={() => go(s.idx - 1)} className="min-h-12 rounded-xl border border-line bg-surface2 text-strong disabled:opacity-50">上一題</button>
        <button type="button" aria-pressed={flagged} onClick={() => setS((p) => ({ ...p, flags: flagged ? p.flags.filter((x) => x !== p.idx) : [...p.flags, p.idx] }))}
          className={`min-h-12 rounded-xl border text-strong ${flagged ? 'border-warn bg-warn-soft' : 'border-line bg-surface2'}`}>{flagged ? '已標記' : '等等再看'}</button>
        <button type="button" disabled={s.idx + 1 >= to} onClick={() => go(s.idx + 1)} className="min-h-12 rounded-xl bg-accent text-bg disabled:opacity-50">下一題</button>
      </div>

      <details className="rounded-xl border border-line p-4">
        <summary className="min-h-8 cursor-pointer text-strong">題號一覽（還有 {blank} 題沒作答）</summary>
        <div className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-10">
          {s.questions.slice(from, to).map((x, k) => {
            const i = from + k
            const mark = s.flags.includes(i)
            return (
              <button key={x.id} type="button" onClick={() => go(i)} aria-label={`第 ${k + 1} 題${s.answers[i] === null ? '，未作答' : ''}${mark ? '，已標記' : ''}`}
                className={`min-h-11 rounded-lg border font-mono text-sm text-strong ${i === s.idx ? 'border-accent' : 'border-line'} ${mark ? 'bg-warn-soft' : s.answers[i] !== null ? 'bg-accent-soft' : 'bg-bg'}`}>
                {k + 1}{mark && '*'}
              </button>
            )
          })}
        </div>
      </details>

      {confirming ? (
        <div role="alert" className="space-y-3 rounded-xl bg-warn-soft p-4 text-strong">
          <p>{blank > 0 ? `還有 ${blank} 題沒作答。` : '全部都作答了。'}{s.section === 'listening' ? '進入閱讀後就不能回來改聽力了。' : '交卷後就不能再改了。'}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={s.section === 'listening' ? toReading : submit} className="min-h-11 rounded-xl bg-accent px-5 text-bg">確定，{endLabel}</button>
            <button type="button" onClick={() => setConfirming(false)} className="min-h-11 rounded-xl border border-line bg-surface px-5">再檢查一下</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-between gap-3">
          <button type="button" onClick={() => { void saveMock(s).then(onExit) }} className="min-h-11 text-muted underline">先離開，下次接著考</button>
          <button type="button" onClick={() => setConfirming(true)} className="min-h-11 rounded-xl border border-accent bg-accent-soft px-5 text-strong">{endLabel}</button>
        </div>
      )}
    </section>
  )
}

function Report({ s }: { s: MockState }) {
  const g = grade(s)
  const [limit, setLimit] = useState(20)
  const wrong = s.questions.map((q, i) => ({ q, i })).filter(({ i }) => !isRight(s, i))
  const parts = [1, 2, 3, 4, 5, 6, 7].map((part) => {
    const list = s.questions.map((q, i) => ({ q, i })).filter(({ q }) => q.part === part)
    return { part, total: list.length, ok: list.filter(({ i }) => isRight(s, i)).length }
  }).filter((x) => x.total > 0)

  return (
    <section className="space-y-6">
      <div className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <h1 className="text-2xl text-strong">模擬考診斷報告</h1>
        <div className="grid grid-cols-3 gap-3 text-center">
          {[['總分', g.total], ['聽力', g.listeningScore], ['閱讀', g.readingScore]].map(([label, v]) => (
            <div key={label} className="rounded-xl bg-accent-soft p-3"><p className="text-sm text-muted">{label}</p><p className="font-mono text-2xl text-strong">{v}</p></div>
          ))}
        </div>
        <p className="text-base text-muted">{s.form ? `這是量尺 ${s.form} 卷，成績已經記進你的英文實驗。` : s.counted ? '這次有計入段考。' : '這次是練習，不影響段考與預估分數上限。'}{!s.form && !!s.repeated && `有 ${s.repeated} 題以前練過，分數可能比實力高一點。`}作答用了 {Math.max(1, Math.round(s.spentSec / 60))} 分鐘。</p>
        <h2 className="text-strong">各題型答對率</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {parts.map((b) => (
            <div key={b.part} className="flex justify-between rounded-xl bg-bg px-4 py-2"><span className="text-strong">Part {b.part}</span><span className="text-muted">{b.ok} / {b.total}（{Math.round((b.ok / b.total) * 100)}%）</span></div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/mistakes" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-5 text-bg">去錯題本重做</Link>
          <Link to="/progress" className="inline-flex min-h-11 items-center rounded-xl bg-surface2 px-5 text-strong">看進度</Link>
        </div>
      </div>
      {wrong.length > 0 && <h2 className="text-lg text-strong">錯題檢討（{wrong.length} 題）</h2>}
      {wrong.slice(0, limit).map(({ q, i }) => (
        <details key={q.id} className="rounded-xl border border-line bg-surface p-4">
          <summary className="cursor-pointer leading-7 text-strong">
            <span className="text-sm text-muted">Part {q.part}　</span>{q.prompt}
            <span className="mt-1 block text-base">正解：({LETTERS[q.answerIndex]}) {q.options[q.answerIndex]}</span>
            <span className="block text-base text-muted">{s.answers[i] === null ? '沒有作答' : `你選：(${LETTERS[s.answers[i]]}) ${q.options[s.answers[i]]}`}</span>
          </summary>
          <div className="mt-4 space-y-4"><QuestionMedia q={q} /><QuestionExplain q={q} /></div>
        </details>
      ))}
      {wrong.length > limit && <button type="button" onClick={() => setLimit((n) => n + 20)} className="min-h-11 w-full rounded-xl bg-surface2 text-strong">再看 20 題</button>}
    </section>
  )
}
