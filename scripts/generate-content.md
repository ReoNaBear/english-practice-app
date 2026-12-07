# 題庫擴充 Prompt 模板

用途：請 AI（Claude、ChatGPT 等）依照本專案的資料結構，產出 `src/data/*.json` 可直接使用的題庫檔。共三種資料：

| 類型 | 輸出檔名範例 | id 格式 | 驗證規則 |
|---|---|---|---|
| 單字 vocab | `src/data/vocab_05.json` | `vocab_0101` | 4 位數字 |
| 閱讀 reading | `src/data/reading_ch1.json` | `read_ch1_01` | `read_ch[1-4]_` + 2 位數字 |
| Part 5 語法 | `src/data/part5_01.json` | `p5_001` | `p5_` + 3 位數字 |

## 通用規則（三種類型都適用）

1. **輸出格式**：只輸出一個 JSON 陣列（最外層是 `[ ... ]`），不要加 Markdown 說明文字。若要用程式碼區塊包住，也只能有一個。
2. **id 不可重複**：驗證腳本會檢查所有 `src/data/*.json` 的 id 是否全域唯一。請先看既有檔案最後一個 id，從下一個號碼開始，並在 prompt 中指定範圍。
3. **單字不可重複**：vocab 的 `word` 不得與任何既有 `vocab_*.json` 重複（開始前請先列出既有單字）。
4. **Domains 只能用六個值**：`TOEIC_Core`、`Software_Dev`、`Hardware_Mfg`、`Cyber_CS`、`BioTech`、`Healthcare`。
5. **繁體中文（台灣用語）**：使用「軟體、網路、伺服器、資料庫、程式碼」等用語，不用「軟件、網絡、服務器、數據庫、代碼」。標點使用全形中文標點，英文與數字前後加半形空格（例如「請在 Sprint 中處理 API 問題」）。
6. **不得編造**：俚語、慣用語、產業術語必須是真實存在的說法。不確定時寧可改用較中性的說法，並在說明欄註明「屬用字習慣，不是俚語」。
7. **完成後執行驗證**：在專案根目錄執行 `node scripts/validate-data.mjs`，看到 `OK` 才算完成。

---

## Prompt A：單字 vocab

> 複製以下內容給 AI，並替換【】中的欄位。

