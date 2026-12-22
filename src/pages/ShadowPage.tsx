import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useKept } from '../lib/keep'
import { useProgress } from '../store/ProgressContext'
import RecordButton from '../components/RecordButton'
import { getLoadedVocab, loadVocabFor } from '../lib/data'
import { stageOf } from '../lib/curriculum'
import { useSpeech } from '../lib/useSpeech'
import { todayStr } from '../lib/storage'
import type { SrsState, Vocab } from '../types'

const MAX_WORDS = 30
const DAY_MS = 24 * 60 * 60 * 1000
const FORGOT_RETRY_MS = 10 * 60 * 1000 // 與 srs.ts 的忘記再現間隔一致

type Scope = 'today' | 'all'
type Part = '單字' | '多益例句' | '職場例句'

interface Seg {
  wi: number // 第幾個單字
  part: Part
  text: string
}

/**
 * 最近一次作答時間:優先用 lastSeen;舊存檔沒有時,由 srs.review 寫入的 due = now + interval*DAY(忘記時 interval=0、due = now + 10 分鐘),
 * 反推。
 */
function lastStudiedMs(s: SrsState): number {
  if (s.lastSeen !== undefined) return s.lastSeen
  return s.interval === 0 ? s.due - FORGOT_RETRY_MS : s.due - s.interval * DAY_MS
}

/** 朗讀順序:單字 → 多益例句 → 職場例句(中文釋義不念,只在畫面上顯示) */
function buildSegs(words: Vocab[]): Seg[] {
  return words.flatMap((v, wi) => [
    { wi, part: '單字' as const, text: v.word },
    ...(v.contexts ? [{ wi, part: '多益例句' as const, text: v.contexts.toeic_business.en }] : []),
    ...(v.contexts?.workplace_pro ? [{ wi, part: '職場例句' as const, text: v.contexts.workplace_pro.en }] : []),
  ])
}

