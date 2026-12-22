import { useId, type ReactNode } from 'react'

import type { CatPose } from '../lib/companion'

const INK = '#4b3f38'
const FUR = '#fffaf0'
const ORANGE = '#f1b880'
const STRIPE = '#de935d'
const PINK = '#eaa596'
const line = { fill: 'none', stroke: INK, strokeWidth: 3.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const solid = { stroke: INK, strokeWidth: 3.4, strokeLinejoin: 'round' } as const

/** 伸懶腰的身體:胸口貼地、屁股翹高,外側後腳連在一起 */
const STRETCH = 'M-36,-8 C-34,-54 14,-128 72,-132 C112,-134 126,-104 120,-70 C117,-48 114,-26 116,-10 C116,2 86,2 86,-10 C86,-28 84,-42 74,-52 C52,-42 34,-12 2,-4 C-14,0 -34,2 -36,-8Z'

/** 旁邊的盆栽，跟著階段多長葉子 */
function Plant({ stage }: { stage: number }) {
  const leaves = stage + 2
  const top = -46 - leaves * 8
  return (
    <g transform="translate(-142 0)">
      <path d={`M0,-38 Q-4,${(top - 38) / 2} 0,${top}`} {...line} stroke="#5f7d59" />
      {Array.from({ length: leaves }, (_, i) => {
        const side = i % 2 ? 1 : -1
        return (
          <path key={i} d="M0,0 C6,-15 24,-17 32,-8 C24,4 8,6 0,0Z" transform={`translate(0 ${-50 - i * 8}) scale(${side * (1 - i * 0.035)} ${1 - i * 0.035})`} fill={i % 3 ? '#8fae84' : '#7a9c72'} stroke="#5f7d59" strokeWidth="2.4" />
        )
      })}
      <path d="M-22,-40 L22,-40 L16,0 L-16,0Z" fill="#b9a78f" {...solid} />
      <rect x="-26" y="-46" width="52" height="12" rx="4" fill="#cbbba4" {...solid} />
    </g>
  )
}

/** 各配件圖形。頭部配件以臉的中心為原點，地上的以底部中央為原點 */
const ITEM_ART: Record<string, ReactNode> = {
  scarf: (
    <g>
      <path d="M22,54 L40,92 L20,98 L8,58Z" fill="#5f8f86" {...solid} />
      <path d="M-50,40 Q0,74 50,40 L54,54 Q0,92 -54,54Z" fill="#79a89d" {...solid} />
      <path d="M-24,57 L-20,72 M4,63 L4,77 M30,55 L34,68" {...line} stroke="#e9f0e4" />
    </g>
  ),
  glasses: (
    <g fill="#ffffff" fillOpacity=".1" stroke="#5a4a3f" strokeWidth="4">
      <circle cx="-27" cy="7" r="19" />
      <circle cx="27" cy="7" r="19" />
      <path d="M-8,5 Q0,0 8,5 M-46,4 L-62,-2 M46,4 L62,-2" fill="none" strokeLinecap="round" />
    </g>
  ),
  headphones: (
    <g>
      <path d="M-66,2 C-70,-78 70,-78 66,2" fill="none" stroke={INK} strokeWidth="13" />
      <path d="M-66,2 C-70,-78 70,-78 66,2" fill="none" stroke="#7fa3b5" strokeWidth="7" />
      <rect x="-80" y="-14" width="22" height="38" rx="10" fill="#a9c3cf" {...solid} />
      <rect x="58" y="-14" width="22" height="38" rx="10" fill="#a9c3cf" {...solid} />
    </g>
  ),
  crown: (
    <g>
      <path d="M-26,-50 L-32,-82 L-14,-68 L0,-90 L14,-68 L32,-82 L26,-50 Q0,-58 -26,-50Z" fill="#e6c26b" {...solid} />
      <circle cx="0" cy="-65" r="4.5" fill="#79a89d" stroke={INK} strokeWidth="2" />
    </g>
  ),
  coffee: (
    <g>
      <path d="M17,-30 q17,1 13,14 q-3,8 -15,7" {...line} />
      <path d="M-20,-38 L20,-38 L15,0 L-15,0Z" fill="#fdf8ec" {...solid} />
      <ellipse cx="0" cy="-38" rx="20" ry="5.5" fill="#b98a62" {...solid} />
      <path d="M-7,-50 q-5,-7 0,-14 M7,-50 q-5,-7 0,-14" {...line} strokeWidth="2.4" stroke="#a99a8a" />
    </g>
  ),
  suitcase: (
    <g>
      <path d="M-11,-64 L-11,-82 L11,-82 L11,-64" {...line} />
      <rect x="-26" y="-66" width="52" height="60" rx="8" fill="#c98f6c" {...solid} />
      <path d="M-10,-58 L-10,-14 M10,-58 L10,-14" {...line} strokeWidth="2.4" />
      <circle cx="-15" cy="-3" r="4.5" fill={INK} />
      <circle cx="15" cy="-3" r="4.5" fill={INK} />
    </g>
  ),
}

/** 小舖裡用的配件圖示 */
export function CatItemIcon({ id }: { id: string }) {
  const ground = id === 'coffee' || id === 'suitcase'
  const box = ground ? '-46 -88 92 92' : { scarf: '-60 24 120 86', glasses: '-66 -30 132 74', headphones: '-84 -72 168 104', crown: '-40 -96 80 54' }[id] ?? '-60 -60 120 120'
  return <svg viewBox={box} className="h-12 w-14 shrink-0" aria-hidden="true">{ITEM_ART[id]}</svg>
}

function Head({ happy, items, id }: { happy: boolean; items: string[]; id: string }) {
  const has = (x: string) => items.includes(x)
  const face = 'M0,-52 C42,-54 68,-28 69,6 C70,38 38,54 0,54 C-38,54 -70,38 -69,6 C-68,-28 -42,-54 0,-52Z'
  return (
    <g>
      {has('scarf') && ITEM_ART.scarf}
      {[-1, 1].map((s) => (
        <g key={s} transform={`scale(${s} 1)`}>
          <path d="M20,-46 C30,-62 44,-78 53,-79 C63,-78 68,-46 66,-14Z" fill={ORANGE} {...solid} />
          <path d="M37,-47 C43,-57 49,-64 52,-64 C57,-60 59,-44 58,-32Z" fill={PINK} />
        </g>
      ))}
      <clipPath id={`${id}-face`}><path d={face} /></clipPath>
      <path d={face} fill={FUR} />
      <g clipPath={`url(#${id}-face)`}>
        <path d="M-8,-60 C-12,-30 -20,-14 -44,-8 C-56,-4 -60,14 -80,14 L-80,-60Z" fill={ORANGE} />
        <path d="M8,-60 C12,-30 20,-14 44,-8 C56,-4 60,14 80,14 L80,-60Z" fill={ORANGE} />
        <path d="M-22,-54 q-1,10 -5,16 M22,-54 q1,10 5,16 M-70,-4 q9,0 14,3 M70,-4 q-9,0 -14,3" {...line} stroke={STRIPE} strokeWidth="6" />
      </g>
      <path d={face} {...line} />
      {happy ? (
        <path d="M-37,9 Q-27,-3 -17,9 M17,9 Q27,-3 37,9" {...line} strokeWidth="4" />
      ) : (
        <g className="cat-eyes">
          {[-27, 27].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="6" rx="7.5" ry="9.5" fill={INK} />
              <circle cx={x + 2.6} cy="2.4" r="2.8" fill="#fff" />
            </g>
          ))}
        </g>
      )}
      <ellipse cx="-43" cy="24" rx="9.5" ry="5.5" fill={PINK} opacity=".5" />
      <ellipse cx="43" cy="24" rx="9.5" ry="5.5" fill={PINK} opacity=".5" />
      <path d="M-5.5,16 Q0,13 5.5,16 Q4,22 0,23 Q-4,22 -5.5,16Z" fill={PINK} stroke={INK} strokeWidth="2" />
      <path d="M0,23 Q-1,32 -11,31 M0,23 Q1,32 11,31" {...line} strokeWidth="2.8" />
      <path d="M-56,17 L-84,12 M-56,25 L-83,29 M56,17 L84,12 M56,25 L83,29" {...line} strokeWidth="1.8" />
      {['headphones', 'glasses', 'crown'].map((x) => has(x) && <g key={x}>{ITEM_ART[x]}</g>)}
    </g>
  )
}