```text
你是一位熟悉台灣職場與美英口語的英文教材編輯。請為「工程師多益與外派英語」App 產出單字資料，輸出必須是合法 JSON 陣列，不要輸出任何其他文字。

【任務參數】
- 領域（domains 必含）：【例：Cyber_CS】，可再加其他領域【例：Software_Dev】
- 數量：【例：15】 個
- id 範圍：從【例：vocab_0101】到【例：vocab_0115】，連號、不可跳號
- phase 分配：phase 1 共【例：3】 個、phase 2 共【例：6】 個、phase 3 共【例：6】 個
- difficulty 對應：phase 1 用 1-2、phase 2 用 3、phase 3 用 4-5
- 禁止重複的單字（既有單字，不可再出現）：【貼上既有所有 vocab 的 word 清單】

【單一物件的 JSON 結構（必須完全符合欄位名稱與型別）】
{
  "id": "vocab_0101",
  "word": "vulnerability",
  "phonetic": "/ˌvʌl.nɚ.əˈbɪl.ə.ti/",
  "part_of_speech": "noun",
  "meaning_zh": "漏洞；弱點",
  "domains": ["Cyber_CS"],
  "phase": 2,
  "difficulty": 3,
  "etymology": "vulnerable（易受傷的）+ -ity（名詞字尾）；字根 vulnus 為「傷口」",
  "paraphrases": ["security flaw", "weak spot"],
  "contexts": {
    "toeic_business": { "en": "英文例句（多益商務情境）", "zh": "繁體中文翻譯" },
    "workplace_pro": { "en": "英文例句（工程師或工廠職場情境）", "zh": "繁體中文翻譯" },
    "local_usage": {
      "us_local": "美國母語人士真的會說的口語句",
      "uk_local": "英國母語人士真的會說的口語句（須與美式有實際差異）",
      "slang_note_zh": "說明道地度、語域（口語或正式）與英美差異"
    }
  }
}

【欄位規則】
- word：單一英文單字或固定片語（小寫，專有名詞除外），不可與既有單字重複。
- phonetic：IPA 音標，以斜線包住，例如 /ˈbækˌʌp/。
- part_of_speech：noun / verb / adjective / adverb 等英文小寫。
- meaning_zh：精準的台灣繁體中文釋義，可用分號列出 1～3 個義項，15 字以內。
- toeic_business：多益 Part 5～7 風格的商務例句，15～25 個英文單字，須能體現單字的主要用法。
- workplace_pro：貼近工程師、資安、硬體製造、生技等真實職場的例句，句子要像真人會寫的 Slack 訊息、工單或會議記錄。
- local_usage：
  - us_local 與 uk_local 必須是該國母語人士「真的會講」的自然句子，英美要有實際差異（用字、句型或慣用語）。
  - 若兩地用法幾乎相同，請在 slang_note_zh 明說「兩地相同」，並改選其他有差異的說法。
  - slang_note_zh 要說明：這句是口語還是正式、道地度如何、英美差在哪裡。若只是用字習慣，須註明「不是俚語」。
- 每個單字至少有 1 個 domain 與 contexts 相符（例如 Cyber_CS 單字的例句應與資安情境相關）。
- `etymology`（選填）：字根字首拆解，格式「字首／字根／字尾 + 意義」。只寫可考的真實拆解；拆不清楚就省略此欄位，不可編造詞源。
- `toeic_secondary_meaning`（選填）：僅在該字於多益情境確有常見第二義時才寫，格式「多益陷阱：……」。例如 `minutes` 除「分鐘」外，會議情境常指「會議記錄」，可寫「多益陷阱：會議情境中常指「會議記錄」（meeting minutes），而非時間單位」。沒有第二義就整個省略，不可為了填欄位而硬寫，也不可寫空字串。
- `paraphrases`（選填）：1～4 個多益常見換句話說的英文字串陣列，例如 `["security flaw", "weak spot"]`。須為真實的同義或近義說法，不得與 word 相同（大小寫不分），不要放中文或空字串。例如 `minutes` 可給 `["meeting notes", "record of discussion"]`。

【品質檢查清單（輸出前逐項確認）】
[ ] 數量正確，id 連號且在指定範圍內
[ ] word 與既有單字無重複（大小寫不分）
[ ] phase 與 difficulty 符合對應表
[ ] domains 只使用六個合法值，且包含指定領域
[ ] 所有欄位都有值，沒有空字串
[ ] IPA 音標格式正確，以斜線包住
[ ] 中文為台灣用語，標點為全形，英數前後有半形空格
[ ] 英文例句文法正確，中文翻譯語意一致
[ ] us_local 與 uk_local 不同，且都是真實會說的說法
[ ] slang_note_zh 沒有編造不存在的俚語
[ ] etymology（若有）為真實可考的拆解；拆不清楚者已省略
[ ] toeic_secondary_meaning（若有）確有第二義、不是空字串；無第二義者已整個省略
[ ] paraphrases（若有）為 1～4 個英文字串，不含 word 本身（大小寫不分）
[ ] 整體為合法 JSON（無尾隨逗號、字串內引號已跳脫）

現在請輸出 JSON 陣列。
```

---

## Prompt B：閱讀 reading

> 閱讀關卡分為 Chapter 1～4，難度與篇幅依章節遞增（見 `tasks.md` 第 3、4 節）。

