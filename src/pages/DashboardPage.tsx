import DashCat from '../components/DashCat'
import DashStatus from '../components/DashStatus'
import DashActions, { DashMission } from '../components/DashActions'
import { DashScoreCurve, DashRadar, DashHeatmap } from '../components/DashCharts'
import { DashBadges, DashShield } from '../components/DashRewards'
import DashWeak from '../components/DashWeak'
import ReminderCard from '../components/ReminderCard'
import LabCard from '../components/LabCard'
import { Link } from 'react-router-dom'

export default function DashboardPage() {
  return (
    <div className="space-y-6 md:space-y-8">
      <DashMission />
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
      <LabCard />
      <DashWeak />
      <DashScoreCurve />
      <DashRadar />
      <DashHeatmap />
      <ReminderCard />
      <DashBadges />
      <DashShield />
    </div>
  )
}
