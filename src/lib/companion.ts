import type { CompanionState, UserProgress } from '../types'
import { todayStr } from './storage'

export type CatStageId = 'newborn' | 'kitten' | 'curious' | 'junior' | 'growing' | 'adult' | 'mature' | 'pro' | 'veteran' | 'king'

export interface CatStage {
  id: CatStageId
  minScore: number
  title: string
  desc: string
}

export const CAT_STAGES: CatStage[] = [
  { id: 'newborn', minScore: 0, title: '小小幼貓', desc: '剛開始認識世界的小貓，陪你踏出第一步。' },
  { id: 'kitten', minScore: 100, title: '學步幼貓', desc: '開始探索身邊的新事物。' },
  { id: 'curious', minScore: 200, title: '好奇幼貓', desc: '越來越好奇，也越來越有精神。' },
  { id: 'junior', minScore: 300, title: '少年貓', desc: '長大了一點，正陪你建立學習習慣。' },
  { id: 'growing', minScore: 400, title: '成長中的貓', desc: '每天練習，也每天長大一點。' },
  { id: 'adult', minScore: 500, title: '年輕成貓', desc: '一步步長成可靠的讀書夥伴。' },
  { id: 'mature', minScore: 600, title: '穩重成貓', desc: '陪你挑戰更長的文章與對話。' },
  { id: 'pro', minScore: 700, title: '熟練的夥伴', desc: '一起累積的練習已經很可觀。' },
  { id: 'veteran', minScore: 800, title: '資深大貓', desc: '離下一個目標越來越近了。' },
  { id: 'king', minScore: 900, title: '900+ 大貓', desc: '一路陪你走到多益 900 分以上！' },
]

export interface CatItem {
  id: string
  name: string
  cost: number
  desc: string
}

export const CAT_ITEMS: CatItem[] = [
  { id: 'scarf', name: '學院風領巾', cost: 30, desc: '保暖又有精神的小領巾' },
  { id: 'glasses', name: '學霸圓眼鏡', cost: 60, desc: '看 Part 7 長篇文章必備' },
  { id: 'headphones', name: '降噪聽力耳機', cost: 100, desc: '聽清四國口音的秘密武器' },
  { id: 'coffee', name: '手沖熱拿鐵', cost: 150, desc: '下班刷題提神用（貓咪只負責聞香）' },
  { id: 'suitcase', name: '外派登機箱', cost: 220, desc: '準備隨時出發去海外出差' },
  { id: 'crown', name: '金色小皇冠', cost: 350, desc: '邁向 900+ 的王者象徵' },
]

export function defaultCompanion(): CompanionState {
  return { name: '小橘', spent: 0, unlocked: [], equipped: [], pets: 0 }
}

export function getCompanion(p: Pick<UserProgress, 'companion'>): CompanionState {
  return p.companion ?? defaultCompanion()
}

export function catStageOf(estScore: number): { current: CatStage; next: CatStage | null; pct: number } {
  let idx = 0
  for (let i = 0; i < CAT_STAGES.length; i++) {
    if (estScore >= CAT_STAGES[i].minScore) idx = i
  }
  const current = CAT_STAGES[idx]
  const next = CAT_STAGES[idx + 1] ?? null
  if (!next) return { current, next: null, pct: 100 }
  const floor = current.minScore
  const pct = Math.min(100, Math.max(0, Math.round(((estScore - floor) / (next.minScore - floor)) * 100)))
  return { current, next, pct }
}

/** 可用喵幣 = 累計 XP / 5 - 已花費 */
export function availableCoins(p: Pick<UserProgress, 'xp' | 'companion'>): number {
  const earned = Math.floor(p.xp / 5)
  const spent = getCompanion(p).spent
  return Math.max(0, earned - spent)
}

export function buyCatItem(p: UserProgress, itemId: string): UserProgress | null {
  const item = CAT_ITEMS.find((x) => x.id === itemId)
  if (!item) return null
  const c = getCompanion(p)
  if (c.unlocked.includes(itemId)) return null
  if (availableCoins(p) < item.cost) return null
  return {
    ...p,
    companion: {
      ...c,
      spent: c.spent + item.cost,
      unlocked: [...c.unlocked, itemId],
      equipped: [...c.equipped, itemId],
    },
  }
}

export function toggleEquipCatItem(p: UserProgress, itemId: string): UserProgress {
  const c = getCompanion(p)
  if (!c.unlocked.includes(itemId)) return p
  const has = c.equipped.includes(itemId)
  return {
    ...p,
    companion: {
      ...c,
      equipped: has ? c.equipped.filter((x) => x !== itemId) : [...c.equipped, itemId],
    },
  }
}

export function petCat(p: UserProgress): UserProgress {
  const c = getCompanion(p)
  return { ...p, companion: { ...c, pets: c.pets + 1 } }
}

export function renameCat(p: UserProgress, name: string): UserProgress {
  const clean = name.trim().slice(0, 12)
  if (!clean) return p
  const c = getCompanion(p)
  return { ...p, companion: { ...c, name: clean } }
}

export type CatPose = 'sit' | 'wave' | 'loaf' | 'stretch' | 'yarn'
export const CAT_POSES: CatPose[] = ['sit', 'wave', 'yarn', 'stretch', 'loaf']

/** 剛打開時的姿勢:深夜在睡覺、今天練很多就玩毛線、有練就揮手、早上還沒開始就伸懶腰 */
export function catPoseFor(todayDone: number, hour: number): CatPose {
  if (hour >= 23 || hour < 5) return 'loaf'
  if (todayDone >= 20) return 'yarn'
  if (todayDone > 0) return 'wave'
  return hour < 11 ? 'stretch' : 'sit'
}

export function catDialogue(p: Pick<UserProgress, 'estScore' | 'streak' | 'heatmap' | 'companion'>, today: string = todayStr()): string {
  const c = getCompanion(p)
  const todayDone = p.heatmap[today] ?? 0
  if (p.estScore >= 900) return `喵嗚！${c.name}已經陪你登上 900+ 巔峰了，今天也來保持手感吧！`
  if (todayDone >= 20) return `今天已經練了 ${todayDone} 題，${c.name}覺得你超強，記得喝水休息喔！`
  if (todayDone > 0) return `太棒了，今天已經推進 ${todayDone} 題！再多餵我幾題就離進化更近了喵～`
  if (p.streak >= 3) return `已經連續 ${p.streak} 天一起唸書了！今天就算累，做個 5 題也很讚喔。`
  if (p.estScore < 100) return `喵…我是小小的${c.name}，一起從音標或 Stage 0 單字開始吧！`
  return `嗨！我是${c.name}，今天想先練單字、聽力還是閱讀呢？`
}
