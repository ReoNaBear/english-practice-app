import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SNAP_KEEP, backupStatus, chooseBackupFile, loadSnapshots, resumeBackup, stopBackup, takeSnapshot, writeAutoBackup } from './autoBackup'
import { defaultProgress } from './storage'

const kv = vi.hoisted(() => new Map<string, unknown>())
vi.mock('./storage', async (orig) => ({
  ...(await orig<typeof import('./storage')>()),
  kvGet: async (k: string) => kv.get(k),
  kvPut: async (k: string, v: unknown) => { if (v === undefined) kv.delete(k); else kv.set(k, v) },
}))

const used = () => ({ ...defaultProgress(), heatmap: { '2026-12-01': 3 } })
beforeEach(() => kv.clear())

describe('自動備份', () => {
  it('選檔後寫入；權限要再同意時先暫停，同意後恢復', async () => {
    const files: string[] = []
    let permission = 'granted'
    const handle = {
      name: 'a.json',
      createWritable: async () => ({ write: async (s: string) => { files.push(s) }, close: async () => {} }),
      queryPermission: async () => permission,
      requestPermission: async () => (permission = 'granted'),
    }
    vi.stubGlobal('window', { showSaveFilePicker: async () => handle })
    expect(await writeAutoBackup(used())).toBe(false)
    await chooseBackupFile(used())
    expect(await backupStatus()).toEqual({ state: 'on', name: 'a.json' })
    expect(await writeAutoBackup({ ...used(), xp: 77 })).toBe(true)
    expect(JSON.stringify(JSON.parse(files[1]))).toContain('"xp":77')
    permission = 'prompt'
    expect((await backupStatus()).state).toBe('paused')
    expect(await writeAutoBackup(used())).toBe(false)
    expect(await resumeBackup(used())).toBe(true)
    expect(files).toHaveLength(3)
    await stopBackup()
    expect((await backupStatus()).state).toBe('none')
    vi.unstubAllGlobals()
  })
  it('快照一天一份、保留最近幾份，空的進度不留', async () => {
    await takeSnapshot(defaultProgress(), '2026-12-01')
    expect(await loadSnapshots()).toEqual([])
    for (let d = 10; d < 20; d++) await takeSnapshot(used(), `2026-12-${d}`)
    await takeSnapshot({ ...used(), xp: 5 }, '2026-12-19')
    const list = await loadSnapshots()
    expect(list).toHaveLength(SNAP_KEEP)
    expect(list[0]).toMatchObject({ date: '2026-12-19', progress: { xp: 0 } })
  })
})
