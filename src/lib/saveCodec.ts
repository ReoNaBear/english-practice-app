import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { DOMAINS, SAVE_VERSION, type Domain, type SrsState, type UserProgress } from '../types'
import { REPORT_REASONS } from './report'
import { WHY_LABEL } from './why'
import { packSeen, unpackSeen } from './seen'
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
const isPair = (v: unknown): boolean => isNumArr(v) && v.length === 2
const isLabDay = (v: unknown): boolean =>
  isObj(v) &&
  ['sec', 'last', 'est', 'words'].every((k) => isNum(v[k])) &&
  isObj(v.q) && Object.values(v.q).every(isPair) &&
  Array.isArray(v.ret) && v.ret.length === 4 && v.ret.every(isPair)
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
  listeningStats: (v) => isObj(v) && isNum(v.answered) && isNum(v.correct),
  part6Done: (v) => isObj(v) && Object.values(v).every(isCounter),
  grammarLessonsDone: isStrArr,
  phonicsDone: isNum,
  skipBasics: (v) => typeof v === 'boolean',
  heatmap: (v) => isObj(v) && Object.values(v).every(isNum),
  domainStats: (v) => isObj(v) && Object.values(v).every((x) => isObj(x) && isNum(x.right) && isNum(x.total)),
  badges: isStrArr,
  settings: (v) =>
    isObj(v) &&
    (v.theme === 'light' || v.theme === 'dark' || v.theme === 'system') &&
    (v.fontSize === undefined || v.fontSize === 'm' || v.fontSize === 'l' || v.fontSize === 'xl') &&
    (v.lockedDomain === null || (isStr(v.lockedDomain) && DOMAINS.includes(v.lockedDomain as Domain))),
  milestonesShown: isNumArr,
  typeStats: (v) => isObj(v) && Object.values(v).every((x) => isObj(x) && isNum(x.right) && isNum(x.total)),
  wrongItems: (v) => isObj(v) && Object.values(v).every(isNum),
  exam: (v) =>
    isObj(v) &&
    isStr(v.date) &&
    isNum(v.acc) &&
    isNum(v.score) &&
    typeof v.passed === 'boolean' &&
    isNum(v.cap) &&
    isNum(v.count) &&
    (v.listeningScore === undefined || isNum(v.listeningScore)) &&
    (v.readingScore === undefined || isNum(v.readingScore)),
  reports: (v) =>
    isObj(v) &&
    Object.values(v).every((x) => isObj(x) && isStr(x.at) && isStr(x.title) && Array.isArray(x.why) &&
      x.why.every((w) => isStr(w) && Object.hasOwn(REPORT_REASONS, w)) && (x.note === undefined || isStr(x.note))),
  wrongWhy: (v) => isObj(v) && Object.values(v).every((w) => isStr(w) && Object.hasOwn(WHY_LABEL, w)),
  seenSets: (v) => isObj(v) && Object.values(v).every(isNum),
  outputDone: (v) => isObj(v) && Object.values(v).every(isNum),
  companion: (v) =>
    isObj(v) &&
    isStr(v.name) &&
    isNum(v.spent) &&
    isStrArr(v.unlocked) &&
    isStrArr(v.equipped) &&
    isNum(v.pets),
  lab: (v) =>
    isObj(v) &&
    isNum(v.target) &&
    (v.examDate === undefined || isStr(v.examDate)) &&
    (v.backupAt === undefined || isStr(v.backupAt)) &&
    isObj(v.notes) && Object.values(v.notes).every(isStr) &&
    Array.isArray(v.exams) &&
    v.exams.every((e) => isObj(e) && isStr(e.date) && isNum(e.score) && (e.source === 'app' || e.source === 'official')) &&
    isObj(v.days) && Object.values(v.days).every(isLabDay),
}

/** 匯出為格式化 JSON 字串 */
export function exportToJson(p: UserProgress): string {
  return JSON.stringify(p, null, 2)
}

/** 備份檔名,例如 devtoeic_save_20261207.json */
export function fileName(): string {
  return `devtoeic_save_${todayStr().replace(/-/g, '')}.json`
}

/**
 * 進度壓縮為存檔碼(格式:~ + 壓縮過的一般欄位 + ~ + 單字進度的二進位)。
 * 單字進度佔最多空間,所以用位元組(varint)存、時間只記到小時,讓一張 QR 放得下更多單字。
 * 舊格式(純壓縮 JSON)仍可匯入。
 */
