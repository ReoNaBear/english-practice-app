import { getLab } from '../lib/lab'
import { ANCHOR_GAP_DAYS, ANCHOR_NOISE, anchorStatus } from '../lib/anchor'
import type { AnchorForm } from '../lib/exam'
import { todayStr } from '../lib/storage'
import { useProgress } from '../store/ProgressContext'

/** 量尺模考:開始考 A 卷,三個月後考 B 卷,比較真的進步多少 */
export default function AnchorCard({ onStart }: { onStart: (form: AnchorForm) => void }) {
  const { progress } = useProgress()
  const { a, b, wait } = anchorStatus(getLab(progress).exams, todayStr())
  const next: AnchorForm | null = !a ? 'A' : !b ? 'B' : null
  const diff = a && b ? b.score - a.score : 0
  return (
    <section className="space-y-3 rounded-xl border border-line bg-surface2 p-4">
      <h2 className="text-lg text-strong">量尺模考</h2>
      <p className="text-base leading-7 text-fg">
        兩份各 100 題，平常練習都不會出現。現在考 A 卷，大約三個月後考 B 卷，就能看出進步多少。每份只能考一次，請留 60 分鐘不受打擾的時間。
      </p>
      {[a, b].map((e) => e && (
        <p key={e.form} className="text-base text-strong">{e.form} 卷：{e.score} 分（聽力 {e.listening}、閱讀 {e.reading}），{e.date}</p>
      ))}
      {a && b && (
        <p className="rounded-xl bg-accent-soft p-3 text-base leading-7 text-strong">
          {Math.abs(diff) < ANCHOR_NOISE
            ? `兩次相差 ${Math.abs(diff)} 分。100 題的考試，差不到 ${ANCHOR_NOISE} 分可能只是當天手氣，還不能說有變化。`
            : diff > 0 ? `進步了 ${diff} 分，超過手氣會造成的差距，是真的有進步。` : `少了 ${-diff} 分。先想想那天的狀況，再看哪一科掉比較多。`}
        </p>
      )}
      {next === 'B' && wait > 0 && <p className="text-base text-muted">建議再等 {wait} 天考 B 卷，離 A 卷滿 {ANCHOR_GAP_DAYS} 天比較看得出差別。</p>}
      {next && (
        <button type="button" onClick={() => onStart(next)} className={`min-h-11 rounded-xl px-5 ${wait > 0 ? 'border border-line bg-surface text-strong' : 'bg-accent text-bg'}`}>
          {wait > 0 ? '還是現在就考 B 卷' : `開始考 ${next} 卷`}
        </button>
      )}
    </section>
  )
}
