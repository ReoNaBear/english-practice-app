# 共用規格(所有工作者必讀,不得自行改動)
- 型別:`src/types.ts`。資料 JSON 必須完全符合。
- 配色只能用 Tailwind 語意色:bg / surface / surface2 / line / fg / strong / muted / accent / accent-soft / good / good-soft / warn / warn-soft / info。
  **禁止** 使用 red-*、純白 `#fff`、純黑 `#000`、`bg-white`、`text-black`、任何高飽和色。答錯一律用 warn(琥珀),絕不用紅色。
- 圓角 `rounded-xl`,卡片 `bg-surface border border-line`,留白寬鬆,字級不小於 `text-base`(內文)。英文單字/程式相關用 `font-mono`。
- 動畫柔和 (≤300ms),不閃爍,不使用高對比脈衝。
- 版面:手機優先(單欄),`md:` 以上為桌面雙欄/置中 max-w-3xl。按鈕觸控區至少 44px 高。
- 繁體中文介面(台灣用語)。
- 完成後必須執行 `npm run build` 與(若有)`npm test` 並通過。

# 第二波(介面)補充
- 資料:`import { allVocab, allReading, allPart5 } from '../lib/data'`。進度:`const { progress, update } = useProgress()`(`../store/ProgressContext`),更新一律 `update(p => 新的 p)`,使用 `src/lib/gamify.ts`、`srs.ts`、`curriculum.ts` 既有函式,不要重寫規則。
- 只能修改你被指派的頁面檔(與其專屬元件檔 `src/components/<頁面名>*.tsx`);路由與外殼已完成,不要動 App.tsx。
- 頁面預設匯出,無 props(SaveCenter 除外)。底部手機導覽列高約 56px,頁面已有 pb-24。
- 答對/答錯回饋:答錯用 warn-soft 底、warn 字,語句用 gamify 的 `wrongMessage()`;答對用 good-soft。不得出現紅色或刺眼動畫。

# 第三波(Phase 2 擴充,見 devtoeic.md)補充
- 型別已擴充(皆向後相容的選填欄位):Vocab.etymology/toeic_secondary_meaning/paraphrases、ReadingQuestion.question_type/paraphrase_mapping、UserProgress.typeStats/wrongItems/settings.speech。
- 路由已預留:`/shadow`(src/pages/ShadowPage.tsx,匯出預設元件 ShadowingPage)、`/drill`(src/pages/DrillPage.tsx)。
- 檔案歸屬以任務敘述為準,只改自己被指派的檔案。
