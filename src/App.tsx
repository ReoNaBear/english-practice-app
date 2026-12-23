import { Suspense, lazy, useEffect, useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ProgressProvider, useProgress } from './store/ProgressContext'
import { clearKept, pruneKept } from './lib/keep'
import { useAutoBackup } from './store/useAutoBackup'
import { useApplyTheme } from './store/useTheme'
import DashboardPage, { ProgressPage } from './pages/DashboardPage'
import DashActions from './components/DashActions'

const VocabPage = lazy(() => import('./pages/VocabPage'))
const ReadingPage = lazy(() => import('./pages/ReadingPage'))
const Part5Page = lazy(() => import('./pages/Part5Page'))
const Part6Page = lazy(() => import('./pages/Part6Page'))
const ListeningPage = lazy(() => import('./pages/ListeningPage'))
const ShadowingPage = lazy(() => import('./pages/ShadowPage'))
const DrillPage = lazy(() => import('./pages/DrillPage'))
const ExamPage = lazy(() => import('./pages/ExamPage'))
const DailyPage = lazy(() => import('./pages/DailyPage'))
const MistakesPage = lazy(() => import('./pages/MistakesPage'))
const WordsPage = lazy(() => import('./pages/WordsPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))
const SaveCenter = lazy(() => import('./pages/SaveCenter'))
const PhonicsPage = lazy(() => import('./pages/PhonicsPage'))
const OutputPage = lazy(() => import('./pages/OutputPage'))
const GrammarLessonsPage = lazy(() => import('./pages/GrammarLessonsPage'))

const tabs = [
  { to: '/', label: '首頁', end: true },
  { to: '/learn', label: '學習' },
  { to: '/daily', label: '今日任務' },
  { to: '/progress', label: '進度' },
  { to: '/save', label: '存檔' },
]

const LEARN_PATHS = ['/vocab', '/reading', '/part5', '/part6', '/listening', '/shadow', '/phonics', '/grammar', '/output', '/drill', '/exam', '/mistakes', '/words', '/reports']

function Shell() {
  const { progress, replace, update, ready } = useProgress()
  const { pathname, search } = useLocation()
  const learning = LEARN_PATHS.includes(pathname)
  // 記住剛才在哪個練習:從別的頁簽按「學習」直接回去,已經在練習裡再按一次才回選單
  const [lastLearn, setLastLearn] = useState('/learn')
  useEffect(() => {
    if (learning || pathname === '/learn') setLastLearn(pathname + search)
  }, [learning, pathname, search])
  useEffect(pruneKept, [])
  useAutoBackup()
  useApplyTheme()
  const cycle = () =>
    update((p) => {
      const next = { light: 'dark', dark: 'system', system: 'light' } as const
      return { ...p, settings: { ...p.settings, theme: next[p.settings.theme] } }
    })
  const themeLabel = { light: '暖白', dark: '柔霧', system: '跟隨系統' }[progress.settings.theme]
  const cycleFont = () =>
    update((p) => ({ ...p, settings: { ...p.settings, fontSize: ({ m: 'l', l: 'xl', xl: 'm' } as const)[p.settings.fontSize ?? 'm'] } }))
  const fontLabel = { m: '標準', l: '大', xl: '特大' }[progress.settings.fontSize ?? 'm']
  if (!ready) return <div className="p-6 text-muted">載入中…</div>
  return (
    <div className="min-h-screen md:flex">
      <nav aria-label="主要導覽" className="fixed bottom-0 inset-x-0 z-10 flex justify-around border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-screen md:shrink-0 md:self-start md:overflow-y-auto md:w-44 md:flex-col md:justify-start md:gap-1 md:border-t-0 md:border-r md:p-4 md:pb-4">
        <div className="hidden md:block mb-4 font-mono text-strong text-lg">DevTOEIC</div>
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to !== '/learn' ? t.to : learning ? '/learn' : lastLearn} end={t.end}
            className={({ isActive }) =>
              `min-h-14 flex-1 md:flex-none flex items-center justify-center md:justify-start px-1 md:px-3 rounded-xl text-xs sm:text-sm md:text-base ${isActive || (t.to === '/learn' && learning) ? 'bg-accent-soft font-semibold text-strong' : 'text-fg hover:bg-surface2'}`}>
            {t.label}
          </NavLink>
        ))}
        <button onClick={cycle} className="hidden md:block mt-auto min-h-11 rounded-xl px-3 text-left text-muted hover:bg-surface2">
          主題:{themeLabel}
        </button>
        <button onClick={cycleFont} className="hidden md:block min-h-11 rounded-xl px-3 text-left text-muted hover:bg-surface2">
          字體:{fontLabel}
        </button>
      </nav>
      <main className="flex-1 p-4 pb-24 md:p-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-1 flex justify-between text-sm text-muted md:hidden">
            <button onClick={cycle} className="min-h-11">主題:{themeLabel}</button>
            <button onClick={cycleFont} className="min-h-11">字體:{fontLabel}</button>
          </div>
          <Suspense fallback={<div className="p-6 text-muted">頁面載入中…</div>}>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/learn" element={<DashActions full />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/daily" element={<DailyPage />} />
              <Route path="/exam" element={<ExamPage />} />
              <Route path="/vocab" element={<VocabPage />} />
              <Route path="/reading" element={<ReadingPage />} />
              <Route path="/part5" element={<Part5Page />} />
              <Route path="/shadow" element={<ShadowingPage />} />
              <Route path="/drill" element={<DrillPage />} />
              <Route path="/phonics" element={<PhonicsPage />} />
              <Route path="/grammar" element={<GrammarLessonsPage />} />
              <Route path="/listening" element={<ListeningPage />} />
              <Route path="/output" element={<OutputPage />} />
              <Route path="/part6" element={<Part6Page />} />
              <Route path="/mistakes" element={<MistakesPage />} />
              <Route path="/words" element={<WordsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/save" element={<SaveCenter progress={progress} onReplace={(p) => { clearKept(); replace(p) }} />} />
            </Routes>
          </Suspense>
        </div>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <ProgressProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </ProgressProvider>
  )
}
