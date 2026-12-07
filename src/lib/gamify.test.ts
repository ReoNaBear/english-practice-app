import { describe, expect, it } from 'vitest'
import type { UserProgress } from '../types'
import { defaultProgress, todayStr } from './storage'
import {
  addXp,
  buyShield,
  checkBadges,
  comboMessage,
  estScoreFromLevel,
  levelFromXp,
  markMilestone,
  milestoneDue,
  recordAnswer,
  survivalSet,
  touchStreak,
  wrongMessage,
  xpForLevel,
} from './gamify'

/** 本地時間正午,避免時區/DST 造成日期偏移 */
const day = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d, 12, 0, 0)
}

/** 深度凍結,若函式嘗試修改輸入會在 strict mode 下拋錯 */
function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    Object.values(o as Record<string, unknown>).forEach(deepFreeze)
    Object.freeze(o)
  }
  return o
}

function base(overrides: Partial<UserProgress> = {}): UserProgress {
  return { ...defaultProgress(), ...overrides }
}

function srsWithReps(n: number): UserProgress['srs'] {
  const srs: UserProgress['srs'] = {}
  for (let i = 0; i < n; i++) {
    srs[`vocab_${i}`] = { ease: 2.5, interval: 1, reps: 1, due: 0, lapses: 0, seen: 1 }
  }
  return srs
}

describe('XP 與等級', () => {
  it('xpForLevel 依公式遞增', () => {
    expect(xpForLevel(1)).toBe(100)
    expect(xpForLevel(2)).toBe(140)
    expect(xpForLevel(10)).toBe(100 + 9 * 40)
  })

  it('levelFromXp 以累積 XP 計算等級', () => {
    expect(levelFromXp(0)).toBe(1)
    expect(levelFromXp(99)).toBe(1)
    expect(levelFromXp(100)).toBe(2) // Lv1 -> Lv2 需 100
    expect(levelFromXp(239)).toBe(2)
    expect(levelFromXp(240)).toBe(3) // 100 + 140
  })

  it('estScoreFromLevel 對應錨點並為 5 的倍數、上限 990', () => {
    expect(estScoreFromLevel(1)).toBe(300)
    expect(estScoreFromLevel(10)).toBe(550)
    expect(estScoreFromLevel(25)).toBe(750)
    expect(estScoreFromLevel(40)).toBe(860)
    expect(estScoreFromLevel(100)).toBe(990)
    for (let lv = 1; lv <= 80; lv++) expect(estScoreFromLevel(lv) % 5).toBe(0)
  })

  it('addXp 加 XP、重算等級與分數,並回報升級', () => {
    const p = base()
    const r1 = addXp(p, 50)
    expect(r1.progress.xp).toBe(50)
    expect(r1.progress.level).toBe(1)
    expect(r1.leveledUp).toBe(false)

    const r2 = addXp(r1.progress, 60)
    expect(r2.progress.xp).toBe(110)
    expect(r2.progress.level).toBe(2)
    expect(r2.progress.estScore).toBe(estScoreFromLevel(2))
    expect(r2.leveledUp).toBe(true)
  })

  it('addXp 不修改輸入', () => {
    const p = deepFreeze(base({ xp: 10 }))
    const { progress } = addXp(p, 500)
    expect(progress).not.toBe(p)
    expect(p.xp).toBe(10)
  })
})

