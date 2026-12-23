import { useEffect, useState } from 'react'
import { autoBackupSupported, backupStatus, chooseBackupFile, loadSnapshots, resumeBackup, stopBackup, takeSnapshot, type BackupStatus, type Snapshot } from '../lib/autoBackup'
import { exportToJson, fileName } from '../lib/saveCodec'
import type { UserProgress } from '../types'

const main = 'min-h-11 rounded-xl bg-accent px-5 py-2 font-semibold text-bg'
const plain = 'min-h-11 rounded-xl border border-line bg-surface2 px-5 py-2 font-semibold text-strong'

const shareFile = (p: UserProgress) => new File([exportToJson(p)], fileName().replace('.json', '.txt'), { type: 'text/plain' })
const canShare = () => { try { return !!navigator.canShare?.({ files: [new File(['a'], 'a.txt', { type: 'text/plain' })] }) } catch { return false } }

export default function AutoBackup({ progress, onBackedUp, onRestore, onError }: {
  progress: UserProgress; onBackedUp: (msg: string) => void; onRestore: (s: Snapshot) => void; onError: (msg: string) => void
}) {
  const [status, setStatus] = useState<BackupStatus>({ state: 'none' })
  const [snaps, setSnaps] = useState<Snapshot[]>([])
  const refresh = () => { void backupStatus().then(setStatus, () => {}) }
  useEffect(() => {
    refresh()
    // 直接打開這一頁時,今天的那份可能還沒存好,先存再列
    void takeSnapshot(progress).then(loadSnapshots).then(setSnaps, () => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const run = async (job: () => Promise<unknown>, ok: string) => {
    try {
      if ((await job()) === false) onError('沒有得到寫入檔案的同意，自動備份還沒開始。')
      else onBackedUp(ok)
    } catch (e) {
      // 自己按取消不用提醒
      if (!(e instanceof DOMException && e.name === 'AbortError')) onError('備份沒有成功，請再試一次或換一個資料夾。')
    }
    refresh()
  }

  return (
    <>
      <section className="space-y-4 rounded-xl border border-accent bg-surface p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-strong">自動備份</h2>
          {autoBackupSupported() ? (
            <p className="text-base leading-7">選一次檔案，之後練習完就會自動寫進去。把檔案放在 Google 雲端硬碟或 OneDrive 的同步資料夾，就會跟著上傳。</p>
          ) : (
            <p className="text-base leading-7">這個瀏覽器不能自動寫入檔案，要用電腦版的 Chrome 或 Edge。手機可以用下面的「傳到雲端硬碟」，按一次就好。</p>
          )}
        </div>
        {status.state === 'on' && <p className="rounded-xl bg-good-soft px-4 py-3 text-strong">已開啟，正在寫入「{status.name}」。</p>}
        {status.state === 'paused' && <p className="rounded-xl bg-warn-soft px-4 py-3 text-strong">瀏覽器重開後需要你再同意一次，才能繼續寫入「{status.name}」。</p>}
        <div className="flex flex-wrap gap-3">
          {autoBackupSupported() && status.state === 'none' && <button type="button" className={main} onClick={() => void run(() => chooseBackupFile(progress), '自動備份已開啟')}>選擇備份檔位置</button>}
          {status.state === 'paused' && <button type="button" className={main} onClick={() => void run(() => resumeBackup(progress), '自動備份已恢復')}>繼續自動備份</button>}
          {status.state !== 'none' && <button type="button" className={plain} onClick={() => void stopBackup().then(refresh)}>關閉自動備份</button>}
          {canShare() && <button type="button" className={autoBackupSupported() ? plain : main} onClick={() => void run(() => navigator.share({ files: [shareFile(progress)] }), '已交給你選的 App 儲存')}>傳到雲端硬碟或其他 App</button>}
        </div>
      </section>
      {snaps.length > 0 && (
        <details className="rounded-xl border border-line bg-surface p-6">
          <summary className="min-h-8 cursor-pointer text-lg font-semibold text-strong">回到前幾天的進度</summary>
          <p className="mt-2 text-base leading-7">每天第一次打開時會留一份，保留最近 7 份。只存在這台裝置，換手機要用備份檔。</p>
          <ul className="mt-3 space-y-2">
            {snaps.map((s) => (
              <li key={s.date} className="flex items-center justify-between gap-3 rounded-xl bg-bg px-4 py-2">
                <span className="text-strong">{s.date}</span>
                <button type="button" className={plain} onClick={() => onRestore(s)}>看看並還原</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}
