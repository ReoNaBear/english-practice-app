import { useState } from 'react'
import { REPORT_REASONS, reportsToText } from '../lib/report'
import { useProgress } from '../store/ProgressContext'

export default function ReportsPage() {
  const { progress, update } = useProgress()
  const reports = progress.reports ?? {}
  const rows = Object.entries(reports).sort((a, b) => b[1].at.localeCompare(a[1].at))
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null)
  const text = reportsToText(reports)

  const copy = () => {
    void (async () => {
      try {
        await navigator.clipboard.writeText(text)
        setCopied('ok')
      } catch {
        setCopied('fail')
      }
    })()
  }
  const remove = (id: string) => {
    setCopied(null)
    update((p) => ({ ...p, reports: Object.fromEntries(Object.entries(p.reports ?? {}).filter(([k]) => k !== id)) }))
  }

  return (
    <section className="space-y-5 rounded-xl border border-line bg-surface p-5 md:p-8">
      <header className="space-y-1">
        <h1 className="text-2xl text-strong">怪怪的題目</h1>
        <p>作答後按「這題怪怪的」，就會記在這裡。這份清單只存在你的裝置，修題目時複製貼給 Claude 就可以。</p>
      </header>
      {rows.length === 0 ? <p className="rounded-xl bg-good-soft p-4 text-strong">目前沒有記下任何題目。</p> : (
        <>
          <button type="button" onClick={copy} className="min-h-12 w-full rounded-xl bg-accent px-5 text-bg">複製全部 {rows.length} 題</button>
          {copied === 'ok' && <p role="status" className="text-strong">複製好了。</p>}
          {copied === 'fail' && (
            <label className="block">沒辦法自動複製，請長按下面的文字全選複製：
              <textarea readOnly value={text} rows={6} className="mt-1 w-full rounded-xl border border-line bg-bg p-3 text-strong" />
            </label>
          )}
          <ul className="space-y-2">
            {rows.map(([id, r]) => (
              <li key={id} className="flex items-start justify-between gap-3 rounded-xl bg-bg px-4 py-3">
                <div className="min-w-0 break-words">
                  <p className="text-sm text-muted">{id}・{r.at}</p>
                  <p className="text-strong">{r.title}</p>
                  <p>{r.why.map((w) => REPORT_REASONS[w]).join('、')}{r.note && `：${r.note}`}</p>
                </div>
                <button type="button" aria-label={`移除 ${id}`} onClick={() => remove(id)} className="min-h-11 shrink-0 rounded-xl border border-line bg-surface2 px-4 text-strong">移除</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
