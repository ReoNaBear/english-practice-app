import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { UserProgress } from '../types'
import { defaultProgress, loadProgress, saveProgress } from '../lib/storage'
import { computeEstScore } from '../lib/score'

interface Ctx {
  progress: UserProgress
  /** 以函式更新(不可變),自動存入 IndexedDB */
  update: (fn: (p: UserProgress) => UserProgress) => void
  replace: (p: UserProgress) => void
  ready: boolean
}
const C = createContext<Ctx | null>(null)

let persistAsked = false

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<UserProgress>(defaultProgress())
  const [ready, setReady] = useState(false)
  const ref = useRef(progress)
  const touchedRef = useRef<() => void>(() => {})

  useEffect(() => {
    // IndexedDB 失敗或被封鎖(如無痕模式)時,3 秒後先用預設進度進入,避免卡在載入畫面;
    // 若之後真的讀回存檔,仍然套用(使用者尚未操作過才覆蓋)。
    let touched = false
    const timer = setTimeout(() => setReady(true), 3000)
    loadProgress().then(
      (p) => { if (!touched) { ref.current = p; setProgress(p) } clearTimeout(timer); setReady(true) },
      () => { clearTimeout(timer); setReady(true) },
    )
    touchedRef.current = () => { touched = true }
    return () => clearTimeout(timer)
  }, [])

  const replace = useCallback((raw: UserProgress) => {
    // 預估分數永遠依目前實力重算,各頁不用各自維護
    const p = { ...raw, estScore: computeEstScore(raw) }
    touchedRef.current()
    ref.current = p
    setProgress(p)
    // 請瀏覽器不要在空間不足時自動清掉長期紀錄
    if (!persistAsked) {
      persistAsked = true
      void navigator.storage?.persist?.().catch(() => false)
    }
    void saveProgress(p)
  }, [])
  const update = useCallback((fn: (p: UserProgress) => UserProgress) => replace(fn(ref.current)), [replace])

  return <C.Provider value={{ progress, update, replace, ready }}>{children}</C.Provider>
}

export function useProgress(): Ctx {
  const v = useContext(C)
  if (!v) throw new Error('useProgress 必須在 ProgressProvider 內使用')
  return v
}