export function encodeShareCode(p: UserProgress): string {
  const { srs, wrongItems, listeningStats, part6Done, grammarLessonsDone, companion, lab, seenSets, ...rest } = p
  const extra: Record<string, unknown> = {}
  if (seenSets) extra.seenBits = packSeen(seenSets)
  if (listeningStats && (listeningStats.answered > 0 || listeningStats.correct > 0)) extra.listeningStats = listeningStats
  if (part6Done && Object.keys(part6Done).length > 0) extra.part6Done = part6Done
  if (grammarLessonsDone && grammarLessonsDone.length > 0) extra.grammarLessonsDone = grammarLessonsDone
  if (
    companion &&
    (companion.name !== '小橘' ||
      companion.spent > 0 ||
      companion.unlocked.length > 0 ||
      companion.equipped.length > 0 ||
      companion.pets > 0)
  ) {
    extra.companion = companion
  }
  if (lab) {
    // 每日紀錄很佔空間,存檔碼只帶最近 30 個學習日;完整紀錄請用備份檔
    const keys = Object.keys(lab.days).sort().slice(-CODE_LAB_DAYS)
    extra.lab = { ...lab, days: Object.fromEntries(keys.map((k) => [k, lab.days[k]])) }
  }
  const wrongPacked: [number, number][] = []
  const wrongOther: Record<string, number> = {}
  for (const [id, n] of Object.entries(wrongItems)) {
    const m = ID_RE.exec(id)
    if (m) wrongPacked.push([Number(m[1]), n])
    else wrongOther[id] = n
  }
  wrongPacked.sort((x, y) => x[0] - y[0])
  const packed: [number, SrsState][] = []
  const other: Record<string, SrsState> = {}
  for (const [id, s] of Object.entries(srs)) {
    const m = ID_RE.exec(id)
    if (m) packed.push([Number(m[1]), s])
    else other[id] = s
  }
  packed.sort((x, y) => x[0] - y[0])
  const json = JSON.stringify({ ...rest, ...extra, srs: other, wrongItems: wrongOther })
  return `~${compressToEncodedURIComponent(json)}~${bytesToB64(packSrs(packed, wrongPacked))}`
}

/** 存檔碼最多帶幾天的實驗紀錄 */
export const CODE_LAB_DAYS = 30
const ID_RE = /^vocab_(\d+)$/
const HOUR = 3_600_000

function writeVarint(out: number[], n: number) {
  let v = Math.max(0, Math.round(n))
  while (v >= 0x80) {
    out.push((v % 0x80) | 0x80)
    v = Math.floor(v / 0x80)
  }
  out.push(v)
}

function packSrs(entries: [number, SrsState][], wrong: [number, number][]): Uint8Array {
  const hours = (t: number | undefined) => (t ? Math.floor(t / HOUR) : 0)
  const nonzero = (xs: number[]) => xs.filter((x) => x > 0)
  const baseDue = Math.min(Infinity, ...nonzero(entries.map(([, s]) => hours(s.due))))
  const bd = Number.isFinite(baseDue) ? baseDue : 0
  const rel = (t: number | undefined, base: number) => (t ? hours(t) - base + 1 : 0)
  // lastSeen 不存:跟讀頁本來就會用 due / interval 反推,省下每個字 2 個位元組

  const out: number[] = []
  writeVarint(out, entries.length)
  writeVarint(out, bd)
  let prev = 0
  for (const [id, s] of entries) {
    writeVarint(out, id - prev)
    prev = id
    writeVarint(out, s.ease * 20)
    writeVarint(out, s.interval)
    writeVarint(out, s.reps)
    writeVarint(out, rel(s.due, bd))
    writeVarint(out, s.lapses)
    writeVarint(out, s.seen)
  }
  // 錯題次數(單字):id 差值 + 次數
  writeVarint(out, wrong.length)
  prev = 0
  for (const [id, n] of wrong) {
    writeVarint(out, id - prev)
    prev = id
    writeVarint(out, n)
  }
  return Uint8Array.from(out)
}

