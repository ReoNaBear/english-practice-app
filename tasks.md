# Project PRD: DevTOEIC Local-First（工程師專屬多益與外派英語遊戲化學習 PWA）

## 1. 專案願景與核心定位
打造一款專為軟體工程師設計、適合「上班空檔純視覺偷練」與「下班碎片時間複習」的 **100% 純前端本地運行（Zero-Backend / Local-First）PWA 學習應用**。
目標是協助使用者從 **多益 300 分** 穩健推進至 **860+ 金色證書**，並隨程度提升逐步導入 **軟體開發、硬體製造廠、資安資工、生物科技、醫療保健** 六大領域實戰英文與 **美英在地口語/俚語**，為未來海外外派做準備。

---

## 2. 系統架構與技術棧（純前端零資料庫版）
- **架構原則**：100% Static Web App（無後端伺服器、無雲端資料庫、無註冊登入、0ms 翻牌延遲、離線可用）。
- **前端框架**：React / Next.js（Static Export）或 Vite + Vue 3 / TypeScript + Tailwind CSS（支援 PWA，手機可直接「加入主畫面」模擬原生 App）。
- **題庫資料層（靜態 JSON）**：
  - 所有單字、雙語例句、美英道地用法、閱讀關卡與文法題皆預先透過 AI 腳本產出為靜態 JSON 檔（`src/data/*.json`），打包進前端資源中。
- **個人進度儲存層（Local-First + 匯出匯入同步）**：
  - 使用瀏覽器 `IndexedDB`（推薦搭配 `Dexie.js` 或 `idb-keyval`）或 `LocalStorage` 儲存所有個人學習紀錄。
  - **跨裝置同步機制（電腦 ↔ 手機）**：
    1. **檔案匯出 / 匯入**：一鍵下載 `devtoeic_save_YYYYMMDD.json` 備份檔，或上傳 JSON 檔還原進度。
    2. **剪貼簿存檔碼（Quick Sync String）**：支援將進度 JSON 壓縮編碼為字串（如 `lz-string`），一鍵複製貼上（方便透過 LINE / 訊息在電腦與手機間秒傳進度）。
    3. **防呆機制**：匯入前自動驗證 Schema 版本，並顯示「目前進度 vs. 匯入進度」的等級、XP 與已學單字數對比確認視窗。

---

## 3. 內容設計與六大領域「分階段動態配比」

### 3.1 六大領域標籤（Domains）
1. `TOEIC_Core`：多益高頻商務與日常生存英語（會議、採購、人事、旅遊、租屋）。
2. `Software_Dev`：軟體開發與系統架構（API、前後端、資料庫、系統整合、Agile 溝通）。
3. `Hardware_Mfg`：硬體製造廠實戰（ERP/MES、良率 yield、規格 spec、採購、品管 QA、產線異常）。
4. `Cyber_CS`：資訊安全與資工維運（漏洞 vulnerability、修補 patch、驗證、加密、合規、系統中斷）。
5. `BioTech`：生物科技與實驗室基礎（臨床試驗、基因、檢體、法規認證、生技研發）。
6. `Healthcare`：醫療保健與海外就醫溝通（看診症狀描述、保險理賠、急診、藥局處方、健康檢查）。

### 3.2 分階段動態權重引擎（Phase-Based Curriculum Mix）
系統依據使用者的「當前等級 / 預估多益分數」自動調整出題比例（亦提供手動領域鎖定開關）：
- **Phase 1：基礎打底期（Lv.1 - Lv.10｜對應 300 → 550 分）**
  - 配比：`85%` `TOEIC_Core` ＋ `15%` 基礎職場通用字（`Software_Dev` / `Hardware_Mfg` 基礎名詞）。
- **Phase 2：職場實戰期（Lv.11 - Lv.25｜對應 550 → 750 分）**
  - 配比：`55%` `TOEIC_Core` ＋ `45%` 工程與製造專業英語（`Software_Dev`、`Hardware_Mfg`、`Cyber_CS`）。
- **Phase 3：外派全能期（Lv.26+｜對應 750 → 860+ 金色證書 & 海外派駐）**
  - 配比：`30%` `TOEIC_Core` 高難度衝刺 ＋ `70%` 深度專業與海外生活英語（全面解鎖 `BioTech`、`Healthcare` 與高階技術談判）。

---

## 4. 核心功能模組規格

