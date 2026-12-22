// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProgressProvider } from '../store/ProgressContext'
import App from '../App'
import Part5Page from '../pages/Part5Page'
import CatArt from '../components/CatArt'
import { clearKept, useDropWhenDone, useKept } from './keep'

function Box({ slot = 't', end = 5 }: { slot?: string; end?: number }) {
  const [n, setN] = useKept(slot, 'n', 0)
  useDropWhenDone(slot, n >= end)
  return <button onClick={() => setN((x) => x + 1)}>{n}</button>
}
const btn = () => screen.getByRole('button')

describe('做到一半的練習', () => {
  beforeEach(() => clearKept())
  afterEach(() => vi.useRealTimers())

  it('離開再回來會還原', () => {
    const a = render(<Box />)
    fireEvent.click(btn()); fireEvent.click(btn())
    a.unmount()
    render(<Box />)
    expect(btn().textContent).toBe('2')
  })

  it('做完離開後就重新開始，而且不影響名稱相近的練習', () => {
    const other = render(<Box slot="t-other" />)
    fireEvent.click(btn()); other.unmount()
    const a = render(<Box end={1} />)
    fireEvent.click(btn()); a.unmount()
    const b = render(<Box />)
    expect(btn().textContent).toBe('0')
    b.unmount()
    render(<Box slot="t-other" />)
    expect(btn().textContent).toBe('1')
  })

  it('放超過三天就不接了', () => {
    const a = render(<Box />)
    fireEvent.click(btn()); a.unmount()
    vi.useFakeTimers({ now: Date.now() + 4 * 86_400_000 })
    render(<Box />)
    expect(btn().textContent).toBe('0')
  })

  it('文法練習答到一半離開，回來還在同一題，也看得到剛才的解析', async () => {
    const page = <MemoryRouter><ProgressProvider><Part5Page /></ProgressProvider></MemoryRouter>
    const a = render(page)
    fireEvent.click(screen.getByText('開始速刷'))
    fireEvent.keyDown(window, { key: '1' }); fireEvent.keyDown(window, { key: 'Enter' })
    fireEvent.keyDown(window, { key: '2' })
    expect(screen.getByText('第 2 / 10 題')).toBeInTheDocument()
    const before = a.container.querySelector('[role="status"]')!.textContent!.slice(-20)
    a.unmount()
    const b = render(page)
    expect(screen.getByText('第 2 / 10 題')).toBeInTheDocument()
    expect(b.container.querySelector('[role="status"]')!.textContent!.slice(-20)).toBe(before)
    await act(async () => {})
  })

  it('從別的頁簽按「學習」回到剛才的練習，再按一次回選單', async () => {
    window.location.hash = '#/learn'
    render(<App />)
    fireEvent.click(await screen.findByText('文法(Part 5)'))
    fireEvent.click(await screen.findByText('開始速刷', {}, { timeout: 8000 }))
    const tab = (name: string) => screen.getByRole('link', { name })
    fireEvent.click(tab('進度'))
    expect(screen.queryByText('第 1 / 10 題')).toBeNull()
    fireEvent.click(tab('學習'))
    expect(await screen.findByText('第 1 / 10 題')).toBeInTheDocument()
    fireEvent.click(tab('學習'))
    expect(await screen.findByText('選擇學習內容')).toBeInTheDocument()
    window.location.hash = ''
  }, 15000)
})

describe('貓咪的腳', () => {
  it('舉手時地上只剩三隻腳，坐著時四隻', () => {
    const feet = (pose: 'wave' | 'sit') => {
      const { container, unmount } = render(<CatArt stage={3} pose={pose} items={[]} happy={false} />)
      const n = [...container.querySelectorAll('ellipse')].filter((e) => e.getAttribute('rx') === '17').length
      unmount()
      return n
    }
    expect(feet('wave')).toBe(3)
    expect(feet('sit')).toBe(4)
  })
})
