import { WHY_LABEL, whyOptions } from '../lib/why'
import { useProgress } from '../store/ProgressContext'

/** 答錯時順手記下原因,錯題本會依原因整理 */
export default function WhyWrong({ id, audio = false }: { id: string; audio?: boolean }) {
  const { progress, update } = useProgress()
  const picked = progress.wrongWhy?.[id]
  return (
    <div role="group" aria-label="這題為什麼錯" className="space-y-2">
      <p className="text-sm text-muted">這題為什麼錯？（可以不選）</p>
      <div className="flex flex-wrap gap-2">
        {whyOptions(audio).map((w) => (
          <button key={w} type="button" aria-pressed={picked === w}
            onClick={() => update((p) => {
              const { [id]: old, ...rest } = p.wrongWhy ?? {}
              return { ...p, wrongWhy: old === w ? rest : { ...rest, [id]: w } }
            })}
            className={`min-h-11 rounded-xl border px-3 text-strong ${picked === w ? 'border-accent bg-accent-soft' : 'border-line bg-surface2'}`}>{WHY_LABEL[w]}</button>
        ))}
      </div>
    </div>
  )
}
