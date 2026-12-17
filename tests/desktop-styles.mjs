import assert from 'node:assert/strict'

export async function checkDesktopStyles(browser, url) {
  const page = await browser.newPage({ viewport: { width: 992, height: 595 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const picker = button('桌面风格')
  const choice = (name) => page.getByRole('menuitemradio', { name, exact: true })
  const select = async (name) => {
    await picker.click()
    await choice(name).click()
    assert.equal(await picker.textContent(), name)
  }
  const active = page.locator('.window.active')
  try {
    await page.goto(url)
    assert.equal(await picker.textContent(), 'macOS')
    const calendar = await page.locator('.calendar').boundingBox()
    const weather = await button('天气').boundingBox()
    assert(calendar.width >= 144 && calendar.width === weather.width)
    assert(weather.y + weather.height < (await active.boundingBox()).y)
    await picker.focus()
    await page.keyboard.press('Enter')
    assert.equal(await choice('macOS').getAttribute('aria-checked'), 'true')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    assert.equal(await picker.textContent(), 'Windows')
    await button('显示').click()
    await page.getByRole('menuitem', { name: '深色' }).click()
    await button('最大化').click()
    const key = await active.getAttribute('data-key')
    for (const name of ['Windows', 'Linux', 'macOS']) {
      await select(name)
      const isMac = name === 'macOS'
      assert.equal(await page.locator('.calendar').isVisible(), isMac)
      assert.equal(await button('天气').isVisible(), isMac)
      assert.match(await page.locator('.bar time').textContent(), isMac ? /月\d+日/ : /^\d\d:\d\d$/)
      await page.locator('.bar').getByRole('button', { name: 'MyLib', exact: true }).click()
      assert.equal(await page.getByRole('menuitem', { name: '当地天气' }).isVisible(), isMac)
      await page.keyboard.press('Escape')
      assert.equal(await active.getAttribute('data-key'), key)
      await page.locator('.desk.dark').waitFor()
      if (name === 'Windows') {
        assert(await page.locator('.dock').evaluate((el) => el.scrollWidth <= el.clientWidth))
      }
      const rect = await active.boundingBox()
      const bar = await page.locator('.bar').boundingBox()
      const dock = await page.locator('.dock').boundingBox()
      assert.deepEqual(rect, await page.locator('main').boundingBox())
      if (name === 'Windows') assert.equal(rect.y + rect.height, bar.y)
      else assert.equal(rect.y, bar.height)
      if (name === 'Linux') assert.equal(rect.x, dock.width)
      const close = await button('关闭').boundingBox()
      assert.equal(close.x < rect.x + rect.width / 2, name === 'macOS')
      await button('最小化').click()
      await page.locator('.dock .mini').click()
      assert.deepEqual(await active.boundingBox(), rect)
      await page.reload()
      await page.locator('.desk.dark').waitFor()
      assert.equal(await picker.textContent(), name)
      assert.deepEqual(await active.boundingBox(), rect)
    }
    await button('还原').click()
    await button('显示').click()
    await page.getByRole('menuitem', { name: '切换壁纸' }).click()
    await select('Linux')
    await select('Windows')
    await page.locator('.desk.os-windows.dark.blue').waitFor()
    assert(await page.locator('.dock').evaluate((el) => el.scrollWidth <= el.clientWidth))
    await button('阅读器窗口').click()
    await active.locator('.paper h1').waitFor()
    const title = await active.locator('.paper h1').textContent()
    await button('放大').click()
    await select('Linux')
    assert.equal(await active.locator('.paper h1').textContent(), title)
    assert.equal(await active.locator('.zoom').textContent(), '110%')
    await page.setViewportSize({ width: 320, height: 680 })
    for (const name of ['Windows', 'Linux', 'macOS']) {
      await select(name)
      assert.equal((await active.boundingBox()).width, 320)
      assert.equal(await page.locator('.dock').isVisible(), false)
      assert.equal(await active.locator('.paper h1').textContent(), title)
      assert.equal(
        await page.locator('.bar').evaluate((el) => el.scrollWidth <= el.clientWidth),
        true,
      )
      await picker.click()
      assert.equal(await choice(name).getAttribute('aria-checked'), 'true')
      await page.keyboard.press('Escape')
      assert(await picker.evaluate((el) => el === document.activeElement))
    }
    // Older records have no style, and invalid values should not break session recovery.
    await page.addInitScript(() => {
      const key = 'mylib-v1:' + location.pathname
      localStorage.setItem(key, JSON.stringify({ desktopStyle: 'unknown', theme: 'dark' }))
    })
    await page.goto(url)
    await page.locator('.desk.dark').waitFor()
    assert.equal(await picker.textContent(), 'macOS')
    assert.deepEqual(errors, [])
    console.log(
      browser.browserType().name(),
      browser.version(),
      '桌面风格、保存、阅读及窄屏切换通过',
    )
  } finally {
    await page.close()
  }
}
