# DevTOEIC 交接紀錄(給新聊天讀取)

> 最後更新:2026-12-07(第二次交接,已含「今日任務、段考、QR 存檔」等改動,見第 13 節)。新聊天開始時請先讀本檔,再讀 `tasks.md`(第一階段 PRD)、`devtoeic.md`(第二階段規格)、`docs/CONTRACT.md`(UI 與派工規範)。

## 1. 專案一句話
工程師專屬多益/外派英語學習 PWA。**100% 純前端、本地優先、無後端**。目標:多益 300 → 860+,領域涵蓋 TOEIC_Core / Software_Dev / Hardware_Mfg / Cyber_CS / BioTech / Healthcare。

- 專案目錄:`C:\Users\user\Desktop\Game\學英文app`
- GitHub:https://github.com/ReoNaBear/english-practice-app (公開倉庫,分支 `main`)
- 預定網址:https://reonabear.github.io/english-practice-app/ (電腦用 Pages,手機「加入主畫面」當 App)

## 2. 使用者偏好與已定決策
- **護眼優先**:使用者 VS Code 用 Tiny Light、終端機用 Solarized Light、字型 JetBrainsMono Nerd Font。UI 採 Solarized 風米黃底、低對比灰藍字;**禁用紅色、純白、純黑、閃爍動畫**;答錯用琥珀色(warn)。有夜間深色,可手動切換/跟隨系統。
- 技術棧:Vite + React 19 + TypeScript + Tailwind v4 + vite-plugin-pwa + Dexie(IndexedDB)+ lz-string + react-router-dom(**HashRouter**,利於 Pages 子路徑)。
- 裝置:電腦與手機一樣重要。
- 題庫由低耗模型(Haiku)分批產出,我(主模型)寫規格、驗證器、整合與驗收。
- 溝通語言:繁體中文(台灣用語)。**完全不接受支語**(例:「高亮」要寫「標示」),語氣要像朋友家人、不要 AI 腔或喊口號。
- 繁中 commit 作者身分:**`ReoNaBear <89585478+ReoNaBear@users.noreply.github.com>`**,只設在本專案 git config,**不動全域設定**(這台電腦全域是 Adams,不要用)。使用者的真實 email 不得出現在任何外部服務或公開內容。
- commit 結尾需加:`Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`。

## 3. 目前狀態(截至本檔)
- 第一階段(tasks.md Task 1–5)與第二階段(devtoeic.md Task 6–9)**全部實作完成**。
- 驗證:`node scripts/validate-data.mjs` OK(vocab=215、reading=10、part5=50);`npx vitest run` 12 檔 151 項全過;`npm run build` 通過。
- 已 commit 並 push:`fb5263b feat: DevTOEIC local-first English learning PWA`(`main`)。
- **GitHub Pages 尚未成功部署**:Actions 的 build job 成功,deploy 步驟 404,原因是 Pages 未啟用。使用者需到 Settings → Pages → Source 選 **GitHub Actions**,再 Re-run failed jobs。重跑後是否成功**尚未確認**。
- 本地開發伺服器 `localhost:5199` 可能仍在背景執行。

## 4. 目錄與檔案地圖
```
.github/workflows/deploy.yml   push main → 驗證資料 → vitest → build → 部署 Pages
docs/CONTRACT.md               共用規格(配色語意色、版面、第二/三波補充)
docs/HANDOFF.md                本檔
scripts/validate-data.mjs      題庫 schema 驗證(含選填欄位檢查)
scripts/generate-content.md    給 AI 擴充題庫的 Prompt 模板(vocab/reading/part5)
src/types.ts                   所有型別(Vocab、Reading、Part5Question、SrsState、UserProgress…)
src/index.css                  Solarized 色票 CSS 變數 + Tailwind @theme 語意色
src/App.tsx                    外殼:桌面側邊欄(sticky 固定)/手機底部導覽、路由、主題切換
src/store/ProgressContext.tsx  進度狀態 + IndexedDB 持久化(3 秒保護逾時)
src/store/useTheme.ts          套用 data-theme
src/lib/storage.ts             Dexie、defaultProgress、mergeProgress(舊存檔相容)
src/lib/srs.ts                 簡化 SM-2(review、isWeak、lastSeen)
src/lib/curriculum.ts          phase 與領域配比、pickVocab、buildSession(穿插錯題、Boss)
src/lib/gamify.ts              XP/等級/預估分數/連勝/護盾/徽章/里程碑/鼓勵語
src/lib/weakness.ts            Top 3 弱點、buildDrill(特訓出題)
src/lib/saveCodec.ts           匯出/匯入 JSON、分享碼、parseSave 驗證
src/lib/useSpeech.ts           speechSynthesis 封裝(口音/語速)
src/lib/data.ts                import.meta.glob 載入 src/data 全部 JSON
src/pages/                     Dashboard / Vocab / Reading / Part5 / Drill / Shadow / SaveCenter
src/components/                各頁元件(Dash*、Vocab*、Reading*、Part5*、PaceTimer、SpeechButton)
src/data/                      vocab_01~09、reading_ch1~4、part5_01~02(.json)
public/                        favicon.svg、pwa-192.png、pwa-512.png
```
路由:`/`(總覽)、`/vocab`、`/reading`、`/part5`、`/shadow`(下班跟讀)、`/drill?kind=...&key=...`(弱點特訓)、`/save`。

