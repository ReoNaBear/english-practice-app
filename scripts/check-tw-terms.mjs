/**
 * 檢查並可選自動修正台灣繁體中文用語（過濾中國用語／支語）
 * 用法:
 *   node scripts/check-tw-terms.mjs        # 僅檢查並回報
 *   node scripts/check-tw-terms.mjs --fix  # 自動替換 public/data/vocab 內的用語
 */
import fs from 'node:fs'
import path from 'node:path'

const REPLACEMENTS = [
  ['軟件', '軟體'],
  ['硬件', '硬體'],
  ['網絡', '網路'],
  ['服務器', '伺服器'],
  ['鼠標', '滑鼠'],
  ['內存', '記憶體'],
  ['程序員', '程式設計師'],
  ['文件夾', '資料夾'],
  ['視頻', '影片'],
  ['音頻', '音訊'],
  ['數據庫', '資料庫'],
  ['數據', '資料'],
  ['信息', '資訊'],
  ['登錄', '登入'],
  ['緩存', '快取'],
  ['鏈接', '連結'],
  ['反饋', '回饋'],
  ['默認', '預設'],
  ['優化', '最佳化'],
  ['界面', '介面'],
  ['接口', '介面'],
  ['打印機', '印表機'],
  ['打印', '列印'],
  ['激光', '雷射'],
  ['屏幕', '螢幕'],
  ['郵箱', '信箱'],
  ['簡歷', '履歷'],
  ['合同', '合約'],
  ['工資', '薪資'],
  ['出租車', '計程車'],
  ['公共汽車', '公車'],
  ['公交車', '公車'],
  ['地鐵', '捷運'],
  ['酒店', '飯店'],
  ['筆記本電腦', '筆記型電腦'],
  ['台式機', '桌上型電腦'],
  ['移動端', '手機端'],
  ['在線', '線上'],
  ['兼容', '相容'],
  ['調試', '除錯'],
  ['高亮', '標示'],
  ['刷新', '重新整理'],
  ['博客', '部落格'],
  ['土豆', '馬鈴薯'],
  ['西紅柿', '番茄'],
  ['菠蘿', '鳳梨'],
  ['酸奶', '優格'],
  ['冰激凌', '冰淇淋'],
  ['保質期', '保存期限'],
  ['質量', '品質'],
]

// 含有上面字眼、但在台灣是正確說法的詞（數據機＝modem）
const ALLOWED = ['數據機']

const fix = process.argv.includes('--fix')

function scanDir(dir, allowFix) {
  let hits = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      hits += scanDir(full, allowFix)
      continue
    }
    if (!/\.(ts|tsx|json)$/.test(entry.name)) continue
    let text = fs.readFileSync(full, 'utf8')
    // 先把允許的詞換成佔位符號，檢查或修正完再換回來
    ALLOWED.forEach((w, i) => { text = text.split(w).join(`\u0000${i}\u0000`) })
    let changed = false
    for (const [bad, good] of REPLACEMENTS) {
      if (text.includes(bad)) {
        hits++
        if (allowFix) {
          text = text.split(bad).join(good)
          changed = true
        } else {
          console.log(`[支語] ${full}: "${bad}" -> 建議改為 "${good}"`)
        }
      }
    }
    ALLOWED.forEach((w, i) => { text = text.split(`\u0000${i}\u0000`).join(w) })
    if (changed) fs.writeFileSync(full, text, 'utf8')
  }
  return hits
}

const srcHits = scanDir(path.resolve('src'), fix)
const vocabHits = scanDir(path.resolve('public/data/vocab'), fix)
console.log(`檢查完成：src/ ${fix ? '已修正' : '發現'} ${srcHits} 處，public/data/vocab/ ${fix ? '已修正' : '發現'} ${vocabHits} 處`)
if (!fix && (srcHits > 0 || vocabHits > 0)) process.exit(1)
