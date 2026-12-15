import { useState } from 'react'
import {
  CAT_ITEMS,
  availableCoins,
  buyCatItem,
  catDialogue,
  catStageOf,
  getCompanion,
  petCat,
  renameCat,
  toggleEquipCatItem,
} from '../lib/companion'
import { useProgress } from '../store/ProgressContext'
import CatSprite from './CatSprite'

export default function DashCat() {
  const { progress, update } = useProgress()
  const [purring, setPurring] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [draftName, setDraftName] = useState('')

  const c = getCompanion(progress)
  const coins = availableCoins(progress)
  const { current, next, pct } = catStageOf(progress.estScore)
  const msg = catDialogue(progress)

  const handlePet = () => {
    setPurring(true)
    update((p) => petCat(p))
    window.setTimeout(() => setPurring(false), 700)
  }

  const saveName = () => {
    update((p) => renameCat(p, draftName))
    setEditingName(false)
  }

  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface p-5 md:p-6">
      <div className="flex flex-col items-center gap-4 md:flex-row md:items-start">
        <button
          type="button"
          onClick={handlePet}
          title="摸摸貓咪"
          className="cursor-pointer rounded-xl bg-bg p-2 transition-colors hover:bg-surface2"
        >
          <CatSprite stage={current.id} equipped={c.equipped} purring={purring} />
        </button>

        <div className="w-full flex-1 space-y-3">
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

          <p className="rounded-xl bg-bg px-4 py-3 text-base text-fg">
            {purring ? `呼嚕呼嚕～ ${c.name}好開心！（已摸 ${c.pets} 次）` : msg}
          </p>

          <p className="text-sm text-muted">{current.desc}</p>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>{next ? `距離進化「${next.title}」(${next.minScore} 分)` : '已達成最高進化形態！'}</span>
              <span className="font-mono">{pct}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" onClick={handlePet} className="min-h-11 rounded-xl bg-accent px-4 text-sm text-bg">
              摸摸{c.name}
            </button>
            <button
              type="button"
              onClick={() => setShopOpen((o) => !o)}
              className="min-h-11 rounded-xl border border-line bg-surface2 px-4 text-sm text-strong hover:bg-bg"
            >
              {shopOpen ? '收起喵幣小舖' : `喵幣小舖（裝扮 ${c.unlocked.length}/${CAT_ITEMS.length}）`}
            </button>
          </div>
        </div>
      </div>

      {shopOpen && (
        <div className="space-y-3 border-t border-line pt-4">
          <p className="text-sm text-muted">每累積 5 XP 自動獲得 1 喵幣，幫{c.name}買配件一起陪考吧！</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CAT_ITEMS.map((item) => {
              const owned = c.unlocked.includes(item.id)
              const worn = c.equipped.includes(item.id)
              const canBuy = coins >= item.cost
              return (
                <div key={item.id} className="flex flex-col justify-between gap-2 rounded-xl border border-line bg-bg p-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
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
