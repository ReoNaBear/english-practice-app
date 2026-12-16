// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { ProgressProvider, useProgress } from '../store/ProgressContext'
import { defaultProgress, saveProgress } from '../lib/storage'
import type { UserProgress } from '../types'
import DashboardPage, { ProgressPage } from './DashboardPage'
import DrillPage from './DrillPage'

let latest: { progress: UserProgress; ready: boolean } | null = null
function Probe() {
  const { progress, ready } = useProgress()
  latest = { progress, ready }
  return null
}

function renderAt(route: string) {
  return render(
    <ProgressProvider>
      <MemoryRouter initialEntries={[route]}>
        <Probe />
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/drill" element={<DrillPage />} />
        </Routes>
      </MemoryRouter>
    </ProgressProvider>,
  )
}

async function waitReady() {
  await waitFor(() => expect(latest?.ready).toBe(true))
}

/** 軟體開發領域錯誤率高(1/10 正確),多益核心低錯誤率,題型「詞性:名詞」錯誤率 75% */
function weakProgress(): UserProgress {
  const base = defaultProgress()
  return {
    ...base,
    domainStats: {
      ...base.domainStats,
      Software_Dev: { right: 1, total: 10 },
      TOEIC_Core: { right: 9, total: 10 },
      Cyber_CS: { right: 2, total: 8 },
    },
    typeStats: { '詞性:名詞': { right: 2, total: 8 } },
  }
}

beforeEach(async () => {
  latest = null
  await saveProgress(defaultProgress())
})

describe('弱點特訓真實操作流程', () => {
  it('進度頁顯示 Top 3 弱點卡片,且每張都有「立即特訓」連結', async () => {
    await saveProgress(weakProgress())
    renderAt('/progress')
    await waitReady()

    const section = (await screen.findByRole('heading', { name: 'Top 3 弱點診斷' })).closest('section')!
    const links = within(section).getAllByRole('link', { name: '立即特訓此弱點(10 題)' })
    expect(links).toHaveLength(3)
    // 錯誤率最高者在最前面
    expect(links[0]).toHaveAttribute('href', '/drill?kind=domain&key=Software_Dev')
  })

  it('樣本不足時進度頁不列出弱點', async () => {
    renderAt('/progress')
    await waitReady()
    const section = (await screen.findByRole('heading', { name: 'Top 3 弱點診斷' })).closest('section')!
    expect(within(section).getByText('再多練一些題目就能分析弱點')).toBeInTheDocument()
    expect(within(section).queryAllByRole('link')).toHaveLength(0)
  })

  it('從儀表板點「立即特訓」進入 DrillPage 並產生題目', async () => {
    const user = userEvent.setup()
    await saveProgress(weakProgress())
    renderAt('/')
    await waitReady()
    await user.click(screen.getByRole('link', { name: /查看學習進度與成就/ }))

    const section = (await screen.findByRole('heading', { name: 'Top 3 弱點診斷' })).closest('section')!
    await user.click(within(section).getAllByRole('link', { name: '立即特訓此弱點(10 題)' })[0])

    expect(screen.getByText('弱點特訓・軟體開發')).toBeInTheDocument()
    // 題目已產生:第 1 題的進度文字出現(標頭與題目卡各一處)
    expect(screen.getAllByText(/第 1 \/ \d+ 題/).length).toBeGreaterThan(0)
  })

  it('直接進入 DrillPage 有有效參數時會產生題目(Part5 題或單字卡)', async () => {
    await saveProgress(weakProgress())
    renderAt('/drill?kind=domain&key=Software_Dev')
    await waitReady()

    expect(screen.getByText('弱點特訓・軟體開發')).toBeInTheDocument()
    expect(screen.getAllByText(/第 1 \/ \d+ 題/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/還沒有指定要特訓的弱點/)).toBeNull()
  })

  it('沒有參數時顯示友善提示', async () => {
    renderAt('/drill')
    await waitReady()

    expect(screen.getByText(/還沒有指定要特訓的弱點/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '回儀表板' })).toHaveAttribute('href', '/')
  })
})
