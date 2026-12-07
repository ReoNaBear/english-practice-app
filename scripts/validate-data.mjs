// 用法: node scripts/validate-data.mjs  — 驗證 src/data 下所有題庫 JSON
import fs from 'node:fs'
import path from 'node:path'
const dir = path.resolve('src/data')
const D = ['TOEIC_Core', 'Software_Dev', 'Hardware_Mfg', 'Cyber_CS', 'BioTech', 'Healthcare']
const QT = ['detail_scan', 'sentence_insertion', 'cross_passage', 'main_idea', 'inference', 'vocab_in_context']
const errs = []
const err = (f, id, m) => errs.push(`${f} [${id}] ${m}`)
const str = (v) => typeof v === 'string' && v.trim().length > 0
const doms = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => D.includes(x))
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
const seen = new Set()
const count = { vocab: 0, reading: 0, part5: 0 }
for (const f of files) {
  let arr
  try { arr = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) } catch (e) { err(f, '-', 'JSON 解析失敗 ' + e.message); continue }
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
    }
  }
}
console.log(`vocab=${count.vocab} reading=${count.reading} part5=${count.part5}`)
if (errs.length) { console.error(errs.slice(0, 60).join('\n')); console.error(`共 ${errs.length} 個錯誤`); process.exit(1) }
console.log('OK')
