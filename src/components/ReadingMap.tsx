import type { Reading } from '../types'

export interface ChapterMeta {
  chapter: 1 | 2 | 3 | 4
  name: string
  desc: string
}

export const CHAPTERS: ChapterMeta[] = [
  { chapter: 1, name: '新手村', desc: '短訊息與聊天紀錄:Slack 對話、請假訊息、系統維護通知' },
  { chapter: 2, name: '職場日常', desc: '商業書信與公告:出貨延遲信、Release Notes、資安通知' },
  { chapter: 3, name: '進階實戰', desc: '多益 Part 7 單篇閱讀:客訴信、產品說明書、海外醫療保險指南' },
  { chapter: 4, name: '外派魔王關', desc: '雙篇/三篇交叉比對:Bug 回報、Root Cause 分析、賠償協議' },
]

type DoneMap = Record<string, { best: number; total: number }>

/** 第 1 章永遠開放;之後每章需前一章至少完成一半關卡 */
export function isChapterUnlocked(chapter: number, readings: Reading[], readingDone: DoneMap): boolean {
  if (chapter <= 1) return true
  const prev = readings.filter((r) => r.chapter === chapter - 1)
  if (prev.length === 0) return true
  const done = prev.filter((r) => readingDone[r.id]).length
  return done * 2 >= prev.length
}

export function estMinutes(seconds: number): number {
  return Math.max(1, Math.round(seconds / 60))
}

interface Props {
  readings: Reading[]
  readingDone: DoneMap
  onOpen: (id: string) => void
}

export default function ReadingMap({ readings, readingDone, onOpen }: Props) {
  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl text-strong">閱讀闖關</h1>
        <p className="text-base text-fg">依章節循序挑戰,完成前一章一半的關卡即可開啟下一章。</p>
      </header>

      {CHAPTERS.map((ch) => {
        const levels = readings.filter((r) => r.chapter === ch.chapter)
        const unlocked = isChapterUnlocked(ch.chapter, readings, readingDone)
        const doneCount = levels.filter((r) => readingDone[r.id]).length
        const prevName = CHAPTERS.find((c) => c.chapter === ch.chapter - 1)?.name

        return (
          <section key={ch.chapter} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl text-strong">
                第 {ch.chapter} 章 · {ch.name}
              </h2>
              <span className="text-sm text-muted">
                已完成 {doneCount} / {levels.length} 關
              </span>
            </div>
            <p className="text-base text-fg">{ch.desc}</p>

            {!unlocked ? (
              <div className="rounded-xl border border-dashed border-line bg-surface2 px-4 py-4 text-base leading-7 text-fg">
                尚未開放。完成第 {ch.chapter - 1} 章「{prevName}」的一半關卡後即可挑戰本章(共 {levels.length} 關)。
              </div>
            ) : levels.length === 0 ? (
              <div className="rounded-xl border border-line bg-surface px-4 py-4 text-base text-fg">尚無關卡</div>
            ) : (
              <ul className="space-y-3">
                {levels.map((r) => {
                  const done = readingDone[r.id]
                  return (
                    <li key={r.id}>
                      <button
                        onClick={() => onOpen(r.id)}
                        className="min-h-11 w-full space-y-2 rounded-xl border border-line bg-surface p-4 text-left hover:bg-surface2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-lg text-strong">{r.title}</span>
                          {done ? (
                            <span className="rounded-lg bg-good-soft px-2 py-1 text-sm text-strong">
                              已完成 · 最佳 {done.best} / {done.total}
                            </span>
                          ) : (
                            <span className="rounded-lg bg-surface2 px-2 py-1 text-sm text-muted">未挑戰</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-x-4 text-sm text-fg">
                          <span>約 {estMinutes(r.estimated_seconds)} 分鐘</span>
                          <span>難度 {r.difficulty} / 5</span>
                          <span>{r.questions.length} 題</span>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
