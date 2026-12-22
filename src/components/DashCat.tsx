import { useEffect, useRef, useState } from 'react'
import {
  CAT_ITEMS,
  CAT_POSES,
  availableCoins,
  buyCatItem,
  catDialogue,
  catPoseFor,
  catStageOf,
  getCompanion,
  petCat,
  renameCat,
  toggleEquipCatItem,
} from '../lib/companion'
import CatArt, { CatItemIcon } from './CatArt'
import { useProgress } from '../store/ProgressContext'
import { CAT_STAGES } from '../lib/companion'
import { todayStr } from '../lib/storage'

export default function DashCat() {
  const { progress, update } = useProgress()
  const [purring, setPurring] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [previewScore, setPreviewScore] = useState<number | null>(null)
  const [pose, setPose] = useState(() => CAT_POSES.indexOf(catPoseFor(progress.heatmap[todayStr()] ?? 0, new Date().getHours())))
  const petTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(petTimer.current), [])

  const c = getCompanion(progress)
  const coins = availableCoins(progress)
  const { current, next, pct } = catStageOf(progress.estScore)
  const msg = catDialogue(progress)
  const displayStage = previewScore === null ? current : catStageOf(previewScore).current

  const handlePet = () => {
    setPurring(true)
    setPose((currentPose) => (currentPose + 1) % CAT_POSES.length)
    update((p) => petCat(p))
    window.clearTimeout(petTimer.current)
    petTimer.current = window.setTimeout(() => setPurring(false), 1800)
  }

  const saveName = () => {
    update((p) => renameCat(p, draftName))
    setEditingName(false)
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
      <div className="grid md:grid-cols-[240px_1fr]">
        <button
          type="button"
          onClick={handlePet}
          title="摸摸貓咪"
          aria-label={`摸摸${c.name}`}
          className="relative flex h-64 items-end justify-center overflow-hidden bg-[#e6e9dc] px-2 pt-10 transition-colors hover:bg-[#dfe6d8] md:h-full md:min-h-72"
        >
          <span className="absolute left-4 top-3 rounded-full bg-surface/80 px-3 py-1 text-xs font-medium text-strong">一起慢慢長大</span>
          <CatArt stage={CAT_STAGES.indexOf(displayStage)} pose={CAT_POSES[pose]} items={c.equipped} happy={purring} />
          {purring && <span aria-hidden="true" className="cat-affection">♥</span>}
          <span className="absolute bottom-2 right-3 rounded-full bg-surface/85 px-2 py-1 text-xs text-strong">摸摸・換姿勢</span>
        </button>

        <div className="w-full space-y-3 p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={12}
                    placeholder="輸入名字"
                    className="min-h-11 rounded-xl border border-line bg-bg px-3 text-base text-strong"
                  />
                  <button type="button" onClick={saveName} className="min-h-11 rounded-xl bg-accent px-3 text-sm text-bg">
                    確定
                  </button>
                </div>
              ) : (
                <>
                  <h2 className="text-xl font-semibold text-strong">{c.name}</h2>
                  <button
                    type="button"
                    onClick={() => { setDraftName(c.name); setEditingName(true) }}
                    className="text-xs text-muted underline"
                  >
                    改名
                  </button>
                </>
              )}
              <span className="rounded-lg bg-accent-soft px-2.5 py-0.5 text-xs text-strong">
                {current.title}
              </span>
            </div>

            <span className="font-mono text-sm text-strong">喵幣 {coins}</span>
          </div>

          <p className="h-28 overflow-y-auto rounded-2xl bg-bg px-4 py-3 text-sm text-fg sm:h-24">
            {purring ? `呼嚕呼嚕～ ${c.name}好開心！（已摸 ${c.pets} 次）` : msg}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted"><span>連續學習 <strong className="text-strong">{progress.streak} 天</strong></span><span>今天已練 <strong className="text-strong">{progress.heatmap[todayStr()] ?? 0} 題</strong></span></div>

          {c.equipped.length > 0 && <p className="text-xs text-muted">已穿戴：{CAT_ITEMS.filter((item) => c.equipped.includes(item.id)).map((item) => item.name).join('、')}</p>}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>{next ? `下一階段：${next.title}` : '已達成最高進化形態！'}</span>
              <span className="font-mono">{pct}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>
            {next && <p className="text-xs text-muted">預估 {progress.estScore} 分 / {next.minScore} 分・還差 {Math.max(0, next.minScore - progress.estScore)} 分</p>}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={handlePet} className="min-h-11 rounded-xl bg-accent px-3 text-sm text-bg">
              摸摸{c.name}
            </button>
            <button
              type="button"
              onClick={() => setShopOpen((o) => !o)}
              aria-expanded={shopOpen}
              className="min-h-11 rounded-xl border border-line bg-surface2 px-3 text-sm text-strong hover:bg-bg"
            >
              {shopOpen ? '收起裝扮' : `裝扮小舖 ${c.unlocked.length}/${CAT_ITEMS.length}`}
            </button>
          </div>
          <label className="flex flex-wrap items-center gap-2 text-sm text-muted">預覽成長階段
            <select value={previewScore === null ? '' : previewScore} onChange={(e) => { setPreviewScore(e.target.value === '' ? null : Number(e.target.value)); setPose(0) }} className="min-h-11 rounded-xl border border-line bg-bg px-3 text-strong">
              <option value="">目前階段</option>
              {CAT_STAGES.map((stage) => <option key={stage.id} value={stage.minScore}>{stage.minScore} 分・{stage.title}</option>)}
            </select>
          </label>
          <details className="text-xs text-muted"><summary className="cursor-pointer py-1">查看成長階段</summary><p className="pt-1">{current.desc}</p><p className="pt-1">{CAT_STAGES.map((stage) => `${stage.minScore} 分 ${stage.title}`).join(' · ')}</p></details>
        </div>
      </div>

      {shopOpen && (
        <div className="space-y-3 border-t border-line p-4 md:p-6">
          <p className="text-sm text-muted">每累積 5 XP 自動獲得 1 喵幣，幫{c.name}買配件一起陪考吧！</p>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
            {CAT_ITEMS.map((item) => {
              const owned = c.unlocked.includes(item.id)
              const worn = c.equipped.includes(item.id)
              const canBuy = coins >= item.cost
              return (
                <div key={item.id} className="flex flex-col justify-between gap-2 rounded-xl border border-line bg-bg p-3">
                  <div>
                    <CatItemIcon id={item.id} />
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-strong">{item.name}</span>
                      <span className="font-mono text-xs text-muted">{owned ? '已擁有' : `${item.cost} 喵幣`}</span>
                    </div>
                    <p className="mt-1 text-xs text-fg">{item.desc}</p>
                  </div>
                  {owned ? (
                    <button
                      type="button"
                      onClick={() => update((p) => toggleEquipCatItem(p, item.id))}
                      className={`min-h-11 rounded-xl px-3 text-sm ${
                        worn ? 'bg-good-soft text-strong' : 'border border-line bg-surface text-fg'
                      }`}
                    >
                      {worn ? '穿戴中（點擊卸下）' : '點擊穿戴'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => update((p) => buyCatItem(p, item.id) ?? p)}
                      className="min-h-11 rounded-xl bg-accent px-3 text-sm text-bg disabled:opacity-40"
                    >
                      {canBuy ? `購買（${item.cost} 喵幣）` : `還差 ${item.cost - coins} 喵幣`}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
