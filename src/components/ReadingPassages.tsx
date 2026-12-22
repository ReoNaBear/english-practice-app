import { useState } from 'react'
import type { GrammarHighlight, Passage } from '../types'
import SpeechButton from './SpeechButton'
import WordLookup, { Words } from './WordLookup'

export interface StructureTag {
  label: string
  text: string
}

const TAG_RE = /\[([^[\]:]+):\s*([^[\]]*)\]/g

/** 解析 structure 字串中的 [S: ..] [V: ..] 標籤 */
export function parseStructure(structure: string): StructureTag[] {
  return [...structure.matchAll(TAG_RE)].map((m) => ({ label: m[1].trim(), text: m[2].trim() }))
}

const TAG_BG: Record<string, string> = {
  S: 'bg-accent-soft',
  V: 'bg-good-soft',
  O: 'bg-warn-soft',
}

export function tagBg(label: string): string {
  return TAG_BG[label] ?? 'bg-surface2'
}

export interface TextSegment {
  text: string
  highlight?: GrammarHighlight
}

/** 依 grammar_highlights 的 sentence 把原文切段;找不到的句子略過 */
export function splitByHighlights(text: string, highlights: GrammarHighlight[]): TextSegment[] {
  const found: { start: number; end: number; hl: GrammarHighlight }[] = []
  for (const hl of highlights) {
    if (!hl.sentence) continue
    const start = text.indexOf(hl.sentence)
    if (start >= 0) found.push({ start, end: start + hl.sentence.length, hl })
  }
  found.sort((a, b) => a.start - b.start)

  const segs: TextSegment[] = []
  let cursor = 0
  for (const f of found) {
    if (f.start < cursor) continue
    if (f.start > cursor) segs.push({ text: text.slice(cursor, f.start) })
    segs.push({ text: text.slice(f.start, f.end), highlight: f.hl })
    cursor = f.end
  }
  if (cursor < text.length) segs.push({ text: text.slice(cursor) })
  return segs
}

interface Props {
  passages: Passage[]
  showZh: boolean
  showHighlights: boolean
  /** 模擬考場模式:隱藏原文標示並禁止選字 */
  examMode?: boolean
}

export default function ReadingPassages({ passages, showZh, showHighlights, examMode = false }: Props) {
  const [idx, setIdx] = useState(0)
  const passage = passages[idx]
  if (!passage) return null
  const segments = splitByHighlights(passage.content_en, passage.grammar_highlights)
  const body = (
    <p className="text-lg leading-8 text-strong">
      {segments.map((s, i) =>
        s.highlight && !examMode ? (
          <span
            key={i}
            className="rounded-sm bg-accent-soft/60 underline decoration-accent decoration-2 underline-offset-4"
          >
            <Words text={s.text} />
          </span>
        ) : (
          <span key={i}>{examMode ? s.text : <Words text={s.text} />}</span>
        ),
      )}
    </p>
  )

  return (
    <section className="space-y-4">
      {passages.length > 1 && (
        <div role="tablist" className="flex flex-wrap gap-2">
          {passages.map((ps, i) => (
            <button
              key={i}
              role="tab"
              aria-selected={i === idx}
              onClick={() => setIdx(i)}
              className={`min-h-11 rounded-xl border px-4 text-base ${
                i === idx ? 'border-accent bg-accent-soft text-strong' : 'border-line bg-surface text-fg'
              }`}
            >
              篇 {i + 1} · {ps.type}
            </button>
          ))}
        </div>
      )}

      <article
        className={`space-y-4 rounded-xl border border-line bg-surface p-5 md:p-6 ${examMode ? 'select-none' : ''}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-block rounded-md bg-surface2 px-2 py-0.5 font-mono text-sm text-muted">
            {passage.type}
          </span>
          <SpeechButton text={passage.content_en} />
        </div>
        {examMode ? body : <WordLookup key={idx}>{body}</WordLookup>}
        {showZh && (
          <p className="border-t border-line pt-4 text-lg leading-8 text-fg">{passage.content_zh}</p>
        )}
      </article>

      {showHighlights && passage.grammar_highlights.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-base text-strong">長難句主幹拆解</h3>
          {passage.grammar_highlights.map((h, i) => (
            <div key={i} className="space-y-3 rounded-xl border border-line bg-surface p-4">
              <p className="text-base leading-7 text-fg">{h.sentence}</p>
              <div className="flex flex-wrap gap-2">
                {parseStructure(h.structure).map((t, j) => (
                  <span
                    key={j}
                    className={`rounded-lg px-2 py-1 font-mono text-sm text-strong ${tagBg(t.label)}`}
                  >
                    <span className="text-muted">{t.label}:</span> {t.text}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
