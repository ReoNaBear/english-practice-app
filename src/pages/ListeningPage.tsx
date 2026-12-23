import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { allListening } from '../lib/data'
import { answerXp, checkBadges, comboMessage, recordAnswer, wrongMessage } from '../lib/gamify'
import { useDropWhenDone, useKept } from '../lib/keep'
import { useProgress } from '../store/ProgressContext'
import { LISTENING_ROUND, isBeginner, loadHeard, orderListening, pickDailyListening, pushHeard } from '../lib/daily'
import { pauseOthers } from '../lib/audio'
import { SCENES, loadNoise, playNoise, rateFor, saveNoise, stopNoise, type NoiseSetting, type Scene } from '../lib/ambience'
import ReportButton from '../components/ReportButton'
import WhyWrong from '../components/WhyWrong'
import SentenceListen from '../components/SentenceListen'
import type { ListeningPart, ListeningSet } from '../types'

const LETTERS = ['A', 'B', 'C', 'D']
const RATES = [0.75, 0.85, 1, 1.15, 1.3, 'mix'] as const
const PART_LABEL: Record<ListeningPart, string> = {
  1: 'Part 1 照片描述',
  2: 'Part 2 應答問題',
  3: 'Part 3 簡短對話',
  4: 'Part 4 簡短獨白',
}

/** 背景雜音:真實環境不會像錄音室那麼安靜 */
function NoisePicker({ value, onChange }: { value: NoiseSetting; onChange: (v: NoiseSetting) => void }) {
  const cls = (on: boolean) => `min-h-11 rounded-xl border px-3 text-sm ${on ? 'border-accent bg-accent-soft text-strong' : 'border-line bg-bg text-fg'}`
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="背景聲音">
      <span className="text-sm text-muted">背景聲音</span>
      {(Object.keys(SCENES) as Scene[]).map((s) => (
        <button key={s} type="button" aria-pressed={value.scene === s} onClick={() => onChange({ ...value, scene: s })} className={cls(value.scene === s)}>{SCENES[s]}</button>
      ))}
      {value.scene !== 'off' && (
        <button type="button" aria-pressed={value.level === 'high'} onClick={() => onChange({ ...value, level: value.level === 'high' ? 'low' : 'high' })} className={cls(value.level === 'high')}>大聲一點</button>
      )}
    </div>
  )
}

