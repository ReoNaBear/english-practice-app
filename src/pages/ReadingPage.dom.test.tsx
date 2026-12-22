// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { ProgressProvider, useProgress } from '../store/ProgressContext'
import { defaultProgress, saveProgress } from '../lib/storage'
import { allReading } from '../lib/data'
import type { UserProgress } from '../types'
import ReadingPage from './ReadingPage'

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
        <ReadingPage />
      </MemoryRouter>
    </ProgressProvider>,
  )
}

async function waitReady() {
  await waitFor(() => expect(latest?.ready).toBe(true))
}

async function seed(patch: Partial<UserProgress>) {
  await saveProgress({ ...defaultProgress(), ...patch })
}

beforeEach(async () => {
  latest = null
  await seed({})
})

describe('ReadingPage 真實操作流程', () => {
  it('地圖:Chapter 1 可進入、Chapter 2 鎖定', async () => {
    renderPage()
    await waitReady()

    expect(screen.getByText('第 1 章 · 新手村')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Quick Review Request/ })).toBeEnabled()

    expect(screen.getByText(/完成第 1 章「新手村」的一半關卡後即可挑戰本章/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Shipment Delay Notice/ })).toBeNull()
  })

  it('進入一關 → 答錯(琥珀色提示)→ 答對 → 結算 → 回地圖顯示已完成', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitReady()

    await user.click(screen.getByRole('button', { name: /Quick Review Request/ }))
    expect(screen.getByRole('heading', { name: 'Quick Review Request' })).toBeInTheDocument()

    // 第 1 題(正解 B),先選錯 A
    await user.click(screen.getByRole('button', { name: /Fix the login bug/ }))
    expect(screen.getByText(/文中第一句 could you review/)).toBeInTheDocument()

    const warn = screen.getByText(/很多人都會錯/)
    expect(warn.className).toMatch(/warn/)
    expect(warn.className).not.toMatch(/(^|\s)(text|bg|border)-red-/)

    await user.click(screen.getByRole('button', { name: '下一題' }))

    // 第 2 題(正解 C)
    await user.click(screen.getByRole('button', { name: /They are all passing/ }))
    expect(screen.getByText(/文中 all the unit tests are passing now/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '看結算' }))

    const summary = screen.getByRole('heading', { name: '本關結算' }).closest('section')!
    expect(within(summary).getByText('1 / 2')).toBeInTheDocument()
    await user.click(within(summary).getByRole('button', { name: '回地圖' }))

    const card = screen.getByRole('button', { name: /Quick Review Request/ })
    expect(card).toHaveTextContent('已完成 · 最佳 1 / 2')
  })

  it('「長難句主幹標示」開關會顯示標示與主幹拆解', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitReady()
    await user.click(screen.getByRole('button', { name: /Quick Review Request/ }))

    const toggle = screen.getByRole('button', { name: '長難句主幹標示' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')

    const hl = screen.getAllByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'I already fixed the login bug')[0]
    expect(hl.className).toMatch(/underline/)
    expect(screen.getByRole('heading', { name: '長難句主幹拆解' })).toBeInTheDocument()

    await user.click(toggle)
    expect(screen.queryByRole('heading', { name: '長難句主幹拆解' })).toBeNull()
  })

  it('模擬考場模式:隱藏標示輔助、文章 user-select none;作答後恢復', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitReady()
    await user.click(screen.getByRole('button', { name: /Quick Review Request/ }))

    await user.click(screen.getByRole('button', { name: '模擬考場模式' }))
    expect(screen.getByRole('button', { name: '模擬考場模式' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: '長難句主幹標示' })).toBeNull()

    const article = screen.getByText(/Hey Mike, could you review/).closest('article')!
    expect(article.className).toMatch(/select-none/)
    const plain = screen.getAllByText('I already fixed the login bug').find((el) => el.tagName === 'SPAN')!
    expect(plain.className).not.toMatch(/underline/)

    // 作答後自動恢復
    await user.click(screen.getByRole('button', { name: /Review a pull request before lunch/ }))
    expect(article.className).not.toMatch(/select-none/)
    expect(screen.getByRole('button', { name: '長難句主幹標示' })).toBeInTheDocument()
    expect(screen.getByText('作答後已恢復所有輔助。')).toBeInTheDocument()
  })

  it('題目有 paraphrase_mapping 時,答題後出現對照框', async () => {
    const user = userEvent.setup()
    const ch1 = allReading.filter((r) => r.chapter === 1)
    const need = Math.ceil(ch1.length / 2)
    await seed({
      readingDone: Object.fromEntries(ch1.slice(0, need).map((r) => [r.id, { best: r.questions.length, total: r.questions.length }])),
    })
    renderPage()
    await waitReady()

    await user.click(screen.getByRole('button', { name: /Shipment Delay Notice/ }))

    // 第 1 題無 paraphrase_mapping
    await user.click(screen.getByRole('button', { name: /A shortage of control chips/ }))
    expect(screen.queryByText('文章原文講法')).toBeNull()
    await user.click(screen.getByRole('button', { name: '下一題' }))

    // 第 2 題有 paraphrase_mapping
    expect(screen.queryByText('文章原文講法')).toBeNull()
    await user.click(screen.getByRole('button', { name: /Make up for the delay/ }))
    expect(screen.getByText('文章原文講法')).toBeInTheDocument()
    expect(screen.getByText('正確選項換句話說')).toBeInTheDocument()
    expect(screen.getByText('recover the lost time', { exact: true })).toBeInTheDocument()
    const answerBox = screen.getByText('正確選項換句話說').parentElement!
    expect(within(answerBox).getByText('Make up for the delay', { exact: true })).toBeInTheDocument()
  })
})
