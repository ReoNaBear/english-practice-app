import type { ReactNode } from 'react'
import type { Domain } from '../types'
import { xpForLevel } from '../lib/gamify'

export const DOMAIN_LABEL: Record<Domain, string> = {
  TOEIC_Core: '多益核心',
  Software_Dev: '軟體開發',
  Hardware_Mfg: '硬體製造',
  Cyber_CS: '資安資工',
  BioTech: '生物科技',
  Healthcare: '醫療保健',
}

export const PHASE_NAME: Record<1 | 2 | 3, string> = {
  1: '基礎打底期',
  2: '職場實戰期',
  3: '外派全能期',
}

export const PHASE_RANGE: Record<1 | 2 | 3, string> = {
  1: 'Lv.1–10',
  2: 'Lv.11–25',
  3: 'Lv.26 以上',
}

/** 目前等級的起點累積 XP(與 gamify 的 totalXpToReach 等值,以既有 xpForLevel 加總) */
export function levelStartXp(level: number): number {
  let total = 0
  for (let l = 1; l < level; l++) total += xpForLevel(l)
  return total
}

export function DashCard({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
      <h2 className="text-lg text-strong">{title}</h2>
      {hint && <p className="mt-1 text-base text-muted">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}
