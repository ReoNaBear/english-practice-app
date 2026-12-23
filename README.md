# DevTOEIC — 零基礎到多益 990 分的純前端開源 PWA

100% 免費、開源（MIT License）、純前端本地運行（Local-First / Zero-Backend）的多益全科學習應用。從完全不會英文的音標發音、12 單元基礎文法開始，一路涵蓋 **11,768 單字**、**Part 1–4 真人級四國口音聽力**、**Part 5–7 閱讀文法** 與 **200 題全真模擬考（10–990 量表）**。

## 核心特色
- **零基礎起飛**：
  - **音標與發音入門（`/phonics`）**：母音、易混淆子音（`th/s`、`r/l`、`v/b`）、字首字尾拼讀與聽音辨字測驗。
  - **12 單元基礎文法系統課（`/grammar`）**：五大句型、詞性字尾秒殺、時態、被動、分詞、關代、假設語氣、倒裝句，每單元附即時檢核。
- **11,768 字庫 + 主動回想測驗（`/vocab`）**：
  - 採 `Stage 0`（零基礎 1,000 字）到 `Stage 4`（900+ 衝刺 12,000 字）分片動態載入，不拖慢首頁開啟。
  - 支援**翻卡自評**、**智慧混合（新字先看、複習直接考）**、**例句挖空**、**聽音選義**、**拼字聽寫**，搭配簡化 SM-2 間隔複習與錯題穿插。
- **多益聽力 Part 1–4（`/listening`）**：
  - 內建 210 組（Part 1=30、Part 2=100、Part 3=40 組、Part 4=40 組）涵蓋美/英/澳/加四國口音與 `+18%` 商業實戰口語語速 MP3。
  - Part 3/4 支援考場預讀視圖（同時顯示整組題目）、`0.75x–1.15x` 倍速調整、考場限播 1 次模式與逐字稿翻譯。
- **錯題本（`/mistakes`）與查單字（`/words`）**：所有題型的錯題都能重做；可搜尋全部單字，加入複習或標記已會。
- **同義詞替換**：80 題換句話說練習，對應多益最常見的出題手法。
- **口說與寫作（`/output`）**：28 題朗讀、看圖說話、回信與短文，可錄音，附範例與檢查清單（沒有自動評分）。
- **聽力環境**：可加背景聲音、調整語速，或讓每題語速都不同。
- **離線使用**：在存檔頁把聽力音檔與單字下載到裝置，沒網路也能練。
- **我的英文實驗（`/progress`）**：自動記錄每日答對率、單字記得率、學習時間與預估分數，提供 12 週趨勢、正式多益成績對照、實驗筆記與 CSV 匯出，並依記得率調整每日新字量。
- **閱讀與文法 Part 5–7（`/part5`、`/part6`、`/reading`）**：
  - Part 5（414 題）、Part 6（20 篇 / 80 題，含句子插入題）、Part 7（45 篇，含單篇／雙篇／三篇交叉比對、S/V/O 長難句拆解與同義替換對照）。
- **全真模擬考與 990 診斷報告（`/exam`）**：
  - 支援 200 題全真模考（可回頭改答案、標記題目、中途離開再接著考，聽力 45 分鐘 + 閱讀 75 分鐘，時間歸零自動換區／交卷）、100 題半回速測與 40 題快速段考，提供 Listening (5–495) + Reading (5–495) 診斷報告。
- **隱私與跨裝置存檔（`/save`）**：
  - 學習紀錄存於本地瀏覽器 `IndexedDB`，每天自動留一份快照；電腦版 Chrome／Edge 可設定自動寫入備份檔。也可透過 JSON 備份檔、壓縮存檔碼或 QR Code 在電腦與手機間轉移。

## 本地開發與常用腳本
```bash
npm install
npm run dev                     # 啟動開發伺服器
node scripts/validate-data.mjs  # 驗證全部 JSON 題庫結構
node scripts/check-tw-terms.mjs # 檢查台灣繁體中文用語（過濾中國用語）
npx vitest run                  # 執行全部單元與 DOM 測試
npm run build                   # 建置生產環境 PWA
```

### 擴充題庫與產音（全免費離線工具）
- `python scripts/build-listening.py`、`python scripts/build-reading.py`：把 `scripts/listening-src/`、`scripts/reading-src/` 的人工原稿轉成 Part 2/3/4 與 Part 7 題庫。
- `python scripts/build-part1.py`、`build-part5.py`、`build-part6.py`：產生 Part 1（含情境圖）、Part 5、Part 6 題庫。 Part 5 新題請加在 `scripts/part5-src/extra/`，編號才不會動到舊題。
- `python scripts/gen-audio-cues.py`：產生音檔後執行，算出逐句精聽要用的每句時間。
- `python scripts/build-paraphrase.py`：把 `scripts/paraphrase-src.txt` 轉成同義詞替換題庫。新題加在最後面。
- `python scripts/gen-ambience.py`：產生聽力練習的背景聲音（咖啡廳、車站、街道）。
- `python scripts/build-anchor.py`：產生量尺模考 A、B 卷（`scripts/anchor-src/`）。有人考過後就不要再改題目，也不要搬進一般題庫。
- `npm run e2e`：先 `npm run build`，再用真的 Chrome 走一遍主要流程；推上 GitHub 時也會自動跑。
- `python scripts/gen-audio.py --rate +18%`：使用 `edge-tts` + `imageio-ffmpeg` 生成四國口音 32kbps MP3。
- `node scripts/pack-vocab-stages.mjs`：合併 `scripts/vocab-curated/` 的人工例句，並將擴充單字切分為 500 字一片放進 `public/data/vocab/`。沒有人工例句的字只顯示單字、音標與意思。

## 授權
[MIT License](LICENSE) — 題庫與程式碼皆為原創或基於 MIT 開源詞典轉換，歡迎自由使用、修改與貢獻。