describe('連勝 touchStreak', () => {
  it('同日不變', () => {
    const p = base({ streak: 3, lastActiveDate: '2026-12-07' })
    const r = touchStreak(p, day('2026-12-07'))
    expect(r.streak).toBe(3)
    expect(r.lastActiveDate).toBe('2026-12-07')
    expect(r).not.toBe(p)
  })

  it('昨天有練習則 +1', () => {
    const r = touchStreak(base({ streak: 3, lastActiveDate: '2026-12-06' }), day('2026-12-07'))
    expect(r.streak).toBe(4)
    expect(r.lastActiveDate).toBe('2026-12-07')
  })

  it('跨月邊界也正確 +1', () => {
    const r = touchStreak(base({ streak: 2, lastActiveDate: '2026-11-30' }), day('2026-12-01'))
    expect(r.streak).toBe(3)
  })

  it('隔一天且有護盾:消耗 1 護盾並 +1', () => {
    const r = touchStreak(base({ streak: 5, freezeShields: 2, lastActiveDate: '2026-12-05' }), day('2026-12-07'))
    expect(r.streak).toBe(6)
    expect(r.freezeShields).toBe(1)
    expect(r.lastActiveDate).toBe('2026-12-07')
  })

  it('隔一天無護盾:連勝中斷重設為 1', () => {
    const r = touchStreak(base({ streak: 5, freezeShields: 0, lastActiveDate: '2026-12-05' }), day('2026-12-07'))
    expect(r.streak).toBe(1)
    expect(r.freezeShields).toBe(0)
  })

  it('久未練習(隔多天)即使有護盾也重設', () => {
    const r = touchStreak(base({ streak: 5, freezeShields: 3, lastActiveDate: '2026-12-01' }), day('2026-12-07'))
    expect(r.streak).toBe(1)
    expect(r.freezeShields).toBe(3)
  })

  it('首次練習設為 1', () => {
    const r = touchStreak(base(), day('2026-12-07'))
    expect(r.streak).toBe(1)
    expect(r.lastActiveDate).toBe('2026-12-07')
  })

  it('預設 now 使用今天', () => {
    const r = touchStreak(base())
    expect(r.lastActiveDate).toBe(todayStr())
  })

  it('不修改輸入', () => {
    const p = deepFreeze(base({ streak: 2, lastActiveDate: '2026-12-06' }))
    expect(() => touchStreak(p, day('2026-12-07'))).not.toThrow()
    expect(p.streak).toBe(2)
  })
})

describe('recordAnswer', () => {
  const now = day('2026-12-07')

  it('答對:領域統計、熱力圖、XP 10、連勝', () => {
    const p = base({ lastActiveDate: '2026-12-06', streak: 1 })
    const r = recordAnswer(p, { correct: true, domains: ['TOEIC_Core', 'Cyber_CS'], combo: 1 }, now)
    expect(r.domainStats.TOEIC_Core).toEqual({ right: 1, total: 1 })
    expect(r.domainStats.Cyber_CS).toEqual({ right: 1, total: 1 })
    expect(r.domainStats.BioTech).toEqual({ right: 0, total: 0 })
    expect(r.heatmap['2026-12-07']).toBe(1)
    expect(r.xp).toBe(10)
    expect(r.streak).toBe(2)
  })

  it('答錯:領域 total+1 不加 right、XP 2、不扣連勝', () => {
    const p = base({ lastActiveDate: '2026-12-06', streak: 4, xp: 0 })
    const r = recordAnswer(p, { correct: false, domains: ['Software_Dev'], combo: 0 }, now)
    expect(r.domainStats.Software_Dev).toEqual({ right: 0, total: 1 })
    expect(r.xp).toBe(2)
    expect(r.streak).toBe(5)
  })

  it('連擊 >=5 答對加 50%', () => {
    const r = recordAnswer(base(), { correct: true, domains: [], combo: 5 }, now)
    expect(r.xp).toBe(15)
  })

  it('Boss 答對 x3(連擊加成後再乘)', () => {
    expect(recordAnswer(base(), { correct: true, domains: [], boss: true, combo: 0 }, now).xp).toBe(30)
    expect(recordAnswer(base(), { correct: true, domains: [], boss: true, combo: 5 }, now).xp).toBe(45)
  })

  it('Boss 答錯仍只給 2 XP', () => {
    expect(recordAnswer(base(), { correct: false, domains: [], boss: true, combo: 9 }, now).xp).toBe(2)
  })

  it('同一領域重複列出只計一次', () => {
    const r = recordAnswer(base(), { correct: true, domains: ['BioTech', 'BioTech'], combo: 0 }, now)
    expect(r.domainStats.BioTech).toEqual({ right: 1, total: 1 })
  })

  it('連續答題累加熱力圖', () => {
    let p = base()
    p = recordAnswer(p, { correct: true, domains: [], combo: 0 }, now)
    p = recordAnswer(p, { correct: false, domains: [], combo: 0 }, now)
    expect(p.heatmap['2026-12-07']).toBe(2)
  })

  it('不修改輸入(含巢狀物件)', () => {
    const p = deepFreeze(base({ lastActiveDate: '2026-12-06', streak: 1 }))
    const r = recordAnswer(p, { correct: true, domains: ['TOEIC_Core'], combo: 5 }, now)
    expect(r).not.toBe(p)
    expect(p.xp).toBe(0)
    expect(p.domainStats.TOEIC_Core).toEqual({ right: 0, total: 0 })
    expect(p.heatmap).toEqual({})
  })
})

