import { useState } from 'react'
import { Link } from 'react-router-dom'
import { NOTE_MAX, REPORT_REASONS } from '../lib/report'
import { todayStr } from '../lib/storage'
import { useProgress } from '../store/ProgressContext'
import type { ReportReason } from '../types'

const chip = 'min-h-11 rounded-xl border px-4 text-strong'

/** 覺得題目有問題時先記下來,之後一起修 */
export default function ReportButton({ id, title, audio = false }: { id: string; title: string; audio?: boolean }) {
  const { progress, update } = useProgress()
  const saved = progress.reports?.[id]
  const [open, setOpen] = useState(false)
  const [why, setWhy] = useState<ReportReason[]>([])
  const [note, setNote] = useState('')

  if (!open) {
    return (
      <p className="text-sm text-muted">
        {saved && '已記下這題。'}
        <button type="button" onClick={() => { setWhy(saved?.why ?? []); setNote(saved?.note ?? ''); setOpen(true) }} className="min-h-11 px-1 underline">
          {saved ? '修改' : '這題怪怪的'}
        </button>
        {saved && <Link to="/reports" className="ml-2 inline-flex min-h-11 items-center underline">看清單</Link>}
      </p>
    )
  }

  const reasons = (Object.keys(REPORT_REASONS) as ReportReason[]).filter((r) => audio || r !== 'audio')
  const save = () => {
    const text = note.trim()
    update((p) => ({ ...p, reports: { ...p.reports, [id]: { at: todayStr(), title: title.slice(0, 120), why, ...(text ? { note: text } : {}) } } }))
    setOpen(false)
  }
  return (
    <div role="group" aria-label="這題哪裡怪怪的" className="space-y-3 rounded-xl border border-line bg-bg p-4">
      <p className="text-strong">哪裡怪怪的？</p>
      <div className="flex flex-wrap gap-2">
        {reasons.map((r) => (
          <button key={r} type="button" aria-pressed={why.includes(r)} onClick={() => setWhy((w) => (w.includes(r) ? w.filter((x) => x !== r) : [...w, r]))}
            className={`${chip} ${why.includes(r) ? 'border-accent bg-accent-soft' : 'border-line bg-surface2'}`}>{REPORT_REASONS[r]}</button>
        ))}
      </div>
      <label className="block text-sm">補充說明（可以不寫）
        <textarea value={note} maxLength={NOTE_MAX} rows={2} onChange={(e) => setNote(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-base text-strong" />
      </label>
      <div className="flex gap-2">
        <button type="button" disabled={why.length === 0} onClick={save} className="min-h-11 rounded-xl bg-accent px-5 text-bg disabled:opacity-50">記下來</button>
        <button type="button" onClick={() => setOpen(false)} className={`${chip} border-line bg-surface2`}>取消</button>
      </div>
    </div>
  )
}
