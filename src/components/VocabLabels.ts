import type { SessionKind } from '../lib/curriculum'
import type { Domain } from '../types'

export const DOMAIN_LABEL: Record<Domain, string> = {
  TOEIC_Core: '多益核心',
  Software_Dev: '軟體開發',
  Hardware_Mfg: '硬體製造',
  Cyber_CS: '資安資工',
  BioTech: '生物科技',
  Healthcare: '醫療保健',
}

export const KIND_LABEL: Record<SessionKind, string> = {
  new: '新字',
  review: '複習',
  weak: '錯題加強',
  boss: 'Boss 挑戰',
}
