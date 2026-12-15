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

const byStage = { 0: [], 1: [], 2: [], 3: [], 4: [] }
const seen = new Set()

if (fs.existsSync(srcDir)) {
  for (const f of fs.readdirSync(srcDir).filter((x) => x.endsWith('.json')).sort()) {
    const arr = JSON.parse(fs.readFileSync(path.join(srcDir, f), 'utf8'))
    for (const item of arr) {
      if (!item?.id || seen.has(item.id)) continue
      seen.add(item.id)
      const st = [0, 1, 2, 3, 4].includes(item.stage) ? item.stage : Math.min(4, Math.max(0, (item.difficulty ?? 1) - 1))
      byStage[st].push(item)
    }
  }
}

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
console.log(`Packed ${manifest.totalWords} extra vocab words into ${outDir}`)
