import cues from './audioCues.json'

/** 每個音檔裡每一句的起訖秒數,由 scripts/gen-audio-cues.py 產生 */
export function cuesOf(audio: string): number[][] | undefined {
  return (cues as Record<string, number[][]>)[audio]
}

/** 播放前先停掉畫面上其他音檔,避免疊在一起 */
export function pauseOthers(el: HTMLAudioElement): void {
  document.querySelectorAll('audio').forEach((a) => { if (a !== el) a.pause() })
}
