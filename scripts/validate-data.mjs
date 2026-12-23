// 用法: node scripts/validate-data.mjs  — 驗證 src/data 下所有題庫 JSON
import fs from 'node:fs'
import path from 'node:path'
const dir = path.resolve('src/data')
const D = ['TOEIC_Core', 'Software_Dev', 'Hardware_Mfg', 'Cyber_CS', 'BioTech', 'Healthcare']
const QT = ['detail_scan', 'sentence_insertion', 'cross_passage', 'main_idea', 'inference', 'vocab_in_context']
const ACCENTS = ['en-US', 'en-GB', 'en-AU', 'en-CA']
const errs = []
const err = (f, id, m) => errs.push(`${f} [${id}] ${m}`)
const str = (v) => typeof v === 'string' && v.trim().length > 0
const doms = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => D.includes(x))
const jsonIn = (d) => fs.readdirSync(d).filter((f) => f.endsWith('.json'))
const anchorFiles = jsonIn(path.join(dir, 'anchor'))
const files = [...jsonIn(dir).filter((f) => f !== 'paraphrase.json'), ...anchorFiles]
const fileOf = (f) => path.join(dir, anchorFiles.includes(f) ? 'anchor' : '', f)
const seen = new Set()
const count = { vocab: 0, reading: 0, part5: 0, part6: 0, listening: 0 }
for (const f of files) {
  let arr
  try { arr = JSON.parse(fs.readFileSync(fileOf(f), 'utf8')) } catch (e) { err(f, '-', 'JSON 解析失敗 ' + e.message); continue }
  if (!Array.isArray(arr)) { err(f, '-', '最外層必須是陣列'); continue }
  for (const x of arr) {
    const id = x?.id ?? '?'
    if (seen.has(id)) err(f, id, 'id 重複'); seen.add(id)
    if (f.startsWith('vocab_')) {
      count.vocab++
      if (!/^vocab_\d{4}$/.test(id)) err(f, id, 'id 格式')
      for (const k of ['word', 'phonetic', 'part_of_speech', 'meaning_zh']) if (!str(x[k])) err(f, id, `缺 ${k}`)
      if (!doms(x.domains)) err(f, id, 'domains 不合法')
      if (![1, 2, 3].includes(x.phase)) err(f, id, 'phase')
      if (![1, 2, 3, 4, 5].includes(x.difficulty)) err(f, id, 'difficulty')
      if (x.etymology !== undefined && !str(x.etymology)) err(f, id, 'etymology 不可為空字串')
      if (x.toeic_secondary_meaning !== undefined && !str(x.toeic_secondary_meaning)) err(f, id, 'toeic_secondary_meaning 不可為空字串')
      if (x.paraphrases !== undefined && (!Array.isArray(x.paraphrases) || !x.paraphrases.every(str))) err(f, id, 'paraphrases 需為字串陣列')
      if (Array.isArray(x.paraphrases) && x.paraphrases.some((w) => w.toLowerCase() === x.word.toLowerCase())) err(f, id, 'paraphrases 不可包含自己')
      const c = x.contexts ?? {}
      for (const k of ['toeic_business', 'workplace_pro']) if (!str(c[k]?.en) || !str(c[k]?.zh)) err(f, id, `contexts.${k}`)
      for (const k of ['us_local', 'uk_local', 'slang_note_zh']) if (!str(c.local_usage?.[k])) err(f, id, `local_usage.${k}`)
    } else if (f.startsWith('reading_')) {
      count.reading++
      if (!/^read_ch[1-4]_\d{2}$/.test(id)) err(f, id, 'id 格式')
      if (![1, 2, 3, 4].includes(x.chapter)) err(f, id, 'chapter')
      if (!str(x.title) || !doms(x.domains) || !(x.estimated_seconds > 0)) err(f, id, 'title/domains/estimated_seconds')
      if (!Array.isArray(x.passages) || !x.passages.length) err(f, id, 'passages')
      else for (const p of x.passages) {
        if (!str(p.type) || !str(p.content_en) || !str(p.content_zh)) err(f, id, 'passage 欄位')
        if (!Array.isArray(p.grammar_highlights) || !p.grammar_highlights.length) err(f, id, '需至少 1 個 grammar_highlights')
        else for (const g of p.grammar_highlights) {
          if (!str(g.sentence) || !/\[S:.*\].*\[V:.*\]/.test(g.structure ?? '')) err(f, id, 'structure 需含 [S: ] 與 [V: ]')
          else if (!p.content_en.includes(g.sentence.replace(/\.$/, ''))) err(f, id, 'highlight sentence 必須逐字出現在 content_en: ' + g.sentence.slice(0, 30))
        }
      }
      if (!Array.isArray(x.questions) || !x.questions.length) err(f, id, 'questions')
      else for (const q of x.questions) {
        if (!str(q.q_id) || !str(q.question_en) || !str(q.explanation_zh)) err(f, id, 'question 欄位')
        if (q.question_type !== undefined && !QT.includes(q.question_type)) err(f, id, 'question_type 不合法: ' + q.question_type)
        if (q.paraphrase_mapping !== undefined && (!str(q.paraphrase_mapping.passage_phrase) || !str(q.paraphrase_mapping.option_phrase))) err(f, id, 'paraphrase_mapping 需有 passage_phrase 與 option_phrase')
        if (q.paraphrase_mapping && !x.passages.some((p) => p.content_en.includes(q.paraphrase_mapping.passage_phrase))) err(f, id, 'passage_phrase 必須逐字出現在某個 passage: ' + q.paraphrase_mapping.passage_phrase.slice(0, 30))
        if (!Array.isArray(q.options) || q.options.length !== 4) err(f, id, 'options 必須 4 個')
        else if (!Number.isInteger(q.answer_index) || q.answer_index < 0 || q.answer_index > 3) err(f, id, 'answer_index')
      }
    } else if (f.startsWith('part5_')) {
      count.part5++
      if (!/^p5_\d{3}$/.test(id)) err(f, id, 'id 格式')
      if (!str(x.sentence) || !x.sentence.includes('____')) err(f, id, 'sentence 必須含 ____')
      if (!Array.isArray(x.options) || x.options.length !== 4 || new Set(x.options).size !== 4) err(f, id, 'options 需 4 個不重複')
      if (!Number.isInteger(x.answer_index) || x.answer_index < 0 || x.answer_index > 3) err(f, id, 'answer_index')
      if (!str(x.tested) || !str(x.explanation_zh) || !doms(x.domains)) err(f, id, 'tested/explanation_zh/domains')
      if (![1, 2, 3, 4, 5].includes(x.difficulty)) err(f, id, 'difficulty')
    } else if (f.startsWith('part6_')) {
      count.part6++
      if (!/^p6_\d{3}$/.test(id)) err(f, id, 'id 格式應為 p6_001')
      if (!str(x.title) || !str(x.doc_type) || !str(x.content_en) || !str(x.content_zh) || !doms(x.domains)) err(f, id, 'Part6 欄位缺失')
      if (![1, 2, 3, 4, 5].includes(x.difficulty)) err(f, id, 'difficulty')
      if (!Array.isArray(x.questions) || x.questions.length !== 4) err(f, id, 'Part6 必須剛好 4 題')
      else for (const q of x.questions) {
        if (!str(q.q_id) || !str(q.explanation_zh)) err(f, id, 'question 欄位')
        if (![1, 2, 3, 4].includes(q.blank_num) || !x.content_en.includes(`[${q.blank_num}]`)) err(f, id, `content_en 缺少 [${q.blank_num}]`)
        if (!['grammar', 'vocab', 'sentence_insertion'].includes(q.kind)) err(f, id, 'kind 不合法')
        if (!Array.isArray(q.options) || q.options.length !== 4 || new Set(q.options).size !== 4) err(f, id, 'options 需 4 個不重複')
        if (!Number.isInteger(q.answer_index) || q.answer_index < 0 || q.answer_index > 3) err(f, id, 'answer_index')
      }
    } else if (f.startsWith('listening_')) {
      count.listening++
      if (!/^l[1-4]_\d{3}$/.test(id)) err(f, id, 'id 格式應為 l1_001 ~ l4_999')
      if (![1, 2, 3, 4].includes(x.part)) err(f, id, 'part 需為 1~4')
      if (![1, 2, 3, 4, 5].includes(x.difficulty)) err(f, id, 'difficulty')
      if (!doms(x.domains) || !str(x.audio)) err(f, id, 'domains/audio')
      if (!Array.isArray(x.script) || !x.script.length) err(f, id, 'script 不可為空')
      else for (const l of x.script) {
        if (!['A', 'B', 'C', 'narrator'].includes(l.speaker)) err(f, id, 'speaker 不合法')
        if (!ACCENTS.includes(l.accent)) err(f, id, 'accent 不合法: ' + l.accent)
        if (!str(l.text) || !str(l.zh)) err(f, id, 'script text/zh 不可為空')
      }
      const optCount = x.part === 2 ? 3 : 4
      if (!Array.isArray(x.questions) || !x.questions.length) err(f, id, 'questions 不可為空')
      else for (const q of x.questions) {
        if (!str(q.q_id) || !str(q.question_en) || !str(q.explanation_zh)) err(f, id, 'question 欄位')
        if (!Array.isArray(q.options) || q.options.length !== optCount) err(f, id, `Part ${x.part} options 必須為 ${optCount} 個`)
        if (!Number.isInteger(q.answer_index) || q.answer_index < 0 || q.answer_index >= optCount) err(f, id, 'answer_index')
      }
    }
  }
}
// 防止套版內容再次出現：同一題庫的開場白不可重複、正解不可集中在同一個選項、基礎單字都要有例句
const load = (f) => JSON.parse(fs.readFileSync(fileOf(f), 'utf8'))
for (const group of [['listening_p3_bank.json'], ['listening_p4_bank.json'], [1, 2, 3, 4].map((c) => `reading_ch${c}b.json`)]) {
  const items = group.flatMap(load)
  const openings = new Map()
  for (const x of items) {
    const text = x.script ? x.script.map((l) => l.text).join(' ') : x.passages.map((p) => p.content_en).join(' ')
    const key = text.split(/\s+/).slice(0, 8).join(' ').toLowerCase()
    if (openings.has(key)) err(group[0], x.id, `開場白與 ${openings.get(key)} 重複`)
    openings.set(key, x.id)
    if (x.audio && !fs.existsSync(path.resolve('public', x.audio))) err(group[0], x.id, '缺音檔 ' + x.audio)
  }
  const qs = items.flatMap((x) => x.questions)
  for (const i of [0, 1, 2, 3]) if (qs.filter((q) => q.answer_index === i).length > qs.length * 0.4) err(group[0], '-', `正解過度集中在選項 ${'ABCD'[i]}`)
}
// Part 1/2/5/6：題目文字不可重複、正解要分散、音檔與圖片都要在
for (const [f, textOf] of [
  ['listening_p1_bank.json', (x) => x.script.map((l) => l.text).join(' ')],
  ['listening_p2_bank.json', (x) => x.script[0].text],
  ['part5_bank.json', (x) => x.sentence],
  ['part5_bank2.json', (x) => x.sentence],
  ['part6_03.json', (x) => x.content_en],
]) {
  const items = load(f)
  const texts = new Map()
  for (const x of items) {
    const key = textOf(x).toLowerCase()
    if (texts.has(key)) err(f, x.id, `題目與 ${texts.get(key)} 重複`)
    texts.set(key, x.id)
    for (const file of [x.audio, x.image]) if (file && !fs.existsSync(path.resolve('public', file.replace(/^\//, '')))) err(f, x.id, '缺檔案 ' + file)
  }
  const qs = items.flatMap((x) => x.questions ?? [x])
  for (const i of [0, 1, 2, 3]) if (qs.filter((q) => q.answer_index === i).length > qs.length * 0.45) err(f, '-', `正解過度集中在選項 ${'ABCD'[i]}`)
}
// 正解不能靠「選最長的」猜中；每個聽力音檔都要有切好的逐句時間
for (const f of ['listening_p1_bank.json', 'listening_p2_bank.json', 'listening_p3_bank.json', 'listening_p4_bank.json', 'part5_bank.json', 'part5_bank2.json']) {
  const qs = load(f).flatMap((x) => x.questions ?? [x])
  const longest = qs.filter((q) => q.options.every((o, i) => i === q.answer_index || o.length < q.options[q.answer_index].length)).length
  if (longest > qs.length * 0.45) err(f, '-', `正解剛好最長的佔 ${Math.round((longest / qs.length) * 100)}%，太好猜`)
}
const cues = JSON.parse(fs.readFileSync('src/lib/audioCues.json', 'utf8'))
for (const f of files.filter((x) => x.startsWith('listening_'))) for (const x of load(f)) {
  if (cues[x.audio]?.length !== x.script.length) err(f, x.id, '逐句時間對不上，請重跑 scripts/gen-audio-cues.py')
}
// 同義詞替換：被替換的片語要在句子裡，選項四個不重複，正解不能靠長短或位置猜
{
  const qs = load('paraphrase.json')
  for (const q of qs) if (!q.text.includes(q.phrase) || new Set(q.options).size !== 4 || !str(q.zh) || !str(q.note)) err('paraphrase', q.id, '欄位不完整')
  const longest = qs.filter((q) => q.options.every((o, i) => i === q.answer_index || o.length < q.options[q.answer_index].length)).length
  if (longest > qs.length * 0.45) err('paraphrase', '-', '正解太常是最長的')
  for (const i of [0, 1, 2, 3]) if (qs.filter((q) => q.answer_index === i).length > qs.length * 0.4) err('paraphrase', '-', `正解過度集中在選項 ${'ABCD'[i]}`)
}
// 量尺模考：兩卷的題數與難度要相同，而且題目不可以和平常練習重複，不然量不準
{
  const kinds = ['listening', 'part5', 'part6', 'reading']
  const textOf = (x) => (x.sentence ?? x.content_en ?? (x.script ? x.script[0].text + (x.part === 1 ? x.script.map((l) => l.text).join() : '') : x.passages[0].content_en)).toLowerCase()
  const shape = (form) => JSON.stringify(kinds.map((k) => load(`${k}_${form}.json`).map((x) => [x.part ?? k, x.difficulty, x.questions?.length ?? 1])))
  if (shape('a') !== shape('b')) err('anchor', '-', 'A、B 卷的題數或難度不一致')
  const used = new Map(files.filter((f) => !anchorFiles.includes(f) && !f.startsWith('vocab_')).flatMap(load).map((x) => [textOf(x), x.id]))
  for (const f of anchorFiles) for (const x of load(f)) {
    const key = textOf(x)
    if (used.has(key)) err(f, x.id, `題目和 ${used.get(key)} 重複`)
    used.set(key, x.id)
    for (const file of [x.audio, x.image]) if (file && !fs.existsSync(path.resolve('public', file))) err(f, x.id, '缺檔案 ' + file)
  }
  for (const form of ['a', 'b']) {
    const qs = kinds.flatMap((k) => load(`${k}_${form}.json`)).flatMap((x) => x.questions ?? [x])
    const longest = qs.filter((q) => q.options.every((o, i) => i === q.answer_index || o.length < q.options[q.answer_index].length)).length
    if (longest > qs.length * 0.4) err('anchor', form, `正解剛好最長的佔 ${longest}%，太好猜`)
  }
}
for (const f of ['stage_0_01.json', 'stage_0_02.json']) {
  for (const w of JSON.parse(fs.readFileSync(path.resolve('public/data/vocab', f), 'utf8'))) {
    if (!str(w.contexts?.toeic_business?.en) || !str(w.contexts?.toeic_business?.zh)) err(f, w.word, '基礎單字缺例句')
  }
}
console.log(`vocab=${count.vocab} reading=${count.reading} part5=${count.part5} part6=${count.part6} listening=${count.listening}`)
if (errs.length) { console.error(errs.slice(0, 60).join('\n')); console.error(`共 ${errs.length} 個錯誤`); process.exit(1) }
console.log('OK')
