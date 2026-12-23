import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import type { UserProgress } from '../types'
import { getLab, mergeLab } from '../lib/lab'
import { todayStr } from '../lib/storage'
import { decodeShareCode, collectQrPart, encodeShareCode, encodeShareUrls, exportToJson, fileName, parseQrPart, parseSave, summarize, type QrCollect } from '../lib/saveCodec'
import AutoBackup from '../components/AutoBackup'
import OfflineCard from '../components/OfflineCard'
import { QrScan, QrShow } from '../components/SaveQr'

interface Pending {
  progress: UserProgress
  source: string
}

const btnPrimary =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-5 py-2 font-semibold text-bg transition-colors hover:opacity-90 disabled:opacity-50'
const btnSecondary =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface2 px-5 py-2 font-semibold text-strong transition-colors hover:bg-accent-soft'

export default function SaveCenter({
  progress,
  onReplace,
}: {
  progress: UserProgress
  onReplace: (p: UserProgress) => void
}) {
  const [pending, setPending] = useState<Pending | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [showQr, setShowQr] = useState(false)
  const [scanning, setScanning] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (pending && !d.open) d.showModal()
    if (!pending && d.open) d.close()
  }, [pending])

  const showNotice = (msg: string) => {
    setError(null)
    setNotice(msg)
  }
  const showError = (msg: string) => {
    setNotice(null)
    setError(msg)
  }

  /** 所有匯入共用的入口:先驗證,通過才進入確認視窗 */
  const stage = (raw: unknown, source: string) => {
    const r = parseSave(raw)
    if (!r.ok) return showError(r.error)
    setError(null)
    setNotice(null)
    setPending({ progress: r.progress, source })
  }

  const handleDownload = () => {
    const blob = new Blob([exportToJson(progress)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName()
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    onReplace({ ...progress, lab: { ...getLab(progress), backupAt: todayStr() } })
    showNotice('已下載備份檔,請妥善保存')
  }

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    let raw: unknown
    try {
      raw = JSON.parse(await file.text())
    } catch {
      return showError('無法讀取此檔案,請確認它是 DevTOEIC 的 JSON 備份檔')
    }
    stage(raw, `檔案「${file.name}」`)
  }

  const handleCopy = async () => {
    const text = encodeShareCode(progress)
    try {
      await navigator.clipboard.writeText(text)
      showNotice('存檔碼已複製到剪貼簿')
    } catch {
      setCode(text)
      showError('無法自動複製,已將存檔碼放入下方欄位,請手動全選複製')
    }
  }

  const handleRestoreCode = () => {
    if (!code.trim()) return showError('請先貼上存檔碼')
    let raw: unknown
    try {
      raw = decodeShareCode(code)
    } catch (err) {
      return showError(err instanceof Error ? err.message : '存檔碼無法解讀')
    }
    stage(raw, '存檔碼')
  }

  const [scanStatus, setScanStatus] = useState('')

  /**
   * 處理掃到的內容(網址或存檔碼):多張 QR 會先暫存在這台裝置,收齊後走和貼上存檔碼一樣的驗證流程。
   * 回傳 true 代表已收齊(可停止掃描)。
   */
  const importFromText = (text: string, source: string): boolean => {
    const part = parseQrPart(text)
    let state: QrCollect | null = null
    try {
      state = JSON.parse(localStorage.getItem('devtoeic_qr_parts') ?? 'null') as QrCollect | null
    } catch {
      state = null
    }
    const r = collectQrPart(state, part)
    if (r.complete === null) {
      localStorage.setItem('devtoeic_qr_parts', JSON.stringify(r.state))
      const got = Object.keys(r.state.parts).length
      const msg = `已收到 ${got} / ${r.state.n} 張,再掃剩下的就好`
      setScanStatus(msg)
      showNotice(msg)
      return false
    }
    localStorage.removeItem('devtoeic_qr_parts')
    setScanStatus('')
    let raw: unknown
    try {
      raw = decodeShareCode(r.complete)
    } catch (err) {
      showError(err instanceof Error ? err.message : '存檔碼無法解讀')
      return true
    }
    stage(raw, source)
    return true
  }

  // 手機用內建相機掃 QR 會開啟 #/save?c=...,自動帶入並詢問是否還原
  useEffect(() => {
    if (!/[#?&]c=/.test(window.location.hash)) return
    const text = window.location.href
    window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/save')
    importFromText(text, 'QR Code')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const confirm = () => {
    if (!pending) return
    // 存檔碼只帶最近的實驗紀錄,所以和手機裡原有的紀錄合併;備份檔是完整的,直接還原
    const lab = pending.source.startsWith('檔案') ? pending.progress.lab : mergeLab(progress.lab, pending.progress.lab)
    onReplace(lab ? { ...pending.progress, lab } : pending.progress)
    setPending(null)
    setCode('')
    showNotice('已還原進度')
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 md:py-12">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-strong">存檔管理中心</h1>
        <p className="text-base">備份進度、換手機或換電腦都在這裡。還原前會先給你看內容,確認了才會覆蓋。</p>
      </header>

      {notice && (
        <div role="status" className="rounded-xl border border-good bg-good-soft px-5 py-4 text-strong">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="space-y-1 rounded-xl border border-warn bg-warn-soft px-5 py-4">
          <p className="font-semibold text-warn">請注意</p>
          <p className="text-strong">{error}</p>
        </div>
      )}

      <section className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-strong">下載備份檔</h2>
          <p className="text-base">將目前進度存成 JSON 檔案,適合長期保存或換機前備份。</p>
        </div>
        <button type="button" className={btnPrimary} onClick={handleDownload}>
          下載備份檔
        </button>
      </section>

      <AutoBackup
        progress={progress}
        onBackedUp={(msg) => { onReplace({ ...progress, lab: { ...getLab(progress), backupAt: todayStr() } }); showNotice(msg) }}
        onRestore={(s) => stage(s.progress, `檔案「${s.date} 的進度」`)}
        onError={showError}
      />

      <OfflineCard />

      <section className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-strong">還原備份檔</h2>
          <p className="text-base">選擇先前下載的 JSON 備份檔,確認後會取代目前進度。</p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json,text/plain,.txt"
          className="hidden"
          onChange={handleFile}
        />
        <button type="button" className={btnSecondary} onClick={() => fileRef.current?.click()}>
          選擇 JSON 檔案
        </button>
      </section>

      <section className="space-y-4 rounded-xl border border-accent bg-surface p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-strong">用 QR Code 換裝置</h2>
          <p className="text-base">
            在舊裝置按「顯示 QR」,新裝置用手機相機掃,或按下面的「掃描 QR」。掃完會先問你要不要覆蓋,不會直接蓋掉。
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={btnPrimary} onClick={() => { setScanning(false); setShowQr((v) => !v) }}>
            {showQr ? '收起 QR' : '顯示 QR'}
          </button>
          <button type="button" className={btnSecondary} onClick={() => { setShowQr(false); setScanning((v) => !v) }}>
            {scanning ? '取消掃描' : '掃描 QR'}
          </button>
        </div>
        {showQr && <QrShow urls={encodeShareUrls(progress, window.location.href)} />}
        {scanning && (
          <QrScan
            status={scanStatus}
            onClose={() => setScanning(false)}
            onResult={(t) => {
              const done = importFromText(t, '掃描 QR')
              if (done) setScanning(false)
              return done
            }}
          />
        )}
      </section>

      <section className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-strong">複製存檔碼</h2>
          <p className="text-base">把進度變成一串文字,貼到 LINE 或訊息傳給自己就能換裝置。</p>
        </div>
        <button type="button" className={btnSecondary} onClick={handleCopy}>
          複製存檔碼
        </button>
      </section>

      <section className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-strong">貼上存檔碼還原</h2>
          <p className="text-base">把另一台裝置複製的存檔碼貼到這裡。</p>
        </div>
        <label htmlFor="share-code" className="sr-only">
          存檔碼
        </label>
        <textarea
          id="share-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={4}
          spellCheck={false}
          placeholder="在此貼上存檔碼"
          className="w-full resize-y rounded-xl border border-line bg-bg p-4 font-mono text-base text-strong break-all placeholder:text-muted"
        />
        <button type="button" className={btnPrimary} onClick={handleRestoreCode}>
          讀取存檔碼並還原
        </button>
      </section>

      <dialog
        ref={dialogRef}
        onClose={() => setPending(null)}
        aria-labelledby="restore-title"
        className="w-[min(92vw,32rem)] rounded-xl border border-line bg-surface p-0 text-fg backdrop:bg-fg-strong/40"
      >
        {pending && (
          <div className="space-y-5 p-6">
            <div className="space-y-2">
              <h2 id="restore-title" className="text-xl font-semibold text-strong">
                確認還原進度
              </h2>
              <p className="text-base">來源:{pending.source}。覆蓋後,這台裝置上的目前進度會被取代。</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ProgressColumn title="目前進度" s={summarize(progress)} />
              <ProgressColumn title="匯入進度" s={summarize(pending.progress)} highlight />
            </div>

            <p className="text-base">建議先下載目前進度的備份,以免覆蓋後無法復原。</p>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" className={btnSecondary} onClick={() => setPending(null)}>
                取消
              </button>
              <button type="button" className={btnPrimary} onClick={confirm}>
                覆蓋
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  )
}

function ProgressColumn({
  title,
  s,
  highlight = false,
}: {
  title: string
  s: ReturnType<typeof summarize>
  highlight?: boolean
}) {
  const rows: [string, string][] = [
    ['等級', `Lv.${s.level}`],
    ['XP', String(s.xp)],
    ['已學單字', String(s.learnedWords)],
    ['連勝', `${s.streak} 天`],
  ]
  return (
    <div className={`rounded-xl border bg-bg p-4 ${highlight ? 'border-accent' : 'border-line'}`}>
      <p className="text-base font-semibold text-strong">{title}</p>
      <dl className="mt-3 space-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-2">
            <dt className="text-base text-muted">{label}</dt>
            <dd className="font-mono text-lg text-strong">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