## 5. 功能清單
- **單字翻卡**:空白鍵翻牌、1/2/3 評分(秒懂/想一下/忘記)、手機左右滑、領域鎖定、「今天好累」5 題模式、Boss 題(3 倍 XP)、每 10 新字穿插 3 錯題、百字里程碑回顧。卡片含:音標、字根、多益一字多義、同義替換、多益/職場/美英道地口語三分頁、朗讀鈕。
- **閱讀闖關**:Chapter 1–4 地圖(前章完成一半才解鎖下一章)、計時、S/V/O 長難句標示、題型提示、原文↔選項同義替換對照、**模擬考場模式**(隱藏標示+禁止選字)。
- **Part 5 文法**:10 題速刷、鍵盤 1–4/A–D、工程師 Debug 視角解析、45 秒節奏提示。
- **儀表板**:預估分數曲線、領域雷達圖、GitHub 風熱力圖、徽章牆、護盾商店、**Top 3 弱點診斷+一鍵特訓**。
- **語音**:美式/英式、1x/0.75x、下班跟讀連播。預設靜音,點擊才發聲。
- **存檔中心**:JSON 匯出/匯入、壓縮存檔碼、版本檢查、「目前 vs 匯入」確認視窗。

## 6. 資料現況
| 類型 | 數量 | 備註 |
|---|---|---|
| 單字 | 215 | id vocab_0001~0215,全部含 etymology、paraphrases;25 個有 toeic_secondary_meaning;phase 1/2/3 = 67/78/70 |
| 閱讀 | 10 關 | ch1×3、ch2×3、ch3×2、ch4×2;33 題皆有 question_type,13 題有 paraphrase_mapping |
| Part 5 | 50 題 | p5_001~050 |

領域分布(單字,可多選):TOEIC_Core 56、Software_Dev 59、Hardware_Mfg 48、Cyber_CS 40、Healthcare 39、BioTech 38。
擴充題庫:用 `scripts/generate-content.md` 的模板派低耗模型,**必須先讀既有 word 避免重複**,完成後跑 `node scripts/validate-data.mjs`。

## 7. 重要設計決策(改動前請先想一下)
- **領域鎖定**只限制「新字」與「Boss 題」。到期複習與錯題加強**刻意不受限制**,否則鎖定期間其他領域單字會沒人複習而遺忘。(曾有 Boss 漏鎖的 bug,已修並有回歸測試。)
- 答錯**不扣連勝**,給少量 XP,用琥珀色與鼓勵語,不用紅色。
- 預估分數**不再由等級換算**,改看實力並受段考上限限制,見第 13 節。等級只代表 XP 進度。
- 進度存在各裝置瀏覽器 IndexedDB。**電腦與手機不自動同步**,只能匯出/匯入或貼存檔碼。
- `UserProgress` 新增欄位要向後相容:改 `storage.ts` 的 `mergeProgress` 與 `saveCodec.ts` 的 `FIELD_CHECKS` 及 settings 重組,並補測試。
- `SrsState.lastSeen` 為選填;舊存檔沒有時,跟讀頁用 due/interval 反推。

