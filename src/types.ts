export type Domain = 'TOEIC_Core' | 'Software_Dev' | 'Hardware_Mfg' | 'Cyber_CS' | 'BioTech' | 'Healthcare'
export const DOMAINS: Domain[] = ['TOEIC_Core', 'Software_Dev', 'Hardware_Mfg', 'Cyber_CS', 'BioTech', 'Healthcare']

export interface Vocab {
  id: string // vocab_0001
  word: string
  phonetic: string
  part_of_speech: string
  meaning_zh: string
  domains: Domain[]
  phase: 1 | 2 | 3
  difficulty: 1 | 2 | 3 | 4 | 5
  /** 選填:字根字首拆解 */
  etymology?: string
  /** 選填:多益一字多義陷阱(第二義) */
  toeic_secondary_meaning?: string
  /** 選填:多益高頻換句話說 */
  paraphrases?: string[]
  contexts: {
    toeic_business: { en: string; zh: string }
    workplace_pro: { en: string; zh: string }
    local_usage: { us_local: string; uk_local: string; slang_note_zh: string }
  }
}

export interface GrammarHighlight { sentence: string; structure: string }
export interface Passage {
  type: string
  content_en: string
  content_zh: string
  grammar_highlights: GrammarHighlight[]
}
export type QuestionType = 'detail_scan' | 'sentence_insertion' | 'cross_passage' | 'main_idea' | 'inference' | 'vocab_in_context'
export interface ReadingQuestion {
  q_id: string
  /** 選填:題型分類 */
  question_type?: QuestionType
  /** 選填:原文與正確選項同義替換對照 */
  paraphrase_mapping?: { passage_phrase: string; option_phrase: string }
  question_en: string
  options: string[]
  answer_index: number
  explanation_zh: string
}
export interface Reading {
  id: string // read_ch1_01
  chapter: 1 | 2 | 3 | 4
  title: string
  domains: Domain[]
  difficulty: 1 | 2 | 3 | 4 | 5
  estimated_seconds: number
  passages: Passage[]
  questions: ReadingQuestion[]
}

export interface Part5Question {
  id: string // p5_001
  sentence: string // 以 ____ 表示空格
  options: [string, string, string, string]
  answer_index: number
  tested: string // 考點,如「詞性:名詞」
  explanation_zh: string // 工程師 Debug 視角
  domains: Domain[]
  difficulty: 1 | 2 | 3 | 4 | 5
}

/** 最近一次段考:過關才會重新估計預估分數的上限 */
export interface ExamRecord {
  date: string // YYYY-MM-DD
  acc: number // 0~1
  score: number // 段考換算分數
  passed: boolean
  cap: number // 預估分數上限
  count: number // 累計考過幾次
}

export interface SpeechSettings { accent: 'en-US' | 'en-GB'; rate: 1 | 0.75 }

/** SRS 單字狀態 (簡化 SM-2) */
export interface SrsState {
  ease: number // 預設 2.5
  interval: number // 天
  reps: number
  due: number // epoch ms
  lapses: number // 忘記次數 (高錯誤率判斷)
  seen: number
  /** 最近一次作答時間(epoch ms);舊存檔沒有此欄位 */
  lastSeen?: number
}

export const SAVE_VERSION = 1
export interface UserProgress {
  version: number
  xp: number
  level: number
  estScore: number // 預估多益分數
  streak: number
  lastActiveDate: string // YYYY-MM-DD
  freezeShields: number
  srs: Record<string, SrsState>
  readingDone: Record<string, { best: number; total: number }> // 答對題數
  part5Stats: { answered: number; correct: number }
  heatmap: Record<string, number> // YYYY-MM-DD -> 當日完成題數
  domainStats: Record<Domain, { right: number; total: number }>
  badges: string[]
  /** 各題型(Part5 的 tested、閱讀的 question_type)的作答統計 */
  typeStats: Record<string, { right: number; total: number }>
  /** item id(vocab/read q/p5)→ 累計答錯次數,用於弱點特訓 */
  wrongItems: Record<string, number>
  settings: { theme: 'light' | 'dark' | 'system'; lockedDomain: Domain | null; speech: SpeechSettings }
  milestonesShown: number[] // 已顯示過的百字里程碑
  /** 選填:最近一次段考;沒有代表還沒考過 */
  exam?: ExamRecord
}