```text
你是一位多益 Part 6、Part 7 出題與工程師英文教材的編輯。請為「工程師多益與外派英語」App 產出閱讀關卡資料，輸出必須是合法 JSON 陣列，不要輸出任何其他文字。

【任務參數】
- 章節 chapter：【例：2】（可選 1～4）
- 領域 domains：【例：["Hardware_Mfg", "TOEIC_Core"]】
- 數量：【例：5】 篇
- id 範圍：從【例：read_ch2_01】開始，依序 read_ch2_01、read_ch2_02…，兩位數字，不可跳號
- 難度 difficulty：【例：2】（1～5）
- 篇幅參考：Chapter 1 約 30～50 字；Chapter 2 約 80～120 字；Chapter 3 約 150～220 字；Chapter 4 約 300 字以上（多篇交叉比對）
- 情境主題：【例：出貨延遲通知、良率異常說明】

【單一物件的 JSON 結構】
{
  "id": "read_ch2_01",
  "chapter": 2,
  "title": "Shipment Delay Notice for Order #4821",
  "domains": ["Hardware_Mfg", "TOEIC_Core"],
  "difficulty": 2,
  "estimated_seconds": 90,
  "passages": [
    {
      "type": "email",
      "content_en": "完整英文內文。",
      "content_zh": "完整繁體中文翻譯。",
      "grammar_highlights": [
        {
          "sentence": "逐字取自 content_en 的一個完整句子（需含句點前的內容）",
          "structure": "[S: 主詞] [V: 動詞] [O: 受詞] [Time: 時間]"
        }
      ]
    }
  ],
  "questions": [
    {
      "q_id": "q1",
      "question_type": "detail_scan",
      "paraphrase_mapping": {
        "passage_phrase": "逐字取自某篇 content_en 的片段",
        "option_phrase": "正確選項（answer_index 那個）中的換句話說"
      },
      "question_en": "英文題目",
      "options": ["選項A", "選項B", "選項C", "選項D"],
      "answer_index": 1,
      "explanation_zh": "繁體中文解析，指出文中依據的句子與為何其他選項錯誤"
    }
  ]
}

【欄位規則】
- chapter：整數 1～4。estimated_seconds：大於 0 的整數，約為閱讀加作答時間。
- passages：至少 1 篇。type 可用 notice、email、chat、report、manual、contract 等。
- grammar_highlights：每篇至少 1 句。sentence 必須「逐字」出現在 content_en 中（程式會檢查）；structure 必須同時包含 [S: ] 與 [V: ]。
- questions：至少 1 題，每題 options 必須正好 4 個，answer_index 為 0～3 的整數。
- 4 個選項中不可有重複；干擾選項須合理，不可只有一個看起來正確。
- 答案必須能在文中直接找到依據，explanation_zh 要指出出處。
- q_id 在同一篇內可用 q1、q2…。
- `question_type`（每題都要標註，六選一）：
  - `detail_scan`：細節定位，答案可在單篇文中直接找到。
  - `sentence_insertion`：插入句題，題目要求把句子放回適當位置（需有插入句與位置選項）。
  - `cross_passage`：交叉題，答案必須比對 2 篇以上 passage 才能確定。只有單篇時不得使用。
  - `main_idea`：問全文主旨或寫作目的。
  - `inference`：推論題，需由文中線索推得，文中沒有直接寫出。
  - `vocab_in_context`：依上下文判斷字或片語的意思。
  - 判斷方式：看「答案的證據位於哪裡」，單篇定位用 `detail_scan`，多篇比對用 `cross_passage`。
- `paraphrase_mapping`（選填）：記錄「原文講法 ↔ 正確選項講法」的同義替換，內含兩個欄位：
  - `passage_phrase`：逐字取自某篇 content_en 的片段（大小寫與標點都要與原文一致），通常 3～15 字，須能在文中直接搜尋到。
  - `option_phrase`：取自正確選項（answer_index 那個）的措辭，須與 passage_phrase 語意相同但用字不同。
  - 範例：原文 `deploy a critical database patch` ↔ 選項 `apply an essential system update`。
  - 不可用：只換代名詞、冠詞或時態的照抄；正確選項與原文字面相同；或為了湊欄位而硬造的同義詞。
  - 純主旨題、NOT 題、答案只是數字或日期等沒有真正換句話說的題，請省略此欄位，不可硬湊。

【品質檢查清單】
[ ] id、chapter、篇幅、難度與指定相符
[ ] 每篇 content_en 與 content_zh 內容一致、無漏譯
[ ] grammar_highlights 的 sentence 逐字存在於 content_en（含大小寫與標點）
[ ] structure 含 [S: ] 與 [V: ]
[ ] 每題 options 4 個、無重複、answer_index 正確
[ ] 答案有文中依據，解析正確
[ ] 每題都有 question_type，且符合題目實際類型（只有多篇交叉比對才用 cross_passage）
[ ] paraphrase_mapping（若有）的 passage_phrase 逐字存在於某篇 content_en（含大小寫與標點）
[ ] paraphrase_mapping（若有）的 option_phrase 取自正確選項，且與 passage_phrase 語意同義、用字不同
[ ] 無真正同義替換的題已省略 paraphrase_mapping，未硬湊
[ ] 情境符合工程師或職場實況，數字、日期、部門名稱前後一致
[ ] 中文為台灣用語，全形標點
[ ] 整體為合法 JSON

現在請輸出 JSON 陣列。
```

