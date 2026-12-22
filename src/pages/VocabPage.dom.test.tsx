// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ProgressProvider, useProgress } from '../store/ProgressContext'
import VocabPage from './VocabPage'
import { allVocab } from '../lib/data'
import { DOMAIN_LABEL } from '../components/VocabLabels'
import { comboMessage, wrongMessage } from '../lib/gamify'
import type { UserProgress } from '../types'

// 每個測試都從乾淨的 IndexedDB 開始,避免前一題的進度影響出題
async function resetDb() {
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase('devtoeic')
    req.onsuccess = () => resolve()
    req.onerror = () => resolve()
    req.onblocked = () => resolve()
  })
}

// 把最新的 progress 抓出來,方便測試檢查 srs / xp 等狀態
let latest: { progress: UserProgress; ready: boolean } | null = null
function Probe() {
  const { progress, ready } = useProgress()
  latest = { progress, ready }
  return null
}

async function renderVocab() {
  const user = userEvent.setup()
  render(
    <ProgressProvider>
      <MemoryRouter>
        <Probe />
        <VocabPage />
      </MemoryRouter>
    </ProgressProvider>,
  )
  await waitFor(() => expect(latest?.ready).toBe(true))
  return user
}

/** 目前卡片正面顯示的單字,對應到資料庫中的 Vocab */
function currentFrontWord(): { word: string; id: string } {
  const article = screen.getByRole('article')
  const wordEl = article.querySelector('.text-4xl')
  const word = wordEl?.textContent ?? ''
  const vocab = allVocab.find((v) => v.word === word)
  if (!vocab) throw new Error(`資料中找不到單字 ${word}`)
  return { word, id: vocab.id }
}

function currentIndexText(): string {
  return screen.getByText(/第 \d+ \/ \d+ 題/).textContent ?? ''
}

