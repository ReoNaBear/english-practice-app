import type { ListeningPart } from '../types'

export const SCENES = { off: '安靜', cafe: '咖啡廳', station: '車站', street: '街道' } as const
export type Scene = keyof typeof SCENES
export type NoiseLevel = 'low' | 'high'
export interface NoiseSetting { scene: Scene; level: NoiseLevel }

const KEY = 'devtoeic_noise'
export function loadNoise(): NoiseSetting {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<NoiseSetting> | null
    if (v?.scene && v.scene in SCENES) return { scene: v.scene, level: v.level === 'high' ? 'high' : 'low' }
  } catch {
    /* 讀不到就用安靜 */
  }
  return { scene: 'off', level: 'low' }
}
export function saveNoise(v: NoiseSetting): void {
  try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* 存不了就只有這次有效 */ }
}

export const noiseFile = (v: NoiseSetting): string | null => (v.scene === 'off' ? null : `audio/bg_${v.scene}_${v.level}.mp3`)
/** 離線下載用 */
export const NOISE_FILES = (['cafe', 'station', 'street'] as const).flatMap((s) => [`audio/bg_${s}_low.mp3`, `audio/bg_${s}_high.mp3`])

let el: HTMLAudioElement | null = null
/** 要在按下播放的當下呼叫,手機才會允許兩個聲音一起放 */
export function playNoise(v: NoiseSetting): void {
  stopNoise()
  const file = noiseFile(v)
  if (!file) return
  el = new Audio(`./${file}`)
  el.loop = true
  // 背景音放不出來不影響作答
  void el.play().catch(() => {})
}
export function stopNoise(): void {
  el?.pause()
  el = null
}

/** 「每題不同」的語速:同一題固定,重播不會變 */
const MIX = [0.9, 1, 1.1, 1.2, 1.3]
export function rateFor(rate: number | 'mix', set: { id: string; part: ListeningPart } | undefined): number {
  if (rate !== 'mix') return rate
  return MIX[(Number(set?.id.slice(-3)) * 7 + (set?.part ?? 0)) % MIX.length || 0]
}
