import { useCallback, useEffect, useRef, useState } from 'react'
import { useProgress } from '../store/ProgressContext'
import type { SpeechSettings } from '../types'

export type Accent = SpeechSettings['accent']
export type Rate = SpeechSettings['rate']

interface VoiceLike {
  lang: string
}

const normLang = (lang: string) => lang.replace('_', '-').toLowerCase()

/**
 * 挑選語音包:先找完全符合的 lang(en-US / en-GB,容許 en_US 寫法),
 * 找不到則退而求其次用任何 en 前綴的語音,都沒有回傳 null。
 */
export function pickVoice<T extends VoiceLike>(voices: readonly T[], accent: Accent): T | null {
  const target = normLang(accent)
  const exact = voices.filter((v) => normLang(v.lang) === target)
  if (exact.length > 0) return bestByQuality(exact)
  const english = voices.filter((v) => normLang(v.lang).split('-')[0] === 'en')
  return english.length > 0 ? bestByQuality(english) : null
}

/** 依名稱猜音質:神經網路/自然音 > Google/Apple 高品質 > 一般 > 老舊離線音(如 David、Zira、eSpeak) */
function voiceScore(name: string | undefined): number {
  const n = (name ?? '').toLowerCase()
  let s = 0
  if (/natural|neural|online/.test(n)) s += 100
  if (/premium|enhanced/.test(n)) s += 80
  if (/google/.test(n)) s += 60
  if (/samantha|ava|allison|serena|daniel|karen|moira/.test(n)) s += 50
  if (/aria|jenny|guy|sonia|libby|ryan/.test(n)) s += 40
  if (/espeak|compact|david|zira|mark|hazel|george/.test(n)) s -= 30
  return s
}

function bestByQuality<T extends VoiceLike>(list: readonly T[]): T {
  let best = list[0]
  let bestScore = voiceScore((best as { name?: string }).name)
  for (const v of list.slice(1)) {
    const sc = voiceScore((v as { name?: string }).name)
    if (sc > bestScore) {
      best = v
      bestScore = sc
    }
  }
  return best
}

function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
}

/**
 * 瀏覽器原生 speechSynthesis 封裝。口音與語速存在 progress.settings.speech(經 update 持久化)。
 * speak 會先 cancel 避免疊音,回傳的 Promise 於朗讀結束(或被中斷)時 resolve,供連播使用。
 */
export function useSpeech() {
  const { progress, update } = useProgress()
  const { accent, rate } = progress.settings.speech
  const [supported] = useState(speechAvailable)
  const [speaking, setSpeaking] = useState(false)
  const activeRef = useRef<SpeechSynthesisUtterance | null>(null)

  // 語音包可能非同步載入(Chrome 等),監聽 voiceschanged;speak 時也會即時讀取 getVoices()
  const [, setVoiceTick] = useState(0)
  useEffect(() => {
    if (!supported) return
    const synth = window.speechSynthesis
    const bump = () => setVoiceTick((n) => n + 1)
    synth.addEventListener('voiceschanged', bump)
    return () => synth.removeEventListener('voiceschanged', bump)
  }, [supported])

  const stop = useCallback(() => {
    if (!supported) return
    activeRef.current = null
    window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [supported])

  const speak = useCallback(
    (text: string, opts?: { accent?: Accent; rate?: Rate }): Promise<void> => {
      if (!supported || !text.trim()) return Promise.resolve()
      const synth = window.speechSynthesis
      synth.cancel()

      return new Promise<void>((resolve) => {
        const u = new SpeechSynthesisUtterance(text)
        const lang = opts?.accent ?? accent
        u.lang = lang
        const voice = pickVoice(synth.getVoices(), lang)
        if (voice) u.voice = voice as SpeechSynthesisVoice
        u.rate = opts?.rate ?? rate

        const finish = () => {
          // 只有仍是最新一句才改 speaking,避免舊句的 onerror 蓋掉新句狀態
          if (activeRef.current === u) {
            activeRef.current = null
            setSpeaking(false)
          }
          resolve()
        }
        u.onend = finish
        u.onerror = finish
        activeRef.current = u // 保留參考,避免瀏覽器 GC 導致 onend 不觸發
        setSpeaking(true)
        synth.speak(u)
      })
    },
    [supported, accent, rate],
  )

  const setAccent = useCallback(
    (a: Accent) => update((p) => ({ ...p, settings: { ...p.settings, speech: { ...p.settings.speech, accent: a } } })),
    [update],
  )
  const setRate = useCallback(
    (r: Rate) => update((p) => ({ ...p, settings: { ...p.settings, speech: { ...p.settings.speech, rate: r } } })),
    [update],
  )

  // 元件卸載時若自己正在朗讀,停止發聲
  useEffect(() => {
    return () => {
      if (activeRef.current) stop()
    }
  }, [stop])

  return { supported, speak, stop, speaking, accent, rate, setAccent, setRate }
}
