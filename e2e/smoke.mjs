// 用真的瀏覽器走一遍主要流程；先 npm run build，再 npm run e2e
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({ preview: { port: 5210, strictPort: true } })
const base = 'http://localhost:5210/'
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] })
const failed = []
const check = (name, ok) => { console.log(ok ? '通過' : '失敗', name); if (!ok) failed.push(name) }

/** 每個流程用全新的瀏覽器資料，互不影響 */
async function flow(name, fn) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-TW' })
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  const go = async (path) => {
    await page.goto(`${base}#/${path}`)
    await page.locator('main').waitFor()
    await page.waitForFunction(() => !/載入中/.test(document.querySelector('main')?.textContent ?? '載入中'))
  }
  try {
    await fn(page, go)
  } catch (e) {
    check(`${name}：${String(e).split('\n')[0]}`, false)
  }
  check(`${name}：沒有錯誤訊息${errors.length ? ` ${errors.slice(0, 3).join(' / ')}` : ''}`, errors.length === 0)
  await context.close()
}

const PAGES = ['', 'learn', 'daily', 'progress', 'save', 'vocab', 'listening', 'part5', 'part6', 'reading', 'exam', 'mistakes', 'words', 'reports', 'phonics', 'grammar', 'shadow', 'output', 'drill?kind=type&key=paraphrase']

