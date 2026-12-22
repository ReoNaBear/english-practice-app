import { clearKept, useKept } from '../lib/keep'
import ReadingMap from '../components/ReadingMap'
import ReadingSession from '../components/ReadingSession'
import { allReading } from '../lib/data'
import { useProgress } from '../store/ProgressContext'

interface Active {
  id: string
  attempt: number
}

export default function ReadingPage({ daily }: { daily?: { slot?: string; readingId: string; nextLabel: string; onDone: () => void } } = {}) {
  const { progress } = useProgress()
  const slot = daily ? daily.slot ?? 'daily:reading' : 'reading'
  const [active, setActive] = useKept<Active | null>(slot, 'active', daily ? { id: daily.readingId, attempt: 0 } : null)
  const reading = active ? allReading.find((r) => r.id === active.id) : undefined

  if (active && reading) {
    return (
      <ReadingSession
        key={`${reading.id}-${active.attempt}`}
        reading={reading}
        slot={`${slot}:${reading.id}-${active.attempt}`}
        onExit={daily ? daily.onDone : () => { clearKept(`${slot}:`); setActive(null) }}
        exitLabel={daily?.nextLabel}
        onRetry={() => setActive((a) => (a ? { ...a, attempt: a.attempt + 1 } : a))}
      />
    )
  }

  return (
    <ReadingMap
      readings={allReading}
      readingDone={progress.readingDone}
      onOpen={(id) => setActive({ id, attempt: 0 })}
    />
  )
}
