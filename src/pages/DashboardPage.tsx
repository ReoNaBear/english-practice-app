import DashCat from '../components/DashCat'
import DashStatus from '../components/DashStatus'
import DashActions, { DashMission } from '../components/DashActions'
import { DashScoreCurve, DashRadar, DashHeatmap } from '../components/DashCharts'
import { DashBadges, DashShield } from '../components/DashRewards'
import DashWeak from '../components/DashWeak'
import ReminderCard from '../components/ReminderCard'
import LabCard from '../components/LabCard'
import WeekCard from '../components/WeekCard'
import { daysSinceBackup, getLab } from '../lib/lab'
import { useProgress } from '../store/ProgressContext'
import { Link } from 'react-router-dom'

/** 紀錄只存在這台裝置,太久沒備份就提醒 */
function BackupHint() {
  const { progress } = useProgress()
  const days = daysSinceBackup(getLab(progress))
  if (days < 14) return null
  return (
    <Link to="/save" className="block rounded-2xl border border-line bg-warn-soft px-5 py-4 text-strong">
      已經 {days} 天沒備份了。紀錄只存在這台裝置，點這裡存一份比較安心 →
    </Link>
  )
}

export default function DashboardPage() {
  return (
    <div className="space-y-6 md:space-y-8">
      <DashMission />
      <BackupHint />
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
      <WeekCard />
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