---

## Prompt C：Part 5 語法題 part5

> Part 5 以「工程師 Debug 視角」解析：直接點出空格缺的詞性、時態或搭配。

```text
你是一位多益 Part 5 命題老師，同時熟悉軟體與製造業職場用語。請為「工程師多益與外派英語」App 產出 Part 5 題目，輸出必須是合法 JSON 陣列，不要輸出任何其他文字。

【任務參數】
- 題數：【例：10】 題
- id 範圍：從【例：p5_011】開始，依序 p5_011、p5_012…，三位數字，不可跳號
- 領域 domains：【例：["Software_Dev"]】（可多選）
- 難度 difficulty：【例：2】（1～5）
- 考點分配：【例：詞性 3 題、時態 3 題、介係詞 2 題、片語搭配 2 題】

【單一物件的 JSON 結構】
{
  "id": "p5_011",
  "sentence": "The release was delayed because the QA team found a ____ in the payment module.",
  "options": ["defect", "defective", "defectively", "defect's"],
  "answer_index": 0,
  "tested": "詞性：名詞（a ____ in 前為不定冠詞加名詞）",
  "explanation_zh": "工程師 Debug 視角：空格前有不定冠詞 a，後有介係詞 in，所以空格必須是名詞。defective 是形容詞，只能修飾名詞；defectively 是副詞；defect's 是所有格，不適合此處。",
  "domains": ["Software_Dev"],
  "difficulty": 2
}

【欄位規則】
- sentence：英文句子，必須含且只含一個 ____ 表示空格。
- options：正好 4 個，且互不相同。干擾選項須有迷惑性（同詞族不同詞性、近似時態、易混介係詞等）。
- answer_index：0～3 的整數，須對應唯一正確答案。句子只能有一個語法上正確的選項。
- tested：簡短說明考點，格式如「時態：現在完成式」或「詞性：名詞」。
- explanation_zh：以工程師 Debug 視角說明。先指出空格前後的線索，再說明正確答案的原因，最後排除其他選項。使用繁體中文，語氣像資深工程師帶新人 code review。
- domains：只用六個合法值之一或多個。
- difficulty：1～5 的整數。

【品質檢查清單】
[ ] 題數、id、難度、考點分配符合指定
[ ] 每題 sentence 含且只含一個 ____
[ ] 每題 options 4 個且不重複
[ ] answer_index 只對應一個語法與語意都正確的選項
[ ] 句子為真實職場或技術情境的自然英文
[ ] tested 與 explanation_zh 一致，無錯誤語法說明
[ ] 中文為台灣用語，全形標點
[ ] 整體為合法 JSON

現在請輸出 JSON 陣列。
```

---

## 完成後的驗證步驟

1. 將 AI 輸出的 JSON 存成 `src/data/` 下的對應檔名（例如 `src/data/vocab_05.json`）。
2. 在專案根目錄執行：

   ```bash
   node scripts/validate-data.mjs
   ```

3. 看到 `OK` 才算通過。若出現錯誤，會列出檔名、id 與原因，例如：
   - `id 重複`：id 與既有檔案衝突，請改用指定範圍內的新號碼。
   - `id 格式`：vocab 必須是 `vocab_` + 4 位數字；reading 必須是 `read_ch[1-4]_` + 2 位數字；part5 必須是 `p5_` + 3 位數字。
   - `domains 不合法`：只能使用六個合法值。
   - `highlight sentence 必須逐字出現在 content_en`：複製 sentence 時須與 content_en 完全一致。
   - `structure 需含 [S: ] 與 [V: ]`：補上主詞與動詞標記。
   - `answer_index`、`options 必須 4 個`：修正陣列與索引。
   - `question_type 不合法`：只能使用六個合法值之一。
   - `passage_phrase 必須逐字出現在某個 passage`：從 content_en 直接複製，不可改寫或改標點。
   - `etymology 不可為空字串`、`toeic_secondary_meaning 不可為空字串`、`paraphrases 不可包含自己`：刪除空欄位或自身拼字即可。
4. 若數量或 id 範圍有誤，請重新下 prompt，並附上錯誤訊息要求只修正錯誤項目。
5. 驗證通過後再進行 Git 提交（若使用版本控制）。