## 8. 開發/測試/建置
```
npm run dev                         # 開發
node scripts/validate-data.mjs      # 驗證題庫
npx vitest run                      # 166 項測試
npm run build                       # tsc + vite build
```
- 元件流程測試檔名 `*.dom.test.tsx`,**檔首必須加 `// @vitest-environment jsdom`**(vitest 5 不支援 `environmentMatchGlobs`)。`src/test-setup.ts` 提供 fake-indexeddb、jest-dom、matchMedia。
- 換行字元警告(LF→CRLF)無害。
- 多個並行工作者同時跑 vitest/build 曾出現短暫失敗或 vite 鎖檔,重跑即可;整合驗證時單獨連跑多次確認。

## 9. 派工經驗(給低耗模型 Haiku)
- 每個工作者**檔案範圍互不重疊**;prompt 要自包含(專案路徑、先讀哪些檔、輸出檔名、驗證指令、只回報一行)。
- 兩個模型改同一檔會衝突:有依賴時序列派工(例:先做弱點分析,再做節奏提示)。
- 派工清單要涵蓋「呼叫端」檔案,否則會漏接(曾漏掉 Part5Page 的 recordAnswer 傳參,後由我補上)。
- 要求工作者發現 app 真 bug 時**只回報、不自行改程式**,由主模型判斷。
- 資料類任務要求逐字比對(如 grammar_highlights 的 sentence 必須逐字出現在文章)並由驗證器把關。

## 10. 環境注意事項(Windows)
- Shell 為 PowerShell / Git Bash 混用。`rm -f "$D/$r.png"` 這種含變數的刪除會被安全檢查擋下;不需刪檔時直接覆蓋輸出。
- 截圖用 Edge 無頭:`msedge.exe --headless=new --window-size=W,H --virtual-time-budget=12000 --user-data-dir=<獨立資料夾> --screenshot=<ASCII 路徑>.png <url>`。
  - **每次用獨立的 user-data-dir**,共用設定檔會鎖住 IndexedDB 導致停在「載入中」。
  - 截圖是背景寫出,需等檔案出現再複製。視窗最小寬約 500px,無法截 390 手機寬。
  - 路徑含中文時,用 Git Bash 的 `cp` 複製,PowerShell 腳本內會亂碼。
  - Edge 的遠端除錯埠在這台機器開不起來。
- 圖示 PNG 用 Edge 截 SVG 產生,需確認尺寸正好 192×192 / 512×512。

## 11. 待辦與已知限制
**未完成**
1. **確認 Pages 部署成功**(使用者啟用 Pages 後重跑 job,貼結果)。
2. **持久儲存與備份提醒**(已提議、使用者尚未答覆):呼叫 `navigator.storage.persist()`;超過 7 天沒匯出在總覽顯示柔和提醒、存檔頁顯示「上次備份時間」。Android 上清除網站資料會連桌面 App 一起清掉,備份是唯一保險。
3. **語音未實測**:測試環境沒有語音引擎。朗讀、口音切換、連播需用真瀏覽器聽;英式口音依賴系統語音包。
4. **新單字口語道地度只抽查 12 個**:美英例句有些幾乎相同(如 algorithm),少數同義替換不像多益用字(如 inhaler 的 "breathing device")。
5. 手機窄版只用 500px 寬驗證過總覽頁;其他頁面手機版型建議在真機再看。
6. 桌面側邊欄「固定不隨捲動消失」是 CSS 改動(`md:sticky md:top-0 md:h-screen`),未能在無頭截圖驗證捲動,需使用者實機確認。
7. lint 有 3 個無害警告(`react-refresh/only-export-components`、兩處元件內使用 `Date`)。

**可能的下一步**:擴充題庫(Part 5 到數百題、閱讀更多關)、補更多領域深度內容、Phase 3 專業情境、閱讀題的 sentence_insertion 題型(目前資料裡尚無此題型)。

## 12. Git 與發布備忘
- 遠端:`origin` = https://github.com/ReoNaBear/english-practice-app.git ,分支 `main`。
- 推送前先確認 git 作者為 ReoNaBear noreply(見第 2 節)。
- Actions 公開倉庫免費不限量;Pages 需 Source = GitHub Actions。
- 本檔(`docs/HANDOFF.md`)建立時**尚未 commit/push**,需要時再請使用者決定。

## 13. 第二次交接:本輪新增與改動(commit `0be8fd6`,已 push 到 main)
使用者回報:語音不好聽、新字都排在最前面、分數漲太快、存檔碼太長、文字太 AI、想要每日任務。對應處理如下。