export default function ShadowingPage() {
  const { progress } = useProgress()
  const { supported, speak, stop } = useSpeech()
  const [pool, setPool] = useState(() => getLoadedVocab())
  // 擴充字庫是分片載入的,要先載入才找得到學過的字
  useEffect(() => {
    let cancelled = false
    void loadVocabFor(stageOf(progress.level), Object.keys(progress.srs)).then((p) => {
      if (!cancelled) setPool(p)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress.level])
  const [scope, setScope] = useKept<Scope>('shadow', 'scope', 'today')
  const [pauseMs, setPauseMs] = useState<1000 | 3000>(3000)
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useKept('shadow', 'pos', 0)
  /** 按過播放;在第一個字暫停時畫面也要留著 */
  const [begun, setBegun] = useKept('shadow', 'begun', false)

  // 已學過的單字(reps>=1 或 seen>=1),依最近作答時間新到舊排序
  const sorted = useMemo(() => {
    const byId = new Map(pool.map((v) => [v.id, v]))
    return Object.entries(progress.srs)
      .filter(([, s]) => s.reps >= 1 || s.seen >= 1)
      .filter(([id]) => byId.has(id))
      .map(([id, s]) => ({ vocab: byId.get(id)!, at: lastStudiedMs(s) }))
      .sort((a, b) => b.at - a.at)
  }, [progress.srs, pool])

  const today = todayStr()
  const todayCount = useMemo(
    () => sorted.filter((x) => todayStr(new Date(x.at)) === today).length,
    [sorted, today],
  )

  const words = useMemo(() => {
    const pool = scope === 'today'
      ? sorted.filter((x) => todayStr(new Date(x.at)) === today)
      : sorted
    return pool.slice(0, MAX_WORDS).map((x) => x.vocab)
  }, [sorted, scope, today])

  const segs = useMemo(() => buildSegs(words), [words])

  // 逐段朗讀:每段朗讀結束後停 1 秒再進下一段;暫停/離開時取消
  useEffect(() => {
    if (!playing) return
    if (pos >= segs.length) {
      setPlaying(false)
      return
    }
    let cancelled = false
    let timer: number | undefined
    void speak(segs[pos].text).then(() => {
      if (cancelled) return
      timer = window.setTimeout(() => {
        if (!cancelled) setPos((p) => p + 1)
      }, pauseMs)
    })
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
      stop()
    }
  }, [playing, pos, segs, pauseMs, speak, stop])

  // 離開頁面時停止朗讀
  useEffect(() => () => stop(), [stop])

  const cur = segs[Math.min(pos, segs.length - 1)]
  const curWord = cur ? words[cur.wi] : undefined
  const finished = segs.length > 0 && pos >= segs.length
  const started = begun

  function changeScope(s: Scope) {
    if (playing) return
    setScope(s)
    setPos(0)
    setBegun(false)
  }

  function togglePlay() {
    if (playing) {
      setPlaying(false)
      return
    }
    if (finished) setPos(0)
    setBegun(true)
    setPlaying(true)
  }

  function stopAll() {
    setPlaying(false)
    setBegun(false)
    setPos(0)
    stop()
  }

  function jumpWord(delta: 1 | -1) {
    if (!cur) return
    const target = cur.wi + delta
    if (target < 0) {
      setPos(0)
    } else if (target >= words.length) {
      setPos(segs.length) // 直接跳到結尾
    } else {
      setPos(segs.findIndex((s) => s.wi === target))
    }
  }

  const playLabel = playing ? '暫停' : finished ? '重新播放' : started ? '繼續' : '開始播放'

  if (sorted.length === 0) {
    return (
      <section className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <h1 className="text-xl text-strong">下班跟讀模式</h1>
        <p className="text-base">還沒有已學過的單字。先去單字卡學幾個,再回來連播跟讀。</p>
        <Link
          to="/vocab"
          className="flex min-h-11 items-center justify-center rounded-xl border border-accent bg-accent-soft px-4 text-strong hover:opacity-90"
        >
          去學單字
        </Link>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-xl text-strong">下班跟讀模式</h1>
        <p className="text-sm text-muted">連播已學單字與例句,適合閉眼盲聽或跑步時跟讀。中文釋義不會朗讀。按暫停可以錄下自己念的，和原音比一比。</p>
        <div className="flex flex-wrap gap-2 pt-2">
          {([3000, 1000] as const).map((ms) => (
            <button
              key={ms}
              type="button"
              onClick={() => setPauseMs(ms)}
              className={`min-h-11 rounded-xl border px-3 text-sm ${
                pauseMs === ms ? 'border-accent bg-accent-soft text-strong' : 'border-line bg-surface text-fg'
              }`}
            >
              {ms === 3000 ? '停頓 3 秒（跟讀複誦）' : '停頓 1 秒（快節奏盲聽）'}
            </button>
          ))}
        </div>
      </header>

      {!supported && (
        <p className="rounded-xl bg-warn-soft p-4 text-base text-strong">此瀏覽器不支援語音朗讀,無法使用跟讀模式。</p>
      )}

      <section className="space-y-4 rounded-xl border border-line bg-surface p-5 md:p-6">
        <div role="tablist" aria-label="連播範圍" className="grid grid-cols-2 gap-2">
          {([
            { id: 'today', label: `今日學過(${todayCount})` },
            { id: 'all', label: `全部已學(${sorted.length})` },
          ] as { id: Scope; label: string }[]).map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={scope === s.id}
              disabled={playing}
              onClick={() => changeScope(s.id)}
              className={`min-h-11 rounded-xl border px-3 text-base disabled:opacity-60 ${
                scope === s.id ? 'border-accent bg-accent-soft text-strong' : 'border-line bg-surface2 text-fg'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">
          本次播放 {words.length} 字(上限 {MAX_WORDS} 字)
          {scope === 'today' && todayCount === 0 && '。今天還沒學過單字,可以切到「全部已學」。'}
        </p>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!supported || segs.length === 0}
            className="col-span-3 min-h-11 rounded-xl border border-accent bg-accent-soft px-4 text-strong hover:opacity-90 disabled:opacity-50"
          >
            {playLabel}
          </button>
          <button
            type="button"
            onClick={() => jumpWord(-1)}
            disabled={!started || segs.length === 0}
            className="min-h-11 rounded-xl border border-line bg-surface2 px-4 text-fg disabled:opacity-50"
          >
            上一個
          </button>
          <button
            type="button"
            onClick={() => jumpWord(1)}
            disabled={!started || finished || segs.length === 0}
            className="min-h-11 rounded-xl border border-line bg-surface2 px-4 text-fg disabled:opacity-50"
          >
            下一個
          </button>
          <button
            type="button"
            onClick={stopAll}
            disabled={!started}
            className="min-h-11 rounded-xl border border-line bg-surface2 px-4 text-fg disabled:opacity-50"
          >
            停止
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm text-muted">
            <span>{curWord && !finished ? `第 ${cur.wi + 1} / ${words.length} 字` : `共 ${words.length} 字`}</span>
            <span>{cur && !finished && started ? cur.part : ''}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface2" aria-hidden="true">
            <div
              className="h-full bg-accent transition-[width] duration-300"
              style={{ width: `${segs.length ? (Math.min(pos, segs.length) / segs.length) * 100 : 0}%` }}
            />
          </div>
        </div>
      </section>

      <section
        aria-live="polite"
        className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-xl border border-line bg-surface p-6 text-center md:p-10"
      >
        {finished ? (
          <p className="text-2xl text-strong">播放完了,辛苦啦。</p>
        ) : !started || !cur ? (
          <p className="text-lg text-muted">按「開始播放」,畫面會大字顯示目前朗讀的內容。</p>
        ) : (
          <>
            <span className="rounded-xl bg-surface2 px-3 py-1 text-sm text-muted">{cur.part}</span>
            <p className="break-words font-mono text-3xl leading-snug text-strong md:text-4xl">{cur.text}</p>
            {curWord && cur.part === '單字' && (
              <p className="text-lg text-muted">{curWord.meaning_zh}</p>
            )}
            {!playing && <RecordButton key={pos} text={cur.text} />}
          </>
        )}
      </section>
    </div>
  )
}
