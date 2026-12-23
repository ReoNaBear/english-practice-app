import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { unfinishedPaths } from '../lib/keep'
import { useProgress } from '../store/ProgressContext'
import { SURVIVAL_SIZE } from '../lib/gamify'
import { DAILY_LABEL, dailyPlan, loadDaily } from '../lib/daily'
import { loadMock, todayStr } from '../lib/storage'

const ENTRIES = [
  { to: '/vocab', title: '單字卡與測驗', desc: '翻卡、挖空與聽音測驗' },
  { to: '/listening', title: '聽力(Part 1–4)', desc: '四國口音與商業實戰語速' },
  { to: '/part5', title: '文法(Part 5)', desc: '10 題,每題都有解析' },
  { to: '/part6', title: '段落填空(Part 6)', desc: '4 格短文與句子插入題' },
  { to: '/reading', title: '閱讀闖關(Part 7)', desc: '章節關卡與長難句' },
  { to: '/drill?kind=type&key=paraphrase', title: '同義詞替換', desc: '同一件事換個說法,多益最愛考' },
  { to: '/output', title: '口說與寫作', desc: '錄音、寫信,再對照範例' },
  { to: '/shadow', title: '下班跟讀模式', desc: '已學單字與例句連播' },
  { to: '/phonics', title: '音標與發音入門', desc: '母音子音辨析與字根拼讀' },
  { to: '/grammar', title: '基礎文法課', desc: '12 單元從零建立句型觀念' },
  { to: '/mistakes', title: '錯題本', desc: '把答錯的題目重做到會' },
  { to: '/words', title: '查單字', desc: '搜尋一萬多字,加入複習或標記已會' },
  { to: '/reports', title: '怪怪的題目', desc: '你標記過的題目,可以整份複製' },
  { to: '/exam', title: '模擬考與段考', desc: '題數比照正式多益,也有短版' },
]

/** 今日任務卡:放在首頁最上面,打開就能開始 */
export function DashMission() {
  const { progress } = useProgress()
  const { step, plan } = loadDaily() ?? { step: 0, plan: dailyPlan(progress) }
  const finished = step >= plan.length
  return (
    <section className="rounded-xl border border-accent bg-accent-soft p-5 md:p-6">
      <h2 className="text-lg text-strong">今日任務{!finished && step > 0 ? `(${step} / ${plan.length})` : ''}</h2>
      <p className="mt-2 text-base">
        {finished ? '今天的都做完了,辛苦啦。' : `${plan.map((s) => DAILY_LABEL[s]).join(' → ')}`}
      </p>
      <Link
        to="/daily"
        className="mt-4 flex min-h-11 items-center justify-center rounded-xl bg-accent px-4 text-bg hover:opacity-90"
      >
        {finished ? '看今天的成果' : step > 0 ? '繼續今日任務' : '開始今日任務'}
      </Link>
    </section>
  )
}

export default function DashActions({ full = false }: { full?: boolean }) {
  const { progress } = useProgress()
  const todayCount = progress.heatmap[todayStr()] ?? 0
  const done = todayCount >= SURVIVAL_SIZE
  const [half, setHalf] = useState(unfinishedPaths)
  useEffect(() => {
    let cancelled = false
    void loadMock().then((m) => { if (m && !cancelled) setHalf((s) => new Set([...s, '/exam'])) })
    return () => { cancelled = true }
  }, [])

  return (
    <div className="space-y-6">
      {full && <DashMission />}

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
              {half.has(e.to) && <span className="self-start rounded-lg bg-warn-soft px-2 text-sm text-strong">做到一半</span>}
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
              to="/vocab?quick=1"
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
