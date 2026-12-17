import { checkDesktopStyles } from './desktop-styles.mjs'
import { blankPdf } from './blank.mjs'
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { once } from 'node:events'
const base = process.env.BASE_PATH || '/'
const url = 'http://127.0.0.1:4198' + base
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '4198' } })
try {
  await once(server.stdout, 'data')
  for (const engine of process.env.WEBKIT ? [chromium, webkit] : [chromium]) {
    const b = await engine.launch()
    try {
      await checkDesktopStyles(b, url)
      const page = await b.newPage({ viewport: { width: 992, height: 595 } })
      page.setDefaultTimeout(7000)
      const errors = []
      page.on('pageerror', (e) => {
        console.log(e)
        errors.push(e.message)
      })
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url())
      })
      page.on('console', (e) => {
        if (e.type() === 'error') {
          console.log(e.text())
          errors.push(e.text().slice(0, 150))
        }
      })
      await page.goto(url)
      const active = page.locator('.window.active')
      const by = (s, label) => s.getByRole('button', { name: label, exact: true })
      const popup = (label) => page.getByRole('menuitem', { name: label, exact: true })
      await active.waitFor()
      assert(Math.abs((await active.boundingBox()).width - 651) < 2)
      assert(await active.locator('.places').isVisible())
      await by(page, '文件').click()
      await popup('新建访达窗口').click()
      assert.equal(await page.locator('.window').count(), 2)
      const before = await active.boundingBox()
      await by(active, '最大化').click()
      assert.equal((await active.boundingBox()).width, 992)
      await by(active, '还原').click()
      assert.equal((await active.boundingBox()).width, before.width)
      await by(active, '最小化').click()
      await by(page, '显示桌面').click()
      assert.equal(await page.locator('.window:visible').count(), 0)
      await by(page, '显示桌面').click()
      assert.equal(await page.locator('.window:visible').count(), 1)
      await page.locator('.mini').click()
      await by(active, '关闭').click()
      assert.equal(await page.locator('.window').count(), 1)
      const move = async (sel, dx, dy, cancel = false) => {
        const box = await (typeof sel === 'string' ? active.locator(sel) : sel).boundingBox()
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x + dx, y + dy, { steps: 5 })
        if (cancel) await page.keyboard.press('Escape')
        await page.mouse.up()
      }
      await move('.se', -60, -40)
      assert((await active.boundingBox()).width < 610)
      await move('.handle', -450, 0)
      const left = await active.boundingBox()
      assert(left.x < 0 && left.x + left.width >= 179 && left.width < 610)
      await move('.handle', 450, 235)
      assert((await active.boundingBox()).y > 350)
      await move('.handle', 0, -235)
      await move('.se', 60, 40)
      await by(active, '最大化').click()
      await move('.handle', 0, 60)
      const restored = await active.boundingBox()
      assert(Math.abs(restored.width - 651) < 2 && restored.y > 70)
      await move('.handle', 80, 78)
      console.log('M2 窗口操作通过')
      if (process.env.STAGE === '2') continue
      await page.reload()
      await active.waitFor()
      const shot = async (name) => {
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' })
      }
      await shot('finder')
      const folders = active.locator('.grid .folder')
      assert.equal(await folders.count(), 6)
      const row = await folders.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top))
      assert.equal(new Set(row).size, 1)
      const desktop = by(page.locator('nav'), '组合数学')
      const home = await desktop.boundingBox()
      await move(desktop, -130, 65, true)
      assert(Math.abs((await desktop.boundingBox()).x - home.x) < 2)
      await move(desktop, -125, 45)
      const moved = await desktop.boundingBox()
      assert(Math.abs(moved.x - home.x + 125) < 2 && Math.abs(moved.y - home.y - 45) < 2)
      const grid = active.locator('.grid [data-folder]')
      const first = grid.first(),
        second = grid.nth(1)
      const a = await first.boundingBox(),
        other = await second.boundingBox()
      await move(first, 12, 0)
      assert(Math.abs((await second.boundingBox()).x - other.x) < 2)
      await move(first, other.x - a.x, 0)
      assert(Math.abs((await second.boundingBox()).x - a.x) < 2)
      await move(first, 0, 100)
      assert(Math.abs((await first.boundingBox()).y - a.y - 100) < 2)
      assert.equal(await page.locator('.window').count(), 1)
      await page.reload()
      await first.waitFor()
      assert(Math.abs((await desktop.boundingBox()).x - moved.x) < 2)
      assert(Math.abs((await first.boundingBox()).y - a.y - 100) < 2)
      await move('.se', -150, -30)
      assert(await active.locator('.places').isVisible())
      const boxes = await grid.evaluateAll((nodes) =>
        nodes.map((n) => n.getBoundingClientRect().toJSON()),
      )
      assert(
        boxes.every((r, i) =>
          boxes.every(
            (s, j) =>
              i === j ||
              s.right <= r.left + 1 ||
              s.left >= r.right - 1 ||
              s.top >= r.bottom - 1 ||
              s.bottom <= r.top + 1,
          ),
        ),
      )
      await move('.se', 150, 30)
      await page.waitForFunction(
        () => document.querySelector('.active .grid [data-folder]').style.translate,
      )
      assert(Math.abs((await first.boundingBox()).y - a.y - 100) < 2)
      await by(active, '列表视图').click()
      const listHead = active.locator('.listHead')
      assert.deepEqual(await listHead.locator('button').allTextContents(), ['名称', '修改日期', '大小'])
      const labels = () => active.locator('.files.list .item .label').allTextContents()
      const original = await labels()
      await by(listHead, '名称').click()
      assert.deepEqual(await labels(), [...original].reverse())
      await by(listHead, '名称').click()
      assert.deepEqual(await labels(), original)
      assert.equal(
        await active
          .locator('.files.list .item')
          .first()
          .evaluate((n) => n.style.translate),
        '',
      )
      await by(active, '图标视图').click()
      await by(active, '更多操作').click()
      await popup('整理文件夹图标').click()
      assert(
        Math.abs((await first.boundingBox()).x - a.x) < 2 &&
          Math.abs((await first.boundingBox()).y - a.y) < 2,
      )
      await by(page, '显示').click()
      await popup('整理桌面图标').click()
      assert(Math.abs((await desktop.boundingBox()).x - home.x) < 2)
      const narrow = await b.newPage({ viewport: { width: 800, height: 660 } })
      narrow.setDefaultTimeout(5000)
      narrow.on('pageerror', (e) => errors.push(e.message))
      await narrow.goto(url)
      const finder = narrow.locator('.dir.active')
      const file = (label) => by(finder.locator('.files'), label)
      await by(finder.locator('.places'), '全部资料').waitFor()
      const finderKey = await finder.getAttribute('data-key')
      await file('组合数学').dblclick()
      await finder.locator('.files.list').waitFor()
      await by(finder, '图标视图').click()
      await file('生成函数').dblclick()
      await file('普通生成函数').waitFor()
      assert(await finder.locator('.files.list').isVisible())
      assert.equal(await narrow.locator('.dir').count(), 1)
      assert.equal(await finder.getAttribute('data-key'), finderKey)
      assert(await finder.locator('.places').isVisible())
      await narrow.goBack()
      await file('生成函数').waitFor()
      assert(await finder.locator('.files.grid').isVisible())
      await narrow.goForward()
      await file('普通生成函数').waitFor()
      await by(finder, '后退').click()
      await by(finder, '列表视图').click()
      await file('生成函数').press('Enter')
      await file('普通生成函数').waitFor()
      await by(finder, '后退').click()
      await file('生成函数').click({ button: 'right' })
      await narrow.getByRole('menuitem', { name: '打开', exact: true }).click()
      await file('普通生成函数').waitFor()
      assert.equal(await narrow.locator('.dir').count(), 1)
      assert.equal(await finder.getAttribute('data-key'), finderKey)
      assert(await finder.locator('.files.list').isVisible())
      await by(finder, '后退').click()
      await by(finder, '前进').click()
      await file('普通生成函数').waitFor()
      await by(finder, '后退').click()
      await by(finder.locator('.places'), '图论').dblclick()
      await file('最短路').waitFor()
      await narrow.goBack()
      await file('生成函数').waitFor()
      await narrow.goBack()
      await file('普通生成函数').waitFor()
      assert.equal(await narrow.locator('.dir').count(), 1)
      await narrow.close()
      await desktop.dblclick()
      await active.locator('.files.list').waitFor()
      await by(active, '图标视图').click()
      await by(page.locator('nav'), '图论').dblclick()
      assert.equal(await page.locator('.window').count(), 3)
      assert(await active.locator('.files.list').isVisible())
      await by(page.locator('nav'), '组合数学').dblclick()
      assert.equal(await active.locator('.files.grid').count(), 1)
      const sub = by(active.locator('.files'), '生成函数')
      const start = await sub.boundingBox()
      await move(sub, 20, 100)
      assert(Math.abs((await sub.boundingBox()).y - start.y - 100) < 2)
      assert.equal(await page.locator('.window').count(), 3)
      await sub.click({ button: 'right' })
      await popup('在新窗口中打开').click()
      assert.equal(await page.locator('.window').count(), 4)
      await by(active.locator('.crumb'), '组合数学').click()
      await by(active, '后退').click()
      await by(active.locator('.files'), '普通生成函数').waitFor()
      await by(active, '更多操作').click()
      await popup('在新窗口中打开').click()
      assert.equal(await page.locator('.window').count(), 5)
      await shot('multi')
      console.log('M3 多目录与历史通过')
      if (process.env.STAGE === '3') continue
      await page.goto(url + 'read/组合数学/生成函数/普通生成函数/#coeff')
      const coefficientOffset = () => {
        const scroll = document.querySelector('.active .scroll')
        const heading = scroll?.querySelector('[data-anchor="coeff"]')
        return heading
          ? heading.getBoundingClientRect().top - scroll.getBoundingClientRect().top
          : Infinity
      }
      await active.locator('.tree .current').waitFor()
      const delta = await page.evaluate(coefficientOffset)
      await active.locator('.scroll').evaluate((el, dy) => {
        el.scrollTop += dy + 2
      }, delta)
      // Block numbers in existing reading records include the former page header.
      await page.waitForFunction((key) => {
        const p = JSON.parse(localStorage.getItem(key))?.wins.at(-1)?.point
        return p?.block === 5 && Math.abs(p.within - 2) < 2
      }, 'mylib-v1:' + base)
      await page.reload()
      await page.waitForFunction(() => document.querySelector('.active .scroll')?.scrollTop > 0)
      await active.locator('.tree .current').waitFor()
      assert(Math.abs((await page.evaluate(coefficientOffset)) + 2) < 2)
      assert.equal(await page.locator('math').count(), 14)
      assert.equal(
        await page.evaluate(async () => {
          await document.fonts.ready
          const fallback = await document.fonts.load('16px "Noto Sans SC"', '生成函数')
          if (!fallback.length) return false
          return (
            document.fonts.check('18px "Latin Modern Math"') &&
            document.fonts.check('16px "Noto Sans SC"', '生成函数') &&
            getComputedStyle(document.querySelector('.active .paper')).fontSize === '14.4px' &&
            getComputedStyle(document.querySelector('.active .paper h1')).fontWeight === '400' &&
            getComputedStyle(document.querySelector('.active .paper strong')).fontWeight === '500' &&
            getComputedStyle(document.querySelector('.active .paper p')).color === 'rgb(33, 33, 33)' &&
            getComputedStyle(document.querySelector('.active .paper')).fontFamily.includes(
              'PingFang SC',
            ) &&
            getComputedStyle(document.querySelector('.active .body')).backgroundColor ===
              'rgb(255, 255, 255)' &&
            !document.querySelector('.paper .running')
          )
        }),
        true,
      )
      const outline = active.locator('.outline')
      const initialWidth = (await outline.boundingBox()).width
      assert(initialWidth < (await active.boundingBox()).width * 0.17)
      await move('.split', -22, 0)
      assert((await outline.boundingBox()).width < initialWidth - 16)
      await move('.split', 22, 0)
      await shot('reader')
      const paper = active.locator('.paper')
      const normal = await paper.boundingBox()
      await by(active, '缩小').click()
      const reduced = await paper.boundingBox()
      const viewport = await active.locator('.scroll').boundingBox()
      assert(Math.abs(reduced.width - normal.width * 0.9) < 1)
      assert(Math.abs(reduced.x + reduced.width / 2 - viewport.x - viewport.width / 2) < 1)
      assert(await paper.evaluate((el) => {
        const s = getComputedStyle(el)
        return s.borderWidth === '0px' && s.boxShadow === 'none'
      }))
      await active.getByTitle('重置缩放').click()
      await by(active, '从数列到幂级数').click()
      await by(active, '放大').click()
      await by(active, '阅读选项').click()
      await popup('在新窗口中打开').click()
      await active.locator('math').first().waitFor()
      assert.equal(await page.locator('.window.read').count(), 2)
      await by(active, '系数提取').click()
      assert.notEqual(
        await page.locator('.window.read:not(.active) .paper').evaluate((n) => getComputedStyle(n).fontSize),
        await active.locator('.paper').evaluate((n) => getComputedStyle(n).fontSize),
      )
      await by(active, '文内查找').click()
      await active.getByLabel('查找文字').fill('练习')
      await active.locator('.match').waitFor()
      await by(active, '关闭查找').click()
      await active.locator('summary').last().click()
      await active.locator('a').last().click()
      await active.locator('.page canvas').first().waitFor()
      assert.equal(await active.getByLabel('页码').inputValue(), '3')
      await shot('pdf')
      await by(active, '上一页').click()
      await page.waitForFunction(() => document.querySelector('.active .pageInput input').value === '2')
      await by(active, '关闭').click()
      await page.goto(url + 'pdf/组合数学/生成函数/补充阅读/#page=3')
      await page.waitForSelector('.page canvas')
      await active.locator('.textLayer span').first().waitFor({ state: 'attached' })
      await by(active, '文内查找').click()
      await active.getByLabel('查找文字').fill('解答')
      await active.locator('.highlight').first().waitFor()
      await page.goto(url + 'pdf/组合数学/系数速查/')
      await by(active, '第 1 页').waitFor()
      await active.locator('canvas').first().waitFor()
      await page.reload()
      await page.locator('.window.pdf.active canvas').first().waitFor()
      const long = page.locator('.window.pdf:not(.active)').last()
      await long.locator('[data-page-number="3"] canvas').waitFor()
      await by(active, '关闭').click()
      await active.locator('[data-page-number="3"] canvas').waitFor()
      await by(active, '上一页').click()
      await page.waitForFunction(() => document.querySelector('.active .pageInput input').value === '2')
      await active.locator('[data-page-number="2"] canvas').waitFor()
      console.log('M4 阅读器、不同页数 PDF 同时恢复通过')
      await by(page, '搜索全部资料').click()
      await active.locator('input').fill('欧几里得')
      await by(active.locator('.results'), '欧几里得算法').dblclick()
      await active.locator('math').first().waitFor()
      await by(active, '实现').click()
      await by(active, '阅读选项').click()
      await popup('收藏').click()
      await by(active, '阅读选项').click()
      page.once('dialog', (dialog) => dialog.accept('算法实现'))
      await popup('添加书签').click()
      await by(active, '放大').click()
      const count = await page.locator('.window').count()
      await page.reload()
      await active.locator('.paper math').first().waitFor()
      assert.equal(await page.locator('.window').count(), count)
      assert.equal(await active.locator('.zoom button').nth(1).innerText(), '110%')
      await by(active, '阅读选项').click()
      await popup('显示所在文件夹').click()
      await by(active.locator('.places'), '收藏').click()
      await by(active.locator('.results'), '欧几里得算法').waitFor()
      await by(active.locator('.places'), '书签').click()
      await active.getByText(/算法实现/).waitFor()
      await by(active, '搜索当前目录').click()
      await active.locator('input').fill('生成函数')
      await active.getByText('未找到匹配的资料').waitFor()
      await by(active, '搜索范围').click()
      await by(active.locator('.results'), '普通生成函数').waitFor()
      await shot('search')
      console.log('M5 搜索、范围、书签、收藏与恢复通过')
      await page.keyboard.press('Control+k')
      await active.locator('input').fill('平面旋转')
      await by(active.locator('.results'), '平面旋转').press('Enter')
      await active.locator('math').first().waitFor()
      await page.emulateMedia({ media: 'print' })
      assert.equal(await page.locator('.window:visible').count(), 1)
      assert.equal(await page.locator('.bar:visible,.dock:visible,.outline:visible').count(), 0)
      await page.emulateMedia({ media: 'screen' })
      const phone = await b.newPage({
        viewport: { width: 375, height: 740 },
        hasTouch: true,
        isMobile: true,
      })
      phone.setDefaultTimeout(9000)
      phone.on('pageerror', (e) => errors.push(e.message))
      await phone.goto(url)
      const top = phone.locator('.window.active')
      await by(top.locator('.files'), '组合数学').tap()
      await by(top.locator('.files'), '生成函数').tap()
      assert.equal(await phone.locator('.dir').count(), 1)
      await by(top, '后退').tap()
      await by(top.locator('.files'), '生成函数').tap()
      await by(top, '侧栏').tap()
      await by(top.locator('.places'), '组合数学').tap()
      assert(!(await top.locator('.places').isVisible()))
      await by(top.locator('.files'), '生成函数').tap()
      assert.equal(await phone.locator('.dir').count(), 1)
      await by(top.locator('.files'), '普通生成函数').tap()
      await top.locator('math').first().waitFor()
      await by(top, '目录').tap()
      await by(top, '系数提取').tap()
      if (process.env.SHOTS) await phone.screenshot({ path: process.env.SHOTS + '/phone.png' })
      await by(top, '关闭').tap()
      await by(top.locator('.files'), '补充阅读.pdf').tap()
      await top.locator('canvas').first().waitFor()
      await by(top, '下一页').tap()
      await phone.waitForFunction(() => document.querySelector('.active .pageInput input').value === '2')
      await phone.setViewportSize({ width: 320, height: 640 })
      if (process.env.SHOTS) await phone.screenshot({ path: process.env.SHOTS + '/phonePdf.png' })
      await by(phone, '搜索全部资料').tap()
      await top.locator('input').fill('最短路')
      await by(top.locator('.files'), '最短路').tap()
      await top.locator('math').first().waitFor()
      assert.equal(
        await top.locator('.scroll').evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
        true,
      )
      console.log('M6 触屏、键盘、打印样式通过')
      if (process.env.LARGE_PDF && engine === chromium) {
        const big = await b.newPage()
        big.setDefaultTimeout(20000)
        big.on('pageerror', (e) => errors.push(e.message))
        await big.route('**/files/**', (r) =>
          r.fulfill({ path: process.env.LARGE_PDF, contentType: 'application/pdf' }),
        )
        const start = Date.now()
        await big.goto(url + 'pdf/组合数学/生成函数/补充阅读/#page=15')
        await big.locator('.page[data-page-number="15"] canvas').waitFor()
        const ms = Date.now() - start
        await big
          .locator('.page[data-page-number="15"] .textLayer span')
          .first()
          .waitFor({ state: 'attached' })
        const canvases = await big.locator('.pdfViewer canvas').count()
        assert(canvases < 30)
        await by(big.locator('.window.active'), '关闭').click()
        await big.locator('canvas').first().waitFor({ state: 'detached' })
        console.log('大文件整包响应至页画布出现', ms, 'ms，画布数', canvases)
      }
      for (const broken of [false, true]) {
        const testPage = await b.newPage()
        testPage.setDefaultTimeout(8000)
        testPage.on('pageerror', (e) => errors.push(e.message))
        await testPage.route('**/files/**', (r) =>
          r.fulfill({ body: broken ? '%PDF-damaged' : blankPdf(), contentType: 'application/pdf' }),
        )
        await testPage.goto(url + 'pdf/组合数学/生成函数/补充阅读/')
        if (broken) {
          await testPage.getByText(/无法载入 PDF/).waitFor()
          await testPage.getByRole('link', { name: '打开原件' }).waitFor()
        } else {
          await testPage.getByText('此页没有可搜索的文字').waitFor()
          await by(testPage.locator('.active'), '下一页').click()
          await testPage.waitForFunction(
            () => document.querySelector('.active .pageInput input').value === '2',
          )
        }
        await testPage.close()
      }
      console.log('无文本层与损坏文件提示通过')
      const privacy = await b.newPage({ viewport: { width: 1440, height: 900 } })
      privacy.setDefaultTimeout(5000)
      await privacy.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('unavailable', 'SecurityError')
          },
        })
        Object.defineProperty(navigator, 'geolocation', {
          value: {
            getCurrentPosition(_, reject) {
              window.calls = (window.calls || 0) + 1
              reject(new Error('declined'))
            },
          },
        })
      })
      let requests = 0
      await privacy.route('https://**.open-meteo.com/**', async (route) => {
        requests++
        const geo = route.request().url().includes('geocoding-api')
        await route.fulfill({
          json: geo
            ? { results: [{ latitude: 11.44, longitude: 8.55, name: '示例城市' }] }
            : {
                current: { temperature_2m: 24, weather_code: 1 },
                daily: { temperature_2m_max: [27], temperature_2m_min: [20] },
              },
        })
      })
      await privacy.goto(url)
      await privacy.getByText(/浏览器存储不可用/).waitFor()
      assert.equal(requests, 0)
      await by(privacy, '天气').click()
      assert.equal(await privacy.evaluate(() => window.calls || 0), 0)
      await by(privacy, '使用当前位置').click()
      await privacy.getByText(/暂时无法获取天气/).waitFor()
      assert.equal(requests, 0)
      await privacy.getByPlaceholder('输入城市').fill('示例城市')
      await by(privacy, '查询').click()
      await privacy.locator('.weather').getByText('示例城市').waitFor()
      assert.equal(requests, 2)
      await by(privacy, '显示').click()
      await privacy.getByRole('menuitem', { name: '深色' }).click()
      await privacy.locator('.desk.dark').waitFor()
      if (process.env.SHOTS) await privacy.screenshot({ path: process.env.SHOTS + '/wide.png' })
      await by(privacy, '搜索全部资料').click()
      await privacy.locator('.window.active input').fill('最短路')
      await by(privacy.locator('.window.active .results'), '最短路').dblclick()
      await privacy.locator('.paper math').first().waitFor()
      console.log('无存储、模拟定位拒绝与城市天气、宽屏深色通过')
      assert.deepEqual(errors, [])
      console.log(engine.name(), b.version(), base, '阅读入口通过')
    } finally {
      await b.close()
    }
  }
} finally {
  server.kill()
}