/** 項圈：300 分後戴上，900 分換成金牌 */
function Collar({ stage }: { stage: number }) {
  if (stage < 3) return null
  return (
    <g>
      <path d="M-40,44 Q0,70 40,44 L42,53 Q0,80 -42,53Z" fill="#7f9f8d" {...solid} />
      <circle cx="0" cy="71" r={stage >= 9 ? 13 : 8} fill="#e6c26b" {...solid} />
      {stage >= 9 && <path d="M0,64 l2.2,4.6 5,.6 -3.7,3.4 1,5 -4.5,-2.5 -4.5,2.5 1,-5 -3.7,-3.4 5,-.6Z" fill="#fffaf0" />}
    </g>
  )
}

interface Props { stage: number; pose: CatPose; items: string[]; happy: boolean }

export default function CatArt({ stage, pose, items, happy }: Props) {
  const id = useId()
  const t = stage / 9
  const size = 0.8 + t * 0.2
  const w = 54 + t * 24
  const h = 66 + t * 50
  /** 右前腳離地:舉手或搭在毛線球上 */
  const pawUp = pose === 'wave' || pose === 'yarn'
  const wornScarf = items.includes('scarf')
  const asleep = pose === 'loaf'
  const body = `M-38,${-h} C${-w},${-h * 0.72} ${-w * 1.28},-6 ${-w * 0.72},0 L${w * 0.72},0 C${w * 1.28},-6 ${w},${-h * 0.72} 38,${-h}Z`
  const loaf = 'M-78,0 C-98,-10 -94,-56 -48,-72 C-8,-86 56,-86 86,-58 C108,-36 104,-6 84,0Z'
  const tail = `M${w * 0.7},-13 C${w + 40},-6 ${w + 48},-42 ${w + 24},-56`

  return (
    <svg viewBox="-180 -254 360 266" className="h-full w-full" aria-hidden="true">
      <ellipse cx="0" cy="0" rx="165" ry="9" fill="#c9d1bd" />
      <Plant stage={stage} />
      <g transform={`scale(${size})`}>
        {asleep ? (
          <g transform={`translate(${10 + t * 16} -3)`}>
            <clipPath id={`${id}-loaf`}><path d={loaf} /></clipPath>
            <path d={loaf} fill={FUR} />
            <g clipPath={`url(#${id}-loaf)`}>
              <path d="M-30,-90 L120,-90 L120,10 L62,10 C78,-24 52,-46 20,-44 C-4,-42 -20,-60 -30,-90Z" fill={ORANGE} />
              <path d="M20,-84 q2,12 -2,20 M46,-82 q4,14 0,24 M72,-72 q6,14 2,26 M94,-50 q0,14 -6,22" {...line} stroke={STRIPE} strokeWidth="7" />
            </g>
            <path d={loaf} {...line} />
            <path d="M92,-14 C74,8 30,2 4,-8" fill="none" stroke={INK} strokeWidth="27" strokeLinecap="round" />
            <path d="M92,-14 C74,8 30,2 4,-8" fill="none" stroke={ORANGE} strokeWidth="20" strokeLinecap="round" />
            <path d="M70,-14 l5,15 M46,-14 l1,17 M24,-14 l-4,14" {...line} stroke={STRIPE} strokeWidth="6" />
            <g transform="translate(-34 -52) rotate(-5)">
              <Head happy items={items} id={id} />
            </g>
            <g {...line} strokeWidth="3" stroke="#8b9a86">
              <path d="M50,-112 h13 l-13,14 h13" />
              <path d="M76,-138 h17 l-17,18 h17" />
            </g>
          </g>
        ) : pose === 'stretch' ? (
          <g transform="translate(24 0)">
            <g className="cat-tail" style={{ transformOrigin: '98px -112px' }}>
              <path d="M98,-112 C128,-122 136,-154 116,-178" fill="none" stroke={INK} strokeWidth="25" strokeLinecap="round" />
              <path d="M98,-112 C128,-122 136,-154 116,-178" fill="none" stroke={ORANGE} strokeWidth="18" strokeLinecap="round" />
              <path d="M118,-146 l16,-3 M112,-166 l14,-8" {...line} stroke={STRIPE} strokeWidth="6" />
            </g>
            {/* 後腳兩隻:裡側的先畫,被身體蓋住一部分 */}
            <path d="M70,-50 L66,-10" fill="none" stroke={INK} strokeWidth="31" strokeLinecap="round" />
            <path d="M70,-50 L66,-10" fill="none" stroke={FUR} strokeWidth="24" strokeLinecap="round" />
            {/* 前腳兩隻往前伸 */}
            {[[-92, -22], [-104, -9]].map(([x, y]) => (
              <g key={y}>
                <path d={`M-10,${y - 6} L${x},${y}`} fill="none" stroke={INK} strokeWidth="25" strokeLinecap="round" />
                <path d={`M-10,${y - 6} L${x},${y}`} fill="none" stroke={FUR} strokeWidth="18" strokeLinecap="round" />
              </g>
            ))}
            <clipPath id={`${id}-stretch`}><path d={STRETCH} /></clipPath>
            <path d={STRETCH} fill={FUR} />
            <g clipPath={`url(#${id}-stretch)`}>
              <path d="M-30,-70 C10,-140 70,-150 140,-140 L140,-40 C104,-62 84,-84 56,-78 C24,-72 4,-52 -30,-44Z" fill={ORANGE} />
              <path d="M34,-116 q6,12 5,24 M58,-130 q6,14 5,28 M84,-132 q4,14 0,30 M126,-92 q-14,2 -20,10" {...line} stroke={STRIPE} strokeWidth="6" />
            </g>
            <path d={STRETCH} {...line} />
            <path d="M-108,-12 v6 M-100,-12 v6 M96,-8 v6 M104,-8 v6" {...line} strokeWidth="2" />
            <g transform="translate(-34 -84) rotate(-6)">
              {!wornScarf && <Collar stage={stage} />}
              <Head happy items={items} id={id} />
            </g>
          </g>
        ) : (
          <g>
            <g className="cat-tail" style={{ transformOrigin: `${w * 0.7}px -13px` }}>
              <path d={tail} fill="none" stroke={INK} strokeWidth="27" strokeLinecap="round" />
              <path d={tail} fill="none" stroke={ORANGE} strokeWidth="20" strokeLinecap="round" />
              <path d={`M${w + 17},-24 l12,9 M${w + 25},-40 l15,-2`} {...line} stroke={STRIPE} strokeWidth="6" />
            </g>
            <clipPath id={`${id}-body`}><path d={body} /></clipPath>
            <path d={body} fill={FUR} />
            <g clipPath={`url(#${id}-body)`}>
              <path d={`M${-w * 1.3},${-h - 6} L-30,${-h - 6} C-30,${-h * 0.62} ${-w * 0.42},${-h * 0.45} ${-w * 0.6},${-h * 0.14} L${-w * 1.3},${-h * 0.08}Z`} fill={ORANGE} />
              <path d={`M${w * 1.3},${-h - 6} L30,${-h - 6} C32,${-h * 0.7} ${w * 0.46},${-h * 0.55} ${w * 0.64},${-h * 0.26} L${w * 1.3},${-h * 0.18}Z`} fill={ORANGE} />
              <path d={`M${-w * 1.05},${-h * 0.42} q12,-1 19,5 M${-w * 0.95},${-h * 0.62} q12,0 18,6 M${w * 0.95},${-h * 0.58} q-11,0 -17,6`} {...line} stroke={STRIPE} strokeWidth="6" />
            </g>
            <path d={body} {...line} />
            <ellipse cx={-w * 0.68} cy="-5" rx="17" ry="9" fill={FUR} {...solid} />
            <ellipse cx={w * 0.68} cy="-5" rx="17" ry="9" fill={FUR} {...solid} />
            <path d={`M0,-8 L0,${-h * 0.32} M-30,-10 Q-33,${-h * 0.28} -27,${-h * 0.42}${pawUp ? '' : ` M30,-10 Q33,${-h * 0.28} 27,${-h * 0.42}`}`} {...line} strokeWidth="2.8" />
            <ellipse cx="-16" cy="-6" rx="17" ry="10" fill={FUR} {...solid} />
            {/* 右前腳抬起來時,地上不能再畫一隻 */}
            {!pawUp && <ellipse cx="16" cy="-6" rx="17" ry="10" fill={FUR} {...solid} />}
            <path d={`M-20,-4 v5 M-12,-4 v5${pawUp ? '' : ' M12,-4 v5 M20,-4 v5'}`} {...line} strokeWidth="2" />
            <g transform={`translate(0 ${-h - 34}) rotate(${pose === 'wave' ? -5 : pose === 'yarn' ? 6 : 0})`}>
              {!wornScarf && <Collar stage={stage} />}
              <Head happy={happy} items={items} id={id} />
            </g>
            {pose === 'yarn' && (
              <g>
                <path d="M84,-6 q26,8 44,-1 q14,-7 26,2" {...line} stroke="#5f8f86" strokeWidth="3" />
                <circle cx="62" cy="-25" r="26" fill="#a9cbc2" {...solid} />
                <path d="M40,-36 Q62,-20 86,-32 M38,-22 Q60,-4 84,-14 M50,-48 Q46,-24 58,-1 M68,-50 Q82,-28 74,-3" {...line} stroke="#5f8f86" strokeWidth="2.6" />
                <path d={`M30,${-h * 0.6} Q48,${-h * 0.62} 56,-51`} fill="none" stroke={INK} strokeWidth="30" strokeLinecap="round" />
                <path d={`M30,${-h * 0.6} Q48,${-h * 0.62} 56,-51`} fill="none" stroke={FUR} strokeWidth="23" strokeLinecap="round" />
                <path d="M52,-47 v6 M60,-47 v6" {...line} strokeWidth="2" />
              </g>
            )}
            {pose === 'wave' && (
              <g>
                <path d={`M36,${-h * 0.62} Q70,${-h * 0.66} 84,${-h - 16}`} fill="none" stroke={INK} strokeWidth="33" strokeLinecap="round" />
                <path d={`M36,${-h * 0.62} Q70,${-h * 0.66} 84,${-h - 16}`} fill="none" stroke={FUR} strokeWidth="26" strokeLinecap="round" />
                <g fill={PINK} transform={`translate(85 ${-h - 18})`}>
                  <ellipse cx="0" cy="3" rx="6" ry="4.6" />
                  <circle cx="-7" cy="-4" r="2.5" /><circle cx="0" cy="-7" r="2.5" /><circle cx="7" cy="-4" r="2.5" />
                </g>
              </g>
            )}
          </g>
        )}
      </g>
      {items.includes('coffee') && <g transform="translate(-100 6)">{ITEM_ART.coffee}</g>}
      {items.includes('suitcase') && <g transform="translate(142 5)">{ITEM_ART.suitcase}</g>}
    </svg>
  )
}
