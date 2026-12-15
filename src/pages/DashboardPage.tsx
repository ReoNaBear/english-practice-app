import DashCat from '../components/DashCat'
import DashStatus from '../components/DashStatus'
import DashActions from '../components/DashActions'
import { DashScoreCurve, DashRadar, DashHeatmap } from '../components/DashCharts'
import { DashBadges, DashShield } from '../components/DashRewards'
import DashWeak from '../components/DashWeak'

export default function DashboardPage() {
  return (
    <div className="space-y-6 md:space-y-8">
      <DashCat />
      <DashStatus />
      <DashActions />
      <DashWeak />
      <DashScoreCurve />
      <DashRadar />
      <DashHeatmap />
      <DashBadges />
      <DashShield />
    </div>
  )
}
