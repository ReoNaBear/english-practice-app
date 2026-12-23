import { useEffect, useRef, useState } from 'react'
import SpeechButton from './SpeechButton'

/** 錄下自己的跟讀,和原音輪流聽。錄音只留在這個畫面,離開就清掉 */
export default function RecordButton({ text, hideSample = false }: { text: string; hideSample?: boolean }) {
  const [state, setState] = useState<'idle' | 'recording'>('idle')
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (recorder.current?.state === 'recording') recorder.current.stop()
    }
  }, [])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null

  const start = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const close = () => stream.getTracks().forEach((t) => t.stop())
      if (!alive.current) return close()
      const rec = new MediaRecorder(stream)
      const parts: Blob[] = []
      rec.ondataavailable = (e) => parts.push(e.data)
      rec.onstop = () => {
        close()
        if (!alive.current) return
        setUrl(URL.createObjectURL(new Blob(parts, { type: rec.mimeType })))
        setState('idle')
      }
      recorder.current = rec
      rec.start()
      setState('recording')
    } catch {
      setError('沒辦法使用麥克風，請到瀏覽器設定允許這個網站使用。')
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-3">
        {!hideSample && <SpeechButton text={text} />}
        <button
          type="button"
          onClick={() => (state === 'recording' ? recorder.current?.stop() : void start())}
          className={`min-h-11 rounded-xl border px-5 text-strong ${state === 'recording' ? 'border-warn bg-warn-soft' : 'border-accent bg-accent-soft'}`}
        >
          {state === 'recording' ? '念完了，停止錄音' : url ? '重錄一次' : '錄下我念的'}
        </button>
      </div>
      {url && state === 'idle' && <audio controls src={url} aria-label="我的錄音" className="w-full max-w-sm" />}
      {error && <p role="alert" className="text-base text-warn">{error}</p>}
    </div>
  )
}
