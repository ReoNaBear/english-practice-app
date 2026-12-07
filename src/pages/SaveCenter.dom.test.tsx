// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ProgressProvider } from '../store/ProgressContext'
import SaveCenter from './SaveCenter'
import { defaultProgress } from '../lib/storage'
import { encodeShareCode } from '../lib/saveCodec'
import type { UserProgress } from '../types'

// jsdom 可能沒有 <dialog> 的 showModal / close,補上最小實作讓確認視窗能開關
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

function renderSaveCenter(progress: UserProgress, onReplace = vi.fn()) {
  const user = userEvent.setup()
  render(
    <ProgressProvider>
      <MemoryRouter>
        <SaveCenter progress={progress} onReplace={onReplace} />
      </MemoryRouter>
    </ProgressProvider>,
  )
  return { user, onReplace }
}

/** 產生一份「另一台裝置」的進度存檔碼 */
function makeImportCode(overrides: Partial<UserProgress>): string {
  return encodeShareCode({ ...defaultProgress(), ...overrides })
}

describe('SaveCenter 真實操作流程', () => {
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:mock-url')
    URL.revokeObjectURL = vi.fn()
  })

  afterEach(() => {
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
    vi.restoreAllMocks()
  })

  it('下載備份檔:建立 Blob 並觸發下載連結的 click', async () => {
    const clicked: HTMLAnchorElement[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this)
    })
    const progress = { ...defaultProgress(), xp: 321, level: 4 }
    const { user } = renderSaveCenter(progress)

    await user.click(screen.getByRole('button', { name: '下載備份檔' }))

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    const blob = (URL.createObjectURL as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0] as Blob
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('application/json')

    expect(clicked).toHaveLength(1)
    expect(clicked[0].download).toMatch(/^devtoeic_save_\d{8}\.json$/)
    expect(clicked[0].href).toBe('blob:mock-url')
    expect(await screen.findByText('已下載備份檔,請妥善保存')).toBeInTheDocument()
  })

  it('貼上合法存檔碼 → 出現「目前進度 vs 匯入進度」確認視窗', async () => {
    const current = { ...defaultProgress(), xp: 10, level: 1 }
    const { user } = renderSaveCenter(current)
    const code = makeImportCode({ xp: 1234, level: 7 })

    await user.click(screen.getByPlaceholderText('在此貼上存檔碼'))
    await user.paste(code)
    await user.click(screen.getByRole('button', { name: '讀取存檔碼並還原' }))

    expect(await screen.findByRole('heading', { name: '確認還原進度' })).toBeInTheDocument()
    expect(screen.getByText('目前進度')).toBeInTheDocument()
    expect(screen.getByText('匯入進度')).toBeInTheDocument()
    expect(screen.getByText('Lv.1')).toBeInTheDocument()
    expect(screen.getByText('Lv.7')).toBeInTheDocument()
    expect(screen.getByText('1234')).toBeInTheDocument()
    expect(screen.getByText('來源:存檔碼。覆蓋後,這台裝置上的目前進度會被取代。')).toBeInTheDocument()
  })

  it('確認視窗按「覆蓋」→ onReplace 以新進度被呼叫', async () => {
    const { user, onReplace } = renderSaveCenter({ ...defaultProgress(), xp: 10 })
    const code = makeImportCode({ xp: 1234, level: 7 })

    await user.click(screen.getByPlaceholderText('在此貼上存檔碼'))
    await user.paste(code)
    await user.click(screen.getByRole('button', { name: '讀取存檔碼並還原' }))
    await user.click(await screen.findByRole('button', { name: '覆蓋' }))

    expect(onReplace).toHaveBeenCalledTimes(1)
    expect(onReplace).toHaveBeenCalledWith(expect.objectContaining({ xp: 1234, level: 7 }))
    // 確認視窗關閉、輸入框清空
    await waitFor(() => expect(screen.queryByRole('heading', { name: '確認還原進度' })).not.toBeInTheDocument())
    expect(screen.getByPlaceholderText('在此貼上存檔碼')).toHaveValue('')
    expect(screen.getByText('已還原進度')).toBeInTheDocument()
  })

  it('貼上壞字串 → 顯示錯誤訊息,不開確認視窗且不呼叫 onReplace', async () => {
    const { user, onReplace } = renderSaveCenter(defaultProgress())

    await user.click(screen.getByPlaceholderText('在此貼上存檔碼'))
    await user.paste('this-is-not-a-valid-share-code!!!')
    await user.click(screen.getByRole('button', { name: '讀取存檔碼並還原' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('請注意')
    expect(alert).toHaveTextContent(/無法解讀|不是有效|版本|格式/)
    expect(screen.queryByRole('heading', { name: '確認還原進度' })).not.toBeInTheDocument()
    expect(onReplace).not.toHaveBeenCalled()
  })

  it('確認視窗按「取消」→ 不呼叫 onReplace', async () => {
    const { user, onReplace } = renderSaveCenter(defaultProgress())
    const code = makeImportCode({ xp: 999 })

    await user.click(screen.getByPlaceholderText('在此貼上存檔碼'))
    await user.paste(code)
    await user.click(screen.getByRole('button', { name: '讀取存檔碼並還原' }))
    await user.click(await screen.findByRole('button', { name: '取消' }))

    await waitFor(() => expect(screen.queryByRole('heading', { name: '確認還原進度' })).not.toBeInTheDocument())
    expect(onReplace).not.toHaveBeenCalled()
  })
})
