import type { Vocab } from '../types'

/** 不規則變化:原形 → 變化形 */
const IRREGULAR: Record<string, string> = {
  be: 'am is are was were been being', have: 'has had', do: 'does did done', go: 'went gone', say: 'said', make: 'made', get: 'got gotten',
  take: 'took taken', come: 'came', see: 'saw seen', know: 'knew known', give: 'gave given', find: 'found', think: 'thought', tell: 'told',
  become: 'became', leave: 'left', feel: 'felt', bring: 'brought', begin: 'began begun', keep: 'kept', hold: 'held', write: 'wrote written',
  stand: 'stood', hear: 'heard', mean: 'meant', meet: 'met', pay: 'paid', sit: 'sat', speak: 'spoke spoken', lead: 'led', grow: 'grew grown',
  lose: 'lost', fall: 'fell fallen', send: 'sent', build: 'built', understand: 'understood', draw: 'drew drawn', break: 'broke broken',
  spend: 'spent', rise: 'rose risen', drive: 'drove driven', buy: 'bought', wear: 'wore worn', choose: 'chose chosen', eat: 'ate eaten',
  fly: 'flew flown', forget: 'forgot forgotten', sell: 'sold', teach: 'taught', catch: 'caught', sleep: 'slept', win: 'won', run: 'ran',
  show: 'shown', hide: 'hid hidden', undergo: 'underwent undergone', overcome: 'overcame', withdraw: 'withdrew withdrawn', seek: 'sought',
  drink: 'drank drunk', swim: 'swam swum', sing: 'sang sung', ring: 'rang rung', steal: 'stole stolen', freeze: 'froze frozen', wake: 'woke woken',
  lie: 'lay lain', lay: 'laid', arise: 'arose arisen', throw: 'threw thrown', blow: 'blew blown', shake: 'shook shaken', ride: 'rode ridden',
  man: 'men', woman: 'women', child: 'children', person: 'people', foot: 'feet', tooth: 'teeth', loaf: 'loaves', analysis: 'analyses', criterion: 'criteria',
  good: 'better best', bad: 'worse worst', little: 'less least', many: 'more most', far: 'further farther furthest', datum: 'data',
}
const BASE_OF = new Map<string, string>()
for (const [base, forms] of Object.entries(IRREGULAR)) for (const f of forms.split(' ')) BASE_OF.set(f, base)

