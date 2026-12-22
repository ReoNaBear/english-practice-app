import type { WrongWhy } from '../types'

export const WHY_LABEL: Record<WrongWhy, string> = { vocab: '單字不會', grammar: '文法不懂', listen: '沒聽清楚', careless: '太趕或看錯' }
export const WHY_KEYS = Object.keys(WHY_LABEL) as WrongWhy[]
export const whyOptions = (audio: boolean): WrongWhy[] => WHY_KEYS.filter((w) => (audio ? w !== 'grammar' : w !== 'listen'))

/** 每種原因最有效的下一步 */
export const WHY_ADVICE: Record<WrongWhy, { text: string; to: string; label: string }> = {
  vocab: { text: '先補單字。看文章時點不會的字，就能加入複習。', to: '/vocab', label: '去練單字' },
  grammar: { text: '先把對應的文法單元看一遍，再重做題目。', to: '/grammar', label: '去看文法課' },
  listen: { text: '作答後用「逐句精聽」聽寫，找出是哪個音沒聽到。', to: '/listening', label: '去練聽力' },
  careless: { text: '用文法練習的限時模式，習慣考試的速度。', to: '/part5', label: '去做限時練習' },
}