await Promise.all([
  flow('每一頁', async (page, go) => {
    for (const size of ['標準', '特大']) {
      const wide = []
      for (const p of PAGES) {
        await go(p)
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(p || '首頁')
      }
      check(`${size}字體沒有頁面超出螢幕 ${wide.join('、')}`, wide.length === 0)
      await page.getByRole('button', { name: /字體/ }).first().click()
      await page.getByRole('button', { name: /字體/ }).first().click()
    }
  }),
  flow('文法', async (page, go) => {
    await go('part5')
    await page.getByRole('button', { name: '開始速刷' }).click()
    await page.getByRole('group', { name: '選項' }).getByRole('button').first().click()
    await page.getByRole('button', { name: /下一題/ }).click()
    await page.getByRole('link', { name: '進度' }).click()
    await page.getByRole('link', { name: '學習', exact: true }).click()
    await page.getByText('第 2 / 10 題').waitFor()
    check('換頁簽回來接著做', true)
    await page.reload()
    await page.getByText('第 2 / 10 題').waitFor()
    check('重新整理後接著做', true)
  }),
  flow('聽力', async (page, go) => {
    await go('listening')
    await page.getByRole('button', { name: /Part 2/ }).click()
    await page.getByRole('button', { name: /開始聽力/ }).click()
    await page.locator('main button', { hasText: '(A)' }).click()
    await page.getByRole('button', { name: '這題怪怪的' }).waitFor()
    await page.getByRole('button', { name: '逐句精聽與原文' }).click()
    await page.getByRole('button', { name: '播放第 1 句' }).click()
    await page.getByText('播放中').waitFor()
    await page.getByText('播放中').waitFor({ state: 'detached' })
    const at = await page.locator('section[aria-label="逐句精聽"] audio').evaluate((a) => [a.currentTime, a.duration])
    check('單句播完會停在句尾', at[0] > 0.5 && at[0] < at[1] - 1)
  }),
  flow('背景聲音', async (page, go) => {
    await page.addInitScript(() => {
      window.__bg = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () { if (this.src.includes('/bg_')) window.__bg.push(this); return play.call(this) }
    })
    await go('listening')
    await page.getByRole('button', { name: /Part 3/ }).click()
    await page.getByRole('button', { name: '咖啡廳' }).click()
    await page.getByRole('button', { name: /開始聽力/ }).click()
    await page.getByRole('button', { name: '每題不同' }).click()
    await page.getByRole('button', { name: '播放音檔' }).click()
    await page.waitForFunction(() => window.__bg[0]?.currentTime > 0.3 && document.querySelector('audio').currentTime > 0.3)
    check('背景聲音和題目一起播', true)
    await page.evaluate(() => { const a = document.querySelector('audio'); a.currentTime = a.duration - 0.3 })
    await page.waitForFunction(() => window.__bg.every((a) => a.paused))
    check('題目播完，背景聲音跟著停', true)
  }),
  flow('同義詞替換', async (page, go) => {
    await go('learn')
    await page.getByRole('link', { name: /同義詞替換/ }).click()
    for (let i = 0; i < 10; i++) {
      await page.locator('main button', { hasText: '(A)' }).click()
      await page.getByRole('button', { name: i < 9 ? '下一題' : '看本組摘要' }).click()
    }
    await page.getByRole('button', { name: '再來一組' }).click()
    await page.getByText('第 1 / 10 題').waitFor()
    check('做完一組可以再來一組', true)
  }),
  flow('口說寫作', async (page, go) => {
    await go('output')
    await page.getByRole('tab', { name: '寫作' }).click()
    await page.getByRole('button', { name: '購物車' }).click()
    await page.getByRole('textbox').fill('A woman is pushing a cart.')
    await page.waitForTimeout(300)
    await page.reload()
    await page.getByRole('button', { name: '寫好了，對照範例' }).click()
    await page.getByText('字數、大寫和標點都沒問題').waitFor()
    await page.getByRole('button', { name: '完成這題' }).click()
    await page.getByRole('button', { name: '選下一題' }).click()
    await page.getByText('做過 1 次').waitFor()
    check('寫到一半重新整理還在，完成後記得做過', true)
  }),
  flow('自動備份', async (page, go) => {
    // 用瀏覽器自己的私有檔案代替選檔視窗，其他都走真的流程
    await page.addInitScript(() => {
      window.showSaveFilePicker = async () => (await navigator.storage.getDirectory()).getFileHandle('auto.json', { create: true })
    })
    const read = () => page.evaluate(async () => (await (await (await navigator.storage.getDirectory()).getFileHandle('auto.json')).getFile()).text())
    await go('save')
    await page.getByRole('button', { name: '選擇備份檔位置' }).click()
    await page.getByText('已開啟，正在寫入「auto.json」').waitFor()
    const before = await read()
    await go('part5')
    await page.getByRole('button', { name: '開始速刷' }).click()
    await page.getByRole('group', { name: '選項' }).getByRole('button').first().click()
    await page.waitForTimeout(6500)
    const after = await read()
    check('練習後自動寫進備份檔', JSON.parse(after) && after !== before && /"answered":\s*1/.test(after))
    await page.reload()
    await go('save')
    await page.getByText('回到前幾天的進度').click()
    await page.getByRole('button', { name: '看看並還原' }).first().click()
    await page.getByRole('dialog').getByText(/的進度/).first().waitFor()
    check('每日快照可以看並還原', true)
  }),
  flow('閱讀', async (page, go) => {
    await go('reading')
    await page.getByRole('button', { name: /Quick Review Request/ }).click()
    await page.locator('[data-word="review"]').first().click()
    await page.getByRole('dialog').getByRole('button', { name: '加入複習' }).first().click()
    await page.getByRole('dialog').getByRole('button', { name: '已在複習' }).first().waitFor()
    check('點字查意思並加入複習', true)
  }),
  flow('模擬考', async (page, go) => {
    await go('exam')
    await page.getByRole('button', { name: /半回/ }).click()
    await page.getByRole('radio').first().click()
    await page.waitForTimeout(500)
    await page.reload()
    await page.getByText(/剩餘/).waitFor()
    check('重新整理後直接接著考，答案還在', (await page.getByRole('radio', { checked: true }).count()) === 1)
  }),
  flow('量尺模考', async (page, go) => {
    await go('exam')
    await page.getByRole('button', { name: '開始考 A 卷' }).click()
    await page.getByText('第 1 / 50 題・量尺 A 卷').waitFor()
    await page.getByRole('radio').first().click()
    await page.getByRole('button', { name: '結束聽力，開始閱讀' }).click()
    await page.getByRole('button', { name: '確定，結束聽力，開始閱讀' }).click()
    await page.getByRole('radio').first().click()
    await page.getByRole('button', { name: '交卷' }).click()
    await page.getByRole('button', { name: '確定，交卷' }).click()
    await page.getByText('這是量尺 A 卷').waitFor()
    await page.reload()
    await page.getByRole('button', { name: '還是現在就考 B 卷' }).waitFor()
    check('A 卷考完會記成績，並建議三個月後再考 B 卷', (await page.getByText(/^A 卷：\d+ 分/).count()) === 1 && (await page.getByText(/建議再等 90 天/).count()) === 1)
  }),
])

await browser.close()
await server.close()
if (failed.length) { console.error(`共 ${failed.length} 項失敗`); process.exit(1) }
console.log('全部通過')
process.exit(0)
