import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { SessionItem } from '../lib/curriculum'
import { useSpeech } from '../lib/useSpeech'
import type { Vocab } from '../types'
import SpeechButton from './SpeechButton'

export type RecallMode = 'cloze' | 'listen' | 'spell'

interface Props {
  item: SessionItem
  pool: readonly Vocab[]
  mode: RecallMode
  onAnswer: (correct: boolean) => void
}

function maskWord(sentence: string, word: string): string | null {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // 先找完全相同的字,找不到才找變化形(避免 he 去遮到 help)
  for (const re of [new RegExp(`\\b${escaped}\\b`, 'i'), new RegExp(`\\b${escaped}[a-z]*\\b`, 'i')]) {
    if (re.test(sentence)) return sentence.replace(re, '＿＿＿＿')
  }
  return null
}

function buildOptions(target: Vocab, pool: readonly Vocab[], kind: 'word' | 'zh'): { options: string[]; answerIndex: number } {
  const valueOf = (v: Vocab) => (kind === 'word' ? v.word : v.meaning_zh)
  const correctVal = valueOf(target)
  const seen = new Set([correctVal])
  const distractors: string[] = []

  // 挖空題優先挑同詞性干擾項
  const sorted = [...pool].sort((a, b) => {
    const am = a.part_of_speech === target.part_of_speech ? 0 : 1
    const bm = b.part_of_speech === target.part_of_speech ? 0 : 1
    return am - bm || a.id.localeCompare(b.id)
  })
  // 確定性偽隨機挑法：依 target.id 偏移步進，避免每次 render 洗牌跳動
  const seed = target.id.split('').reduce((s, c) => s + c.charCodeAt(0), 0)
  const step = Math.max(1, Math.floor(sorted.length / 7))
  for (let i = 0; i < sorted.length && distractors.length < 3; i++) {
    const cand = sorted[(seed + i * step) % sorted.length]
    const val = valueOf(cand)
    if (cand.id === target.id || seen.has(val)) continue
    seen.add(val)
    distractors.push(val)
  }

  const options = [correctVal, ...distractors]
  const rot = seed % options.length
  const rotated = [...options.slice(rot), ...options.slice(0, rot)]
  return { options: rotated, answerIndex: rotated.indexOf(correctVal) }
}

export default function VocabRecallQuiz({ item, pool, mode, onAnswer }: Props) {
  const v = item.vocab
  const { speak, supported } = useSpeech()
  const [picked, setPicked] = useState<number | null>(null)
  const [typed, setTyped] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [showHint, setShowHint] = useState(false)

  useEffect(() => {
    setPicked(null)
    setTyped('')
    setSubmitted(false)
    setShowHint(false)
    if (mode === 'listen' && supported) {
      void speak(v.word)
    }
  }, [v.id, mode, supported, speak])

  const clozeSentence = useMemo(() => (v.contexts ? maskWord(v.contexts.toeic_business.en, v.word) : null), [v])
  // 中文提示裡如果夾著答案,也要一起遮掉
  const clozeHint = v.contexts ? (maskWord(v.contexts.toeic_business.zh, v.word) ?? v.contexts.toeic_business.zh) : ''
  const choiceData = useMemo(() => {
    if (mode === 'spell') return null
    return buildOptions(v, pool, mode === 'cloze' ? 'word' : 'zh')
  }, [v, pool, mode])

  const pickOption = (idx: number) => {
    if (picked !== null || !choiceData) return
    setPicked(idx)
  }

  const submitSpell = (e: FormEvent) => {
    e.preventDefault()
    if (submitted || !typed.trim()) return
    setSubmitted(true)
  }

  const spellCorrect = typed.trim().toLowerCase() === v.word.toLowerCase()
  const choiceCorrect = picked !== null && choiceData !== null && picked === choiceData.answerIndex
  const resolved = mode === 'spell' ? submitted : picked !== null
  const isCorrect = mode === 'spell' ? spellCorrect : choiceCorrect

  return (
    <article className="space-y-5 rounded-xl border border-line bg-surface p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>
          {mode === 'cloze' ? '例句挖空選字' : mode === 'listen' ? '聽音選中文意思' : '聽寫拼字測驗'}
        </span>
        {v.contexts && <span>{v.part_of_speech}</span>}
      </div>

      {mode === 'cloze' && (
        <div className="space-y-2">
          {clozeSentence ? (
            <>
              <p className="font-mono text-lg leading-8 text-strong">{clozeSentence}</p>
              <p className="text-sm text-muted">{clozeHint}</p>
            </>
          ) : (
            <p className="text-xl text-strong">選出對應「{v.meaning_zh}」的英文單字</p>
          )}
        </div>
      )}

      {mode === 'listen' && (
        <div className="space-y-3">
          <p className="text-base text-fg">點擊播放發音，選出最符合的中文意思：</p>
          <div className="flex items-center gap-3">
            <SpeechButton text={v.word} />
            {resolved && <span className="font-mono text-xl text-strong">{v.word} {v.phonetic}</span>}
          </div>
        </div>
      )}

      {mode === 'spell' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xl text-strong">{v.meaning_zh}</p>
            <SpeechButton text={v.word} />
          </div>
          {showHint && (
            <p className="font-mono text-sm text-muted">
              提示：{v.word[0]}{'_'.repeat(Math.max(1, v.word.length - 1))}（共 {v.word.length} 字母）
            </p>
          )}
          <form onSubmit={submitSpell} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={submitted}
              autoFocus
              placeholder="輸入英文單字…"
              className="min-h-11 flex-1 rounded-xl border border-line bg-bg px-4 font-mono text-base text-strong"
            />
            {!submitted && (
              <>
                <button type="submit" className="min-h-11 rounded-xl bg-accent px-5 text-bg">送出</button>
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="min-h-11 rounded-xl border border-line bg-surface2 px-4 text-sm text-strong"
                >
                  首字母提示
                </button>
              </>
            )}
          </form>
        </div>
      )}

      {mode !== 'spell' && choiceData && (
        <div className="grid gap-3">
          {choiceData.options.map((opt, i) => {
            const isRight = i === choiceData.answerIndex
            const cls =
              picked === null
                ? 'border-line bg-bg hover:bg-surface2'
                : isRight
                  ? 'border-good bg-good-soft'
                  : picked === i
                    ? 'border-warn bg-warn-soft'
                    : 'border-line bg-bg opacity-60'
            return (
              <button
                key={opt}
                type="button"
                disabled={picked !== null}
                onClick={() => pickOption(i)}
                className={`min-h-11 rounded-xl border px-4 py-2 text-left text-base text-strong ${cls}`}
              >
                <span className={mode === 'cloze' ? 'font-mono' : ''}>{opt}</span>
              </button>
            )
          })}
        </div>
      )}

      {resolved && (
        <div className="space-y-3 border-t border-line pt-4">
          <div className={`rounded-xl p-3 text-base ${isCorrect ? 'bg-good-soft text-strong' : 'bg-warn-soft text-warn'}`}>
            {isCorrect
              ? `答對了！${v.word} (${v.meaning_zh})`
              : `正確答案：${v.word} ${v.phonetic} — ${v.meaning_zh}`}
          </div>
          {v.etymology && <p className="text-sm text-muted">{v.etymology}</p>}
          <button
            type="button"
            onClick={() => onAnswer(isCorrect)}
            className="min-h-11 w-full rounded-xl bg-accent px-5 text-bg"
          >
            下一題
          </button>
        </div>
      )}
    </article>
  )
}
