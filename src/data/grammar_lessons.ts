export interface GrammarQuizItem {
  sentence: string
  options: [string, string, string, string]
  answerIndex: number
  explanation_zh: string
}

export interface GrammarLesson {
  id: string
  order: number
  title: string
  summary: string
  formulas: string[]
  trap_zh: string
  examples: { en: string; zh: string }[]
  quiz: GrammarQuizItem[]
}

export const GRAMMAR_LESSONS: GrammarLesson[] = [
  {
    id: 'gl_01',
    order: 1,
    title: '五大基本句型與句子主幹',
    summary: '每個英文句子至少要有「主詞 (S) + 動詞 (V)」，先抓出主幹，修飾語（介系詞片語）先括號略過。',
    formulas: ['S + V（主詞＋不及物動詞）', 'S + V + O（主詞＋及物動詞＋受詞）', 'S + be/連綴動詞 + C（補語：名詞或形容詞）'],
    trap_zh: '主詞後面常插一長串介系詞片語（of / in / for...），不要被裡面出現的名詞騙了而忘記找真正動詞。',
    examples: [
      { en: 'The manager [of the Taipei branch] approved the budget.', zh: '台北分公司的經理核准了預算。' },
      { en: 'The new software remains stable.', zh: '這套新軟體維持穩定。' },
    ],
    quiz: [
      {
        sentence: 'The director of regional operations ____ the proposal yesterday.',
        options: ['approve', 'approved', 'approving', 'approval'],
        answerIndex: 1,
        explanation_zh: '主詞是 The director，空格需要真正的過去式動詞（yesterday），選 approved。',
      },
      {
        sentence: 'Our customer support team stays ____ even during peak hours.',
        options: ['calm', 'calmly', 'calmness', 'calmed'],
        answerIndex: 0,
        explanation_zh: 'stays 在此為連綴動詞，後面需要形容詞補語 calm。',
      },
      {
        sentence: 'All employees in this department must ____ the safety training.',
        options: ['completion', 'complete', 'completely', 'completed'],
        answerIndex: 1,
        explanation_zh: '助動詞 must 後面一律接原形動詞 complete。',
      },
    ],
  },
  {
    id: 'gl_02',
    order: 2,
    title: '四大詞性與字尾秒殺法',
    summary: '多益 Part 5 佔比最高！四個選項長得很像（如 manage / manager / management / manageable），看空格前後文就能秒選。',
    formulas: ['冠詞/所有格/介系詞 + (形容詞) + 名詞 (-tion, -ment, -ness, -ity)', 'be 動詞 / 感官動詞 + 形容詞 (-able, -ive, -ful, -ous)', '副詞 (-ly) 修飾動詞、形容詞或整句'],
    trap_zh: '看到 -ly 結尾不一定都是副詞，friendly / timely / costly 是形容詞！',
    examples: [
      { en: 'Please review the detailed (adj.) report (n.) carefully (adv.).', zh: '請仔細檢視這份詳細的報告。' },
    ],
    quiz: [
      {
        sentence: 'The HR department announced a ____ update to the travel policy.',
        options: ['signify', 'significant', 'significantly', 'significance'],
        answerIndex: 1,
        explanation_zh: '冠詞 a 與名詞 update 之間，應填入形容詞 significant 修飾 update。',
      },
      {
        sentence: 'The technician resolved the network issue ____.',
        options: ['efficient', 'efficiency', 'efficiently', 'efficientness'],
        answerIndex: 2,
        explanation_zh: '空格修飾前面的動詞 resolved，需填入副詞 efficiently。',
      },
      {
        sentence: 'Your ____ of the contract terms is required before Friday.',
        options: ['confirm', 'confirmed', 'confirmation', 'confirming'],
        answerIndex: 2,
        explanation_zh: '所有格 Your 後面且在 of 前面，必須填入名詞 confirmation。',
      },
    ],
  },
  {
    id: 'gl_03',
    order: 3,
    title: '主詞與動詞一致（單複數陷阱）',
    summary: '現在式動詞要看「真正的主詞」決定單複數，忽略中間插入的補充說明。',
    formulas: ['A of B + V：動詞看 A（例如 The cost of these parts is high.）', 'Each / Every + 單數名詞 + 單數動詞', 'A number of + 複數名詞 + 複數動詞 vs The number of + 複數名詞 + 單數動詞'],
    trap_zh: '不要看到空格前面剛好是複數名詞 parts 就選 are，要往前找主詞核心！',
    examples: [
      { en: 'The number of applicants has increased this year.', zh: '今年申請人數增加了。' },
    ],
    quiz: [
      {
        sentence: 'The price of all raw materials ____ risen sharply this quarter.',
        options: ['have', 'has', 'are', 'were'],
        answerIndex: 1,
        explanation_zh: '真正的主詞是單數 The price，所以助動詞要用單數 has。',
      },
      {
        sentence: 'Every participant in the workshops ____ a digital certificate.',
        options: ['receive', 'receives', 'receiving', 'are receiving'],
        answerIndex: 1,
        explanation_zh: 'Every + 單數名詞作主詞，動詞必須用單數 receives。',
      },
      {
        sentence: 'A number of engineers ____ attending the conference in Tokyo.',
        options: ['is', 'was', 'are', 'has'],
        answerIndex: 2,
        explanation_zh: 'A number of 表「許多…」，後面搭配複數動詞 are。',
      },
    ],
  },
  {
    id: 'gl_04',
    order: 4,
    title: '時態時間軸（現在 / 過去 / 未來 / 完成式）',
    summary: '先找句子的時間副詞（yesterday, since, by next week, already），就能決定時態。',
    formulas: ['過去特定時間 (yesterday / in 2022) → 簡單過去式', 'since + 過去時間點 / for + 一段時間 → 現在完成式 (have/has + p.p.)', '時間/條件副詞子句 (when / if / before / until) 用現在式代替未來式'],
    trap_zh: 'When / If 引導的從屬子句即使講未來的事，動詞也不能用 will！',
    examples: [
      { en: 'We will ship the order as soon as the payment arrives.', zh: '款項一到我們就會出貨。' },
    ],
    quiz: [
      {
        sentence: 'Ms. Lin ____ as the project lead since 2021.',
        options: ['works', 'worked', 'has worked', 'will work'],
        answerIndex: 2,
        explanation_zh: '看到 since 2021 表示從過去持續到現在，用現在完成式 has worked。',
      },
      {
        sentence: 'Please notify me when the shipment ____ at the warehouse.',
        options: ['arrive', 'arrives', 'will arrive', 'arrived'],
        answerIndex: 1,
        explanation_zh: 'when 引導時間副詞子句，以現在式代替未來式，主詞單數故選 arrives。',
      },
      {
        sentence: 'By the time the CEO arrived, the team ____ the presentation.',
        options: ['finishes', 'has finished', 'had finished', 'will finish'],
        answerIndex: 2,
        explanation_zh: '動作發生在過去時間點（arrived）之前，用過去完成式 had finished。',
      },
    ],
  },
  {
    id: 'gl_05',
    order: 5,
    title: '被動語態（be + p.p.）',
    summary: '判斷主詞是「自己做動作」還是「被做動作」；另一招：及物動詞後面如果沒有受詞，通常就是被動！',
    formulas: ['be + p.p.（一般被動）', 'will be + p.p. / must be + p.p.（助動詞被動）', 'be expected / scheduled / required + to V'],
    trap_zh: 'happen / occur / arrive / last 等不及物動詞「沒有被動語態」，千萬別選 was happened。',
    examples: [
      { en: 'All invoices must be submitted by Friday.', zh: '所有發票必須在週五前提交。' },
    ],
    quiz: [
      {
        sentence: 'The annual report will ____ to all shareholders next Monday.',
        options: ['distribute', 'distributing', 'be distributed', 'have distributed'],
        answerIndex: 2,
        explanation_zh: '報告是被發送，且空格後沒有受詞，故用未來被動 be distributed。',
      },
      {
        sentence: 'The system outage ____ around 3:00 a.m. during maintenance.',
        options: ['occurred', 'was occurred', 'is occurred', 'has been occurred'],
        answerIndex: 0,
        explanation_zh: 'occur 為不及物動詞，沒有被動語態，直接用過去式 occurred。',
      },
      {
        sentence: 'Visitors are ____ to wear an ID badge inside the facility.',
        options: ['require', 'requiring', 'required', 'requirement'],
        answerIndex: 2,
        explanation_zh: 'be required to V 為常見被動搭配「被要求要…」。',
      },
    ],
  },
  {
    id: 'gl_06',
    order: 6,
    title: '不定詞（to V）與動名詞（V-ing）',
    summary: '有些動詞後面只能接 to V（表未來計畫），有些只能接 V-ing（表已經或持續的動作），介系詞後面一律接 V-ing。',
    formulas: ['接 to V：decide, plan, agree, hope, expect, refuse', '接 V-ing：avoid, enjoy, consider, finish, postpone, recommend', '介系詞 (for / by / without / look forward to) + V-ing'],
    trap_zh: 'look forward to 的 to 是「介系詞」，後面一定要加 V-ing（如 seeing），不是原形！',
    examples: [
      { en: 'We look forward to meeting you next week.', zh: '我們期待下週與您見面。' },
    ],
    quiz: [
      {
        sentence: 'The company decided ____ a new branch in Singapore.',
        options: ['open', 'opening', 'to open', 'opened'],
        answerIndex: 2,
        explanation_zh: 'decide 後面固定接不定詞 to V，故選 to open。',
      },
      {
        sentence: 'To avoid ____ traffic, please leave 30 minutes earlier.',
        options: ['miss', 'delayed', 'getting stuck in', 'to hit'],
        answerIndex: 2,
        explanation_zh: 'avoid 後面固定接動名詞 V-ing，故選 getting stuck in。',
      },
      {
        sentence: 'I am looking forward to ____ your feedback on the draft.',
        options: ['receive', 'receiving', 'received', 'be received'],
        answerIndex: 1,
        explanation_zh: 'look forward to 中的 to 是介系詞，後接動名詞 receiving。',
      },
    ],
  },
  {
    id: 'gl_07',
    order: 7,
    title: '分詞（V-ing / p.p.）與分詞構句',
    summary: '分詞可以當形容詞修飾名詞，也能用來簡化子句：主動進行用 V-ing，被動完成用 p.p.。',
    formulas: ['主動 / 令人…的 → V-ing（an exciting offer）', '被動 / 感到…的 → p.p.（a satisfied customer）', '句首分詞構句：看逗號後的主詞決定主動 (V-ing) 或被動 (p.p.)'],
    trap_zh: '逗號後面的主詞必須和句首分詞一致，否則就是錯句。',
    examples: [
      { en: 'Located near the station, the hotel is very convenient.', zh: '位於車站附近，這間飯店非常方便。' },
    ],
    quiz: [
      {
        sentence: 'The ____ shipment caused several complaints from retail partners.',
        options: ['delay', 'delaying', 'delayed', 'delays'],
        answerIndex: 2,
        explanation_zh: '貨物是「被延遲」，用過去分詞 delayed 修飾 shipment。',
      },
      {
        sentence: '____ in 2015, the startup now employs over 300 engineers.',
        options: ['Founding', 'Founded', 'To found', 'Having found'],
        answerIndex: 1,
        explanation_zh: '逗號後主詞為 the startup（新創公司是被創立的），故用過去分詞 Founded。',
      },
      {
        sentence: 'Please review the ____ documents before signing the agreement.',
        options: ['attach', 'attaching', 'attached', 'attachment'],
        answerIndex: 2,
        explanation_zh: '文件是「被附加」在信中的，用 attached 修飾 documents。',
      },
    ],
  },
  {
    id: 'gl_08',
    order: 8,
    title: '關係代名詞與關係副詞',
    summary: '關代用來連接兩個句子並修飾前面的先行詞，先看先行詞是人還是物，再看空格在子句中當主詞、受詞還是所有格。',
    formulas: ['人：who（主格）/ whom（受格）/ whose（所有格＋名詞）', '物：which / that；介系詞 + which（不能用 that）', '地點/時間：where / when（後面必須是完整句子）'],
    trap_zh: '如果關代後面「緊接一個名詞」且該名詞沒有冠詞，幾乎就是所有格 whose！',
    examples: [
      { en: 'The candidate whose resume impressed us was hired.', zh: '履歷讓我們印象深刻的那位應徵者被錄取了。' },
    ],
    quiz: [
      {
        sentence: 'We are looking for a vendor ____ can deliver parts within 48 hours.',
        options: ['who', 'whom', 'whose', 'which'],
        answerIndex: 0,
        explanation_zh: '先行詞 a vendor 指供應商（人/擬人），空格在子句當主詞，選 who。',
      },
      {
        sentence: 'The client ____ account was suspended contacted our billing team.',
        options: ['who', 'which', 'whose', 'that'],
        answerIndex: 2,
        explanation_zh: '空格後接名詞 account（客戶的帳號），表示所有格用 whose。',
      },
      {
        sentence: 'This is the conference room ____ we hold our weekly sprint reviews.',
        options: ['which', 'where', 'what', 'who'],
        answerIndex: 1,
        explanation_zh: '後面 we hold our weekly sprint reviews 是完整子句，修飾地點用關係副詞 where。',
      },
    ],
  },
  {
    id: 'gl_09',
    order: 9,
    title: '連接詞 vs 介系詞 vs 連接副詞',
    summary: '多益最愛考！中文意思一樣（如「雖然」、「因為」），但後面是接「完整句子 (S+V)」還是「名詞片語」決定答案。',
    formulas: ['連接詞 (+ S + V)：although, because, while, unless', '介系詞 (+ 名詞 / V-ing)：despite, in spite of, because of, due to, during', '連接副詞 (句號或分號後 + 逗號)：however, therefore, moreover'],
    trap_zh: '分號 (;) 後面有逗號 (,) 的空格，不能填 but 或 although，要填 however / therefore！',
    examples: [
      { en: 'Despite the rain, the outdoor event proceeded on time.', zh: '儘管下雨，戶外活動仍準時舉行。' },
    ],
    quiz: [
      {
        sentence: '____ the heavy traffic, the keynote speaker arrived on schedule.',
        options: ['Although', 'Despite', 'Because', 'However'],
        answerIndex: 1,
        explanation_zh: '空格後是名詞片語 the heavy traffic（沒有動詞），必須用介系詞 Despite。',
      },
      {
        sentence: 'Sales dropped in May; ____, revenue rebounded strongly in June.',
        options: ['although', 'but', 'however', 'despite'],
        answerIndex: 2,
        explanation_zh: '分號與逗號之間，需用連接副詞 however 表達轉折。',
      },
      {
        sentence: 'The flight was canceled ____ severe weather conditions.',
        options: ['because', 'due to', 'since', 'although'],
        answerIndex: 1,
        explanation_zh: '後面是名詞片語 severe weather conditions，選介系詞片語 due to。',
      },
    ],
  },
  {
    id: 'gl_10',
    order: 10,
    title: '假設語氣與建議命令句',
    summary: '多益常考與事實相反的假設，以及「建議/要求/堅持 + that 子句用原形動詞」的特別句型。',
    formulas: ['與現在事實相反：If S + 過去式 (were), S + would/could + V', '與過去事實相反：If S + had p.p., S + would/could + have p.p.', 'suggest / recommend / insist / require + that + S + (should) + 原形 V'],
    trap_zh: 'Even if 主詞是第三人稱單數 he，在 recommend that he ____ 中，動詞也要用原形（不要加 s）！',
    examples: [
      { en: 'The auditor recommended that the company update its password policy.', zh: '稽核員建議公司更新密碼政策。' },
    ],
    quiz: [
      {
        sentence: 'The manager insisted that every team member ____ the briefing.',
        options: ['attends', 'attend', 'attended', 'attending'],
        answerIndex: 1,
        explanation_zh: 'insist that + 主詞 + (should) 原形動詞，即使主詞單數也選 attend。',
      },
      {
        sentence: 'If we had ordered the components earlier, we ____ the deadline.',
        options: ['will meet', 'met', 'would have met', 'had met'],
        answerIndex: 2,
        explanation_zh: '與過去事實相反（If + had p.p.），主要子句用 would have p.p.。',
      },
      {
        sentence: 'If I ____ in charge of procurement, I would negotiate a bulk discount.',
        options: ['am', 'was', 'were', 'had been'],
        answerIndex: 2,
        explanation_zh: '與現在事實相反假設語氣，be 動詞一律用 were。',
      },
    ],
  },
  {
    id: 'gl_11',
    order: 11,
    title: '比較級、最高級與倍數句型',
    summary: '掌握比較級修飾副詞（much / far / even / significantly）與「越…就越…」句型。',
    formulas: ['原級比較：as + adj./adv. + as', '比較級修飾語：much / far / significantly / even + 比較級（不可用 very）', 'The + 比較級..., the + 比較級...（越…就越…）'],
    trap_zh: '千萬不要選 very better 或 very more expensive，修飾比較級要用 much / far / even！',
    examples: [
      { en: 'The new server is significantly faster than the legacy model.', zh: '新伺服器比舊機型快上許多。' },
    ],
    quiz: [
      {
        sentence: 'This year’s model is ____ more energy-efficient than the previous one.',
        options: ['very', 'much', 'many', 'most'],
        answerIndex: 1,
        explanation_zh: '修飾比較級 more energy-efficient 需用副詞 much（不可用 very）。',
      },
      {
        sentence: 'Among all the proposals, Team B’s plan was the ____ cost-effective.',
        options: ['more', 'most', 'much', 'very'],
        answerIndex: 1,
        explanation_zh: '有範圍 Among all the proposals 且前面有 the，用最高級 most。',
      },
      {
        sentence: 'The earlier you submit the expense form, the ____ you will be reimbursed.',
        options: ['fast', 'faster', 'fastest', 'fastly'],
        answerIndex: 1,
        explanation_zh: '「The + 比較級..., the + 比較級...」句型，選 faster。',
      },
    ],
  },
  {
    id: 'gl_12',
    order: 12,
    title: '倒裝句與強調句（衝 900 必考）',
    summary: '否定副詞放句首，或 If 條件句省略 If 時，後面會發生「助動詞提前到主詞前面」的倒裝。',
    formulas: ['否定副詞放句首 (Never / Seldom / Not only / Only after) + 助動詞/be + S + V', '省略 If 的倒裝：Should you need... / Had we known... / Were I...'],
    trap_zh: '看到句首是 Should you have any questions，其實就是 If you should have any questions 的倒裝，後面別再選問號！',
    examples: [
      { en: 'Should you need further assistance, please contact support.', zh: '若您需要進一步協助，請聯繫客服。' },
    ],
    quiz: [
      {
        sentence: 'Not only ____ the budget, but the team also finished ahead of schedule.',
        options: ['they met', 'did they meet', 'they did meet', 'met they'],
        answerIndex: 1,
        explanation_zh: '否定詞片語 Not only 放句首，後面須倒裝成「助動詞 did + 主詞 + 原形動詞」。',
      },
      {
        sentence: '____ you require any additional information, please let us know.',
        options: ['Should', 'Would', 'Do', 'Had'],
        answerIndex: 0,
        explanation_zh: 'If you should require... 省略 If 後將 Should 提前倒裝。',
      },
      {
        sentence: 'Rarely ____ seen such rapid growth in quarterly subscriptions.',
        options: ['we have', 'have we', 'did we', 'we did'],
        answerIndex: 1,
        explanation_zh: '否定副詞 Rarely 放句首，搭配後面 p.p. seen，倒裝為 have we。',
      },
    ],
  },
]