### 模組 A：多維度單字與道地口語卡（Vocab & Local Slang Engine）
- **純視覺快速翻卡**：上班空檔免戴耳機也能刷；支援鍵盤快捷鍵（空白鍵翻牌、`1/2/3/4` 標記熟悉度）以利電腦端極速操作，手機端支援左右滑動手勢。
- **單卡必備五維資訊**：
  1. 單字、音標、詞性、精準中文釋義、領域標籤。
  2. **多益標準商用例句**（中英對照＋考點提示）。
  3. **日常／職場實戰例句**（貼近真實工程師、工廠或海外生活情境）。
  4. **美式道地口語（US Local） vs. 英式道地口語（UK Local）**：展示母語人士實際怎麼講（例如將 `deprecate` 說成 `sunset`），附道地度解析。
  5. **關聯俚語 / 慣用語（Slang & Idioms）**：補充老外日常常用俚語（如 `slammed`、`ballpark figure`、`bite the bullet`）。

### 模組 B：智能間隔重複與「突襲挑戰」複習系統（SRS + Boss Challenge）
- **簡化版 SM-2 記憶演算法**：依據「秒懂 / 想一下 / 忘記了」動態計算下次出現時間，確保快忘記前精準復現。
- **穿插複習機制**：每 10 張新單字中，強制穿插 3 張「歷史高錯誤率單字」。
- **偶發高難度挑戰題（Wildcard / Boss Question）**：每完成 15 題或每日首輪練習中，隨機掉落 1～2 題高難度挑戰題（如 850+ 級別多義字、長難句文法或真實資安/醫療公告摘錄），答對給予 3 倍 XP 獎勵，答錯不扣連勝並提供白話拆解。

### 模組 C：由淺入深閱讀闖關遊戲（Progressive Reading Quest）
採用「世界地圖 / 副本關卡制」，難度隨章節遞增：
- **Chapter 1（新手村｜短訊息與聊天紀錄）**：Slack 工程師對話、同事請假訊息、簡單系統維護通知（30～50 字）。
- **Chapter 2（職場日常｜商業書信與公告）**：硬體廠出貨延遲信、軟體 Release Notes、資安密碼更新通知（80～120 字）。
- **Chapter 3（進階實戰｜多益 Part 7 單篇閱讀）**：客戶客訴信、生技產品說明書、海外醫療保險指南（150～220 字）。
- **Chapter 4（外派魔王關｜雙篇／三篇交叉比對）**：客戶 Bug 回報信 ＋ 內部 Root Cause Analysis 報告 ＋ 賠償協議（300+ 字，訓練掃讀與交叉比對速度）。
- **輔助工具**：每篇文章內建「長難句主幹高亮模式（一鍵標出主詞 S / 動詞 V / 受詞 O）」，協助工程師用邏輯拆解長句。

### 模組 D：多益 Part 5 語法 Debug 挑戰
- 專為上班 5 分鐘空檔設計的「10 題一回合」速刷模式。
- 解析風格採用「工程師 Debug 視角」：直接點出空格缺什麼詞性/時態（例如：「前面有冠詞 `the`，後面有介系詞 `of`，空格必須填入名詞型態」）。

### 模組 E：多巴胺獎勵、即時回饋與心理支撐系統
1. **即時微回饋（Micro-Feedback）**：
   - 答對連擊（Combo）觸發視覺粒子特效與進度條充能；答錯不顯示刺眼紅叉，改以柔和琥珀色提示並顯示「這題是 750 分級別的高頻陷阱，現在踩雷賺到了！」。
2. **成長可視化與成就徽章**：
   - 儀表板顯示「預估多益分數曲線（300 → 860+）」、「六大領域能力雷達圖」與「GitHub 風格學習熱力圖（Contribution Graph）」。
   - 解鎖稱號徽章（如：`Bug-Free 連續 7 天`、`中科溝通大師`、`金色證書候選人`）。
3. **低谷期心理支撐（Mental Support & Burnout Protection）**：
   - **連勝凍結護盾（Streak Freeze）**：每累積一定 XP 可兌換「週末放空護盾」，加班或週末休息不中斷連勝紀錄，消除罪惡感。
   - **每日低門檻模式（5-Minute Survival Mode）**：系統偵測到當天尚未練習或使用者點擊「今天好累」，自動切換為「極簡 5 題暖身模式」，完成即算達標並給予鼓勵語錄。
   - **階段性里程碑復盤**：每累積 100 個單字，系統自動跳出回顧卡片，展示「你 30 天前還不會的 5 個字，現在已經能看懂完整技術文件了」。

---

## 5. 標準靜態 JSON 資料結構（Schema 規範）

