# DevTOEIC Phase 2 Addon Spec — 高分強化、語音跟讀與弱點檢討補充包

> **開發指南**：本文件為 `DevTOEIC Local-First` 第一階段 MVP 完成後的**第二階段功能擴充規範**。所有功能皆維持「100% 純前端本地運行、無後端資料庫、無付費 API 依賴」原則。請 AI 協助掃描現有專案結構後，依序實作以下模組與 Schema 擴充。

---

## 1. JSON 題庫資料結構擴充 (Schema Extensions)

請在現有的單字與閱讀題庫 JSON Schema 中，向後相容地新增以下選填欄位（確保舊資料若無這些欄位也不會報錯）：

### 1.1 單字庫新增欄位 (`src/data/vocab_*.json`)
```json
{
  "id": "vocab_0001",
  "word": "renovate",
  "etymology": "re (重新) + nov (新) + ate (動詞字尾) → 重新變新即為「翻修、裝修」",
  "toeic_secondary_meaning": "（商業延伸）整頓、革新制度",
  "paraphrases": ["remodel", "refurbish", "modernize", "upgrade"]
}
```
* **`etymology` (字根字首拆解)**：幫助記憶長單字，翻牌後顯示於音標下方。
* **`toeic_secondary_meaning` (多益一字多義陷阱)**：針對如 `minutes`（會議記錄）、`address`（處理/演講）、`account`（客戶/說明）等常考第二義進行特別標示提示。
* **`paraphrases` (多益高頻換句話說)**：多益聽力與閱讀答題核心，訓練看到 A 字能秒聯想到 B 字。

### 1.2 閱讀題庫新增欄位 (`src/data/reading_*.json`)
```json
{
  "q_id": "q1",
  "question_type": "detail_scan", 
  "paraphrase_mapping": {
    "passage_phrase": "deploy a critical database patch",
    "option_phrase": "apply an essential system update"
  }
}
```
* **`question_type` (題型分類標籤)**：
  * `detail_scan`（單篇細節掃描題）：UI 提示「建議先看題目關鍵字，再回文章定位」。
  * `sentence_insertion`（插入句子題）與 `cross_passage`（雙篇/三篇交叉題）：UI 提示「建議先完整讀完文章結構再作答」。
* **`paraphrase_mapping` (原文與選項同義替換解析)**：在答題後的檢討畫面中，強制列出「文章原文講法 ↔ 正確選項換句話說」對照框。

---

## 2. 新增核心功能模組 (New Feature Modules)

### 模組 F：零成本原生語音與下班跟讀模式 (Web Speech TTS Engine)
* **技術實作**：不依賴外部音檔或付費 TTS API，直接封裝瀏覽器原生 `window.speechSynthesis` API 建立 `useSpeech` Hook。
* **UI 與互動設計**：
  1. **單字卡發音鈕**：在單字與所有例句旁加入小喇叭圖示，點擊可朗讀（預設靜音，完全不影響上班低調使用）。
  2. **美式 / 英式口音切換**：支援一鍵切換 `en-US`（美式）與 `en-GB`（英式）語音包，讓使用者體驗道地發音差異。
  3. **語速控制**：提供 `1.0x（正常）` 與 `0.75x（慢速聽清連音）` 切換。
  4. **下班跟讀播放清單（Shadowing Playlist）**：在首頁新增「下班跟讀模式」按鈕，可自動連續輪播「今日已學單字 ＋ 例句」，適合跑步機快走或睡前閉眼盲聽跟讀。

### 模組 G：錯題弱點檢討與錯誤分析儀表板 (Error Analytics)
* **資料追蹤**：在本地 `UserProgress` 紀錄中，除了記錄答錯的 `item_id`，同步累計各 `domain`（六大領域）與 `question_type`（題型）的錯誤次數與總作答次數。
* **UI 呈現**：
  1. **弱點 Top 3 雷達/長條圖**：自動計算並顯示「目前錯誤率最高的前 3 個領域或文法題型」（例如：`Hardware_Mfg 採購場景 42% 錯誤率`、`詞性判斷題 38% 錯誤率`）。
  2. **一鍵弱點特訓（Targeted Review）**：在弱點項目旁提供「立即特訓此弱點（10 題）」按鈕，直接抽取該領域或題型的歷史錯題與未熟練題目進行集中檢討。

### 模組 H：閱讀節奏訓練與考前擬真開關 (Pacing & Exam Mode)
* **「Let it go」單題思考計時器**：
  * 在閱讀與 Part 5 作答時，單題停留超過 **45 秒**，計時器會從中性色轉為柔和琥珀色並顯示輕量提示：*「思考超過 45 秒囉！實戰中建議先憑直覺選一個、標記後往下走，把時間留給後面的題目。」*（訓練果斷度，避免卡死在單一題目）。
* **考前無畫記擬真模式（Exam Simulation Toggle）**：
  * 在閱讀關卡右上角提供「模擬考場模式」開關。開啟後，暫時隱藏「長難句 S/V/O 標示輔助」並停用滑鼠反白選字（`user-select: none`），模擬正式多益考試「不得在題本上做任何記號」的真實體感（答題結束進入檢討畫面後自動恢復所有輔助解析）。

---

## 3. 第二階段開發執行清單 (Task Breakdown)

請在完成第一階段基礎功能後，依序執行以下 Task：

- [ ] **Task 6：封裝 `useSpeech` Hook 並整合發音功能**
  - 實作瀏覽器 `speechSynthesis` 封裝（處理非同步語音包載入、美英口音切換 `en-US` / `en-GB` 與語速控制）。
  - 在單字卡與閱讀例句加入發音按鈕，並實作「今日單字自動連播跟讀器」。
- [ ] **Task 7：擴充 JSON Schema 與詳解檢討 UI**
  - 更新 TypeScript Interface，支援 `etymology`、`toeic_secondary_meaning`、`paraphrases` 與 `paraphrase_mapping`。
  - 更新 AI 批次產題腳本（`scripts/`）的 Prompt 模板，讓後續生成的題庫自動包含字根字首與同義替換對照。
- [ ] **Task 8：實作弱點分析統計與特訓引擎**
  - 擴充本地進度統計邏輯，計算各領域與題型的正確率。
  - 在儀表板新增「Top 3 弱點診斷卡片」與「一鍵針對弱點出題」功能。
- [ ] **Task 9：加入 45 秒節奏提示與考場無畫記開關**
  - 在作答元件加入單題 45 秒柔和節奏提醒。
  - 在閱讀關卡實作「模擬考場無畫記模式」切換開關。