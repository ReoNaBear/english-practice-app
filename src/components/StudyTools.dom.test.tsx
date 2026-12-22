// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it } from 'vitest'
import ReportsPage from '../pages/ReportsPage'
import { allListening, allReading } from '../lib/data'
import { defaultProgress, loadProgress, saveProgress } from '../lib/storage'
import { ProgressProvider } from '../store/ProgressContext'
import ReadingPassages from './ReadingPassages'
import ReportButton from './ReportButton'
import SentenceListen from './SentenceListen'

const wrap = (ui: React.ReactElement) => render(<ProgressProvider><MemoryRouter>{ui}</MemoryRouter></ProgressProvider>)
beforeEach(() => saveProgress(defaultProgress()))

it('標記題目後會存起來,清單看得到也能移除', async () => {
  const user = userEvent.setup()
  wrap(<><ReportButton id="l2_005_q1" title="Where is it?" audio /><ReportsPage /></>)
  await user.click(screen.getByRole('button', { name: '這題怪怪的' }))
  expect(screen.getByRole('button', { name: '記下來' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: '音檔怪怪的' }))
  await user.click(screen.getByRole('button', { name: '記下來' }))
  expect(screen.getByText('Where is it?')).toBeInTheDocument()
  await waitFor(async () => expect((await loadProgress()).reports?.l2_005_q1.why).toEqual(['audio']))
  await user.click(screen.getByRole('button', { name: '移除 l2_005_q1' }))
  expect(screen.getByText('目前沒有記下任何題目。')).toBeInTheDocument()
})

it('點文章單字會顯示查詢結果,考場模式不能點', async () => {
  const user = userEvent.setup()
  const props = { passages: allReading[0].passages, showZh: false, showHighlights: false }
  const { container, unmount } = wrap(<ReadingPassages {...props} />)
  await user.click(container.querySelector('[data-word]')!)
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  unmount()
  const exam = wrap(<ReadingPassages {...props} examMode />)
  expect(exam.container.querySelector('[data-word]')).toBeNull()
})

it('逐句精聽先蓋住原文,聽寫對答案,離開再回來還在', async () => {
  const user = userEvent.setup()
  const s = allListening.find((x) => x.id === 'l2_005')!
  const ui = <SentenceListen audio={s.audio} script={s.script} />
  const { container, unmount } = wrap(ui)
  expect(container.querySelector('[data-word]')).toBeNull()
  await user.click(screen.getAllByRole('button', { name: '聽寫' })[0])
  await user.type(screen.getByRole('textbox'), 'where is the bank')
  await user.click(screen.getByRole('button', { name: '對答案' }))
  expect(screen.getByText('聽對 4 / 5 個字')).toBeInTheDocument()
  unmount()
  wrap(ui)
  expect(screen.getByRole('textbox')).toHaveValue('where is the bank')
})
