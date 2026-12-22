/**
 * 將擴充單字 JSON（可達 12,000+ 字）依 stage (0~4) 切割成每片 500 字，
 * 輸出至 public/data/vocab/ 並產生 manifest.json，供前端 Lazy Load 使用。
 * 用法: node scripts/pack-vocab-stages.mjs [來源資料夾，預設 src/data/vocab_extra]
 */
import fs from 'node:fs'
import path from 'node:path'

const CHUNK_SIZE = 500
const srcDir = path.resolve(process.argv[2] ?? 'src/data/vocab_extra')
const outDir = path.resolve('public/data/vocab')
fs.mkdirSync(outDir, { recursive: true })

// 人工撰寫的單字內容(詞性、意思、例句),以單字為索引
const curated = new Map()
const curatedDir = path.resolve('scripts/vocab-curated')
for (const f of fs.readdirSync(curatedDir).filter((x) => x.endsWith('.txt')).sort()) {
  fs.readFileSync(path.join(curatedDir, f), 'utf8').split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || line.startsWith('#')) return
    const cols = line.split('|')
    const [word, pos, meaning, en, zh] = cols
    const where = `${f}:${i + 1} ${word}`
    if (cols.length !== 5 || cols.some((c) => !c.trim())) throw new Error(`${where} 必須剛好 5 欄且不可空白`)
    if (curated.has(word)) throw new Error(`${where} 重複`)
    if (!new RegExp(`\\b${word}\\b`, 'i').test(en)) throw new Error(`${where} 例句沒有這個單字`)
    curated.set(word, { pos, meaning, en, zh })
  })
}

// 詞典匯入時混進來的人名與不雅字,對多益沒有幫助
const NAME_RE = /^[^,；]*（[^）]*(男子名|女子名|男名|女名|男性名|女性名|姓氏|人名)|^[^,；]*(男子名|女子名|人名)$/
const BLOCKED = new Set(['fuck', 'fucking', 'shit', 'bitch', 'bastard', 'ass', 'cock', 'crap', 'dick', 'piss', 'prick', 'tit', 'whore', 'penis', 'vagina', 'vaginal', 'orgasm', 'erotic', 'pornography', 'prostitute', 'anal', 'rape', 'rapist', 'sperm', 'damn', 'damned', 'bloody'])

/** 沒有人工內容的字只留單字、音標、意思;自動套版的例句與詞性不可信,一律不輸出 */
function clean(item) {
  const c = curated.get(item.word)
  const { contexts: _drop, ...rest } = item
  if (!c) return rest
  used.add(item.word)
  return { ...rest, part_of_speech: c.pos, meaning_zh: c.meaning, contexts: { toeic_business: { en: c.en, zh: c.zh } } }
}
const used = new Set()

const byStage = { 0: [], 1: [], 2: [], 3: [], 4: [] }
const seen = new Set()

if (fs.existsSync(srcDir)) {
  for (const f of fs.readdirSync(srcDir).filter((x) => x.endsWith('.json')).sort()) {
    const arr = JSON.parse(fs.readFileSync(path.join(srcDir, f), 'utf8'))
    for (const item of arr) {
      if (!item?.id || seen.has(item.id)) continue
      if (!curated.has(item.word) && (NAME_RE.test(item.meaning_zh) || BLOCKED.has(item.word))) continue
      seen.add(item.id)
      const st = [0, 1, 2, 3, 4].includes(item.stage) ? item.stage : Math.min(4, Math.max(0, (item.difficulty ?? 1) - 1))
      byStage[st].push(clean(item))
    }
  }
}

const unused = [...curated.keys()].filter((w) => !used.has(w))
if (unused.length) throw new Error(`字庫裡找不到這些人工單字: ${unused.join(', ')}`)
if (seen.size === 0) throw new Error(`${srcDir} 沒有來源字庫,停止輸出以免清空現有資料`)

const manifest = { totalWords: seen.size, stages: { 0: [], 1: [], 2: [], 3: [], 4: [] } }
for (const st of [0, 1, 2, 3, 4]) {
  const list = byStage[st]
  for (let i = 0; i < list.length; i += CHUNK_SIZE) {
    const chunkName = `stage_${st}_${String(Math.floor(i / CHUNK_SIZE) + 1).padStart(2, '0')}.json`
    fs.writeFileSync(path.join(outDir, chunkName), JSON.stringify(list.slice(i, i + CHUNK_SIZE)))
    manifest.stages[st].push(chunkName)
  }
}

fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(`人工撰寫 ${used.size} 字`)
console.log(`Packed ${manifest.totalWords} extra vocab words into ${outDir}`)
