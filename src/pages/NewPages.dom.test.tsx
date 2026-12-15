// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { ProgressProvider } from '../store/ProgressContext'
import { defaultProgress, saveProgress } from '../lib/storage'
import PhonicsPage from './PhonicsPage'
import GrammarLessonsPage from './GrammarLessonsPage'
import Part6Page from './Part6Page'
import ListeningPage from './ListeningPage'

function wrap(ui: React.ReactElement) {
  return render(
    <ProgressProvider>
      <MemoryRouter>{ui}</MemoryRouter>
    </ProgressProvider>,
  )
}

describe('新增核心學習頁面互動測試', () => {
  beforeEach(async () => {
    await saveProgress(defaultProgress())
  })

  it('PhonicsPage 可切換分頁並進行聽音辨字', async () => {
    const user = userEvent.setup()
    wrap(<PhonicsPage />)
    await waitFor(() => expect(screen.getByText('發音與音標入門')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: '聽音辨字測驗' }))
    expect(screen.getByText('聽音辨字小測驗')).toBeInTheDocument()
  })

  it('GrammarLessonsPage 可進入單元並完成檢核', async () => {
    const user = userEvent.setup()
    wrap(<GrammarLessonsPage />)
    await waitFor(() => expect(screen.getByText('基礎文法系統課（12 單元）')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /五大基本句型與句子主幹/ }))
    expect(screen.getByText('即時檢核（答對 2/3 題過關）')).toBeInTheDocument()
  })

  it('Part6Page 可開啟短文並顯示 4 個空格選項', async () => {
    const user = userEvent.setup()
    wrap(<Part6Page />)
    await waitFor(() => expect(screen.getByText('段落填空（多益 Part 6）')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /Office Relocation Notice/ }))
    expect(screen.getByText('空格 [1]')).toBeInTheDocument()
    expect(screen.getByText('空格 [4]')).toBeInTheDocument()
  })

  it('ListeningPage 可啟動練習並顯示播放器與選項', async () => {
    const user = userEvent.setup()
    wrap(<ListeningPage />)
    await waitFor(() => expect(screen.getByText('多益聽力訓練（Part 1–4）')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /開始聽力練習/ }))
    expect(screen.getByRole('button', { name: '播放音檔' })).toBeInTheDocument()
  })
})
