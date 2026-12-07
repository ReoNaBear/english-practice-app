import { useEffect, useState } from 'react'

export type PaceState = 'ok' | 'over'

/** 單題節奏判定:超過 limit 秒即為 over(嚴格大於) */
export function paceState(seconds: number, limit: number): PaceState {
  return seconds > limit ? 'over' : 'ok'
}

interface Props {
  /** 換題時變動的值,會將計時歸零 */
  resetKey: string | number
  /** 尚未作答時為 true(計時中);作答後設為 false 即停止 */
  active: boolean
  /** 超過此秒數轉為柔和琥珀色並顯示提示 */
  limit?: number
}

/** 單題停留計時:小字顯示已用秒數,超時轉琥珀色並給出輕量提示(不閃爍、不使用紅色) */
export default function PaceTimer({ resetKey, active, limit = 45 }: Props) {
  const [state, setState] = useState<{ key: string | number; sec: number }>({ key: resetKey, sec: 0 })
  // 換題後尚未有 tick 前,視為 0 秒
  const sec = state.key === resetKey ? state.sec : 0

  useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => {
      setState((s) => ({ key: resetKey, sec: (s.key === resetKey ? s.sec : 0) + 1 }))
    }, 1000)
    return () => window.clearInterval(id)
  }, [active, resetKey])

  const over = paceState(sec, limit) === 'over'

  return (
    <div className="flex flex-col items-end gap-2">
      <span
        className={`rounded-lg px-3 py-1 font-mono text-sm transition-colors duration-300 motion-reduce:transition-none ${
          over ? 'bg-warn-soft text-warn' : 'text-muted'
        }`}
        aria-live="off"
      >
        已用 {sec} 秒
      </span>
      {over && (
        <p className="max-w-md rounded-xl bg-warn-soft px-4 py-3 text-right text-base leading-7 text-strong transition-colors duration-300 motion-reduce:transition-none">
          思考超過 {limit} 秒囉!實戰中建議先憑直覺選一個、標記後往下走,把時間留給後面的題目。
        </p>
      )}
    </div>
  )
}
