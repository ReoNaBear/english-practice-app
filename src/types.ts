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
  /** 選填:零基礎→900+ 分級(0=零基礎1000字, 1=核心3000, 2=商務6000, 3=進階9000, 4=衝刺12000+) */
  stage?: 0 | 1 | 2 | 3 | 4
  difficulty: 1 | 2 | 3 | 4 | 5
  /** 選填:字根字首拆解 */
  etymology?: string
  /** 選填:多益一字多義陷阱(第二義) */
  toeic_secondary_meaning?: string
  /** 選填:多益高頻換句話說 */
  paraphrases?: string[]
  /** 選填:沒有經過人工確認的擴充單字不附例句(也不顯示詞性) */
  contexts?: {
    toeic_business: { en: string; zh: string }
    workplace_pro?: { en: string; zh: string }
    local_usage?: { us_local: string; uk_local: string; slang_note_zh: string }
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

export interface Part6Question {
  q_id: string
  blank_num: number // 1~4，對應 content_en 中的 [1]..[4]
  kind: 'grammar' | 'vocab' | 'sentence_insertion'
  options: [string, string, string, string]
  answer_index: number
  explanation_zh: string
}

export interface Part6Passage {
  id: string // p6_001
  title: string
  doc_type: string
  domains: Domain[]
  difficulty: 1 | 2 | 3 | 4 | 5
  content_en: string
  content_zh: string
  questions: Part6Question[]
}

export type ListeningPart = 1 | 2 | 3 | 4
export type ListeningAccent = 'en-US' | 'en-GB' | 'en-AU' | 'en-CA'

export interface ListeningLine {
  speaker: 'A' | 'B' | 'C' | 'narrator'
  accent: ListeningAccent
  text: string
  zh: string
}

export interface ListeningQuestion {
  q_id: string
  question_en: string
  options: string[]
  answer_index: number
  explanation_zh: string
  paraphrase_note?: string
}

export interface ListeningSet {
  id: string // l1_001, l2_001, l3_001, l4_001
  part: ListeningPart
  difficulty: 1 | 2 | 3 | 4 | 5
  domains: Domain[]
  audio: string // 相對於 public/ 的路徑，例如 audio/l1_001.mp3
  image?: string
  image_alt?: string
  chart?: { title: string; headers: string[]; rows: string[][] }
  script: ListeningLine[]
  questions: ListeningQuestion[]
}

/** 最近一次段考:過關才會重新估計預估分數的上限 */
export interface ExamRecord {
  date: string // YYYY-MM-DD
  acc: number // 0~1
  score: number // 段考換算分數
  passed: boolean
  cap: number // 預估分數上限
  count: number // 累計考過幾次
  /** 選填:雙科分項成績(5~495) */
  listeningScore?: number
  readingScore?: number
}

export interface SpeechSettings { accent: 'en-US' | 'en-GB'; rate: 1 | 0.75 }

/** SRS 單字狀態 (簡化 SM-2) */
export interface SrsState {
  ease: number // 1.3(很難)~3.46(很簡單),由 FSRS 的難度換算
  interval: number // 天
  reps: number
  due: number // epoch ms
  lapses: number // 忘記次數 (高錯誤率判斷)
  seen: number
  /** 最近一次作答時間(epoch ms);舊存檔沒有此欄位 */
  lastSeen?: number
  /** 記憶穩定度(天):隔這麼多天後還有九成機率記得;沒有時用 interval 代替 */
  stab?: number
}

export const SAVE_VERSION = 1
export interface CompanionState {
  name: string
  spent: number
  unlocked: string[]
  equipped: string[]
  pets: number
}

export type LabSkill = 'listening' | 'grammar' | 'part6' | 'reading'

/** 一天的學習紀錄;[答對, 總數] */
export interface LabDay {
  q: Partial<Record<LabSkill, [number, number]>>
  /** 單字記得率,依間隔天數分 4 組 */
  ret: [number, number][]
  sec: number
  /** 最後一次作答時間(epoch ms),用來估算學習時間 */
  last: number
  est: number
  words: number
}

export interface LabExam {
  date: string
  score: number
  source: 'app' | 'official'
  listening?: number
  reading?: number
  /** 正式成績:填寫當時的實力分,用來校正預估分數 */
  base?: number
  /** 量尺模考的卷別;題目不會出現在平常練習 */
  form?: 'A' | 'B'
}

/** 長期學習實驗的紀錄 */
export interface LabState {
  days: Record<string, LabDay>
  exams: LabExam[]
  /** 日期 -> 筆記(這週試了什麼方法) */
  notes: Record<string, string>
  target: number
  examDate?: string
  /** 上次下載備份檔的日期 */
  backupAt?: string
}

export type ReportReason = 'audio' | 'answer' | 'text' | 'other'
/** 答錯的原因 */
export type WrongWhy = 'vocab' | 'grammar' | 'listen' | 'careless'
export type FontSize = 'm' | 'l' | 'xl'
/** 使用者覺得有問題的題目 */
export interface QuestionReport { at: string; title: string; why: ReportReason[]; note?: string }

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
  /** 選填:聽力(Part 1-4)作答統計 */
  listeningStats?: { answered: number; correct: number }
  /** 選填:Part 6 段落填空完成紀錄 */
  part6Done?: Record<string, { best: number; total: number }>
  /** 選填:已完成之基礎文法單元 ID */
  grammarLessonsDone?: string[]
  /** 選填:每日任務中已完成的發音課數(0~4) */
  phonicsDone?: number
  /** 選填:使用者表示已有基礎,每日任務直接進多益題 */
  skipBasics?: boolean
  heatmap: Record<string, number> // YYYY-MM-DD -> 當日完成題數
  domainStats: Record<Domain, { right: number; total: number }>
  badges: string[]
  /** 各題型(Part5 的 tested、閱讀的 question_type)的作答統計 */
  typeStats: Record<string, { right: number; total: number }>
  /** item id(vocab/read q/p5)→ 累計答錯次數,用於弱點特訓 */
  wrongItems: Record<string, number>
  settings: { theme: 'light' | 'dark' | 'system'; lockedDomain: Domain | null; speech: SpeechSettings; fontSize?: FontSize }
  milestonesShown: number[] // 已顯示過的百字里程碑
  /** 選填:最近一次段考;沒有代表還沒考過 */
  exam?: ExamRecord
  /** 選填:小貓咪養成夥伴狀態 */
  companion?: CompanionState
  /** 選填:長期學習實驗紀錄 */
  lab?: LabState
  /** 選填:標記「這題怪怪的」的題目,題目 id → 內容 */
  reports?: Record<string, QuestionReport>
  /** 選填:錯題的原因,題目 id → 原因;題目補起來後一起移除 */
  wrongWhy?: Record<string, WrongWhy>
  /** 選填:做過的題組 id → 最近一次作答是第幾天(1970-01-01 起算),模擬考用來優先抽沒做過的 */
  seenSets?: Record<string, number>
  /** 選填:口說寫作題 id → 做過幾次 */
  outputDone?: Record<string, number>
}
