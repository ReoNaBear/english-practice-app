import { describe, expect, it } from 'vitest'
import cues from './audioCues.json'
import { allListening, allVocab } from './data'
import { checkDictation, stripLetter } from './dictation'
import { baseForms, extraMeaning, indexVocab, lookupWord, splitWords } from './lookup'
import { reportsToText } from './report'
import { decodeShareCode, encodeShareCode, exportToJson, parseSave } from './saveCodec'
import { defaultProgress } from './storage'
import type { Vocab } from '../types'

const vocab = (word: string, stage: 0 | 4 = 0) => ({ ...allVocab[0], id: `t_${word}_${stage}`, word, stage }) as Vocab
const index = indexVocab(['study', 'stop', 'plan', 'leave', 'left', 'make', 'user', 'friendly', 'process', 'box', 'happy'].map((w) => vocab(w)))
const find = (w: string) => lookupWord(w, index).map((v) => v.word)

describe('點字查意思', () => {
  it('變化形會還原', () => {
    expect(['studies', 'Stopped', 'planning', 'making', 'made', 'boxes', 'happily', 'process'].map((w) => find(w)[0]))
      .toEqual(['study', 'stop', 'plan', 'make', 'make', 'box', 'happy', 'process'])
  })
  it('一字兩解兩個都列;連字號拆開查;查不到回空的', () => {
    expect(find('left')).toEqual(['left', 'leave'])
    expect(find('user-friendly')).toEqual(['user', 'friendly'])
    expect(find('Tanaka')).toEqual([])
    expect(baseForms('company’s')[0]).toBe('company')
  })
  it('同一個字取最基礎的那筆', () => {
    expect(indexVocab([vocab('run', 4), vocab('run', 0)]).get('run')?.stage).toBe(0)
  })
  it('補充字典查得到縮寫和月份,不會誤抓內建屬性名稱', () => {
    expect(extraMeaning('I’ll')).toContain('I will')
    expect(extraMeaning('October')).toBe('十月')
    expect(extraMeaning('constructor')).toBeUndefined()
  })
  it('切開再接回去和原文相同', () => {
    const text = 'It’s 9:30 a.m.\n[1] Well-known firms, don\'t wait!'
    expect(splitWords(text).map((t) => t.text).join('')).toBe(text)
  })
})

describe('聽寫比對', () => {
  it('大小寫、標點、數字寫法都不計較', () => {
    const r = checkDictation("A. The bank closes at nine o'clock.", 'the bank closes at 9 oclock')
    expect([r.right, r.total, r.extra]).toEqual([6, 6, []])
  })
  it('漏一個字不影響後面', () => {
    const r = checkDictation('We need more pens and paper.', 'we need pens and papers')
    expect(r.words.filter((w) => !w.ok).map((w) => w.text)).toEqual(['more', 'paper.'])
    expect(r.extra).toEqual(['papers'])
  })
  it('只去掉選項代號,不會去掉一般的 A', () => {
    expect(stripLetter('B. A man is waiting.')).toBe('A man is waiting.')
    expect(stripLetter('A man is waiting.')).toBe('A man is waiting.')
  })
})

it('每個音檔都有對應句數的時間,而且依序不重疊', () => {
  for (const s of allListening) {
    const c = (cues as Record<string, number[][]>)[s.audio]
    expect(c, s.id).toHaveLength(s.script.length)
    c.forEach(([a, b], i) => { expect(b, s.id).toBeGreaterThan(a); if (i) expect(a, s.id).toBeGreaterThan(c[i - 1][1]) })
  }
})

describe('怪怪的題目', () => {
  const reports = { l2_005_q1: { at: '2026-12-22', title: 'Where?', why: ['audio' as const], note: '太小聲' } }
  it('備份檔和存檔碼都帶得走', () => {
    const p = { ...defaultProgress(), reports }
    for (const raw of [JSON.parse(exportToJson(p)), decodeShareCode(encodeShareCode(p))]) {
      const r = parseSave(raw)
      expect(r.ok && r.progress.reports).toEqual(reports)
    }
  })
  it('內容壞掉的備份會被擋下', () => {
    expect(parseSave({ ...defaultProgress(), reports: { x: { at: '1', title: 't', why: ['toString'] } } }).ok).toBe(false)
  })
  it('整理成可以貼出去的文字', () => {
    expect(reportsToText(reports)).toContain('l2_005_q1｜音檔怪怪的｜Where?｜備註：太小聲')
  })
})
