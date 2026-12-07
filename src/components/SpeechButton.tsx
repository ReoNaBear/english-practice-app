import type { MouseEvent } from 'react'
import { useSpeech, type Accent } from '../lib/useSpeech'

interface Props {
  text: string
  /** 覆寫口音,例如 US 例句固定 en-US、UK 例句固定 en-GB;未給則跟隨使用者設定 */
  accent?: Accent
}

/** 小喇叭發音鈕。預設靜音,只有點擊才發聲;瀏覽器不支援時不渲染。 */
export default function SpeechButton({ text, accent }: Props) {
  const { supported, speak, stop, speaking } = useSpeech()
  if (!supported) return null

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    // 避免冒泡到卡片的翻面等點擊事件
    e.stopPropagation()
    if (speaking) stop()
    else void speak(text, accent ? { accent } : undefined)
  }

  return (
    <button
      type="button"
      aria-label="朗讀"
      title="朗讀"
      onClick={onClick}
      className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface hover:bg-surface2 ${
        speaking ? 'text-accent' : 'text-muted'
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M11 5 6 9H2v6h4l5 4V5z" />
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      </svg>
    </button>
  )
}