### 5.1 單字庫結構（`src/data/vocab_*.json`）
```json
{
  "id": "vocab_0001",
  "word": "mitigate",
  "phonetic": "/ˈmɪt.ɪ.ɡeɪt/",
  "part_of_speech": "verb",
  "meaning_zh": "緩解、減輕（風險、損害或漏洞影響）",
  "domains": ["TOEIC_Core", "Cyber_CS", "Healthcare"],
  "phase": 2,
  "difficulty": 3,
  "contexts": {
    "toeic_business": {
      "en": "The company implemented new policies to mitigate financial risks.",
      "zh": "公司實施了新政策以減輕財務風險。"
    },
    "workplace_pro": {
      "en": "Applying this hotfix will mitigate the zero-day vulnerability until the full patch is ready.",
      "zh": "在完整修補程式準備好之前，套用此熱修復可緩解該零日漏洞的風險。"
    },
    "local_usage": {
      "us_local": "We need to put a Band-Aid on this issue right now to stop the bleeding.",
      "uk_local": "Let's do some damage control before this spirals out of control.",
      "slang_note_zh": "美式職場口語常用 put a Band-Aid on（貼OK繃）或 stop the bleeding（止血）來形容緊急緩解系統或專案危機。"
    }
  }
}
```

### 5.2 閱讀關卡結構（`src/data/reading_*.json`）
```json
{
  "id": "read_ch1_01",
  "chapter": 1,
  "title": "Urgent: Staging Server Maintenance",
  "domains": ["Software_Dev", "TOEIC_Core"],
  "difficulty": 1,
  "estimated_seconds": 60,
  "passages": [
    {
      "type": "notice",
      "content_en": "Hi team, we will deploy a critical database patch tonight at 11:00 PM. The staging environment will be offline for roughly 30 minutes. Please commit your changes beforehand.",
      "content_zh": "團隊大家好，我們今晚 11 點將部署一項關鍵資料庫修補程式。測試環境將會離線約 30 分鐘。請提前提交（commit）你們的變更。",
      "grammar_highlights": [
        {
          "sentence": "we will deploy a critical database patch tonight at 11:00 PM.",
          "structure": "[S: we] [V: will deploy] [O: a critical database patch] [Time: tonight at 11:00 PM]"
        }
      ]
    }
  ],
  "questions": [
    {
      "q_id": "q1",
      "question_en": "What are team members asked to do before 11:00 PM?",
      "options": [
        "Shut down their computers",
        "Submit their code updates",
        "Test the database patch",
        "Contact the client"
      ],
      "answer_index": 1,
      "explanation_zh": "文中最後一句提到 Please commit your changes beforehand（請提前提交變更），對應選項 (B) Submit their code updates。"
    }
  ]
}
```

---

## 6. 開發執行任務清單（Task Breakdown for AI IDE）

請依照以下順序逐步實作，確保每個階段皆可獨立運行與驗證：

- **Task 1：專案初始化與純本地儲存引擎（Local-First Core）**
  - 初始化 Vite + React/Vue + TypeScript + Tailwind CSS + PWA 設定。
  - 實作本地儲存層（`IndexedDB` / `LocalStorage`），建立 `UserProgress` 狀態模型（XP、等級、預估分數、連勝天數、護盾數量、單字 SRS 狀態 map、關卡完成度）。
  - 實作 **「存檔管理中心」**：支援 JSON 檔案匯出/匯入，以及壓縮字串一鍵複製/貼上同步功能（含版本檢查與防呆覆蓋確認）。

- **Task 2：內建初始種子題庫（Seed Data）與 AI 擴充腳本**
  - 建立 `src/data/` 目錄，先生成首批高品質種子資料（包含 100 個涵蓋六大領域的分階段單字、10 關漸進式閱讀關卡、50 題 Part 5 語法題），確保 App 啟動即可遊玩。
  - 在 `scripts/` 目錄撰寫一支 Node.js / Python 批次產題輔助腳本與 Prompt 模板，方便未來隨時擴充上千筆單字與閱讀關卡。

- **Task 3：單字翻卡與 SRS 間隔重複核心介面（模組 A & B）**
  - 開發單字學習卡片 UI（支援分頁切換：多益例句 / 職場專業 / 美英道地口語與俚語）。
  - 實作鍵盤快捷鍵操作（適合電腦上班空檔快速操作）與觸控手勢。
  - 實作 SM-2 複習排程邏輯、每 10 題穿插 3 題錯題機制，以及隨機掉落的「高難度 Boss 挑戰題」。

- **Task 4：漸進式閱讀闖關與 Part 5 語法 Debug（模組 C & D）**
  - 開發閱讀關卡地圖介面（Chapter 1 ～ Chapter 4），實作閱讀作答、計時器與「長難句 S/V/O 結構高亮」功能。
  - 開發 Part 5 10 題速刷模式與工程師視角文法解析卡片。

- **Task 5：遊戲化回饋、儀表板與心理支撐系統（模組 E）**
  - 實作答題連擊（Combo）動畫、XP 升級特效、預估分數成長曲線與 GitHub 風格學習熱力圖。
  - 加入「今日好累（5 分鐘極簡達標模式）」、連勝凍結護盾兌換商店與百字里程碑回顧彈窗。