import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { DOMAINS, SAVE_VERSION, type Domain, type UserProgress } from '../types'
import { defaultProgress, todayStr } from './storage'

export type ParseResult = { ok: true; progress: UserProgress } | { ok: false; error: string }

type Obj = Record<string, unknown>

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr)
const isNumArr = (v: unknown): v is number[] => Array.isArray(v) && v.every(isNum)
const isSrs = (v: unknown): boolean =>
  isObj(v) && ['ease', 'interval', 'reps', 'due', 'lapses', 'seen'].every((k) => isNum(v[k]))
const isCounter = (v: unknown): boolean => isObj(v) && isNum(v.best) && isNum(v.total)

/** 各欄位的型別檢查;缺漏欄位由 defaultProgress() 補齊,型別錯誤則拒絕匯入 */
const FIELD_CHECKS: Record<Exclude<keyof UserProgress, 'version'>, (v: unknown) => boolean> = {
  xp: isNum,
  level: isNum,
  estScore: isNum,
  streak: isNum,
  lastActiveDate: isStr,
  freezeShields: isNum,
  srs: (v) => isObj(v) && Object.values(v).every(isSrs),
  readingDone: (v) => isObj(v) && Object.values(v).every(isCounter),
  part5Stats: (v) => isObj(v) && isNum(v.answered) && isNum(v.correct),
  heatmap: (v) => isObj(v) && Object.values(v).every(isNum),
  domainStats: (v) => isObj(v) && Object.values(v).every((x) => isObj(x) && isNum(x.right) && isNum(x.total)),
  badges: isStrArr,
  settings: (v) =>
    isObj(v) &&
    (v.theme === 'light' || v.theme === 'dark' || v.theme === 'system') &&
    (v.lockedDomain === null || (isStr(v.lockedDomain) && DOMAINS.includes(v.lockedDomain as Domain))),
  milestonesShown: isNumArr,
  typeStats: (v) => isObj(v) && Object.values(v).every((x) => isObj(x) && isNum(x.right) && isNum(x.total)),
  wrongItems: (v) => isObj(v) && Object.values(v).every(isNum),
}

/** 匯出為格式化 JSON 字串 */
export function exportToJson(p: UserProgress): string {
  return JSON.stringify(p, null, 2)
}

/** 備份檔名,例如 devtoeic_save_20261207.json */
export function fileName(): string {
  return `devtoeic_save_${todayStr().replace(/-/g, '')}.json`
}

/** 進度 JSON 壓縮為可複製的存檔碼 */
export function encodeShareCode(p: UserProgress): string {
  return compressToEncodedURIComponent(exportToJson(p))
}

/** 存檔碼還原為原始物件(尚未驗證),無法解讀時丟出錯誤 */
export function decodeShareCode(code: string): unknown {
  const compact = code.replace(/\s+/g, '')
  const json = compact ? (decompressFromEncodedURIComponent(compact) as string | null) : null
  if (!json) throw new Error('存檔碼無法解讀,請確認是否完整複製')
  try {
    return JSON.parse(json)
  } catch {
    throw new Error('存檔碼無法解讀,請確認是否完整複製')
  }
}

const fail = (error: string): ParseResult => ({ ok: false, error })

/** 驗證任意輸入是否為合法存檔,通過則回傳補齊後的 UserProgress */
export function parseSave(raw: unknown): ParseResult {
  if (!isObj(raw)) return fail('存檔內容不是有效的物件')

  const v = raw.version
  if (!isNum(v) || !Number.isInteger(v)) return fail('存檔缺少有效的版本號')
  if (v > SAVE_VERSION) return fail('存檔版本較新,請更新 App')
  if (v !== SAVE_VERSION) return fail(`存檔版本不相容(存檔 v${v},目前支援 v${SAVE_VERSION})`)

  const base = defaultProgress()
  const out: Obj = { ...base }
  for (const key of Object.keys(FIELD_CHECKS) as (keyof typeof FIELD_CHECKS)[]) {
    const val = raw[key]
    if (val === undefined) continue
    if (!FIELD_CHECKS[key](val)) return fail(`欄位「${key}」格式不正確,無法匯入`)
    out[key] = val
  }

  const settings = out.settings as UserProgress['settings']
  const sp = (settings as { speech?: Partial<UserProgress['settings']['speech']> }).speech
  out.settings = {
    theme: settings.theme,
    lockedDomain: settings.lockedDomain ?? null,
    speech: {
      accent: sp?.accent === 'en-GB' ? 'en-GB' : 'en-US',
      rate: sp?.rate === 0.75 ? 0.75 : 1,
    },
  }

  const ds = out.domainStats as Partial<Record<Domain, { right: number; total: number }>>
  out.domainStats = Object.fromEntries(DOMAINS.map((d) => [d, ds[d] ?? base.domainStats[d]]))

  out.version = SAVE_VERSION
  return { ok: true, progress: out as unknown as UserProgress }
}

/** 對比用摘要:已學單字為 srs 中 reps >= 1 的數量 */
export function summarize(p: UserProgress): { level: number; xp: number; learnedWords: number; streak: number } {
  return {
    level: p.level,
    xp: p.xp,
    learnedWords: Object.values(p.srs).filter((s) => s.reps >= 1).length,
    streak: p.streak,
  }
}
