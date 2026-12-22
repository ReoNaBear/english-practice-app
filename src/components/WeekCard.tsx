import { Link } from 'react-router-dom'
import { getLab } from '../lib/lab'
import { weekPlan, weekReport } from '../lib/plan'
import { todayStr } from '../lib/storage'
import { useProgress } from '../store/ProgressContext'
import { DashCard } from './DashShared'

/** 本週計畫與小結 */
export default function WeekCard() {
  const { progress, update } = useProgress()
  const lab = getLab(progress)
  const plan = weekPlan(progress)
  const { now, before, changes, focus } = weekReport(progress)
  const left = plan.goals.filter((g) => g.today > 0)
  return (
    <DashCard title="這週的計畫" hint={plan.daysLeft === null ? '填上考試日期，就會照剩下的時間重新分配。' : `離考試還有 ${plan.daysLeft} 天，目標 ${lab.target} 分。`}>
      <div className="space-y-5">
        {plan.daysLeft === null && (
          <label className="block">考試日期
            <input type="date" min={todayStr()} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-strong" value=""
              onChange={(e) => { const examDate = e.target.value; if (examDate) update((p) => ({ ...p, lab: { ...getLab(p), examDate } })) }} />
          </label>
        )}
        <ul className="space-y-3">
          {plan.goals.map((g) => (
            <li key={g.key}>
              <Link to={g.to} className="block rounded-xl bg-bg p-3 hover:bg-surface2">
                <span className="flex justify-between gap-3"><span className="text-strong">{g.label}</span><span className="text-muted">{g.done} / {g.goal} {g.unit}</span></span>
                <span className="mt-2 block h-2 overflow-hidden rounded-full bg-surface2"><span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.round((g.done / g.goal) * 100))}%` }} /></span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="rounded-xl bg-accent-soft p-4 leading-7 text-strong">
          {left.length === 0 ? '這週的份量都做完了，剩下的時間好好休息。' : `今天做這些就跟得上：${left.map((g) => `${g.label} ${g.today} ${g.unit}`).join('、')}。`}
          {plan.daysLeft !== null && plan.pointsPerWeek > 25 && ` 照這個日期，平均每週要進步 ${plan.pointsPerWeek} 分，會很趕，可以考慮晚一點考，或先把目標訂低一點。`}
        </p>
        <div className="space-y-2">
          <h3 className="text-strong">本週小結</h3>
          <p className="leading-7">學了 {now.activeDays} 天、{now.minutes} 分鐘、{now.questions} 題{before.activeDays > 0 && `；上週是 ${before.activeDays} 天、${before.minutes} 分鐘、${before.questions} 題`}。</p>
          {changes.map((c) => <p key={c.label}>{c.label}答對率：上週 {c.from}%，這週 {c.to}%。</p>)}
          {focus
            ? <p>接下來先練<Link to={focus.to} className="mx-1 text-accent underline">{focus.label}</Link>，近四週答對 {focus.acc}%，是目前最低的。</p>
            : <p className="text-muted">題目再多做一些，就能看出該先練哪一項。</p>}
        </div>
      </div>
    </DashCard>
  )
}
