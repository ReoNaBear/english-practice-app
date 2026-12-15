import { useProgress } from '../store/ProgressContext'
import { xpForLevel } from '../lib/gamify'
import { estimateSectionScores } from '../lib/score'
import { GRAMMAR_LESSONS } from '../data/grammar_lessons'
import { domainWeights, phaseOf } from '../lib/curriculum'
import { DOMAINS } from '../types'
import { DOMAIN_LABEL, PHASE_NAME, PHASE_RANGE, levelStartXp } from './DashShared'

function greeting(hour: number): string {
  if (hour < 5) return '夜深了'
  if (hour < 12) return '早安'
  if (hour < 18) return '午安'
  return '晚安'
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-bg p-4">
      <p className="text-base text-muted">{label}</p>
      <p className="mt-1 font-mono text-xl text-strong">{value}</p>
    </div>
  )
}

export default function DashStatus() {
  const { progress } = useProgress()
  const phase = phaseOf(progress.level)
  const weights = domainWeights(phase)
  const mix = DOMAINS.filter((d) => weights[d] > 0)
    .sort((a, b) => weights[b] - weights[a])
    .map((d) => `${DOMAIN_LABEL[d]} ${Math.round(weights[d] * 1000) / 10}%`)
    .join('・')

  const need = xpForLevel(progress.level)
  const into = Math.min(need, Math.max(0, progress.xp - levelStartXp(progress.level)))
  const ratio = Math.round((into / need) * 100)
  const sections = estimateSectionScores(progress)
  const grammarDone = progress.grammarLessonsDone?.length ?? 0

  return (
    <header className="rounded-xl border border-line bg-surface p-5 md:p-8">
      <p className="text-base text-muted">{greeting(new Date().getHours())}</p>
      <h1 className="mt-1 text-2xl text-strong md:text-3xl">今天來練一下英文吧</h1>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <Stat label="連勝" value={`${progress.streak} 天`} />
        <Stat label="護盾" value={`${progress.freezeShields} 個`} />
        <Stat label="等級" value={`Lv.${progress.level}`} />
      </div>

      <div className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-base">
          <span>還差 {need - into} XP 升到 Lv.{progress.level + 1}</span>
          <span className="font-mono text-muted">{into} / {need} XP</span>
        </div>
        <div
          role="progressbar"
          aria-label="升級進度"
          aria-valuemin={0}
          aria-valuemax={need}
          aria-valuenow={into}
          className="mt-2 h-3 overflow-hidden rounded-full bg-surface2"
        >
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${ratio}%` }} />
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-1 border-t border-line pt-6">
        <p className="text-base text-muted">預估多益分數（滿分 990）</p>
        <p className="font-mono text-6xl leading-none text-strong md:text-7xl">{progress.estScore}</p>
        <div className="mt-2 flex flex-wrap gap-4 text-sm text-fg">
          <span>聽力 <strong className="font-mono text-strong">{sections.listening}</strong> / 495</span>
          <span>閱讀 <strong className="font-mono text-strong">{sections.reading}</strong> / 495</span>
          <span>基礎文法 <strong className="font-mono text-strong">{grammarDone}</strong> / {GRAMMAR_LESSONS.length} 單元</span>
        </div>
        <p className="mt-3 text-base">
          目前階段:{PHASE_NAME[phase]}({PHASE_RANGE[phase]})
        </p>
        <p className="text-base text-muted">本階段領域配比:{mix}</p>
      </div>
    </header>
  )
}
