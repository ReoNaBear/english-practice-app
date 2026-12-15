# DevTOEIC v1「零基礎 → 多益 900+」任務清單

> 目標：讓完全不會英文（零基礎）的使用者，只靠這個純前端 PWA（免費、託管於 GitHub Pages）就能系統化打底並衝刺到 **多益 900+（Listening + Reading 滿分 990 量表）**。
>
> 原則：
> - 100% 純前端 + 靜態資源（GitHub Pages 免費運行，無後端資料庫、無付費 API）。
> - 所有題目與模擬考皆為**依照 ETS 官方最新制題型、字數、時間與陷阱結構原創編寫**（不使用有版權的官方/出版社考古題）。
> - 跨終端機續作：每完成一項就把 `[ ]` 改成 `[x]`，並在最後記錄進度與驗證結果。

---

## Milestone 0：本地開發與產音環境準備
- [x] **0.1** 確認 Python 3 與 pip 可用（Python 3.13.7 + pip 25.2）
- [x] **0.2** 安裝 `edge-tts`（免費微軟 Neural TTS，支援美/英/澳/加四國口音，已安裝 7.4.2）
- [x] **0.3** 確認或安裝 `ffmpeg`（已安裝 `imageio-ffmpeg 0.8.2`，可透過 `imageio_ffmpeg.get_ffmpeg_exe()` 呼叫）
- [x] **0.4** 用 `edge-tts` 生成 1–2 段試聽音檔，確認語速/停頓/口音自然度（已生成美+英雙人對話試聽檔 `sample_part3.mp3`，32kbps mono 僅 43 KB）

---

## Milestone 1：架構升級與計分/載入重構（零基礎起飛地基）
- [x] **1.1 解除 860 分天花板**：重寫 `src/lib/score.ts`，改為 `Listening (5–495) + Reading (5–495) = 10–990` 雙科估分模型，最高可達 990。
- [x] **1.2 題庫分片動態載入（Lazy Load）**：在 `src/lib/data.ts` 新增 `loadVocabManifest()` / `loadVocabStage()` / `getLoadedVocab()`，支撐 **12,000+ 單字** 動態分片載入而不拖慢首頁。
- [x] **1.3 PWA 音檔快取設定**：更新 `vite.config.ts` 的 `VitePWA` 設定（`globIgnores: ['**/audio/**', '**/data/**']` + `runtimeCaching` `CacheFirst`/`StaleWhileRevalidate`），避免一次預載幾十 MB。
- [x] **1.4 零基礎起步分級與存檔相容**：在 `src/types.ts`、`src/lib/storage.ts`、`src/lib/saveCodec.ts`、`src/lib/curriculum.ts` 新增 `stage (0–4)` 零基礎分級與 `listeningStats`/`part6Done`/`grammarLessonsDone` 欄位，舊存檔 100% 向後相容。

---

## Milestone 2：零基礎教學與主動回想系統
- [x] **2.1 發音與字母/音標入門頁**：建立 `src/data/phonics.ts` 與 `src/pages/PhonicsPage.tsx`（`/phonics`），含母音/易混淆子音辨析、字首字尾拼讀與聽音辨字小測驗。
- [x] **2.2 基礎文法系統課（Pre-Part 5）**：建立 `src/data/grammar_lessons.ts` 與 `src/pages/GrammarLessonsPage.tsx`（`/grammar`），含 12 個結構化文法單元、多益陷阱解析與即時檢核小測驗（寫入 `grammarLessonsDone`）。
- [x] **2.3 單字主動回想測驗模式**：建立 `src/components/VocabRecallQuiz.tsx` 並整合至 `VocabPage.tsx`，新增「例句挖空」、「聽音選義」、「拼字聽寫」三種主動回想模式。

---

## Milestone 3：真多益聽力系統（Part 1–4）與免費產音管線
- [x] **3.1 聽力資料 Schema 與驗證**：在 `src/types.ts`、`src/lib/data.ts` 與 `scripts/validate-data.mjs` 新增 Part 1–4 `ListeningSet` 結構與驗證。
- [x] **3.2 批次產音腳本**：建立 `scripts/gen-audio.py`，支援 `en-US` / `en-GB` / `en-AU` / `en-CA` 四國口音輪替、**商業實戰口語語速（預設 `+18%`，可調 15%~25%）**、多角色對話拼接、停頓控制、32kbps mono MP3 輸出至 `public/audio/`。
- [x] **3.3 聽力練習頁面**：實作 `src/pages/ListeningPage.tsx`（`/listening`），支援「考場模式（只播一次、隱藏逐字稿與 Part 1/2 選項）」與「精聽檢討模式（`0.75x/0.85x/1.0x/1.15x`、重播、逐字稿與換句話說標示）」。
- [x] **3.4 Part 1 職場/商業場景圖庫**：建立 `public/images/part1/` 無版權向量場景圖（`office_meeting.svg`、`warehouse_boxes.svg`）與示範題庫 `src/data/listening_01.json`（8 組涵蓋 Part 1–4 與圖表題）。

---

## Milestone 4：Part 6 補齊與 12,000+ 字彙／全題庫擴充
- [x] **4.1 新增 Part 6 短文填空**：實作 `Part6Page.tsx`（`/part6`）、`src/data/part6_01.json`（4 篇 16 題含句子插入題）與驗證規則。
- [x] **4.2 單字庫擴充至 12,000+ 字**（已透過 `scripts/import-vocab-stages.py` + `scripts/pack-vocab-stages.mjs` 匯入 12,000 個高頻核心字至 `public/data/vocab/`，加上既有 215 字共 **12,215 字**）：
  - Stage 0（0–1,000 字）：極基礎生活與國中必備高頻字（從零起步）
  - Stage 1（1,001–3,000 字）：NGSL 核心通用字 + 基礎多益高頻
  - Stage 2（3,001–6,000 字）：BSL 商務核心字 + 多益 600–750 核心
  - Stage 3（6,001–9,000 字）：多益 750–860 進階商務與同義替換詞群
  - Stage 4（9,001–12,000+ 字）：900+ 衝刺字彙 + 職場/科技/生醫選修字
- [x] **4.3 聽力題庫擴充**：Part 1 (30 題)、Part 2 (100 題)、Part 3 (40 組 / 116 題)、Part 4 (40 組 / 116 題)，共 **210 組 / 362 題** + `+18%` MP3 音檔。
- [x] **4.4 閱讀與文法題庫擴充**：**Part 5 = 400 題、Part 6 = 20 篇（80 題）、Part 7 = 45 篇**，全數通過 `validate-data.mjs` 與 `check-tw-terms.mjs`。
- [x] **4.5 台灣繁體中文用語淨化**：建立 `scripts/check-tw-terms.mjs` 自動檢查並修正 `src/`（24 處）與 `public/data/vocab/`（17 處）之中國用語。

---

## Milestone 5：全真 200 題模擬考與弱點閉環
- [x] **5.1 全真模擬考引擎（`ExamPage.tsx` + `src/lib/exam.ts`）**：
  - 支援全真模考（目標 200 題：聽力 Part 1–4 + 閱讀 Part 5–7 計時）、半回速測（目標 100 題）、以及 40 題快速段考，依題庫自動配比組卷並寫入 `progress.exam`。
- [x] **5.2 考後 990 分診斷報告**：拆解 Listening / Reading 分項預估分數（5–495 + 5–495 = 990）、各 Part（Part 1–7）正確率、錯題詳解與弱點練習直達連結。
