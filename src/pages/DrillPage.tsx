import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useProgress } from '../store/ProgressContext'
import { allPart5, allVocab } from '../lib/data'
import { answerXp, checkBadges, comboMessage, recordAnswer, wrongMessage } from '../lib/gamify'
import { buildDrill, type DrillItem, type WeakItem } from '../lib/weakness'
import { DOMAINS, type Domain } from '../types'
import Part5Quiz, { type Answered } from '../components/Part5Quiz'
import VocabCard, { type VocabTab } from '../components/VocabCard'
import { DOMAIN_LABEL } from '../components/DashShared'

/** 由 URL 查詢參數還原弱點;格式不符時回傳 null */
function parseWeak(kind: string | null, key: string | null): WeakItem | null {
  if (!key) return null
  if (kind === 'domain' && (DOMAINS as string[]).includes(key)) {
    return { kind, key, label: DOMAIN_LABEL[key as Domain], errorRate: 0, total: 0 }
  }
  if (kind === 'type') return { kind, key, label: key, errorRate: 0, total: 0 }
  return null
}

const backLink = (
  <Link to="/" className="inline-flex min-h-11 items-center rounded-xl bg-accent-soft px-5 text-strong">
    回儀表板
  </Link>
)

export default function DrillPage() {
  const [params] = useSearchParams()
  const weak = parseWeak(params.get('kind'), params.get('key'))

  if (!weak) {
    return (
      <section className="space-y-4 rounded-xl border border-line bg-surface p-6 md:p-8">
        <h1 className="text-2xl text-strong">弱點特訓</h1>
        <p className="text-base leading-7 text-fg">還沒有指定要特訓的弱點。請從儀表板的「Top 3 弱點診斷」選一個開始。</p>
        {backLink}
      </section>
    )
  }

  // key 綁定查詢字串:換弱點時重建題組
  return <DrillSession key={`${weak.kind}:${weak.key}`} weak={weak} />
}

interface Result { correct: boolean }

