// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProgressProvider, useProgress } from '../store/ProgressContext'
import { defaultProgress, saveProgress } from '../lib/storage'
import { allPart5 } from '../lib/data'
import type { UserProgress } from '../types'
import Part5Page from './Part5Page'

let latest: { progress: UserProgress; ready: boolean } | null = null
function Probe() {
  const { progress, ready } = useProgress()
  latest = { progress, ready }
  return null
}

function renderPage() {
  return render(
    <ProgressProvider>
      <MemoryRouter>
        <Probe />
        <Part5Page />
      </MemoryRouter>
    </ProgressProvider>,
  )
}

async function waitReady() {
  await waitFor(() => expect(latest?.ready).toBe(true))
}

beforeEach(async () => {
  latest = null
  localStorage.clear()
  await saveProgress(defaultProgress())
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Part5Page 真實操作流程', () => {
  it('開始速刷 → 10 題 → 鍵盤 1-4 作答、Enter 下一題 → 結束摘要', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitReady()

    vi.spyOn(Math, 'random').mockReturnValue(0)
    await user.click(screen.getByRole('button', { name: '開始速刷' }))

    for (let i = 0; i < 10; i++) {
      expect(screen.getByText(`第 ${i + 1} / 10 題`)).toBeInTheDocument()
      // 以隨機數固定抽題順序(見下方 mock),正解為 answer_index,對應鍵 1-4
      const q = currentQuestions()[i]
      await user.keyboard(String(q.answer_index + 1))
      expect(screen.getByText('答對了')).toBeInTheDocument()
      await user.keyboard('{Enter}')
    }

    expect(screen.getByRole('heading', { name: '本回合摘要' })).toBeInTheDocument()
    expect(screen.getByText('10 / 10')).toBeInTheDocument()
  })

  it('答題後 part5Stats / typeStats / wrongItems 正確更新,答錯會累計', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitReady()

    // 固定抽題為題庫前 10 題
    vi.spyOn(Math, 'random').mockReturnValue(0)
    await user.click(screen.getByRole('button', { name: '開始速刷' }))
    const qs = allPart5.slice(0, 10)
    const wrongIdx = new Set([0, 2])

    // 第一回合:第 1、3 題答錯,其餘答對
    for (let i = 0; i < 10; i++) {
      const q = qs[i]
      const pick = wrongIdx.has(i) ? (q.answer_index + 1) % 4 : q.answer_index
      await user.keyboard(String(pick + 1))
      await user.keyboard('{Enter}')
    }
    const p1 = latest!.progress
    expect(p1.part5Stats).toEqual({ answered: 10, correct: 8 })

    const expectedType: Record<string, { right: number; total: number }> = {}
    qs.forEach((q, i) => {
      const cur = expectedType[q.tested] ?? { right: 0, total: 0 }
      expectedType[q.tested] = { right: cur.right + (wrongIdx.has(i) ? 0 : 1), total: cur.total + 1 }
    })
    for (const [tag, v] of Object.entries(expectedType)) {
      expect(p1.typeStats[tag]).toEqual(v)
    }
    expect(p1.wrongItems).toEqual({ [qs[0].id]: 1, [qs[2].id]: 1 })

    // 第二回合:第 1 題再次答錯 → 累計為 2
    await user.click(screen.getByRole('button', { name: '再來一回合' }))
    for (let i = 0; i < 10; i++) {
      const q = qs[i]
      const pick = i === 0 ? (q.answer_index + 1) % 4 : q.answer_index
      await user.keyboard(String(pick + 1))
      await user.keyboard('{Enter}')
    }
    const p2 = latest!.progress
    expect(p2.part5Stats).toEqual({ answered: 20, correct: 17 })
    expect(p2.wrongItems[qs[0].id]).toBe(2)
    // 第 3 題本回合答對,錯題計數遞減後移除
    expect(p2.wrongItems[qs[2].id]).toBeUndefined()
  })

  it('停留超過 45 秒出現琥珀色節奏提示,換題後重置', async () => {
    renderPage()
    await waitReady()
    vi.useFakeTimers()

    fireEvent.click(screen.getByRole('button', { name: '開始速刷' }))
    expect(screen.queryByText(/思考超過 45 秒/)).toBeNull()

    act(() => {
      vi.advanceTimersByTime(46_000)
    })
    const hint = screen.getByText(/思考超過 45 秒/)
    expect(hint.className).toMatch(/warn/)
    expect(hint.className).not.toMatch(/(^|\s)(text|bg|border)-red-/)
    expect(screen.getByText('已用 46 秒').className).toMatch(/warn/)

    // 分開 act:每次按鍵後 React 需先重新渲染,Enter 才會看到已作答狀態
    act(() => {
      fireEvent.keyDown(window, { key: '1' })
    })
    act(() => {
      fireEvent.keyDown(window, { key: 'Enter' })
    })
    expect(screen.getByText('已用 0 秒')).toBeInTheDocument()
    expect(screen.queryByText(/思考超過 45 秒/)).toBeNull()
  })
})

/** 取得本回合題目:Math.random 固定為 0 時,抽題結果為題庫前 10 題 */
function currentQuestions() {
  return allPart5.slice(0, 10)
}
