import { useSearchParams } from 'react-router-dom'
import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { getLab, logRecall, newWordFactor } from '../lib/lab'
import { useDropWhenDone, useKept } from '../lib/keep'
import { useProgress } from '../store/ProgressContext'
import { allVocab, getLoadedVocab, loadVocabFor, type VocabStage } from '../lib/data'
import { buildSession, stageOf, type SessionItem } from '../lib/curriculum'
import { newSrs, review, type Grade } from '../lib/srs'
import {
  answerXp, checkBadges, comboMessage, markMilestone, milestoneDue, recordAnswer, survivalSet, wrongMessage,
} from '../lib/gamify'
import { DOMAINS, type Domain } from '../types'
import VocabCard, { type VocabTab } from '../components/VocabCard'
import VocabRecallQuiz, { type RecallMode } from '../components/VocabRecallQuiz'
import { DOMAIN_LABEL } from '../components/VocabLabels'

const ROUND_SIZE = 20
export const DAILY_VOCAB_SIZE = 24
/** 每日任務:到期複習最多 50 張,而且每天至少學 8 個新字 */
const DAILY_MAX_DUE = 50
const DAILY_MIN_NEW = 8
const SWIPE_MIN = 60

interface Feedback { correct: boolean; boss: boolean; text: string }

interface Round {
  items: SessionItem[]
  idx: number
  revealed: boolean
  tab: VocabTab
  combo: number
  answered: number
  correct: number
  xpGained: number
  startLevel: number
  feedback: Feedback | null
  done: boolean
}

export interface DailyProps {
  /** 每日任務模式:自動開始,結束後顯示「繼續」按鈕 */
  nextLabel: string
  /** 保留作答狀態的位置 */
  slot?: string
  onDone: () => void
}

type PracticeMode = 'flashcard' | 'mixed' | RecallMode
const MODE_OPTIONS: { id: PracticeMode; label: string }[] = [
  { id: 'flashcard', label: '翻卡自評' },
  { id: 'mixed', label: '智慧混合' },
  { id: 'cloze', label: '例句挖空' },
  { id: 'listen', label: '聽音選義' },
  { id: 'spell', label: '拼字聽寫' },
]

const STAGE_OPTIONS: { value: '' | `${VocabStage}`; label: string }[] = [
  { value: '', label: '依等級自動分配' },
  { value: '0', label: 'Stage 0 · 零基礎 1,000 字' },
  { value: '1', label: 'Stage 1 · 核心 3,000 字' },
  { value: '2', label: 'Stage 2 · 商務 6,000 字' },
  { value: '3', label: 'Stage 3 · 進階 9,000 字' },
  { value: '4', label: 'Stage 4 · 900+ 衝刺 12,000 字' },
]

/** 忘記的字排到本回合最後再考一次(每個字最多一次) */
function requeue(items: SessionItem[], item: SessionItem, correct: boolean): SessionItem[] {
  return correct || item.retry ? items : [...items, { vocab: item.vocab, kind: 'weak', retry: true }]
}