/** 文章裡的字可能是哪些字典原形,最可能的排前面 */
export function baseForms(raw: string): string[] {
  const w = raw.toLowerCase().replace(/’/g, "'").replace(/^[^a-z]+|[^a-z]+$/g, '').replace(/'s$/, '')
  const out = [w]
  const irregular = BASE_OF.get(w)
  if (irregular) out.push(irregular)
  const cut = (suffix: string, ...adds: string[]) => {
    if (!w.endsWith(suffix) || w.length - suffix.length < 2) return
    const stem = w.slice(0, -suffix.length)
    for (const add of adds) out.push(stem + add)
    // stopped → stop、planning → plan
    if (/^(ed|ing|er|est)$/.test(suffix) && /([^aeiou])\1$/.test(stem)) out.push(stem.slice(0, -1))
  }
  cut('ies', 'y', 'ie')
  if (!w.endsWith('ss')) { cut('es', 'e', ''); cut('s', '') }
  cut('ied', 'y')
  cut('ed', 'e', '')
  cut('ing', 'e', '')
  cut('iest', 'y'); cut('est', 'e', '')
  cut('ier', 'y'); cut('er', 'e', '')
  cut('ily', 'y'); cut('ly', '', 'le')
  return [...new Set(out)].filter((x) => x.length > 0)
}

export function indexVocab(pool: Vocab[]): Map<string, Vocab> {
  const map = new Map<string, Vocab>()
  for (const v of pool) {
    const key = v.word.toLowerCase()
    const old = map.get(key)
    if (!old || (v.stage ?? 9) < (old.stage ?? 9)) map.set(key, v)
  }
  return map
}

/** 字庫沒收,但文章裡常出現的字 */
const EXTRA: Record<string, string> = {
  a: '一個', i: '我', online: '線上的；在網路上', cannot: '不能（can not）', website: '網站', itemized: '逐項列出的', sync: '同步',
  login: '登入', download: '下載', upload: '上傳', app: '應用程式', email: '電子郵件', internet: '網際網路', downtime: '停機時間',
  endpoint: '（程式介面的）端點', changelog: '更新紀錄', unrecognized: '無法辨識的', reuse: '重複使用', reusable: '可重複使用的',
  coworker: '同事', corrective: '矯正的、改正的', expedited: '加急處理的', dashboard: '儀表板、總覽畫面', dispatcher: '調度員',
  timestamp: '時間戳記', unauthorized: '未經授權的', timezone: '時區', backfill: '回補（缺漏的資料）', remediation: '補救、修復',
  appendicitis: '盲腸炎', physiotherapy: '物理治療', stressful: '壓力大的', megabyte: 'MB（資料大小單位）', gigabyte: 'GB（資料大小單位）',
  helpdesk: '技術支援服務台', receivable: '應收的（帳款）', uninterrupted: '不中斷的', redesign: '重新設計', exhibitor: '參展廠商',
  demo: '示範、展示', automate: '自動化', checkout: '結帳；退房', tote: '托特包、手提袋', loaf: '一條（麵包）',
  january: '一月', february: '二月', march: '三月', april: '四月', may: '五月；可以、可能', june: '六月', july: '七月', august: '八月',
  september: '九月', october: '十月', november: '十一月', december: '十二月', monday: '星期一', tuesday: '星期二', wednesday: '星期三',
  thursday: '星期四', friday: '星期五', saturday: '星期六', sunday: '星期日', mr: '先生', ms: '女士', mrs: '太太', dr: '博士；醫師',
  asia: '亞洲', italian: '義大利的；義大利文', thai: '泰國的；泰文', "o'clock": '…點鐘', "i'm": '我是（I am）', "i'll": '我會（I will）',
  "i've": '我已經（I have）', "i'd": '我想、我會（I would）；我早已（I had）', "it's": '它是（it is）；它已經（it has）', "that's": '那是（that is）',
  "won't": '將不會（will not）', "don't": '不（do not）', "doesn't": '不（does not）', "didn't": '沒有（did not）', "can't": '不能（can not）',
  "isn't": '不是（is not）', "aren't": '不是（are not）', "wasn't": '不是（was not，過去）', "weren't": '不是（were not，過去）',
  "haven't": '還沒（have not）', "hasn't": '還沒（has not）', "couldn't": '無法（could not）', "wouldn't": '不會（would not）',
  "shouldn't": '不應該（should not）', "you're": '你是（you are）', "you'll": '你會（you will）', "you've": '你已經（you have）',
  "we're": '我們是（we are）', "we'll": '我們會（we will）', "we've": '我們已經（we have）', "we'd": '我們想、我們會（we would）',
  "they're": '他們是（they are）', "they'll": '他們會（they will）', "he's": '他是（he is）', "she's": '她是（she is）',
  "there's": '有（there is）', "what's": '什麼是（what is）', "let's": '我們來…吧（let us）', "who's": '誰是（who is）',
}

/** 簡短補充說明;月份、縮寫和少數新字用 */
export function extraMeaning(raw: string): string | undefined {
  const exact = raw.toLowerCase().replace(/’/g, "'")
  for (const b of [exact, ...baseForms(raw)]) if (Object.hasOwn(EXTRA, b)) return EXTRA[b]
  return undefined
}

/** 找出點到的字(left 會同時列出「左邊」和 leave);連字號的字整個查不到時,拆開各查各的 */
export function lookupWord(raw: string, index: Map<string, Vocab>): Vocab[] {
  const [self] = baseForms(raw)
  const irregular = BASE_OF.get(self ?? '')
  const both = [index.get(self ?? ''), irregular ? index.get(irregular) : undefined].filter((v) => v !== undefined)
  if (both.length > 0) return both
  for (const b of baseForms(raw)) {
    const hit = index.get(b)
    if (hit) return [hit]
  }
  return raw.includes('-') ? raw.split('-').flatMap((part) => (part ? lookupWord(part, index) : [])) : []
}

/** 把文章切成「單字」和「其他」,接起來和原文完全相同 */
export function splitWords(text: string): { text: string; word: boolean }[] {
  return text.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/).map((t, i) => ({ text: t, word: i % 2 === 1 })).filter((t) => t.text)
}