describe('recordAnswer 題型與錯題統計', () => {
  const now = day('2026-12-07')

  it('有 typeKey:累計 typeStats 的 total 與 right', () => {
    let p = base()
    p = recordAnswer(p, { correct: true, domains: [], combo: 0, typeKey: '詞性:名詞' }, now)
    p = recordAnswer(p, { correct: false, domains: [], combo: 0, typeKey: '詞性:名詞' }, now)
    p = recordAnswer(p, { correct: true, domains: [], combo: 0, typeKey: 'detail_scan' }, now)
    expect(p.typeStats['詞性:名詞']).toEqual({ right: 1, total: 2 })
    expect(p.typeStats.detail_scan).toEqual({ right: 1, total: 1 })
  })

  it('無 typeKey:typeStats 不變', () => {
    const r = recordAnswer(base(), { correct: true, domains: [], combo: 0 }, now)
    expect(r.typeStats).toEqual({})
  })

  it('答錯的 itemId:wrongItems 累加', () => {
    let p = base()
    p = recordAnswer(p, { correct: false, domains: [], combo: 0, itemId: 'vocab_0001' }, now)
    p = recordAnswer(p, { correct: false, domains: [], combo: 0, itemId: 'vocab_0001' }, now)
    expect(p.wrongItems).toEqual({ vocab_0001: 2 })
  })

  it('答對的 itemId:原本有錯次數則減 1,減到 0 刪除鍵', () => {
    let p = base({ wrongItems: { p5_001: 2, p5_002: 1 } })
    p = recordAnswer(p, { correct: true, domains: [], combo: 0, itemId: 'p5_001' }, now)
    expect(p.wrongItems).toEqual({ p5_001: 1, p5_002: 1 })
    p = recordAnswer(p, { correct: true, domains: [], combo: 0, itemId: 'p5_001' }, now)
    expect(p.wrongItems).toEqual({ p5_002: 1 })
    expect('p5_001' in p.wrongItems).toBe(false)
  })

  it('答對且原本沒有錯次數:不新增鍵', () => {
    const r = recordAnswer(base(), { correct: true, domains: [], combo: 0, itemId: 'x' }, now)
    expect(r.wrongItems).toEqual({})
  })

  it('不修改輸入的 typeStats 與 wrongItems', () => {
    const p = deepFreeze(base({ typeStats: { a: { right: 0, total: 0 } }, wrongItems: { q1: 1 } }))
    const r = recordAnswer(p, { correct: true, domains: [], combo: 0, itemId: 'q1', typeKey: 'a' }, now)
    expect(r.typeStats.a).toEqual({ right: 1, total: 1 })
    expect(r.wrongItems).toEqual({})
    expect(p.typeStats.a).toEqual({ right: 0, total: 0 })
    expect(p.wrongItems).toEqual({ q1: 1 })
  })
})