export default function ListeningPage({ daily }: { daily?: { slot?: string; nextLabel: string; onDone: () => void } } = {}) {
  const { progress, update } = useProgress()
  const slot = daily ? daily.slot ?? 'daily:listening' : 'listening'
  const [partFilter, setPartFilter] = useKept<'all' | ListeningPart>(slot, 'partFilter', 'all')
  const [examMode, setExamMode] = useKept(slot, 'examMode', false)
  /** Part 1/2 按了「看文字」的題目 */
  const [textShownFor, setTextShownFor] = useKept(slot, 'textShownFor', '')
  const [rate, setRate] = useKept<(typeof RATES)[number]>(slot, 'rate', 1)
  const [queue, setQueue] = useKept<ListeningSet[] | null>(slot, 'queue', () => (daily ? pickDailyListening(allListening, isBeginner(progress), loadHeard()) : null))
  const [setIdx, setSetIdx] = useKept(slot, 'setIdx', 0)
  const [qIdx, setQIdx] = useKept(slot, 'qIdx', 0)
  const [picked, setPicked] = useKept<number | null>(slot, 'picked', null)
  const [multiPicked, setMultiPicked] = useKept<Record<string, number>>(slot, 'multiPicked', {})
  const [combo, setCombo] = useKept(slot, 'combo', 0)
  const [correctTotal, setCorrectTotal] = useKept(slot, 'correctTotal', 0)
  const [answeredTotal, setAnsweredTotal] = useKept(slot, 'answeredTotal', 0)
  const [playCount, setPlayCount] = useKept(slot, 'playCount', 0)
  const [showScript, setShowScript] = useKept(slot, 'showScript', false)
  const [noise, setNoise] = useState(loadNoise)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const filtered = useMemo(
    () => (partFilter === 'all' ? allListening : allListening.filter((x) => x.part === partFilter)),
    [partFilter],
  )

  const currentSet = queue ? queue[setIdx] : undefined
  const currentQ = currentSet?.questions[qIdx]
  const done = queue !== null && setIdx >= queue.length
  useDropWhenDone(slot, !daily && done)

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = rateFor(rate, currentSet)
  }, [rate, currentSet])
  // 換題或離開時,背景音要跟著停
  useEffect(() => stopNoise, [setIdx, queue])
  const changeNoise = (v: NoiseSetting) => {
    setNoise(v)
    saveNoise(v)
    if (audioRef.current && !audioRef.current.paused) playNoise(v)
  }

  const start = () => {
    if (filtered.length === 0) return
    setQueue(orderListening(filtered, loadHeard()).slice(0, LISTENING_ROUND))
    setSetIdx(0)
    setQIdx(0)
    setPicked(null)
    setMultiPicked({})
    setCombo(0)
    setCorrectTotal(0)
    setAnsweredTotal(0)
    setPlayCount(0)
    setShowScript(false)
  }

  const playAudio = () => {
    const el = audioRef.current
    if (!el) return
    if (examMode && playCount >= 1) return
    pauseOthers(el)
    el.playbackRate = rateFor(rate, currentSet)
    el.currentTime = 0
    playNoise(noise)
    void el.play().catch(stopNoise)
    setPlayCount((c) => c + 1)
  }

  const choose = (i: number) => {
    if (!currentSet || !currentQ || picked !== null) return
    const ok = i === currentQ.answer_index
    const nextCombo = ok ? combo + 1 : 0
    setPicked(i)
    setCombo(nextCombo)
    setAnsweredTotal((n) => n + 1)
    if (ok) setCorrectTotal((n) => n + 1)

    update((p) => {
      const r = recordAnswer(p, {
        correct: ok,
        domains: currentSet.domains,
        combo: nextCombo,
        itemId: `${currentSet.id}_${currentQ.q_id}`,
        typeKey: `listening_p${currentSet.part}`,
      })
      const prev = p.listeningStats ?? { answered: 0, correct: 0 }
      return checkBadges({
        ...r,
        listeningStats: { answered: prev.answered + 1, correct: prev.correct + (ok ? 1 : 0) },
      })
    })
  }

  const chooseMulti = (qId: string, i: number) => {
    if (!currentSet || multiPicked[qId] !== undefined) return
    const q = currentSet.questions.find((x) => x.q_id === qId)
    if (!q) return
    const ok = i === q.answer_index
    const nextCombo = ok ? combo + 1 : 0
    setMultiPicked((m) => ({ ...m, [qId]: i }))
    setCombo(nextCombo)
    setAnsweredTotal((n) => n + 1)
    if (ok) setCorrectTotal((n) => n + 1)
    update((p) => {
      const r = recordAnswer(p, {
        correct: ok,
        domains: currentSet.domains,
        combo: nextCombo,
        itemId: `${currentSet.id}_${q.q_id}`,
        typeKey: `listening_p${currentSet.part}`,
      })
      const prev = p.listeningStats ?? { answered: 0, correct: 0 }
      return checkBadges({
        ...r,
        listeningStats: { answered: prev.answered + 1, correct: prev.correct + (ok ? 1 : 0) },
      })
    })
  }

  const next = () => {
    if (!currentSet || !queue) return
    if (currentSet.part <= 2 && qIdx + 1 < currentSet.questions.length) {
      setQIdx(qIdx + 1)
      setPicked(null)
      return
    }
    pushHeard(currentSet.id)
    setSetIdx(setIdx + 1)
    setQIdx(0)
    setPicked(null)
    setMultiPicked({})
    setPlayCount(0)
    setShowScript(false)
  }

  if (queue === null) {
    const heardIds = new Set(loadHeard())
    return (
      <section className="space-y-6 rounded-xl border border-line bg-surface p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl text-strong">多益聽力訓練（Part 1–4）</h1>
          <Link to="/" className="text-sm text-muted underline">回總覽</Link>
        </div>
        <p className="text-base leading-7 text-fg">
          內建四國口音（美/英/澳/加）與商業實戰語速（+18% 基準），支援「考場只播一次」與「倍速精聽檢討」。
        </p>

        <div className="space-y-2">
          <span className="text-sm text-muted">選擇題型</span>
          <div className="flex flex-wrap gap-2">
            {(['all', 1, 2, 3, 4] as const).map((p) => (
              <button
                key={String(p)}
                type="button"
                onClick={() => setPartFilter(p)}
                className={`min-h-11 rounded-xl border px-4 text-sm ${
                  partFilter === p ? 'border-accent bg-accent-soft text-strong' : 'border-line bg-surface2 text-fg'
                }`}
              >
                {p === 'all' ? `全部 (${allListening.length} 組)` : PART_LABEL[p]}
              </button>
            ))}
          </div>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-bg px-4 py-2">
          <input type="checkbox" checked={examMode} onChange={(e) => setExamMode(e.target.checked)} className="h-4 w-4" />
          <span className="text-base text-strong">考場實戰模式（每題限播 1 次、作答前隱藏 Part 1/2 選項文字）</span>
        </label>

        <NoisePicker value={noise} onChange={changeNoise} />

        <p className="text-sm text-muted">
          每輪 {LISTENING_ROUND} 組，沒聽過的先出。這個分類還有 {filtered.filter((s) => !heardIds.has(s.id)).length} 組沒聽過。
        </p>

        {filtered.length === 0 ? (
          <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn">這個分類目前還沒有聽力題目。</p>
        ) : (
          <button type="button" onClick={start} className="min-h-11 w-full rounded-xl bg-accent px-6 text-bg md:w-auto">
            開始聽力練習（{Math.min(LISTENING_ROUND, filtered.length)} 組）
          </button>
        )}
      </section>
    )
  }

  if (done) {
    return (
      <section className="space-y-5 rounded-xl border border-line bg-surface p-6 md:p-8">
        <h1 className="text-2xl text-strong">聽力回合完成</h1>
        <p className="text-base text-fg">
          本輪共答對 <span className="font-mono text-strong">{correctTotal} / {answeredTotal}</span> 題
          （{answeredTotal > 0 ? Math.round((correctTotal / answeredTotal) * 100) : 0}%）。
        </p>
        <div className="flex flex-wrap gap-3">
          {daily ? (
            <button type="button" onClick={daily.onDone} className="min-h-11 rounded-xl bg-accent px-5 text-bg">
              {daily.nextLabel}
            </button>
          ) : (
            <>
              <button type="button" onClick={start} className="min-h-11 rounded-xl bg-accent px-5 text-bg">再來一輪</button>
              <button type="button" onClick={() => setQueue(null)} className="min-h-11 rounded-xl bg-surface2 px-5 text-strong">
                換其他 Part
              </button>
            </>
          )}
        </div>
      </section>
    )
  }

  if (!currentSet || !currentQ) return null
  const isMulti = currentSet.part === 3 || currentSet.part === 4
  const multiAllDone = isMulti && currentSet.questions.every((q) => multiPicked[q.q_id] !== undefined)
  const textKey = `${currentSet.id}:${currentQ.q_id}`
  // 正式考試的 Part 1/2 看不到選項文字,所以先聽再說;真的聽不懂可以打開
  const hideOptionText = (currentSet.part === 1 || currentSet.part === 2) && picked === null && (examMode || textShownFor !== textKey)
  const isCorrect = picked === currentQ.answer_index

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>
          {PART_LABEL[currentSet.part]} · 第 {setIdx + 1}/{queue.length} 組
          {!isMulti && `（第 ${qIdx + 1}/${currentSet.questions.length} 題）`}
        </span>
        <button type="button" onClick={() => setQueue(null)} className="underline">結束本輪</button>
      </div>

      <section className="space-y-4 rounded-xl border border-line bg-surface p-5 md:p-6">
        <audio ref={audioRef} src={`./${currentSet.audio}`} preload="none" onPause={stopNoise} onEnded={stopNoise} />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={examMode && playCount >= 1}
            onClick={playAudio}
            className="min-h-11 rounded-xl bg-accent px-5 text-base text-bg disabled:opacity-40"
          >
            {playCount === 0 ? '播放音檔' : examMode ? '已播放（考場限 1 次）' : '重新播放'}
          </button>

          <div className="flex flex-wrap items-center gap-1">
            {RATES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRate(r)}
                className={`min-h-11 rounded-xl border px-3 font-mono text-sm ${
                  rate === r ? 'border-accent bg-accent-soft text-strong' : 'border-line bg-bg text-fg'
                }`}
              >
                {r === 'mix' ? '每題不同' : `${r}x`}
              </button>
            ))}
          </div>
        </div>
        <NoisePicker value={noise} onChange={changeNoise} />

        {currentSet.image && (
          <img
            src={`./${currentSet.image}`}
            alt={currentSet.image_alt ?? 'Part 1 題目圖片'}
            className="w-full max-w-lg rounded-xl border border-line bg-bg"
          />
        )}

        {currentSet.chart && (
          <div className="overflow-x-auto rounded-xl border border-line bg-bg p-4">
            <h2 className="mb-2 font-mono text-base font-semibold text-strong">{currentSet.chart.title}</h2>
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-muted">
                  {currentSet.chart.headers.map((h) => <th key={h} className="px-2 py-1">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {currentSet.chart.rows.map((row, ri) => (
                  <tr key={ri} className="border-b border-line/50 last:border-0">
                    {row.map((cell, ci) => <td key={ci} className="px-2 py-1.5 font-mono text-fg">{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {isMulti ? (
        <section className="space-y-5">
          {currentSet.questions.map((q, qi) => {
            const p = multiPicked[q.q_id]
            const ok = p === q.answer_index
            return (
              <div key={q.q_id} className="space-y-3 rounded-xl border border-line bg-surface p-5">
                <p className="font-mono text-lg text-strong">{qi + 1}. {q.question_en}</p>
                <div className="grid gap-2">
                  {q.options.map((opt, i) => {
                    const right = i === q.answer_index
                    const cls =
                      p === undefined
                        ? 'border-line bg-bg hover:bg-surface2'
                        : right
                          ? 'border-good bg-good-soft'
                          : p === i
                            ? 'border-warn bg-warn-soft'
                            : 'border-line bg-bg opacity-60'
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={p !== undefined}
                        onClick={() => chooseMulti(q.q_id, i)}
                        className={`min-h-11 rounded-xl border px-4 py-2 text-left text-base text-strong ${cls}`}
                      >
                        <span className="mr-2 font-mono text-muted">({LETTERS[i]})</span>
                        <span>{opt}</span>
                      </button>
                    )
                  })}
                </div>
                {p !== undefined && (
                  <div className="space-y-1 border-t border-line pt-3">
                    <p className={`text-sm font-medium ${ok ? 'text-strong' : 'text-warn'}`}>
                      {ok ? '答對了！' : wrongMessage()}
                    </p>
                    <p className="text-sm leading-6 text-fg">{q.explanation_zh}</p>
                    {q.paraphrase_note && (
                      <p className="rounded-lg bg-accent-soft p-2 font-mono text-xs text-strong">
                        換句話說：{q.paraphrase_note}
                      </p>
                    )}
                    {!ok && <WhyWrong id={`${currentSet.id}_${q.q_id}`} audio />}
                    <ReportButton key={`${currentSet.id}_${q.q_id}`} id={`${currentSet.id}_${q.q_id}`} title={q.question_en} audio />
                  </div>
                )}
              </div>
            )
          })}

          {multiAllDone && (
            <div className="space-y-3 rounded-xl border border-line bg-surface p-5">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setShowScript((s) => !s)}
                  className="min-h-11 rounded-xl border border-line bg-surface2 px-4 text-sm text-strong"
                >
                  {showScript ? '收起逐句精聽' : '逐句精聽與原文'}
                </button>
                <button type="button" onClick={next} className="min-h-11 flex-1 rounded-xl bg-accent px-5 text-bg">
                  {setIdx + 1 < queue.length ? '下一組' : '完成本輪'}
                </button>
              </div>
              {showScript && <SentenceListen key={currentSet.audio} audio={currentSet.audio} script={currentSet.script} />}
            </div>
          )}
        </section>
      ) : (
      <section className="space-y-4 rounded-xl border border-line bg-surface p-5 md:p-6">
        <p className="font-mono text-lg text-strong">{currentQ.question_en}</p>

        <div className="grid gap-3">
          {currentQ.options.map((opt, i) => {
            const right = i === currentQ.answer_index
            const cls =
              picked === null
                ? 'border-line bg-bg hover:bg-surface2'
                : right
                  ? 'border-good bg-good-soft'
                  : picked === i
                    ? 'border-warn bg-warn-soft'
                    : 'border-line bg-bg opacity-60'
            return (
              <button
                key={i}
                type="button"
                disabled={picked !== null}
                onClick={() => choose(i)}
                className={`min-h-11 rounded-xl border px-4 py-2 text-left text-base text-strong ${cls}`}
              >
                <span className="mr-2 font-mono text-muted">({LETTERS[i]})</span>
                <span>{hideOptionText ? '先聽音檔再選' : opt}</span>
              </button>
            )
          })}
        </div>
        {hideOptionText && !examMode && (
          <button onClick={() => setTextShownFor(textKey)} className="min-h-11 text-base text-accent underline">聽不出來？看文字</button>
        )}

        {picked !== null && (
          <div className="space-y-3 border-t border-line pt-4">
            <p className={`rounded-xl p-3 text-base ${isCorrect ? 'bg-good-soft text-strong' : 'bg-warn-soft text-warn'}`}>
              {isCorrect ? `${comboMessage(combo)}（+${answerXp({ correct: true, combo })} XP）` : wrongMessage()}
            </p>
            <p className="text-base leading-7 text-fg">{currentQ.explanation_zh}</p>
            {currentQ.paraphrase_note && (
              <p className="rounded-xl bg-accent-soft p-3 font-mono text-sm text-strong">
                換句話說：{currentQ.paraphrase_note}
              </p>
            )}
            {!isCorrect && <WhyWrong id={`${currentSet.id}_${currentQ.q_id}`} audio />}
            <ReportButton key={textKey} id={`${currentSet.id}_${currentQ.q_id}`} title={currentSet.image_alt ?? currentSet.script[0].text} audio />

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setShowScript((s) => !s)}
                className="min-h-11 rounded-xl border border-line bg-surface2 px-4 text-sm text-strong"
              >
                {showScript ? '收起逐句精聽' : '逐句精聽與原文'}
              </button>
              <button type="button" onClick={next} className="min-h-11 flex-1 rounded-xl bg-accent px-5 text-bg">
                {qIdx + 1 < currentSet.questions.length ? '下一題' : '下一組'}
              </button>
            </div>

            {showScript && <SentenceListen key={currentSet.audio} audio={currentSet.audio} script={currentSet.script} />}
          </div>
        )}
      </section>
      )}
    </div>
  )
}
