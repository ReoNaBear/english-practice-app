import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useDropWhenDone, useKept } from '../lib/keep'
import { useProgress } from '../store/ProgressContext'
import { part5Question } from '../lib/exam'
import { review } from '../lib/srs'
import { PracticeQuestionCard } from '../components/QuestionParts'
import { allPart5, allVocab, getLoadedVocab, loadVocabFor, questionBank, mistakeBank, mistakePart5 } from '../lib/data'
import { answerXp, checkBadges, comboMessage, recordAnswer, recordQuestion, wrongMessage } from '../lib/gamify'
import { MISTAKE_GROUPS, MISTAKE_LABEL, buildDrill, listMistakes, typeLabel, type MistakeGroup, type DrillItem, type WeakItem } from '../lib/weakness'
import { DOMAINS, type Domain, type UserProgress, type WrongWhy } from '../types'
import { WHY_KEYS, WHY_LABEL } from '../lib/why'
import Part5Quiz, { type Answered } from '../components/Part5Quiz'
import VocabCard, { type VocabTab } from '../components/VocabCard'
import { DOMAIN_LABEL } from '../components/DashShared'

/** 由 URL 查詢參數還原弱點;格式不符時回傳 null */
/** 錯題本的特訓:kind=mistakes,key 是 all 或某一類 */
const MISTAKE_KEYS = ['all', ...MISTAKE_GROUPS, ...WHY_KEYS.map((w) => `why-${w}`)]
type DrillTarget = WeakItem | { kind: 'mistakes'; key: string; label: string }

function parseWeak(kind: string | null, key: string | null): DrillTarget | null {
  if (!key) return null
  if (kind === 'domain' && (DOMAINS as string[]).includes(key)) {
    return { kind, key, label: DOMAIN_LABEL[key as Domain], errorRate: 0, total: 0 }
  }
  if (kind === 'mistakes' && MISTAKE_KEYS.includes(key)) {
    return { kind, key, label: key === 'all' ? '錯題重做' : key.startsWith('why-') ? `「${WHY_LABEL[key.slice(4) as WrongWhy]}」的錯題` : `${MISTAKE_LABEL[key as MistakeGroup]}錯題重做` }
  }
  if (kind === 'type') return { kind, key, label: typeLabel(key), errorRate: 0, total: 0 }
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

function buildItems(weak: DrillTarget, progress: UserProgress): DrillItem[] {
  if (weak.kind !== 'mistakes') return buildDrill(weak, { allVocab, allPart5, allQuestions: questionBank(), progress, count: 10 })
  return listMistakes(progress, getLoadedVocab(), mistakePart5, mistakeBank())
    .filter((m) => weak.key === 'all' || m.group === weak.key || `why-${m.why}` === weak.key)
    .slice(0, 10)
    .map((m) => m.item)
}

const keyOf = (i: DrillItem) => (i.kind === 'vocab' ? i.vocab.id : i.question.id)

function DrillSession({ weak }: { weak: DrillTarget }) {
  const { progress, update } = useProgress()
  const slot = `drill:${weak.kind}:${weak.key}`
  // 題組只在進入時產生一次,作答後的進度變化不會重新洗牌
  const [items, setItems] = useKept<DrillItem[]>(slot, 'items', () => buildItems(weak, progress))
  const [ready, setReady] = useKept(slot, 'ready', weak.kind !== 'mistakes')
  // 錯的單字可能在還沒載入的字庫裡
  useEffect(() => {
    // 接著做上次的題組時不重新出題
    if (ready) return
    let cancelled = false
    void loadVocabFor(-1, Object.keys(progress.wrongItems)).then(() => {
      if (cancelled) return
      setItems(buildItems(weak, progress))
      setReady(true)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [idx, setIdx] = useKept(slot, 'idx', 0)
  const [results, setResults] = useKept<Result[]>(slot, 'results', [])
  const [combo, setCombo] = useKept(slot, 'combo', 0)
  const [xpGained, setXpGained] = useKept(slot, 'xpGained', 0)
  const [answered, setAnswered] = useKept<Answered | null>(slot, 'answered', null) // Part 5
  const [picked, setPicked] = useKept<number | null>(slot, 'picked', null) // 聽力、Part 6、閱讀
  const [revealed, setRevealed] = useKept(slot, 'revealed', false) // 單字卡
  const [rated, setRated] = useKept<boolean | null>(slot, 'rated', null) // 單字卡自評結果
  const [tab, setTab] = useKept<VocabTab>(slot, 'tab', 'toeic')

  useDropWhenDone(slot, ready && idx >= items.length)

  if (!ready) return <p className="p-6 text-muted">題目準備中…</p>

  if (items.length === 0) {
    return (
      <section className="space-y-4 rounded-xl border border-line bg-surface p-6 md:p-8">
        <h1 className="text-2xl text-strong">弱點特訓</h1>
        <p className="text-base leading-7 text-fg">
          {weak.kind === 'mistakes' ? '這裡沒有要重做的錯題了，很棒！' : `「${weak.label}」目前題目不足,先去其他練習模組多累積一些題目吧。`}
        </p>
        {backLink}
      </section>
    )
  }

  const done = idx >= items.length
  const correctCount = results.filter((r) => r.correct).length

  function record(correct: boolean, item: DrillItem, nextCombo: number) {
    update((p) => {
      if (item.kind !== 'vocab') return checkBadges(recordQuestion(p, item.kind === 'p5' ? part5Question(item.question) : item.question, correct, nextCombo))
      const { id, domains } = item.vocab
      const old = p.srs[id]
      // 忘了就重新排程;還沒到複習日就答對,不提前拉長間隔
      const srs = old && (!correct || old.due <= Date.now()) ? { ...p.srs, [id]: review(old, correct ? 'ok' : 'forgot') } : p.srs
      return checkBadges(recordAnswer({ ...p, srs }, { correct, domains, combo: nextCombo, itemId: id }))
    })
    setResults((r) => [...r, { correct }])
    setXpGained((x) => x + answerXp({ correct, combo: nextCombo }))
  }

  function advance() {
    setIdx((i) => i + 1)
    setAnswered(null)
    setRevealed(false)
    setRated(null)
    setPicked(null)
    setTab('toeic')
  }

  function again() {
    setItems(buildItems(weak, progress))
    setResults([])
    setCombo(0)
    setXpGained(0)
    advance()
    setIdx(0)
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

  function pickQuestion(i: number) {
    const cur = items[idx]
    if (cur.kind !== 'q' || picked !== null) return
    const correct = i === cur.question.answerIndex
    const nextCombo = correct ? combo + 1 : 0
    record(correct, cur, nextCombo)
    setCombo(nextCombo)
    setPicked(i)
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
        <div className="flex flex-wrap gap-3">
          {weak.kind === 'type' && <button type="button" onClick={again} className="min-h-11 rounded-xl bg-accent px-5 text-bg">再來一組</button>}
          {backLink}
          <Link to="/mistakes" className="inline-flex min-h-11 items-center rounded-xl bg-surface2 px-5 text-strong">看錯題本</Link>
        </div>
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
      ) : cur.kind === 'q' ? (
        <PracticeQuestionCard key={keyOf(cur)} q={cur.question} picked={picked} onPick={pickQuestion} onNext={advance} isLast={idx + 1 >= items.length} />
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