describe('VocabPage 真實操作流程', () => {
  beforeEach(async () => {
    await resetDb()
    latest = null
  })

  it('開始畫面 → 開始學習 → 出現單字卡(正面)', async () => {
    const user = await renderVocab()

    expect(screen.getByRole('heading', { name: '單字翻卡' })).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '開始學習' }))

    expect(screen.getByRole('article')).toBeInTheDocument()
    expect(currentIndexText()).toMatch(/第 1 \/ \d+ 題/)
    expect(screen.getByText('點一下卡片或按空白鍵翻面')).toBeInTheDocument()
    // 未翻面前不能評分
    expect(screen.getByRole('button', { name: /秒懂/ })).toBeDisabled()
  })

  it('按空白鍵翻牌 → 顯示中文釋義與例句分頁', async () => {
    const user = await renderVocab()
    await user.click(screen.getByRole('button', { name: '開始學習' }))
    const { word } = currentFrontWord()
    const vocab = allVocab.find((v) => v.word === word)!

    await user.keyboard(' ')

    expect(screen.getByText(vocab.meaning_zh)).toBeInTheDocument()
    const toeicTab = screen.getByRole('tab', { name: '多益例句' })
    expect(toeicTab).toHaveAttribute('aria-selected', 'true')
    const panel = screen.getByRole('tabpanel')
    expect(within(panel).getByText(vocab.contexts!.toeic_business.en)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /秒懂/ })).toBeEnabled()
  })

  it('翻牌後按 1(秒懂)→ 進入下一張,srs 與 xp 更新', async () => {
    const user = await renderVocab()
    await user.click(screen.getByRole('button', { name: '開始學習' }))
    const first = currentFrontWord()
    expect(latest!.progress.xp).toBe(0)

    await user.keyboard(' ')
    await user.keyboard('1')

    // 進度已寫入 progress
    await waitFor(() => expect(latest!.progress.xp).toBe(10))
    const srs = latest!.progress.srs[first.id]
    expect(srs).toBeDefined()
    expect(srs.seen).toBe(1)
    expect(srs.reps).toBe(1)
    expect(srs.lapses).toBe(0)

    // 畫面進入第 2 題,回饋訊息為連擊 0 的答對文案
    await waitFor(() => expect(currentIndexText()).toMatch(/第 2 \/ \d+ 題/))
    expect(screen.getByText(comboMessage(1))).toBeInTheDocument()
    expect(screen.getByText('連擊 1')).toBeInTheDocument()
    // 新卡片回到正面
    expect(screen.getByText('點一下卡片或按空白鍵翻面')).toBeInTheDocument()
  })

  it('按 3(忘記)→ 琥珀色鼓勵訊息,lapses 增加、只得 2 XP', async () => {
    const user = await renderVocab()
    await user.click(screen.getByRole('button', { name: '開始學習' }))
    const first = currentFrontWord()

    await user.keyboard(' ')
    await user.keyboard('3')

    await waitFor(() => expect(latest!.progress.xp).toBe(2))
    expect(latest!.progress.srs[first.id].lapses).toBe(1)
    expect(latest!.progress.srs[first.id].reps).toBe(0)

    const msg = screen.getByText(wrongMessage())
    expect(msg.parentElement).toHaveClass('bg-warn-soft')
    expect(msg.parentElement).toHaveClass('text-warn')
    // 答錯後連擊歸零
    expect(screen.getByText('連擊 0')).toBeInTheDocument()
  })

  it('「今天好累」只出 5 題', async () => {
    const user = await renderVocab()
    await user.click(screen.getByRole('button', { name: /今天好累/ }))

    expect(currentIndexText()).toMatch(/第 1 \/ 5 題/)

    for (let i = 0; i < 5; i++) {
      await user.keyboard(' ')
      await user.keyboard('1')
    }

    expect(await screen.findByRole('heading', { name: '本回合完成' })).toBeInTheDocument()
    expect(screen.getByText('5 / 5')).toBeInTheDocument()
    // 前 4 題各 10 XP,第 5 題連擊達 5 → 加 50% = 15 XP
    expect(latest!.progress.xp).toBe(55)
  })

  it('忘記的字會在本回合最後再出現一次', async () => {
    const user = await renderVocab()
    await user.click(screen.getByRole('button', { name: /今天好累/ }))
    const first = currentFrontWord()
    await user.keyboard(' ')
    await user.keyboard('3')
    expect(currentIndexText()).toMatch(/第 2 \/ 6 題/)
    for (let i = 0; i < 4; i++) {
      await user.keyboard(' ')
      await user.keyboard('1')
    }
    expect(currentFrontWord().id).toBe(first.id)
    await user.keyboard(' ')
    await user.keyboard('3')
    expect(await screen.findByRole('heading', { name: '本回合完成' })).toBeInTheDocument()
  })

  // 回歸測試:領域鎖定時,Boss/錯題/到期複習也必須限制在鎖定領域(曾漏掉 bossPool)。
  // 注意:第一階段 Healthcare 只有 7 個字,無法湊滿 20 題,所以本測試用 Software_Dev。
  it('領域鎖定後,整回合(20 題,含第 15 題 Boss)的領域都符合鎖定領域', async () => {
    const user = await renderVocab()
    // Software_Dev 的第一階段單字足夠一整回合(20 題),才會走到第 15 題的 Boss 插入點
    await user.selectOptions(screen.getByRole('combobox'), 'Software_Dev')
    await waitFor(() => expect(latest!.progress.settings.lockedDomain).toBe('Software_Dev'))

    await user.click(screen.getByRole('button', { name: '開始學習' }))

    const label = DOMAIN_LABEL.Software_Dev
    for (let i = 0; i < 60 && screen.queryByRole('heading', { name: '本回合完成' }) === null; i++) {
      expect(screen.getByRole('article')).toHaveTextContent(label)
      await user.keyboard(' ')
      await user.keyboard('1')
    }
    expect(screen.getByRole('heading', { name: '本回合完成' })).toBeInTheDocument()
  })

  it('領域鎖定下拉選擇後,寫入進度且出題領域符合(第一張)', async () => {
    const user = await renderVocab()
    await user.selectOptions(screen.getByRole('combobox'), 'Healthcare')

    await waitFor(() => expect(latest!.progress.settings.lockedDomain).toBe('Healthcare'))
    expect(screen.getByRole('combobox')).toHaveValue('Healthcare')

    await user.click(screen.getByRole('button', { name: '開始學習' }))
    // 第一張卡片必須屬於鎖定的領域
    expect(screen.getByRole('article')).toHaveTextContent(DOMAIN_LABEL.Healthcare)
  })
})
