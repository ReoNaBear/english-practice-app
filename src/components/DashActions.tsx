import { Link } from 'react-router-dom'
import { useProgress } from '../store/ProgressContext'
import { SURVIVAL_SIZE } from '../lib/gamify'
import { todayStr } from '../lib/storage'

const ENTRIES = [
  { to: '/vocab', title: '單字卡', desc: '翻卡與間隔複習' },
  { to: '/reading', title: '閱讀闖關', desc: '章節關卡與長難句' },
  { to: '/part5', title: 'Part 5 文法', desc: '10 題語法 Debug' },
  { to: '/shadow', title: '下班跟讀模式', desc: '已學單字與例句連播' },
]

export default function DashActions() {
  const { progress } = useProgress()
  const todayCount = progress.heatmap[todayStr()] ?? 0
  const done = todayCount >= SURVIVAL_SIZE

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
        <h2 className="text-lg text-strong">今日行動</h2>
        <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {ENTRIES.map((e) => (
            <Link
              key={e.to}
              to={e.to}
              className="flex min-h-11 flex-col gap-1 rounded-xl border border-line bg-bg p-4 hover:bg-surface2"
            >
              <span className="text-lg text-strong">{e.title}</span>
              <span className="text-base text-muted">{e.desc}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className={`rounded-xl border border-line p-5 md:p-6 ${done ? 'bg-good-soft' : 'bg-surface'}`}>
        <h2 className="text-lg text-strong">今天好累嗎?</h2>
        {done ? (
          <p className="mt-3 text-base">
            今天已經達標了(今日 {todayCount} 題)。能完成這些就很好,剩下的時間好好休息吧。
          </p>
        ) : (
          <>
            <p className="mt-3 text-base">
              {todayCount > 0
                ? `今天已經練了 ${todayCount} 題,再 ${SURVIVAL_SIZE - todayCount} 題就達標囉。`
                : `累了也沒關係。只要 ${SURVIVAL_SIZE} 題就算達標,做完就是贏。`}
            </p>
            <Link
              to="/vocab"
              className="mt-4 flex min-h-11 items-center justify-center rounded-xl border border-accent bg-accent-soft px-4 text-strong hover:opacity-90"
            >
              開始 {SURVIVAL_SIZE} 題極簡暖身
            </Link>
          </>
        )}
      </section>
    </div>
  )
}
