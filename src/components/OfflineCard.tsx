import { useEffect, useRef, useState } from 'react'
import { NOISE_FILES } from '../lib/ambience'
import { allListening, anchors, loadVocabManifest } from '../lib/data'

/** 要離線使用的檔案,快取名稱要和 vite.config.ts 的設定一致 */
async function offlineFiles(): Promise<{ cache: string; url: string }[]> {
  const manifest = await loadVocabManifest()
  const abs = (path: string) => new URL(path, document.baseURI).href
  const listening = [...allListening, ...anchors.A.listening, ...anchors.B.listening]
  return [
    ...[...listening.map((s) => s.audio), ...NOISE_FILES].map((f) => ({ cache: 'devtoeic-audio', url: abs(f) })),
    ...listening.flatMap((s) => (s.image ? [{ cache: 'devtoeic-images', url: abs(s.image) }] : [])),
    { cache: 'devtoeic-data', url: abs('data/vocab/manifest.json') },
    ...Object.values(manifest?.stages ?? {}).flat().map((f) => ({ cache: 'devtoeic-data', url: abs(`data/vocab/${f}`) })),
  ]
}

export default function OfflineCard() {
  const supported = typeof caches !== 'undefined' && 'serviceWorker' in navigator
  const [have, setHave] = useState<number | null>(null)
  const [total, setTotal] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const stop = useRef(false)

  useEffect(() => {
    if (!supported) return
    let cancelled = false
    void (async () => {
      const files = await offlineFiles()
      const hits = await Promise.all(files.map((f) => caches.open(f.cache).then((c) => c.match(f.url))))
      if (cancelled) return
      setTotal(files.length)
      setHave(hits.filter(Boolean).length)
    })().catch(() => setMessage('讀不到離線檔案的狀態。'))
    return () => { cancelled = true; stop.current = true }
  }, [supported])

  if (!supported) return null

  const download = async () => {
    stop.current = false
    setBusy(true)
    setMessage('')
    let done = 0
    let failed = 0
    const queue = await offlineFiles()
    const worker = async () => {
      for (let f = queue.pop(); f && !stop.current; f = queue.pop()) {
        try {
          const cache = await caches.open(f.cache)
          if (!(await cache.match(f.url))) {
            const res = await fetch(f.url)
            if (!res.ok) throw new Error(String(res.status))
            await cache.put(f.url, res)
          }
          setHave(++done)
        } catch {
          failed++
        }
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()])
    setBusy(false)
    setMessage(failed > 0 ? `有 ${failed} 個檔案沒下載成功，連上網路後再按一次就會補齊。` : stop.current ? '先停在這裡，下次會接著下載。' : '')
  }

  const complete = have !== null && total > 0 && have >= total
  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface p-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-strong">離線使用</h2>
        <p className="text-base">先把聽力音檔和單字下載到這台裝置，沒網路時也能練。建議連 Wi-Fi 再下載。</p>
      </div>
      {have !== null && <p role="status">{complete ? '全部下載好了，可以離線使用。' : `已下載 ${have} / ${total} 個檔案`}</p>}
      {!complete && (
        <button type="button" disabled={have === null} onClick={() => (busy ? (stop.current = true) : void download())} className="min-h-11 rounded-xl border border-line bg-surface2 px-5 font-semibold text-strong disabled:opacity-50">
          {busy ? '先停一下' : '下載離線檔案'}
        </button>
      )}
      {message && <p className="text-warn">{message}</p>}
    </section>
  )
}
