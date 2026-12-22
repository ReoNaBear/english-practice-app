import { useState } from 'react'
import { reminderIcs } from '../lib/reminder'
import { DashCard } from './DashShared'

export default function ReminderCard() {
  const [time, setTime] = useState('21:00')
  const download = () => {
    const url = URL.createObjectURL(new Blob([reminderIcs(time)], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'devtoeic_reminder.ics'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <DashCard title="每天提醒我" hint="下載後點開檔案，就會在行事曆加上每天的提醒。想取消，從行事曆刪掉就好。">
      <div className="flex flex-wrap items-end gap-3">
        <label>時間<input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="mt-1 block min-h-11 rounded-xl border border-line bg-bg px-3 text-strong" /></label>
        <button type="button" disabled={!time} onClick={download} className="min-h-11 rounded-xl border border-line bg-surface2 px-5 text-strong disabled:opacity-50">加到行事曆</button>
      </div>
    </DashCard>
  )
}
