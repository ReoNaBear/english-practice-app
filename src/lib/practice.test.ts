import { describe, expect, it } from 'vitest'
import { orderListening } from './daily'
import { allListening, allPart5, allPart6, allReading, allVocab, questionBank } from './data'
import { buildMockExam } from './exam'
import { recordExamAnswers, recordQuestion } from './gamify'
import { getLab, skillOf } from './lab'
import { reminderIcs } from './reminder'
import { markKnown, newSrs, queueNow, review } from './srs'
import { defaultProgress, todayStr } from './storage'
import { buildDrill, listMistakes, mistakeGroup } from './weakness'
import { searchWords, wordStatus } from './wordSearch'

const now = new Date(2026, 11, 22, 10)

describe('題目共用與錯題本', () => {
  it('每題 id 都不重複,也都分得出題型', () => {
    const ids = [...questionBank().map((q) => q.id), ...allPart5.map((q) => q.id)]
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => mistakeGroup(id) && skillOf(id))).toBe(true)
  })

  it('聽力、閱讀、Part 6 的弱點都有題目可以特訓', () => {
    const keys = [...new Set(questionBank().map((q) => q.typeKey).filter(Boolean))] as string[]
    expect(keys.length).toBeGreaterThan(8)
    for (const key of keys) {
      const r = buildDrill({ kind: 'type', key, label: key, errorRate: 1, total: 9 }, { allVocab, allPart5, allQuestions: questionBank(), progress: defaultProgress() })
      expect(r.length, key).toBeGreaterThan(0)
    }
  })

  it('答錯會進錯題本,答對後消失', () => {
    const q = questionBank().find((x) => x.part === 7)!
    const wrong = recordQuestion(defaultProgress(), q, false, 0, now)
    expect(listMistakes(wrong, allVocab, allPart5, questionBank()).map((m) => [m.id, m.group])).toEqual([[q.id, 'reading']])
    expect(listMistakes(recordQuestion(wrong, q, true, 0, now), allVocab, allPart5, questionBank())).toEqual([])
  })

  it('模考每題都記進統計,沒作答的不算,時間用考試計時', () => {
    const m = buildMockExam({ listening: allListening, part5: allPart5, part6: allPart6, reading: allReading }, 'half')
    const qs = [...m.listening, ...m.reading]
    const answers = qs.map((q, i) => (i % 10 === 0 ? null : i % 2 ? q.answerIndex : (q.answerIndex + 1) % q.options.length))
    const p = recordExamAnswers(defaultProgress(), qs, answers, (i) => answers[i] === qs[i].answerIndex, 3000, now)
    const answered = answers.filter((a) => a !== null).length
    expect(p.heatmap[todayStr(now)]).toBe(answered)
    expect(getLab(p).days[todayStr(now)].sec).toBe(3000)
    const wrong = qs.filter((q, i) => answers[i] !== null && answers[i] !== q.answerIndex).length
    expect(Object.keys(p.wrongItems)).toHaveLength(wrong)
    expect(p.part5Stats.answered + p.listeningStats!.answered).toBe(qs.filter((q, i) => q.part <= 5 && answers[i] !== null).length)
  })
})

describe('查單字', () => {
  it('完全符合排最前面,也能用中文找', () => {
    const word = allVocab[0]
    expect(searchWords(allVocab, {}, word.word.toUpperCase(), 'all')[0].id).toBe(word.id)
    expect(searchWords(allVocab, {}, word.meaning_zh.slice(0, 2), 'all').some((v) => v.id === word.id)).toBe(true)
    expect(searchWords(allVocab, {}, '', 'all')).toEqual([])
  })
  it('標成會了 30 天後再確認,加入複習馬上到期', () => {
    const t = now.getTime()
    expect(wordStatus(markKnown(newSrs(), t))).toBe('known')
    expect(markKnown(newSrs(), t).due - t).toBe(30 * 86_400_000)
    const q = queueNow(newSrs(), t)
    expect([q.due, q.seen, wordStatus(q)]).toEqual([t, 1, 'learning'])
    expect(review(q, 'ok', t).reps).toBe(1)
  })
})

it('聽力沒聽過的先出,聽過的從最久以前的開始', () => {
  const sets = allListening.slice(0, 5)
  const heard = [sets[0].id, sets[1].id]
  const order = orderListening(sets, heard).map((s) => s.id)
  expect(order.slice(3)).toEqual([sets[1].id, sets[0].id])
})

it('行事曆提醒每天重複', () => {
  const ics = reminderIcs('07:30', now)
  expect(ics).toContain('DTSTART:20261222T073000\r\n')
  expect(ics).toContain('RRULE:FREQ=DAILY')
})
