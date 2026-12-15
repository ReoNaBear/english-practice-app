import type { CatStageId } from '../lib/companion'

interface Props {
  stage: CatStageId
  equipped: string[]
  purring?: boolean
}

/** 依進化階段與裝備配件繪製專屬貓咪 SVG（由剛出生小奶貓一路長成大貓咪） */
export default function CatSprite({ stage, equipped, purring = false }: Props) {
  const has = (id: string) => equipped.includes(id)
  const isNewborn = stage === 'newborn'
  const isKing = stage === 'king'
  const fur = isKing ? '#D99B26' : '#E08D4F'
  const furLight = isKing ? '#FBE3A2' : '#F6D1AC'
  const earInner = '#E89B93'
  const outline = '#586E75'

  return (
    <svg
      viewBox="0 0 220 180"
      className={`h-40 w-48 shrink-0 transition-transform duration-300 ${purring ? 'scale-105' : ''}`}
      aria-label="養成貓咪夥伴"
    >
      {/* 900+ 金色貓王光暈 */}
      {isKing && <circle cx="110" cy="95" r="72" fill="#FBE3A2" opacity="0.45" />}

      {/* 軟墊／地板 */}
      <ellipse cx="110" cy="156" rx="74" ry="14" fill="#EEE8D5" stroke="#93A1A1" strokeWidth="2" />

      {isNewborn ? (
        /* 階段 1：剛出生的小奶貓（趴在軟墊上的小小一團、閉眼/半瞇、小小耳朵） */
        <g>
          {/* 小尾巴 */}
          <path d="M148 142 Q168 136 164 122" stroke={fur} strokeWidth="9" strokeLinecap="round" fill="none" />
          {/* 趴著的圓滾滾身體 */}
          <ellipse cx="114" cy="136" rx="38" ry="22" fill={fur} stroke={outline} strokeWidth="2.5" />
          <ellipse cx="114" cy="142" rx="22" ry="12" fill={furLight} />
          {/* 圓圓小頭 */}
          <circle cx="96" cy="116" r="24" fill={fur} stroke={outline} strokeWidth="2.5" />
          {/* 小耳朵 */}
          <polygon points="76,102 72,82 90,94" fill={fur} stroke={outline} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="78,99 76,87 87,95" fill={earInner} />
          <polygon points="102,94 118,82 116,102" fill={fur} stroke={outline} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="105,94 115,87 113,99" fill={earInner} />
          {/* 剛出生的瞇瞇眼 & 小粉鼻 */}
          <path d="M84 116 Q89 112 94 116" stroke={outline} strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M100 116 Q105 112 110 116" stroke={outline} strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <polygon points="94,121 98,121 96,124" fill={earInner} />
          <path d="M92 126 Q96 129 100 126" stroke={outline} strokeWidth="1.8" strokeLinecap="round" fill="none" />
          {/* 配件位置微調 */}
          {has('scarf') && <path d="M77 132 Q96 140 115 132 L111 142 Q96 148 81 142 Z" fill="#268BD2" />}
          {has('glasses') && (
            <g stroke="#073642" strokeWidth="2" fill="none">
              <circle cx="88" cy="116" r="7" />
              <circle cx="105" cy="116" r="7" />
              <line x1="95" y1="116" x2="98" y2="116" />
            </g>
          )}
          {has('headphones') && (
            <g>
              <path d="M72 114 C72 86 120 86 120 114" stroke="#586E75" strokeWidth="4" fill="none" />
              <rect x="67" y="108" width="9" height="16" rx="4" fill="#268BD2" />
              <rect x="116" y="108" width="9" height="16" rx="4" fill="#268BD2" />
            </g>
          )}
          {has('crown') && (
            <polygon points="84,92 88,78 96,87 104,78 108,92" fill="#B58900" stroke={outline} strokeWidth="1.8" />
          )}
        </g>
      ) : (
        /* 階段 2～6：站坐長大中的貓咪（隨 stage 體型變大、細節變帥氣） */
        <g transform={stage === 'kitten' ? 'translate(0, 14) scale(0.88)' : 'translate(0, 0) scale(1)'} style={{ transformOrigin: '110px 156px' }}>
          {/* 尾巴 */}
          <path d="M142 142 Q178 130 172 95" stroke={fur} strokeWidth="11" strokeLinecap="round" fill="none" />
          {/* 身體 */}
          <ellipse cx="110" cy="126" rx="34" ry="30" fill={fur} stroke={outline} strokeWidth="2.5" />
          <ellipse cx="110" cy="130" rx="20" ry="22" fill={furLight} />
          {/* 前腳 */}
          <rect x="90" y="138" width="14" height="18" rx="7" fill={fur} stroke={outline} strokeWidth="2" />
          <rect x="116" y="138" width="14" height="18" rx="7" fill={fur} stroke={outline} strokeWidth="2" />
          {/* 頭 */}
          <circle cx="110" cy="78" r="32" fill={fur} stroke={outline} strokeWidth="2.5" />
          {/* 雙耳 */}
          <polygon points="82,58 76,28 100,48" fill={fur} stroke={outline} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="84,54 80,35 96,49" fill={earInner} />
          <polygon points="120,48 144,28 138,58" fill={fur} stroke={outline} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="124,49 140,35 136,54" fill={earInner} />
          {/* 額頭虎斑 */}
          <path d="M104 52 V60 M110 50 V61 M116 52 V60" stroke={outline} strokeWidth="2.2" strokeLinecap="round" />
          {/* 眼睛（開眼亮晶晶；撫摸時變開心彎眼） */}
          {purring ? (
            <>
              <path d="M90 77 Q96 71 102 77" stroke={outline} strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d="M118 77 Q124 71 130 77" stroke={outline} strokeWidth="3" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              <circle cx="96" cy="77" r="4.5" fill="#073642" />
              <circle cx="94.5" cy="75.5" r="1.5" fill="#FDF6E3" />
              <circle cx="124" cy="77" r="4.5" fill="#073642" />
              <circle cx="122.5" cy="75.5" r="1.5" fill="#FDF6E3" />
            </>
          )}
          {/* 鼻嘴與鬍鬚 */}
          <polygon points="107,84 113,84 110,88" fill={earInner} />
          <path d="M102 91 Q110 95 110 88 Q110 95 118 91" stroke={outline} strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M74 80 L88 82 M74 87 L88 86 M132 82 L146 80 M132 86 L146 87" stroke={outline} strokeWidth="1.6" strokeLinecap="round" />

          {/* 職場大貓 / 跨國貓內建領帶 */}
          {(stage === 'adult' || stage === 'pro') && (
            <polygon points="107,108 113,108 115,126 110,132 105,126" fill="#2AA198" />
          )}

          {/* 裝備配件 */}
          {has('scarf') && (
            <g>
              <path d="M84 103 Q110 115 136 103 L132 115 Q110 125 88 115 Z" fill="#268BD2" />
              <rect x="116" y="112" width="10" height="18" rx="3" fill="#268BD2" />
            </g>
          )}
          {has('glasses') && (
            <g stroke="#073642" strokeWidth="2.2" fill="none">
              <circle cx="96" cy="77" r="9.5" />
              <circle cx="124" cy="77" r="9.5" />
              <line x1="105.5" y1="77" x2="114.5" y2="77" />
            </g>
          )}
          {(has('headphones') || stage === 'junior') && (
            <g>
              <path d="M76 76 C76 38 144 38 144 76" stroke="#586E75" strokeWidth="4.5" fill="none" />
              <rect x="70" y="68" width="10" height="20" rx="4" fill="#268BD2" />
              <rect x="140" y="68" width="10" height="20" rx="4" fill="#268BD2" />
            </g>
          )}
          {(has('crown') || isKing) && (
            <polygon points="94,46 99,28 110,39 121,28 126,46" fill="#B58900" stroke={outline} strokeWidth="2" />
          )}
        </g>
      )}

      {/* 桌上小物配件（所有階段皆可擺設） */}
      {has('coffee') && (
        <g transform="translate(158, 126)">
          <rect x="0" y="6" width="22" height="22" rx="4" fill="#EEE8D5" stroke="#8B6F4E" strokeWidth="2" />
          <path d="M22 10 C29 10 29 22 22 22" stroke="#8B6F4E" strokeWidth="2.5" fill="none" />
          <path d="M7 2 Q10 -4 7 -7 M14 2 Q17 -4 14 -7" stroke="#93A1A1" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </g>
      )}
      {has('suitcase') && (
        <g transform="translate(26, 114)">
          <rect x="0" y="10" width="28" height="34" rx="4" fill="#268BD2" stroke="#073642" strokeWidth="2" />
          <path d="M8 10 V3 H20 V10" stroke="#586E75" strokeWidth="2.5" fill="none" />
          <line x1="6" y1="22" x2="22" y2="22" stroke="#FDF6E3" strokeWidth="2" />
        </g>
      )}
    </svg>
  )
}
