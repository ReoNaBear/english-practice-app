export interface PhonicsItem {
  symbol: string
  name: string
  tip_zh: string
  examples: { word: string; phonetic: string; zh: string }[]
}

export interface MinimalPair {
  a: { word: string; phonetic: string; zh: string }
  b: { word: string; phonetic: string; zh: string }
  focus_zh: string
}

export interface AffixRule {
  affix: string
  kind: '字首' | '字尾'
  meaning_zh: string
  examples: { word: string; zh: string }[]
}

export const VOWELS: PhonicsItem[] = [
  {
    symbol: '/iː/ vs /ɪ/',
    name: '長音 i vs 短音 ɪ',
    tip_zh: '長音 /iː/ 嘴角往兩側拉長（像微笑）；短音 /ɪ/ 嘴巴放鬆、短促有力，不是單純把長音念短。',
    examples: [
      { word: 'leave', phonetic: '/liːv/', zh: '離開' },
      { word: 'live', phonetic: '/lɪv/', zh: '居住' },
      { word: 'seat', phonetic: '/siːt/', zh: '座位' },
      { word: 'sit', phonetic: '/sɪt/', zh: '坐下' },
    ],
  },
  {
    symbol: '/æ/ vs /e/',
    name: '大嘴 æ vs 小嘴 e',
    tip_zh: '/æ/ 嘴巴上下張大、舌尖抵下齒；/e/ 嘴巴微張約一指寬。多益常考在姓名、地名與商品辨音。',
    examples: [
      { word: 'bad', phonetic: '/bæd/', zh: '壞的' },
      { word: 'bed', phonetic: '/bed/', zh: '床' },
      { word: 'man', phonetic: '/mæn/', zh: '男人' },
      { word: 'men', phonetic: '/men/', zh: '男人們' },
    ],
  },
  {
    symbol: '/ɑː/ vs /ʌ/',
    name: '開闊 ɑː vs 短促 ʌ',
    tip_zh: '/ɑː/（美式）像醫生檢查喉嚨「啊」；/ʌ/ 短促從喉嚨輕輕發出「啊」。',
    examples: [
      { word: 'dock', phonetic: '/dɑːk/', zh: '碼頭' },
      { word: 'duck', phonetic: '/dʌk/', zh: '鴨子' },
      { word: 'cost', phonetic: '/kɔːst/', zh: '花費' },
      { word: 'cut', phonetic: '/kʌt/', zh: '削減' },
    ],
  },
  {
    symbol: '/eɪ/ & /aɪ/ & /oʊ/',
    name: '常見雙母音',
    tip_zh: '雙母音要從第一個音滑向第二個音，尾音收緊，不要念成單一平音。',
    examples: [
      { word: 'rate', phonetic: '/reɪt/', zh: '費率；評價' },
      { word: 'price', phonetic: '/praɪs/', zh: '價格' },
      { word: 'quote', phonetic: '/kwoʊt/', zh: '報價' },
    ],
  },
]