function unpackSrs(bytes: Uint8Array): { srs: Record<string, SrsState>; wrong: Record<string, number> } {
  let pos = 0
  const read = (): number => {
    let n = 0
    let mul = 1
    for (;;) {
      if (pos >= bytes.length) throw new Error('truncated')
      const b = bytes[pos++]
      n += (b & 0x7f) * mul
      if (b < 0x80) return n
      mul *= 0x80
    }
  }
  const count = read()
  const bd = read()
  const out: Record<string, SrsState> = {}
  let id = 0
  for (let i = 0; i < count; i++) {
    id += read()
    const ease = read() / 20
    const interval = read()
    const reps = read()
    const dueRel = read()
    const lapses = read()
    const seen = read()
    out[`vocab_${String(id).padStart(4, '0')}`] = {
      ease, interval, reps, due: dueRel ? (dueRel - 1 + bd) * HOUR : 0, lapses, seen,
    }
  }
  const wrong: Record<string, number> = {}
  const wc = read()
  id = 0
  for (let i = 0; i < wc; i++) {
    id += read()
    wrong[`vocab_${String(id).padStart(4, '0')}`] = read()
  }
  return { srs: out, wrong }
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64ToBytes(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

/** 單張 QR 放的存檔碼長度上限;太長的存檔會自動分成多張 */
const QR_CHUNK = 2400

/** 掃 QR 用的網址;手機相機掃到會直接開 App 並帶入存檔碼。資料多時回傳多張(依序掃完才算數) */
export function encodeShareUrls(p: UserProgress, base: string, chunk: number = QR_CHUNK): string[] {
  const code = encodeShareCode(p)
  const root = `${base.split('#')[0]}#/save?c=`
  if (code.length <= chunk) return [root + code]
  const n = Math.ceil(code.length / chunk)
  const size = Math.ceil(code.length / n)
  const s = (code.length * 31 + code.charCodeAt(0) * 7 + code.charCodeAt(code.length - 1)).toString(36)
  return Array.from({ length: n }, (_, i) => `${root}${code.slice(i * size, (i + 1) * size)}&i=${i + 1}&n=${n}&s=${s}`)
}

export interface QrPart {
  code: string
  /** 第幾張(1 起算)、共幾張;單張時為 1/1 */
  i: number
  n: number
  s: string
}

/** 解析掃到的內容(網址或單純存檔碼);不是存檔 QR 時回傳純文字當作整份存檔碼 */
export function parseQrPart(text: string): QrPart {
  const get = (k: string) => new RegExp(`[#?&]${k}=([^&\\s]+)`).exec(text)?.[1]
  const code = get('c')
  if (code === undefined) return { code: text, i: 1, n: 1, s: '' }
  const i = Number(get('i') ?? 1)
  const n = Number(get('n') ?? 1)
  if (!Number.isInteger(i) || !Number.isInteger(n) || n < 1 || i < 1 || i > n) return { code, i: 1, n: 1, s: '' }
  return { code, i, n, s: get('s') ?? '' }
}

export interface QrCollect {
  s: string
  n: number
  parts: Record<number, string>
}

/** 收集分段 QR:回傳新狀態與(收齊時)完整存檔碼。換了一批(s 不同)就重新開始。 */
export function collectQrPart(state: QrCollect | null, part: QrPart): { state: QrCollect; complete: string | null } {
  if (part.n === 1) return { state: { s: part.s, n: 1, parts: { 1: part.code } }, complete: part.code }
  const base: QrCollect = state && state.s === part.s && state.n === part.n ? state : { s: part.s, n: part.n, parts: {} }
  const next: QrCollect = { ...base, parts: { ...base.parts, [part.i]: part.code } }
  const have = Object.keys(next.parts).length
  const complete = have === next.n ? Array.from({ length: next.n }, (_, k) => next.parts[k + 1]).join('') : null
  return { state: next, complete }
}

/** 存檔碼還原為原始物件(尚未驗證),無法解讀時丟出錯誤 */
export function decodeShareCode(code: string): unknown {
  const compact = code.replace(/\s+/g, '')
  const bad = () => new Error('存檔碼無法解讀,請確認是否完整複製')
  try {
    if (compact.startsWith('~')) {
      const [, lz, bin] = compact.split('~')
      const json = lz ? decompressFromEncodedURIComponent(lz) : null
      if (!json) throw bad()
      const raw: unknown = JSON.parse(json)
      if (!isObj(raw)) throw bad()
      const u = bin ? unpackSrs(b64ToBytes(bin)) : { srs: {}, wrong: {} }
      return {
        ...raw,
        ...(isObj(raw.seenBits) ? { seenSets: unpackSeen(raw.seenBits) } : {}),
        srs: { ...(isObj(raw.srs) ? raw.srs : {}), ...u.srs },
        wrongItems: { ...(isObj(raw.wrongItems) ? raw.wrongItems : {}), ...u.wrong },
      }
    }
    const json = compact ? decompressFromEncodedURIComponent(compact) : null
    if (!json) throw bad()
    return JSON.parse(json)
  } catch {
    throw bad()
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
    ...(settings.fontSize ? { fontSize: settings.fontSize } : {}),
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
