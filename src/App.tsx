import { Suspense, lazy } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { ProgressProvider, useProgress } from './store/ProgressContext'
import { useApplyTheme } from './store/useTheme'
import DashboardPage from './pages/DashboardPage'

const VocabPage = lazy(() => import('./pages/VocabPage'))
const ReadingPage = lazy(() => import('./pages/ReadingPage'))
const Part5Page = lazy(() => import('./pages/Part5Page'))
const Part6Page = lazy(() => import('./pages/Part6Page'))
const ListeningPage = lazy(() => import('./pages/ListeningPage'))
const ShadowingPage = lazy(() => import('./pages/ShadowPage'))
const DrillPage = lazy(() => import('./pages/DrillPage'))
const ExamPage = lazy(() => import('./pages/ExamPage'))
const DailyPage = lazy(() => import('./pages/DailyPage'))
const SaveCenter = lazy(() => import('./pages/SaveCenter'))
const PhonicsPage = lazy(() => import('./pages/PhonicsPage'))
const GrammarLessonsPage = lazy(() => import('./pages/GrammarLessonsPage'))

const tabs = [
  { to: '/', label: '總覽', end: true },
  { to: '/daily', label: '今日任務' },
  { to: '/vocab', label: '單字' },
  { to: '/reading', label: '閱讀' },
  { to: '/part5', label: '文法' },
  { to: '/save', label: '存檔' },
]

function Shell() {
  const { progress, replace, update, ready } = useProgress()
  useApplyTheme()
  const cycle = () =>
    update((p) => {
      const next = { light: 'dark', dark: 'system', system: 'light' } as const
      return { ...p, settings: { ...p.settings, theme: next[p.settings.theme] } }
    })
  const themeLabel = { light: '淺色', dark: '夜間', system: '跟隨系統' }[progress.settings.theme]
  if (!ready) return <div className="p-6 text-muted">載入中…</div>
  return (
    <div className="min-h-screen md:flex">
      <nav className="fixed bottom-0 inset-x-0 z-10 flex justify-around border-t border-line bg-surface md:sticky md:top-0 md:h-screen md:shrink-0 md:self-start md:overflow-y-auto md:w-44 md:flex-col md:justify-start md:gap-1 md:border-t-0 md:border-r md:p-4">
        <div className="hidden md:block mb-4 font-mono text-strong text-lg">DevTOEIC</div>
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end}
            className={({ isActive }) =>
              `min-h-11 flex-1 md:flex-none flex items-center justify-center md:justify-start px-3 rounded-xl text-sm md:text-base ${isActive ? 'bg-accent-soft text-strong' : 'text-fg hover:bg-surface2'}`}>
            {t.label}
          </NavLink>
        ))}
        <button onClick={cycle} className="hidden md:block mt-auto min-h-11 rounded-xl px-3 text-left text-muted hover:bg-surface2">
          主題:{themeLabel}
        </button>
      </nav>
      <main className="flex-1 p-4 pb-24 md:p-8">
        <div className="mx-auto max-w-3xl">
          <button onClick={cycle} className="md:hidden mb-3 text-sm text-muted">主題:{themeLabel}</button>
          <Suspense fallback={<div className="p-6 text-muted">頁面載入中…</div>}>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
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
              <Route path="/part6" element={<Part6Page />} />
              <Route path="/save" element={<SaveCenter progress={progress} onReplace={replace} />} />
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
