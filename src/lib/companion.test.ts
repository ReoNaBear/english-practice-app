import { describe, expect, it } from 'vitest'
import { defaultProgress } from './storage'
import { availableCoins, buyCatItem, catDialogue, catStageOf, petCat, renameCat, toggleEquipCatItem } from './companion'

describe('小貓咪養成系統', () => {
  it('依預估多益分數每 100 分成長一階', () => {
    expect(catStageOf(0).current.id).toBe('newborn')
    expect(catStageOf(0).pct).toBe(0)
    expect(catStageOf(99).current.id).toBe('newborn')
    expect(catStageOf(100).current.id).toBe('kitten')
    expect(catStageOf(225).pct).toBe(25)
    expect(catStageOf(300).current.id).toBe('junior')
    expect(catStageOf(500).current.id).toBe('adult')
    expect(catStageOf(800).current.id).toBe('veteran')
    expect(catStageOf(900).current.id).toBe('king')
    expect(catStageOf(900).next).toBeNull()
  })

  it('可用喵幣由 XP 換算，購買配件後自動扣款並穿戴', () => {
    const p = { ...defaultProgress(), xp: 200 } // 40 喵幣
    expect(availableCoins(p)).toBe(40)

    const p2 = buyCatItem(p, 'scarf')! // 30 喵幣
    expect(p2).not.toBeNull()
    expect(availableCoins(p2)).toBe(10)
    expect(p2.companion!.unlocked).toContain('scarf')
    expect(p2.companion!.equipped).toContain('scarf')

    // 錢不夠無法買 60 喵幣的眼鏡
    expect(buyCatItem(p2, 'glasses')).toBeNull()

    // 卸下與重新穿戴
    const p3 = toggleEquipCatItem(p2, 'scarf')
    expect(p3.companion!.equipped).not.toContain('scarf')
  })

  it('撫摸、改名與情境對話正常運作', () => {
    const p = renameCat(petCat(defaultProgress()), '麻糬')
    expect(p.companion!.pets).toBe(1)
    expect(p.companion!.name).toBe('麻糬')
    expect(catDialogue(p, '2026-12-15')).toContain('麻糬')
  })
})