export const CONSONANTS: PhonicsItem[] = [
  {
    symbol: '/θ/ vs /s/',
    name: '咬舌 θ vs 平舌 s',
    tip_zh: '/θ/（th）舌尖輕輕放在上下門牙之間吹氣，絕對不要念成「s」或「f」。',
    examples: [
      { word: 'think', phonetic: '/θɪŋk/', zh: '思考' },
      { word: 'sink', phonetic: '/sɪŋk/', zh: '下沉；水槽' },
      { word: 'thank', phonetic: '/θæŋk/', zh: '感謝' },
    ],
  },
  {
    symbol: '/r/ vs /l/',
    name: '捲舌 r vs 頂顎 l',
    tip_zh: '/r/ 舌尖微捲、不碰上顎；/l/ 在字首時舌尖要頂住上門牙後方牙齦。',
    examples: [
      { word: 'right', phonetic: '/raɪt/', zh: '正確的；右邊' },
      { word: 'light', phonetic: '/laɪt/', zh: '光；輕的' },
      { word: 'arrive', phonetic: '/əˈraɪv/', zh: '抵達' },
      { word: 'alive', phonetic: '/əˈlaɪv/', zh: '活著的' },
    ],
  },
  {
    symbol: '/v/ vs /b/ vs /f/',
    name: '咬唇 v / f vs 雙唇 b',
    tip_zh: '/v/ 與 /f/ 都是上排門牙輕咬下唇吹氣（v 聲帶震動、f 不震動）；/b/ 是雙唇閉合爆破。',
    examples: [
      { word: 'vest', phonetic: '/vest/', zh: '背心' },
      { word: 'best', phonetic: '/best/', zh: '最好的' },
      { word: 'verify', phonetic: '/ˈver.ɪ.faɪ/', zh: '驗證' },
    ],
  },
  {
    symbol: '/ʃ/ & /tʃ/ & /dʒ/',
    name: '氣音 sh / ch / j',
    tip_zh: '商務單字極高頻出現：schedule / issue / check / budget。',
    examples: [
      { word: 'ship', phonetic: '/ʃɪp/', zh: '運送；船' },
      { word: 'check', phonetic: '/tʃek/', zh: '檢查；支票' },
      { word: 'budget', phonetic: '/ˈbʌdʒ.ɪt/', zh: '預算' },
    ],
  },
]

export const MINIMAL_PAIRS: MinimalPair[] = [
  { a: { word: 'seat', phonetic: '/siːt/', zh: '座位' }, b: { word: 'sit', phonetic: '/sɪt/', zh: '坐下' }, focus_zh: '長母音 /iː/ vs 短母音 /ɪ/' },
  { a: { word: 'right', phonetic: '/raɪt/', zh: '正確的' }, b: { word: 'light', phonetic: '/laɪt/', zh: '輕的；光' }, focus_zh: '/r/ vs /l/' },
  { a: { word: 'think', phonetic: '/θɪŋk/', zh: '思考' }, b: { word: 'sink', phonetic: '/sɪŋk/', zh: '下沉' }, focus_zh: '咬舌 /θ/ vs /s/' },
  { a: { word: 'vest', phonetic: '/vest/', zh: '背心' }, b: { word: 'best', phonetic: '/best/', zh: '最好的' }, focus_zh: '咬唇 /v/ vs 雙唇 /b/' },
  { a: { word: 'bad', phonetic: '/bæd/', zh: '壞的' }, b: { word: 'bed', phonetic: '/bed/', zh: '床' }, focus_zh: '/æ/ vs /e/' },
  { a: { word: 'ship', phonetic: '/ʃɪp/', zh: '運送；船' }, b: { word: 'sheep', phonetic: '/ʃiːp/', zh: '綿羊' }, focus_zh: '短母音 /ɪ/ vs 長母音 /iː/' },
]

export const AFFIX_RULES: AffixRule[] = [
  { affix: 're-', kind: '字首', meaning_zh: '再一次、重新', examples: [{ word: 'reschedule', zh: '改期' }, { word: 'renew', zh: '續約' }] },
  { affix: 'pre-', kind: '字首', meaning_zh: '在…之前、預先', examples: [{ word: 'preview', zh: '預覽' }, { word: 'prepare', zh: '準備' }] },
  { affix: 'un- / in- / dis-', kind: '字首', meaning_zh: '否定、相反', examples: [{ word: 'unavailable', zh: '無法取得' }, { word: 'discount', zh: '折扣' }] },
  { affix: '-tion / -ment / -ness', kind: '字尾', meaning_zh: '名詞（行為、狀態、結果）', examples: [{ word: 'confirmation', zh: '確認書' }, { word: 'payment', zh: '付款' }] },
  { affix: '-able / -ive / -ous', kind: '字尾', meaning_zh: '形容詞（可…的、具…性質）', examples: [{ word: 'available', zh: '可用的' }, { word: 'effective', zh: '有效的' }] },
  { affix: '-ly', kind: '字尾', meaning_zh: '副詞（大多修飾動詞或形容詞）', examples: [{ word: 'promptly', zh: '迅速地' }, { word: 'recently', zh: '最近' }] },
]
