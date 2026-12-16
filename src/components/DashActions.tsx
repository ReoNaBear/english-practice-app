import { Link } from 'react-router-dom'
import { useProgress } from '../store/ProgressContext'
import { SURVIVAL_SIZE } from '../lib/gamify'
import { todayStr } from '../lib/storage'

const ENTRIES = [
  { to: '/vocab', title: '單字卡與測驗', desc: '翻卡、挖空與聽音測驗' },
  { to: '/listening', title: '聽力(Part 1–4)', desc: '四國口音與商業實戰語速' },
  { to: '/part5', title: '文法(Part 5)', desc: '10 題,每題都有解析' },
  { to: '/part6', title: '段落填空(Part 6)', desc: '4 格短文與句子插入題' },
  { to: '/reading', title: '閱讀闖關(Part 7)', desc: '章節關卡與長難句' },
  { to: '/shadow', title: '下班跟讀模式', desc: '已學單字與例句連播' },
  { to: '/phonics', title: '音標與發音入門', desc: '母音子音辨析與字根拼讀' },
  { to: '/grammar', title: '基礎文法課', desc: '12 單元從零建立句型觀念' },
]

export default function DashActions({ full = false }: { full?: boolean }) {
  const { progress } = useProgress()
  const todayCount = progress.heatmap[todayStr()] ?? 0
  const done = todayCount >= SURVIVAL_SIZE

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-accent bg-accent-soft p-5 md:p-6">
        <h2 className="text-lg text-strong">今日任務</h2>
        <p className="mt-2 text-base">單字 24 張 → 閱讀 1 關 → 文法 10 題,按一下就一項接一項帶你做完。</p>
        <Link
          to="/daily"
          className="mt-4 flex min-h-11 items-center justify-center rounded-xl bg-accent px-4 text-bg hover:opacity-90"
        >
          開始今日任務
        </Link>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5 md:p-6">
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold text-strong">選擇學習內容</h2>{!full && <Link className="text-sm text-accent underline underline-offset-4" to="/learn">查看全部</Link>}</div>
        <div className="mt-4 grid grid-cols-2 gap-2 md:gap-3">
          {(full ? ENTRIES : [ENTRIES[0], ENTRIES[1], ENTRIES[4], ENTRIES[2]]).map((e) => (
            <Link
              key={e.to}
              to={e.to}
              className="flex min-h-24 flex-col gap-1 rounded-xl bg-bg p-3 hover:bg-surface2 md:p-4"
            >
              <span className="text-base font-medium text-strong">{e.title}</span>
              <span className="text-sm text-muted">{e.desc}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className={`rounded-xl border border-line p-5 md:p-6 ${done ? 'bg-good-soft' : 'bg-surface'}`}>
        <h2 className="text-lg text-strong">今天好累嗎?</h2>
        {done ? (
          <p className="mt-3 text-base">
            今天已經練了 {todayCount} 題,夠了!剩下的時間好好休息。
          </p>
        ) : (
          <>
            <p className="mt-3 text-base">
              {todayCount > 0
                ? `今天已經練了 ${todayCount} 題,再 ${SURVIVAL_SIZE - todayCount} 題就算今天有練到了。`
                : `累的話,只做 ${SURVIVAL_SIZE} 題也可以,有練到就好。`}
            </p>
            <Link
              to="/vocab"
              className="mt-4 flex min-h-11 items-center justify-center rounded-xl border border-accent bg-accent-soft px-4 text-strong hover:opacity-90"
            >
              只做 {SURVIVAL_SIZE} 題就好
            </Link>
          </>
        )}
      </section>
    </div>
  )
}