describe('護盾 buyShield', () => {
  it('XP 足夠:扣 300、獲得 1 護盾', () => {
    const { progress, ok } = buyShield(base({ xp: 350, level: 3 }))
    expect(ok).toBe(true)
    expect(progress.xp).toBe(50)
    expect(progress.freezeShields).toBe(1)
  })

  it('XP 不足:ok=false 並回傳原物件', () => {
    const p = base({ xp: 299 })
    const { progress, ok } = buyShield(p)
    expect(ok).toBe(false)
    expect(progress).toBe(p)
  })

  it('花費 XP 後等級不倒退', () => {
    const p = base({ xp: 1000, level: 8 })
    const { progress } = buyShield(p)
    expect(progress.xp).toBe(700)
    expect(progress.level).toBe(8)
  })

  it('不修改輸入', () => {
    const p = deepFreeze(base({ xp: 500 }))
    const { progress } = buyShield(p)
    expect(progress.xp).toBe(200)
    expect(p.xp).toBe(500)
    expect(p.freezeShields).toBe(0)
  })
})

describe('survivalSet / 語錄', () => {
  it('取 5 題且不改動輸入', () => {
    const items = [1, 2, 3, 4, 5, 6, 7]
    expect(survivalSet(items)).toEqual([1, 2, 3, 4, 5])
    expect(items).toHaveLength(7)
    expect(survivalSet([1, 2])).toEqual([1, 2])
  })

  it('comboMessage 回傳非空字串', () => {
    expect(comboMessage(0).length).toBeGreaterThan(0)
    expect(comboMessage(12)).toContain('12')
  })

  it('wrongMessage 含指定風格語句且無責備字眼', () => {
    const msg = wrongMessage()
    expect(msg).toContain('這題是 750 分級別的高頻陷阱，現在踩雷賺到了！')
    for (const bad of ['錯誤', '答錯', '失敗', '笨', '糟', '不及格']) expect(msg).not.toContain(bad)
  })
})

describe('里程碑', () => {
  it('不足 100 字不觸發', () => {
    expect(milestoneDue(base({ srs: srsWithReps(99) }))).toBeNull()
  })

  it('滿 100 字觸發 100', () => {
    expect(milestoneDue(base({ srs: srsWithReps(100) }))).toBe(100)
  })

  it('reps=0 的單字不計入已學', () => {
    const srs = srsWithReps(100)
    for (const k of Object.keys(srs)) srs[k] = { ...srs[k], reps: 0 }
    expect(milestoneDue(base({ srs }))).toBeNull()
  })

  it('markMilestone 後不再重複觸發,並可觸發下一個百位', () => {
    let p = base({ srs: srsWithReps(200) })
    expect(milestoneDue(p)).toBe(100)
    p = markMilestone(p, 100)
    expect(p.milestonesShown).toEqual([100])
    expect(milestoneDue(p)).toBe(200)
    p = markMilestone(p, 200)
    expect(milestoneDue(p)).toBeNull()
  })

  it('markMilestone 不修改輸入且不重複記錄', () => {
    const p = deepFreeze(base({ milestonesShown: [100] }))
    const r = markMilestone(p, 100)
    expect(r.milestonesShown).toEqual([100])
    expect(r).not.toBe(p)
    expect(markMilestone(p, 200).milestonesShown).toEqual([100, 200])
    expect(p.milestonesShown).toEqual([100])
  })
})

describe('checkBadges', () => {
  it('依規則新增徽章且不重複', () => {
    const p = base({ streak: 7, xp: 1000, estScore: 860, srs: srsWithReps(100), badges: ['xp-1000'] })
    const r = checkBadges(p)
    expect(r.badges.sort()).toEqual(['bug-free-7', 'golden-candidate', 'word-100', 'xp-1000'].sort())
  })

  it('未達門檻不新增', () => {
    const r = checkBadges(base({ streak: 6, xp: 999, estScore: 855 }))
    expect(r.badges).toEqual([])
  })

  it('不修改輸入', () => {
    const p = deepFreeze(base({ streak: 7 }))
    const r = checkBadges(p)
    expect(r.badges).toEqual(['bug-free-7'])
    expect(p.badges).toEqual([])
  })
})
