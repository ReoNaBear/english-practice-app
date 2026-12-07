import { useState } from 'react'
import { useProgress } from '../store/ProgressContext'
import { SHIELD_COST, buyShield } from '../lib/gamify'
import { DashCard } from './DashShared'

const BADGE_DEFS = [
  { id: 'bug-free-7', name: 'Bug-Free 連續 7 天', cond: '連續練習 7 天不中斷' },
  { id: 'xp-1000', name: '千分 XP', cond: '累積 1000 XP' },
  { id: 'word-100', name: '百字達人', cond: '學會 100 個單字' },
  { id: 'golden-candidate', name: '金色證書候選人', cond: '預估多益分數達 860' },
]

export function DashBadges() {
  const { progress } = useProgress()
  const unlocked = progress.badges.filter((b) => BADGE_DEFS.some((d) => d.id === b)).length

  return (
    <DashCard title="徽章牆" hint={`已解鎖 ${unlocked} / ${BADGE_DEFS.length}`}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {BADGE_DEFS.map((b) => {
          const got = progress.badges.includes(b.id)
          return (
            <li
              key={b.id}
              className={`rounded-xl p-4 ${
                got ? 'border border-good bg-good-soft' : 'border border-dashed border-line bg-transparent'
              }`}
            >
              <p className={`text-lg ${got ? 'text-strong' : 'text-muted'}`}>{b.name}</p>
              <p className="mt-1 text-base text-muted">{got ? '已解鎖' : `解鎖條件:${b.cond}`}</p>
            </li>
          )
        })}
      </ul>
    </DashCard>
  )
}

export function DashShield() {
  const { progress, update } = useProgress()
  const [notice, setNotice] = useState<{ tone: 'good' | 'muted'; text: string } | null>(null)
  const enough = progress.xp >= SHIELD_COST
  const lack = Math.max(0, SHIELD_COST - progress.xp)

  const exchange = () => {
    if (!enough) return
    update((p) => buyShield(p).progress)
    setNotice({ tone: 'good', text: '已兌換一個週末放空護盾。週末放心休息,連勝不會因此中斷。' })
  }

  return (
    <DashCard title="護盾商店" hint="隔一天沒練習時,護盾會自動頂上,連勝不斷。">
      <dl className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-bg p-4">
          <dt className="text-base text-muted">目前 XP</dt>
          <dd className="mt-1 font-mono text-xl text-strong">{progress.xp}</dd>
        </div>
        <div className="rounded-xl bg-bg p-4">
          <dt className="text-base text-muted">兌換所需</dt>
          <dd className="mt-1 font-mono text-xl text-strong">{SHIELD_COST} XP</dd>
        </div>
        <div className="rounded-xl bg-bg p-4">
          <dt className="text-base text-muted">持有護盾</dt>
          <dd className="mt-1 font-mono text-xl text-strong">{progress.freezeShields} 個</dd>
        </div>
      </dl>

      <button
        type="button"
        onClick={exchange}
        disabled={!enough}
        className={`mt-5 flex min-h-11 w-full items-center justify-center rounded-xl px-4 ${
          enough
            ? 'border border-accent bg-accent-soft text-strong hover:opacity-90'
            : 'cursor-not-allowed bg-surface2 text-muted'
        }`}
      >
        兌換週末放空護盾
      </button>

      {!enough && <p className="mt-3 text-base text-muted">還差 {lack} XP 就能兌換,先去練幾題吧。</p>}
      {notice && (
        <p className={`mt-3 rounded-xl px-4 py-3 text-base ${notice.tone === 'good' ? 'bg-good-soft text-strong' : 'bg-surface2 text-muted'}`}>
          {notice.text}
        </p>
      )}
    </DashCard>
  )
}
