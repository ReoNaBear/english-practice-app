import DashCat from '../components/DashCat'
import DashStatus from '../components/DashStatus'
import DashActions from '../components/DashActions'
import { DashScoreCurve, DashRadar, DashHeatmap } from '../components/DashCharts'
import { DashBadges, DashShield } from '../components/DashRewards'
import DashWeak from '../components/DashWeak'
import { Link } from 'react-router-dom'

export default function DashboardPage() {
  return (
    <div className="space-y-6 md:space-y-8">
      <DashCat />
      <DashActions />
      <Link to="/progress" className="block rounded-2xl border border-line bg-surface px-5 py-4 text-accent">查看學習進度與成就 →</Link>
    </div>
  )
}

export function ProgressPage() {
  return (
    <div className="space-y-6 md:space-y-8">
      <DashStatus />
      <DashWeak />
      <DashScoreCurve />
      <DashRadar />
      <DashHeatmap />
      <DashBadges />
      <DashShield />
    </div>
  )
}
