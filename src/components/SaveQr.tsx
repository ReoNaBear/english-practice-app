import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'

/** 單張 QR 圖 */
function QrImage({ text, label }: { text: string; label: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    setFailed(false)
    QRCode.toDataURL(text, { errorCorrectionLevel: 'L', margin: 2, width: 720, color: { dark: '#073642', light: '#fdf6e3' } })
      .then((u) => alive && setSrc(u))
      .catch(() => alive && (setSrc(null), setFailed(true)))
    return () => {
      alive = false
    }
  }, [text])
  if (failed) return <p className="text-base text-warn">QR 產生失敗,請改用「下載備份檔」或「複製存檔碼」。</p>
  if (!src) return <p className="text-muted">產生中…</p>
  return <img src={src} alt={label} width={480} height={480} className="mx-auto w-full max-w-[480px] rounded-xl border border-line" />
}

/** 顯示 QR Code。資料很多時會分成 2 張以上,全部直接排出來,從上到下掃完即可(順序不拘) */
export function QrShow({ urls }: { urls: string[] }) {
  return (
    <div className="space-y-5">
      {urls.length > 1 && (
        <p className="text-base text-fg">
          你的進度比較多,分成 {urls.length} 張 QR。每張都掃一次,順序不拘,收齊才會還原。
        </p>
      )}
      {urls.map((u, i) => (
        <div key={i} className="space-y-2">
          {urls.length > 1 && <p className="text-center text-base text-strong">第 {i + 1} / {urls.length} 張</p>}
          <QrImage text={u} label={`存檔 QR Code 第 ${i + 1} 張`} />
        </div>
      ))}
    </div>
  )
}

/** 用鏡頭掃 QR;每掃到一張就呼叫 onResult,回傳 true 代表已收齊、停止掃描 */
export function QrScan({ onResult, onClose, status }: { onResult: (text: string) => boolean; onClose: () => void; status?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState<string | null>(null)
  const lastText = useRef('')

  useEffect(() => {
    let stream: MediaStream | null = null
    let raf = 0
    let stopped = false
    const canvas = document.createElement('canvas')

    const tick = () => {
      const v = videoRef.current
      if (stopped || !v) return
      if (v.readyState >= 2 && v.videoWidth > 0) {
        canvas.width = v.videoWidth
        canvas.height = v.videoHeight
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (ctx) {
          ctx.drawImage(v, 0, 0)
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const hit = jsQR(img.data, img.width, img.height)
          if (hit?.data && hit.data !== lastText.current) {
            lastText.current = hit.data
            if (onResult(hit.data)) {
              stopped = true
              return
            }
          }
        }
      }
      raf = requestAnimationFrame(tick)
    }

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop())
        stream = s
        const v = videoRef.current
        if (v) {
          v.srcObject = s
          void v.play()
        }
        raf = requestAnimationFrame(tick)
      })
      .catch(() => setErr('打不開鏡頭。請確認瀏覽器有允許使用相機,或改用手機內建相機掃描。'))
    if (!navigator.mediaDevices) setErr('這個瀏覽器不支援鏡頭掃描,請改用手機內建相機掃描。')

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="space-y-3">
      {err ? <p className="text-base text-warn">{err}</p> : <video ref={videoRef} playsInline muted className="w-full rounded-xl border border-line" />}
      {status && <p className="text-base text-strong">{status}</p>}
      <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-line bg-surface2 px-5 text-strong">
        關閉鏡頭
      </button>
    </div>
  )
}
