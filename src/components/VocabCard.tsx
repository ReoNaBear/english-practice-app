import type { SessionKind, SessionItem } from '../lib/curriculum'
import { useSpeech, type Accent, type Rate } from '../lib/useSpeech'
import SpeechButton from './SpeechButton'
import { DOMAIN_LABEL, KIND_LABEL } from './VocabLabels'

export type VocabTab = 'toeic' | 'workplace' | 'local'

const KIND_CLASS: Record<SessionKind, string> = {
  new: 'bg-accent-soft text-strong',
  review: 'bg-good-soft text-strong',
  weak: 'bg-surface2 text-info',
  boss: 'bg-warn-soft text-strong',
}

const TABS: { id: VocabTab; label: string }[] = [
  { id: 'toeic', label: '多益例句' },
  { id: 'workplace', label: '職場專業' },
  { id: 'local', label: '美英口語' },
]

// 柔和淡入(≤300ms),不使用 3D 翻轉或閃爍
const FADE_CSS = '@keyframes vocabFade{from{opacity:0}to{opacity:1}}'
const FADE_STYLE = { animation: 'vocabFade 250ms ease-out' } as const

interface Props {
  item: SessionItem
  revealed: boolean
  tab: VocabTab
  onFlip: () => void
  onTab: (t: VocabTab) => void
}

export default function VocabCard({ item, revealed, tab, onFlip, onTab }: Props) {
  const v = item.vocab
  const c = v.contexts
  const tabs = TABS.filter((t) => t.id === 'toeic' || (t.id === 'workplace' ? c?.workplace_pro : c?.local_usage))

  return (
    <article
      onClick={() => { if (!revealed) onFlip() }}
      className={`rounded-xl border border-line bg-surface p-6 md:p-10 min-h-80 ${revealed ? '' : 'cursor-pointer'}`}
    >
      <style>{FADE_CSS}</style>

      {revealed ? (
        <div key="back" style={FADE_STYLE} className="space-y-6">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-2xl text-strong break-all">{v.word}</span>
              <SpeechButton text={v.word} />
              <span className="font-mono text-muted">{v.phonetic}</span>
              {c && <span className="text-sm text-muted">{v.part_of_speech}</span>}
            </div>
            {v.etymology && <p className="text-sm text-muted">{v.etymology}</p>}
          </div>
          <p className="text-xl text-strong">{v.meaning_zh}</p>

          {v.toeic_secondary_meaning && (
            <div className="flex flex-wrap items-start gap-2 rounded-xl bg-warn-soft p-3">
              <span className="rounded-xl bg-surface px-3 py-1 text-sm text-strong">多益一字多義</span>
              <span className="text-base text-fg">{v.toeic_secondary_meaning}</span>
            </div>
          )}

          {v.paraphrases && v.paraphrases.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">同義替換</span>
              {v.paraphrases.map((p) => (
                <span key={p} className="rounded-xl bg-surface2 px-3 py-1 font-mono text-fg">{p}</span>
              ))}
            </div>
          )}

          {tabs.length > 1 && <div role="tablist" className="grid grid-cols-3 gap-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={(e) => { e.stopPropagation(); onTab(t.id) }}
                className={`min-h-11 rounded-xl px-2 text-sm md:text-base ${tab === t.id ? 'bg-accent-soft text-strong' : 'bg-surface2 text-fg'}`}
              >
                {t.label}
              </button>
            ))}
          </div>}

          {c && <div role="tabpanel" className="space-y-4 rounded-xl bg-surface2 p-4 text-base">
            {tab === 'toeic' && <Sentence en={c.toeic_business.en} zh={c.toeic_business.zh} />}
            {tab === 'workplace' && c.workplace_pro && <Sentence en={c.workplace_pro.en} zh={c.workplace_pro.zh} />}
            {tab === 'local' && c.local_usage && (
              <>
                <div>
                  <div className="text-sm text-muted">美式(US)</div>
                  <div className="flex items-start gap-2">
                    <p className="flex-1 font-mono text-lg text-strong">{c.local_usage.us_local}</p>
                    <SpeechButton text={c.local_usage.us_local} accent="en-US" />
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted">英式(UK)</div>
                  <div className="flex items-start gap-2">
                    <p className="flex-1 font-mono text-lg text-strong">{c.local_usage.uk_local}</p>
                    <SpeechButton text={c.local_usage.uk_local} accent="en-GB" />
                  </div>
                </div>
                <div className="rounded-xl bg-good-soft p-3 text-sm text-strong">{c.local_usage.slang_note_zh}</div>
              </>
            )}
          </div>}
        </div>
      ) : (
        <div key="front" style={FADE_STYLE} className="flex min-h-64 flex-col items-center justify-center gap-5 text-center">
          <div className="flex flex-wrap justify-center gap-2 text-sm">
            <span className={`rounded-xl px-3 py-1 ${KIND_CLASS[item.kind]}`}>
              {item.kind === 'boss' ? `${KIND_LABEL.boss}・答對 3 倍 XP` : KIND_LABEL[item.kind]}
            </span>
            {v.domains.map((d) => (
              <span key={d} className="rounded-xl bg-surface2 px-3 py-1 text-fg">{DOMAIN_LABEL[d]}</span>
            ))}
            {c && <span className="rounded-xl bg-surface2 px-3 py-1 text-fg">{v.part_of_speech}</span>}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="break-all font-mono text-4xl text-strong">{v.word}</div>
            <SpeechButton text={v.word} />
          </div>
          <div className="font-mono text-lg text-muted">{v.phonetic}</div>
          <p className="text-sm text-muted">點一下卡片或按空白鍵翻面</p>
        </div>
      )}

      <SpeechControls />
    </article>
  )
}

function Sentence({ en, zh, accent }: { en: string; zh: string; accent?: Accent }) {
  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <p className="flex-1 text-lg leading-relaxed text-strong">{en}</p>
        <SpeechButton text={en} accent={accent} />
      </div>
      <p className="text-fg">{zh}</p>
    </div>
  )
}

const ACCENTS: { id: Accent; label: string }[] = [
  { id: 'en-US', label: '美式' },
  { id: 'en-GB', label: '英式' },
]
const RATES: { id: Rate; label: string }[] = [
  { id: 1, label: '1x' },
  { id: 0.75, label: '0.75x' },
]

/** 口音與語速切換;瀏覽器不支援朗讀時整列不顯示 */
function SpeechControls() {
  const { supported, accent, rate, setAccent, setRate } = useSpeech()
  if (!supported) return null

  const chip = (on: boolean) =>
    `min-h-11 rounded-xl px-3 text-sm ${on ? 'bg-accent-soft text-strong' : 'bg-surface2 text-fg'}`

  return (
    <details className="mt-6 border-t border-line pt-3 text-sm text-muted" onClick={(e) => e.stopPropagation()}>
      <summary className="min-h-11 cursor-pointer py-2">口音與語速設定</summary>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-2">
      <div className="flex items-center gap-2">
        <span>口音</span>
        {ACCENTS.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={accent === a.id}
            onClick={(e) => { e.stopPropagation(); setAccent(a.id) }}
            className={chip(accent === a.id)}
          >
            {a.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span>語速</span>
        {RATES.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={rate === r.id}
            onClick={(e) => { e.stopPropagation(); setRate(r.id) }}
            className={chip(rate === r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>
      </div>
    </details>
  )
}
