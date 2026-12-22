import { useEffect } from 'react'
import { useProgress } from './ProgressContext'

/** 依設定套用 data-theme;system 跟隨系統 */
export function useApplyTheme() {
  const { progress } = useProgress()
  const t = progress.settings.theme
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = t === 'dark' || (t === 'system' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [t])
  const size = progress.settings.fontSize ?? 'm'
  useEffect(() => { document.documentElement.dataset.font = size }, [size])
}
