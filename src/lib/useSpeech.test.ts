import { describe, expect, it } from 'vitest'
import { pickVoice } from './useSpeech'

const v = (name: string, lang: string) => ({ name, lang })

describe('pickVoice', () => {
  const voices = [
    v('Google 德語', 'de-DE'),
    v('Samantha', 'en-US'),
    v('Daniel', 'en-GB'),
    v('Zira', 'en_US'),
  ]

  it('完全符合時回傳對應口音的語音', () => {
    expect(pickVoice(voices, 'en-GB')?.name).toBe('Daniel')
    expect(pickVoice(voices, 'en-US')?.name).toBe('Samantha')
  })

  it('容許 en_US 這類底線寫法', () => {
    const onlyUnderscore = [v('Zira', 'en_US'), v('Daniel', 'en-GB')]
    expect(pickVoice(onlyUnderscore, 'en-US')?.name).toBe('Zira')
  })

  it('找不到完全符合時退而求其次用 en 前綴的語音', () => {
    const onlyIndian = [v('德語', 'de-DE'), v('Indian English', 'en-IN')]
    expect(pickVoice(onlyIndian, 'en-GB')?.name).toBe('Indian English')
  })

  it('沒有任何語音時回傳 null', () => {
    expect(pickVoice([], 'en-US')).toBeNull()
    expect(pickVoice([v('德語', 'de-DE')], 'en-GB')).toBeNull()
  })

  it('同口音有多個語音時,優先選自然/高品質的', () => {
    const many = [v('Microsoft David', 'en-US'), v('Microsoft Aria Online (Natural)', 'en-US'), v('Google US English', 'en-US')]
    expect(pickVoice(many, 'en-US')?.name).toBe('Microsoft Aria Online (Natural)')
  })
})