function DrillSession({ weak }: { weak: WeakItem }) {
  const { progress, update } = useProgress()
  // 題組只在進入時產生一次,作答後的進度變化不會重新洗牌
  const [items] = useState<DrillItem[]>(() =>
    buildDrill(weak, { allVocab, allPart5, progress, count: 10 }),
  )
  const [idx, setIdx] = useState(0)
  const [results, setResults] = useState<Result[]>([])
  const [combo, setCombo] = useState(0)
  const [xpGained, setXpGained] = useState(0)
  const [answered, setAnswered] = useState<Answered | null>(null) // Part 5
  const [revealed, setRevealed] = useState(false) // 單字卡
  const [rated, setRated] = useState<boolean | null>(null) // 單字卡自評結果
  const [tab, setTab] = useState<VocabTab>('toeic')

  if (items.length === 0) {
    return (
      <section className="space-y-4 rounded-xl border border-line bg-surface p-6 md:p-8">
        <h1 className="text-2xl text-strong">弱點特訓</h1>
        <p className="text-base leading-7 text-fg">
          「{weak.label}」目前題目不足,先去其他練習模組多累積一些題目吧。
        </p>
        {backLink}
      </section>
    )
  }

  const done = idx >= items.length
  const correctCount = results.filter((r) => r.correct).length

  function record(correct: boolean, item: DrillItem, nextCombo: number) {
    const itemId = item.kind === 'p5' ? item.question.id : item.vocab.id
    const domains = item.kind === 'p5' ? item.question.domains : item.vocab.domains
    const typeKey = item.kind === 'p5' ? item.question.tested : undefined
    update((p) =>
      checkBadges(recordAnswer(p, { correct, domains, combo: nextCombo, itemId, typeKey })),
    )
    setResults((r) => [...r, { correct }])
    setXpGained((x) => x + answerXp({ correct, combo: nextCombo }))
  }

  function advance() {
    setIdx((i) => i + 1)
    setAnswered(null)
    setRevealed(false)
    setRated(null)
    setTab('toeic')
  }

  function pickP5(i: number) {
    const cur = items[idx]
    if (cur.kind !== 'p5' || answered !== null) return
    const correct = i === cur.question.answer_index
    const nextCombo = correct ? combo + 1 : 0
    record(correct, cur, nextCombo)
    setCombo(nextCombo)
    setAnswered({ q: cur.question, chosen: i, correct, xp: answerXp({ correct, combo: nextCombo }) })
  }

  function rateVocab(knew: boolean) {
    const cur = items[idx]
    if (cur.kind !== 'vocab' || rated !== null) return
    const nextCombo = knew ? combo + 1 : 0
    record(knew, cur, nextCombo)
    setCombo(nextCombo)
    setRated(knew)
  }

  if (done) {
    const total = items.length
    return (
      <section className="space-y-6 rounded-xl border border-line bg-surface p-6 md:p-8">
        <div>
          <p className="text-sm text-muted">弱點特訓・{weak.label}</p>
          <h1 className="text-2xl text-strong">本組完成</h1>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl bg-surface2 p-3">
            <dt className="text-sm text-muted">答對</dt>
            <dd className="font-mono text-xl text-strong">{correctCount} / {total}</dd>
          </div>
          <div className="rounded-xl bg-surface2 p-3">
            <dt className="text-sm text-muted">獲得 XP</dt>
            <dd className="font-mono text-xl text-strong">+{xpGained}</dd>
          </div>
        </dl>
        <p className="text-base leading-7 text-fg">
          {correctCount === total ? '全部答對,這個弱點越來越穩了。' : '答錯的題目會記起來,之後還會再出現讓你複習。'}
        </p>
        {backLink}
      </section>
    )
  }

  const cur = items[idx]

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-sm text-muted">弱點特訓・{weak.label}</p>
        <div className="flex items-center justify-between text-sm text-muted">
          <span>第 {idx + 1} / {items.length} 題</span>
          {combo >= 2 && <span className="rounded-full bg-accent-soft px-3 py-0.5 text-strong">連擊 {combo}</span>}
        </div>
      </header>

      {cur.kind === 'p5' ? (
        <Part5Quiz
          answered={answered}
          question={cur.question}
          index={idx}
          total={items.length}
          combo={combo}
          onPick={pickP5}
          onNext={idx + 1 >= items.length ? () => setIdx(items.length) : advance}
          isLast={idx + 1 >= items.length}
        />
      ) : (
        <section className="space-y-5">
          <VocabCard
            item={{ vocab: cur.vocab, kind: 'review' }}
            revealed={revealed}
            tab={tab}
            onFlip={() => setRevealed(true)}
            onTab={setTab}
          />

          {!revealed && <p className="text-center text-sm text-muted">點卡片翻面後再自評</p>}

          {revealed && rated === null && (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => rateVocab(true)}
                className="min-h-12 rounded-xl border border-line bg-surface px-4 text-strong hover:bg-surface2"
              >
                會了
              </button>
              <button
                type="button"
                onClick={() => rateVocab(false)}
                className="min-h-12 rounded-xl border border-line bg-surface px-4 text-strong hover:bg-surface2"
              >
                還不熟
              </button>
            </div>
          )}

          {rated !== null && (
            <div className="space-y-3">
              <div className={`rounded-xl px-4 py-3 text-base leading-7 text-strong ${rated ? 'bg-good-soft' : 'bg-warn-soft'}`}>
                {rated ? comboMessage(combo) : wrongMessage()}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={idx + 1 >= items.length ? () => setIdx(items.length) : advance}
                  className="min-h-12 rounded-xl bg-accent-soft px-6 font-semibold text-strong hover:bg-surface2"
                >
                  {idx + 1 >= items.length ? '看本組摘要' : '下一題'}
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
