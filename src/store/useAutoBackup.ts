import { useEffect, useRef } from 'react'
import { takeSnapshot, writeAutoBackup } from '../lib/autoBackup'
import { getLab } from '../lib/lab'
import { todayStr } from '../lib/storage'
import { useProgress } from './ProgressContext'

const WAIT_MS = 5000

/** 每天留一份快照;有設定自動備份時,停下來 5 秒或切到別的 App 就寫入檔案 */
export function useAutoBackup(): void {
  const { progress, update, ready } = useProgress()
  const latest = useRef(progress)
  const dirty = useRef(false)
  const first = useRef(true)

  useEffect(() => {
    latest.current = progress
    if (!ready) return
    // 剛讀回來的進度沒有變動,不用寫
    if (first.current) {
      first.current = false
      void takeSnapshot(progress).catch(() => {})
      return
    }
    dirty.current = true
    const flush = async () => {
      if (!dirty.current) return
      dirty.current = false
      if (!(await writeAutoBackup(latest.current))) return
      const today = todayStr()
      if (getLab(latest.current).backupAt !== today) update((p) => ({ ...p, lab: { ...getLab(p), backupAt: today } }))
    }
    const timer = window.setTimeout(() => void flush(), WAIT_MS)
    const onHide = () => { if (document.hidden) void flush() }
    document.addEventListener('visibilitychange', onHide)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', onHide) }
  }, [progress, ready, update])
}