export default function VocabPage({ daily }: { daily?: DailyProps } = {}) {
  const { progress, update } = useProgress()
  const [params] = useSearchParams()
  const [slot] = useState(() => daily ? daily.slot ?? 'daily:vocab' : params.get('quick') ? 'vocab-quick' : 'vocab')
  const [mode, setMode] = useKept<PracticeMode>(slot, 'mode', 'flashcard')
  const [stagePick, setStagePick] = useKept<'' | `${VocabStage}`>(slot, 'stagePick', '')
  const [vocabPool, setVocabPool] = useState(() => getLoadedVocab())
  const [round, setRound] = useKept<Round | null>(slot, 'round', null)
  const [notice, setNotice] = useState<string | null>(null)
  // 字庫載入完才能出題,不然新手會拿到內建的進階單字
  const [poolReady, setPoolReady] = useState(false)
  /** 接著做上次的練習時,也要等字庫載入過一次,選項才不會變來變去 */
  const [poolSeen, setPoolSeen] = useState(false)
  useDropWhenDone(slot, !daily && round !== null && round.done)
  const [pending, setPending] = useState<null | 'normal' | 'survival'>(round ? null : daily ? 'normal' : params.get('quick') ? 'survival' : null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  // 依目前等級動態載入對應分級的擴充字庫（0~stageOf(level)），支援 12,000+ 字不拖慢首頁
  useEffect(() => {
    let cancelled = false
    setPoolReady(false)
    const maxStage = stagePick === '' ? stageOf(progress.level) : (Number(stagePick) as VocabStage)
    // 離線或下載失敗時,用已經有的單字繼續
    void loadVocabFor(maxStage, Object.keys(progress.srs)).then((pool) => {
      if (cancelled) return
      setVocabPool(pool)
      setPoolReady(true)
      setPoolSeen(true)
    })
    return () => { cancelled = true }
    // 只在等級或分級改變時重新載入,不必每答一題就檢查
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress.level, stagePick])

  // 每日任務或已按下開始:等字庫載入完就出題
  useEffect(() => {
    if (!poolReady || pending === null) return
    setPending(null)
    startRound(pending === 'survival')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolReady, pending])

  // 每次進度更新後即時計算;有未顯示的里程碑就蓋上回顧卡片
  const milestone = milestoneDue(progress)

  function startRound(survival: boolean) {
    const filteredPool = stagePick === ''
      ? vocabPool
      : vocabPool.filter((v) => v.stage === Number(stagePick))
    const pool = filteredPool.length > 0 ? filteredPool : vocabPool
    // 依最近的單字記得率調整每日新字量
    const pace = daily ? newWordFactor(getLab(progress)) : 1
    const session = buildSession(pool, progress.srs, {
      level: progress.level,
      lockedDomain: progress.settings.lockedDomain,
      count: daily ? Math.round(DAILY_VOCAB_SIZE * pace) : ROUND_SIZE,
      ...(daily ? { maxDue: DAILY_MAX_DUE, minNew: Math.round(DAILY_MIN_NEW * pace) } : {}),
      // 新手先不出高難度的 Boss 題(手動鎖定領域的人除外)
      bossEnabled: progress.level > 3 || progress.settings.lockedDomain !== null,
    })
    const items = survival ? survivalSet(session) : session
    if (items.length === 0) {
      setNotice('這個領域目前沒有可學的單字，換個領域試試看。')
      return
    }
    setNotice(null)
    setRound({
      items, idx: 0, revealed: false, tab: 'toeic', combo: 0, answered: 0, correct: 0,
      xpGained: 0, startLevel: progress.level, feedback: null, done: false,
    })
  }

  function flip() {
    if (!round || round.done || round.revealed) return
    setRound({ ...round, revealed: true })
  }

  function grade(g: Grade) {
    if (!round || round.done || !round.revealed || milestone !== null) return
    const item = round.items[round.idx]
    const v = item.vocab
    const correct = g !== 'forgot'
    const boss = item.kind === 'boss'
    const nextCombo = correct ? round.combo + 1 : 0

    update((p) => {
      const cur = p.srs[v.id] ?? newSrs()
      const withSrs = { ...p, srs: { ...p.srs, [v.id]: review(cur, g) } }
      return checkBadges(recordAnswer(logRecall(withSrs, cur, correct), { correct, domains: v.domains, boss, combo: nextCombo, itemId: v.id }))
    })

    const items = requeue(round.items, item, correct)
    const last = round.idx + 1 >= items.length
    setRound({
      ...round,
      items,
      combo: nextCombo,
      answered: round.answered + 1,
      correct: round.correct + (correct ? 1 : 0),
      xpGained: round.xpGained + answerXp({ correct, boss, combo: nextCombo }),
      feedback: { correct, boss, text: correct ? comboMessage(nextCombo) : wrongMessage() },
      idx: last ? round.idx : round.idx + 1,
      revealed: false,
      tab: 'toeic',
      done: last,
    })
  }

  // 鍵盤:空白鍵翻牌、1/2/3 = 秒懂/想一下/忘記(每次渲染重新綁定,讀到最新狀態)
  const roundActive = round !== null && !round.done
  const activeIsCard =
    roundActive &&
    (mode === 'flashcard' || (mode === 'mixed' && round!.items[round!.idx]?.kind === 'new'))
  const revealed = round?.revealed ?? false
  useEffect(() => {
    if (!activeIsCard || milestone !== null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      const t = e.target as HTMLElement | null
      if (t && ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName)) return
      if (e.code === 'Space') {
        e.preventDefault()
        flip()
      } else if (revealed && e.key === '1') grade('easy')
      else if (revealed && e.key === '2') grade('ok')
      else if (revealed && e.key === '3') grade('forgot')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function onTouchStart(e: TouchEvent<HTMLDivElement>) {
    const t = e.touches[0]
    touchStart.current = { x: t.clientX, y: t.clientY }
  }
  function onTouchEnd(e: TouchEvent<HTMLDivElement>) {
    const s = touchStart.current
    touchStart.current = null
    if (!s || !round || !round.revealed) return
    const t = e.changedTouches[0]
    const dx = t.clientX - s.x
    const dy = t.clientY - s.y
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy)) return
    grade(dx > 0 ? 'easy' : 'forgot')
  }

  const lockValue = progress.settings.lockedDomain ?? ''

  return (
    <div className="space-y-6">
      {milestone !== null && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-20 flex items-center justify-center bg-bg/80 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-line bg-surface p-6">
            <div className="text-sm text-muted">小里程碑</div>
            <h2 className="font-mono text-3xl text-strong">{milestone} 字</h2>
            <p className="text-base text-fg">
              你已經學會 {milestone} 個單字了,很不錯喔!剛開始看不懂的那些字,現在都認得了。
            </p>
            <button
              onClick={() => update((p) => checkBadges(markMilestone(p, milestone)))}
              className="min-h-11 w-full rounded-xl bg-accent px-4 text-bg"
            >
              繼續學習
            </button>
          </div>
        </div>
      )}

      {(round === null ? pending !== null : !round.done && !poolSeen) && <p className="p-6 text-muted">單字準備中…</p>}

      {round === null && pending === null && (
        <section className="space-y-6 rounded-xl border border-line bg-surface p-6 md:p-8">
          <div>
            <h1 className="text-2xl text-strong">單字翻卡</h1>
            <p className="text-sm text-muted">Lv.{progress.level}・預估多益 {progress.estScore} 分</p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <button onClick={() => setPending('normal')} className="min-h-12 rounded-xl bg-accent px-4 text-bg">開始學習</button>
            <button onClick={() => setPending('survival')} className="min-h-12 rounded-xl bg-surface2 px-4 text-strong">今天好累（5 分鐘極簡模式）</button>
          </div>
          <p className="text-sm text-muted">{MODE_OPTIONS.find((option) => option.id === mode)?.label}・{STAGE_OPTIONS.find((option) => option.value === stagePick)?.label}・{lockValue ? DOMAIN_LABEL[lockValue as Domain] : '全部領域'}</p>
          {notice && <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn">{notice}</p>}

          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer font-medium text-strong">調整練習設定</summary>
            <div className="mt-4 space-y-5">
          <label className="block space-y-2">
            <span className="text-sm text-muted">領域鎖定</span>
            <select
              value={lockValue}
              onChange={(e) => {
                const val = e.target.value
                update((p) => ({
                  ...p,
                  settings: { ...p.settings, lockedDomain: val === '' ? null : (val as Domain) },
                }))
              }}
              className="min-h-11 w-full rounded-xl border border-line bg-surface2 px-3 text-base text-strong"
            >
              <option value="">全部領域</option>
              {DOMAINS.map((d) => (
                <option key={d} value={d}>{DOMAIN_LABEL[d]}</option>
              ))}
            </select>
          </label>

          <div className="space-y-2">
            <span className="text-sm text-muted">字庫分級</span>
            <div className="flex flex-wrap gap-2">
              {STAGE_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setStagePick(o.value)}
                  className={`min-h-11 rounded-xl border px-3 text-xs ${
                    stagePick === o.value
                      ? 'border-accent bg-accent-soft text-strong'
                      : 'border-line bg-surface2 text-fg hover:bg-bg'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-sm text-muted">練習模式（「智慧混合」會先讓你看新字，複習字才考挖空／聽音／拼字）</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {MODE_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`min-h-11 rounded-xl border px-3 text-sm ${
                    mode === m.id
                      ? 'border-accent bg-accent-soft text-strong'
                      : 'border-line bg-surface2 text-fg hover:bg-bg'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
            </div>
          </details>
        </section>
      )}

      {round !== null && !round.done && poolSeen && (
        <section className="space-y-4">
          <div className="flex items-center justify-between text-sm text-muted">
            <span>第 {round.idx + 1} / {round.items.length} 題</span>
            <span className="flex items-center gap-3">
              Lv.{progress.level}
              {!daily && <button type="button" onClick={() => setRound(null)} className="min-h-11 underline">結束本輪</button>}
            </span>
          </div>

          <div className="space-y-1">
            <div className="h-3 overflow-hidden rounded-full bg-surface2">
              <div
                className="h-full rounded-full bg-good transition-[width] duration-300 ease-out"
                style={{ width: `${Math.min(round.combo, 10) * 10}%` }}
              />
            </div>
            <div className="text-sm text-muted">連擊 {round.combo}</div>
          </div>

          {round.feedback && (
            <div
              className={`rounded-xl p-3 text-sm ${round.feedback.correct ? 'bg-good-soft text-strong' : 'bg-warn-soft text-warn'}`}
            >
              <p>{round.feedback.text}</p>
              {round.feedback.correct && round.feedback.boss && (
                <p className="mt-1 font-medium text-strong">Boss 答對!本題 3 倍 XP</p>
              )}
            </div>
          )}

          {mode === 'flashcard' || (mode === 'mixed' && round.items[round.idx].kind === 'new') ? (
            <>
              <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                <VocabCard
                  item={round.items[round.idx]}
                  revealed={round.revealed}
                  tab={round.tab}
                  onFlip={flip}
                  onTab={(t) => setRound((r) => (r ? { ...r, tab: t } : r))}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <GradeButton label="秒懂" hint="1" disabled={!round.revealed} onClick={() => grade('easy')} />
                <GradeButton label="想一下" hint="2" disabled={!round.revealed} onClick={() => grade('ok')} />
                <GradeButton label="忘記了" hint="3" disabled={!round.revealed} onClick={() => grade('forgot')} />
              </div>
              <p className="text-center text-xs text-muted">
                {round.revealed ? '左滑 = 忘記、右滑 = 秒懂' : '空白鍵或點卡片翻面後再評分'}
              </p>
            </>
          ) : (
            <VocabRecallQuiz
              key={round.idx}
              item={round.items[round.idx]}
              pool={vocabPool.length > 0 ? vocabPool : allVocab}
              mode={
                mode === 'mixed'
                  ? (['cloze', 'listen', 'spell'] as const)[round.idx % 3]
                  : mode
              }
              onAnswer={(ok) => {
                // 主動回想模式未經翻卡 revealed，直接寫入 SRS 與進度
                const item = round.items[round.idx]
                const v = item.vocab
                const boss = item.kind === 'boss'
                const nextCombo = ok ? round.combo + 1 : 0
                const g: Grade = ok ? 'ok' : 'forgot'
                update((p) => {
                  const cur = p.srs[v.id] ?? newSrs()
                  const withSrs = { ...p, srs: { ...p.srs, [v.id]: review(cur, g) } }
                  return checkBadges(recordAnswer(logRecall(withSrs, cur, ok), { correct: ok, domains: v.domains, boss, combo: nextCombo, itemId: v.id }))
                })
                const items = requeue(round.items, item, ok)
                const last = round.idx + 1 >= items.length
                setRound({
                  ...round,
                  items,
                  combo: nextCombo,
                  answered: round.answered + 1,
                  correct: round.correct + (ok ? 1 : 0),
                  xpGained: round.xpGained + answerXp({ correct: ok, boss, combo: nextCombo }),
                  feedback: { correct: ok, boss, text: ok ? comboMessage(nextCombo) : wrongMessage() },
                  idx: last ? round.idx : round.idx + 1,
                  revealed: false,
                  tab: 'toeic',
                  done: last,
                })
              }}
            />
          )}
        </section>
      )}

      {round !== null && round.done && (
        <section className="space-y-6 rounded-xl border border-line bg-surface p-6 md:p-8">
          <h1 className="text-2xl text-strong">本回合完成</h1>
          <dl className="grid grid-cols-3 gap-3 text-center">
            <Stat label="答對" value={`${round.correct} / ${round.answered}`} />
            <Stat label="獲得 XP" value={`+${round.xpGained}`} />
            <Stat label="等級" value={`Lv.${progress.level}`} />
          </dl>
          {progress.level > round.startLevel && (
            <p className="rounded-xl bg-good-soft p-3 text-strong">升級了!目前 Lv.{progress.level}</p>
          )}
          <p className="text-base text-fg">今天這回合練完了,辛苦啦。</p>
          {daily ? (
            <button onClick={daily.onDone} className="min-h-11 w-full rounded-xl bg-accent px-4 text-bg">
              {daily.nextLabel}
            </button>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <button onClick={() => startRound(false)} className="min-h-11 rounded-xl bg-accent px-4 text-bg">
                再來一回合
              </button>
              <button onClick={() => setRound(null)} className="min-h-11 rounded-xl bg-surface2 px-4 text-strong">
                回到開始
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}

function GradeButton({ label, hint, disabled, onClick }: { label: string; hint: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="min-h-11 rounded-xl border border-line bg-surface px-2 text-base text-strong transition-opacity duration-200 disabled:opacity-40"
    >
      {label}
      <span className="ml-1 font-mono text-xs text-muted">({hint})</span>
    </button>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface2 p-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-mono text-xl text-strong">{value}</dd>
    </div>
  )
}