**語音**(`src/lib/useSpeech.ts`):`pickVoice` 同口音有多個語音時依名稱打分,優先 Natural/Neural/Online,再來 Google/Premium/Samantha 等,老舊機械音(David、Zira、eSpeak)墊底。仍**未實機聽過**;Edge 通常有最自然的語音。

**單字新舊穿插**(`src/lib/curriculum.ts`):新增 `interleave`,`buildSession` 把到期複習字與新字按比例均勻穿插,不再複習字全擠最前面。

**預估分數改看實力 + 段考**(`src/lib/score.ts`、`exam.ts`、`pages/ExamPage.tsx`)
- 實力分 = 300 + 560 × (單字穩定度 0.4 + 文法正確率 0.3 + 閱讀正確率 0.3)。穩定字 = `reps>=3` 且非 `isWeak`;文法題數 <50、閱讀關數 <5 會打折。
- 段考前上限 `DEFAULT_CAP`=450;段考(文法 20 + 單字選中文 20,作答中不顯示對錯)答對率 ≥60% 才算過,過了上限 = 段考換算分 + 60。未過只記錄、上限不變。未過隔 2 天、過了隔 7 天可再考。換算:`300 + 560 × max(0,(acc-0.25)/0.75)`。
- `estScore` 由 `ProgressContext.replace` 每次存檔前重算;`mergeProgress` 載入舊存檔時也重算。`estScoreFromLevel` 已刪除。
- `UserProgress.exam?`(`ExamRecord`)為選填新欄位,已加入 `FIELD_CHECKS`。
- 通過率 60%、上限 450、+60 空間都是**估的數字**,使用者尚未確認。段考**不含閱讀**(需附整篇文章)。
- 總覽的分數卡(`DashCharts.tsx` 的 `DashScoreCurve`,名稱沿用)改成三條能力進度條 + 上限 + 段考入口。路由 `/exam`。

**今日任務**(`pages/DailyPage.tsx`、`lib/daily.ts`)
- 路由 `/daily`,側邊欄「今日任務」與總覽大按鈕。流程:單字 24 張 → 閱讀 1 關(挑已開放且未完成的最前面一關,全完成則輪流複習)→ 文法 10 題 → 完成畫面(含「睡前跟讀」連結,口說不在流程內)。
- VocabPage / ReadingPage / Part5Page 各接受選填 `daily` prop(自動開始、結束顯示「繼續:下一項」)。ReadingSession 加 `exitLabel`,Part5Summary 加 `next`。
- 步驟進度存在 `localStorage['devtoeic_daily']`(依日期,隔天歸零),**不在 UserProgress 內**,所以不跨裝置。

**存檔碼縮短 + QR**(`lib/saveCodec.ts`、`components/SaveQr.tsx`、`pages/SaveCenter.tsx`)
- 新格式:`~` + 壓縮過的一般欄位 + `~` + 單字進度二進位(varint,時間只記到小時,**不存 `lastSeen`**,跟讀頁本來就會反推)。單字錯題次數也在二進位區。舊格式(純壓縮 JSON)仍可匯入。
- QR 內容是網址 `…/#/save?c=碼`,手機內建相機掃了會開 App 並詢問是否覆蓋。存檔頁有「顯示 QR / 掃描 QR」(依賴 `qrcode`、`jsqr`)。
- 單張上限 2400 字;超過會自動分 2 張以上(`&i=&n=&s=`),掃描端暫存在 `localStorage['devtoeic_qr_parts']`,收齊才還原,順序不拘。實測:150 個單字 1 張;215 個單字全學過的最壞情況 2 張(無法再壓進 1 張)。
- 鏡頭掃描需要 https(Pages 可以),**未實機測試**。

**文字**:修掉支語「高亮」→「標示」;改寫 `gamify.ts` 的鼓勵語與各頁 AI 腔句子。題庫裡的「程序、文件、數據」判斷為台灣也通用,沒動(使用者若不想要再全換)。

## 14. 下一步建議
1. 使用者啟用 Pages(Settings → Pages → Source = GitHub Actions)並 Re-run failed jobs,再確認部署成功;手機實測 QR 掃描與鏡頭。
2. 實機聽語音;若仍不滿意再評估雲端 TTS(會破壞純前端)。
3. 與使用者確認段考參數(60%、450、+60)與是否把閱讀加進段考。
4. 原第 11 節未完成事項(持久儲存與備份提醒等)仍有效。
5. 題庫擴充後,單字進度 QR 會更常分成多張,屆時可考慮位元打包進一步壓縮。
