import type { UserProgress } from '../types'
import { exportToJson } from './saveCodec'
import { kvGet, kvPut, todayStr } from './storage'

/** 自動備份:選一次檔案,之後每次練習完就自動寫進去。放在雲端硬碟的同步資料夾,就等於自動上傳 */

type Permission = 'granted' | 'denied' | 'prompt'
interface FileHandle {
  name: string
  createWritable: () => Promise<{ write: (s: string) => Promise<void>; close: () => Promise<void> }>
  queryPermission?: (o: { mode: 'readwrite' }) => Promise<Permission>
  requestPermission?: (o: { mode: 'readwrite' }) => Promise<Permission>
}
type Picker = (o: object) => Promise<FileHandle>
const picker = (): Picker | undefined => (window as unknown as { showSaveFilePicker?: Picker }).showSaveFilePicker

export const autoBackupSupported = (): boolean => typeof picker() === 'function'
const HANDLE = 'backupHandle'
const RW = { mode: 'readwrite' } as const

export interface BackupStatus { state: 'none' | 'on' | 'paused'; name?: string }

export async function backupStatus(): Promise<BackupStatus> {
  const h = await kvGet<FileHandle>(HANDLE)
  if (!h) return { state: 'none' }
  const p = (await h.queryPermission?.(RW)) ?? 'granted'
  return { state: p === 'granted' ? 'on' : 'paused', name: h.name }
}

async function write(h: FileHandle, p: UserProgress): Promise<void> {
  const w = await h.createWritable()
  await w.write(exportToJson(p))
  await w.close()
}

export async function chooseBackupFile(p: UserProgress): Promise<void> {
  const h = await picker()!({ suggestedName: 'devtoeic_auto.json', types: [{ description: '備份檔', accept: { 'application/json': ['.json'] } }] })
  await write(h, p)
  await kvPut(HANDLE, h)
}

/** 瀏覽器重開後可能要再同意一次,必須由使用者按按鈕觸發 */
export async function resumeBackup(p: UserProgress): Promise<boolean> {
  const h = await kvGet<FileHandle>(HANDLE)
  if (!h || (await h.requestPermission?.(RW)) === 'denied') return false
  await write(h, p)
  return true
}

export const stopBackup = (): Promise<void> => kvPut(HANDLE, undefined)

/** 寫入成功回傳 true;沒設定或沒有權限就安靜略過 */
export async function writeAutoBackup(p: UserProgress): Promise<boolean> {
  try {
    if ((await backupStatus()).state !== 'on') return false
    await write((await kvGet<FileHandle>(HANDLE))!, p)
    return true
  } catch {
    return false
  }
}

// ---------- 每日快照:還原錯檔案或不小心覆蓋時可以救回來 ----------

const SNAPS = 'snapshots'
export const SNAP_KEEP = 7
export interface Snapshot { date: string; progress: UserProgress }

export const loadSnapshots = async (): Promise<Snapshot[]> => (await kvGet<Snapshot[]>(SNAPS)) ?? []

/** 每天第一次打開時留一份當時的進度,保留最近 7 份 */
export async function takeSnapshot(p: UserProgress, today = todayStr()): Promise<void> {
  if (Object.keys(p.heatmap).length === 0 && Object.keys(p.srs).length === 0) return
  const list = await loadSnapshots()
  if (list.some((s) => s.date === today)) return
  await kvPut(SNAPS, [{ date: today, progress: p }, ...list].slice(0, SNAP_KEEP))
}
