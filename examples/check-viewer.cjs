// Optional browser regression for the built, offline HTML. See README.md.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const playwright = require('playwright-core')
const engine = require('..')
const html = pathToFileURL(path.resolve(__dirname, '../dist/PBEngine.html')).href
const browserName = process.argv[2] || 'chromium'
const methods = ['ziwei', 'qimen', 'bazi', 'liuyao', 'meihua', 'liuren', 'xiaoliuren']
const widths = [320, 375, 390, 620, 621, 680, 681, 920, 921, 1100, 1101, 1440]

function layout() {
  const $ = s => document.querySelector(s)
  const errors = []
  if (document.documentElement.scrollWidth > innerWidth) errors.push('页面横溢')
  if (!$('#error').hidden || !$('#board svg')) errors.push('排盘失败 ' + $('#error').textContent)
  if (/undefined|NaN|\[object Object\]/.test(document.body.innerText)) errors.push('字段缺失')
  for (const el of document.querySelectorAll('button,input,select,.mini,.mini small,.mini strong')) {
    if (!el.offsetWidth) continue
    if (el.scrollWidth > el.clientWidth + 1) errors.push(el.tagName + ' 溢出 ' + el.textContent)
    if (el.matches('button,input,select') && (el.offsetWidth < 44 || el.offsetHeight < 44)) {
      errors.push('点击区过小 ' + el.textContent)
    }
  }
  if ($('#picture').scrollWidth > $('#picture').clientWidth + 1) errors.push('盘图横溢')
  if (Math.abs($('.views').getBoundingClientRect().top - $('.exports').getBoundingClientRect().top) > 2) {
    errors.push('操作换行')
  }
  return errors
}

// Check the actual glyph boxes, including dense palaces and a long number.
function inspectSVG() {
  const svg = document.querySelector('#board svg')
  const { width, height } = svg.viewBox.baseVal
  const labels = Array.from(svg.querySelectorAll('text')).filter(e => e.textContent)
    .map(e => ({ box: e.getBBox(), text: e.textContent }))
  const errors = []
  for (let i = 0; i < labels.length; i++) {
    const { box: p, text } = labels[i]
    if (!p.width || p.x < 0 || p.x + p.width > width || p.y < 0 || p.y + p.height > height) errors.push(text)
    for (let j = 0; j < i; j++) {
      const q = labels[j].box
      if (p.x + p.width > q.x + 1 && q.x + q.width > p.x + 1 &&
          p.y + p.height > q.y + 1 && q.y + q.height > p.y + 1) errors.push([labels[j].text, text])
    }
  }
  return errors
}

async function save(page, selector, suffix) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click(selector)]).catch(async e => {
    const method = await page.textContent('[data-method][aria-pressed=true]')
    throw new Error([method, suffix, await page.textContent('#status'), e.message].join(' '))
  })
  assert.ok(download.suggestedFilename().endsWith('.' + suffix))
  const data = fs.readFileSync(await download.path())
  await download.delete()
  return data
}

async function run() {
  const browser = await playwright[browserName].launch({ executablePath: process.env.PB_BROWSER_PATH || undefined })
  try {
    const page = await browser.newPage({ locale: 'zh-CN', timezoneId: 'America/New_York', hasTouch: true })
    const errors = []
    page.setDefaultTimeout(5000)
    page.on('pageerror', e => errors.push(e.message))
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })
    // A private mock ensures the test never reads or replaces the system clipboard.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async s => { window.copied = s } } })
    })
    await page.goto(html)
    await page.evaluate(() => document.fonts.ready)
    const method = m => page.locator('[data-method=' + m + ']')
    const view = v => page.locator('[data-view=' + v + ']')
    const json = async () => JSON.parse(await page.textContent('#report'))
    // The two examples have different defaults. Once a person sets a birth
    // time or gender, changing methods must not silently change that input.
    const gender = () => page.locator('[data-sex][aria-pressed=true]').getAttribute('data-sex')
    assert.equal(await gender(), 'female')
    await method('bazi').click()
    assert.equal(await gender(), 'male')
    await page.fill('#date', '1999-09-09')
    await page.click('#noLuck')
    await method('ziwei').click()
    assert.equal(await page.inputValue('#date'), '1999-09-09')
    assert.equal(await gender(), 'male')
    await method('bazi').click()
    assert.equal(await gender(), '')
    await page.click('[data-sex=female]')
    await method('ziwei').click()
    assert.equal(await gender(), 'female')
    await page.click('#reset')
    await method('bazi').click()
    assert.equal(await gender(), 'male')
    for (const [i, width] of widths.entries()) {
      await page.setViewportSize({ width, height: width < 380 ? 667 : 850 })
      await page.emulateMedia({ colorScheme: i % 2 ? 'light' : 'dark', reducedMotion: i % 2 ? 'reduce' : 'no-preference' })
      for (const name of methods) {
        await method(name).evaluate(el => el.click())
        const issues = await page.evaluate(layout)
        if (width === 1440) issues.push(...await page.evaluate(inspectSVG))
        if (issues.length) errors.push([width, name, issues])
      }
    }
    for (const [date, hour] of [['1940-05-09', '06'], ['1984-10-24', '18'], ['1987-04-28', '06']]) {
      await method('ziwei').click()
      await page.click('[data-sex=male]')
      await page.fill('#date', date)
      await page.fill('#time', hour + ':00:00')
      errors.push(...await page.evaluate(inspectSVG))
    }
    await page.click('#reset')
    await page.click('.pick[data-pos="0-0"]')
    await page.keyboard.press('ArrowRight')
    assert.match(await page.textContent('#details h2'), /命宫/)
    await page.setViewportSize({ width: 375, height: 812 })
    await method('qimen').tap()
    const selected = page.locator('.pick[aria-pressed=true]')
    assert.match(await selected.innerText(), /天芮 天禽/)
    assert.match(await page.textContent('#details'), /天芮（本位二宫）、天禽（本位五宫）/)
    await page.tap('.pick[data-pos="1-1"]')
    assert.match(await page.textContent('#details h2'), /中五宫/)
    await page.tap('#enlarge')
    assert.ok(await page.isVisible('#board svg'))
    await page.keyboard.press('Escape')
    assert.ok(!await page.isVisible('#board svg'))
    await method('meihua').tap()
    const first = page.locator('#values input').first()
    await first.fill('')
    await first.pressSequentially('12345678901234567')
    assert.equal(await first.inputValue(), '12345678901234567')
    assert.ok(await page.isVisible('#error'))
    assert.ok(!await page.isVisible('#save'))
    assert.equal(await page.locator('#board svg').count(), 0)
    await first.fill('9007199254740991')
    await view('ai').tap()
    assert.equal((await json()).numbers[0], Number.MAX_SAFE_INTEGER)
    await method('xiaoliuren').tap()
    await page.tap('[data-mode=num]')
    await view('ai').tap()
    assert.equal((await json()).by, 'num')
    await method('bazi').tap()
    await page.tap('#noLuck')
    await view('ai').tap()
    assert.equal((await json()).luck, null)
    await method('liuyao').tap()
    await page.locator('#yao select').first().selectOption('7')
    await method('qimen').tap()
    await page.tap('#reset')
    await method('liuyao').tap()
    await view('ai').tap()
    assert.equal((await json()).inputLines[0], 7)
    await page.fill('#date', '2024-02-09')
    await page.fill('#time', '23:00:00')
    await method('ziwei').tap()
    await view('ai').tap()
    assert.equal((await json()).yearPillar, '甲辰')
    await page.fill('#date', '2100-12-31')
    assert.ok(await page.isVisible('#error'))
    assert.equal(await page.textContent('#report'), '')
    await page.tap('#reset')
    for (const name of methods) {
      await method(name).tap()
      await page.tap('#reset')
      await view('chart').tap()
      const svg = (await save(page, '#plain', 'svg')).toString()
      const png = await save(page, '#save', 'png')
      assert.equal(png.readUInt32BE(16), 2400)
      assert.equal(png.readUInt32BE(20), 2 * Number(svg.match(/height="(\d+)"/)[1]))
      assert.ok(png.length > 20000)
      await view('text').tap()
      const text = await page.textContent('#report')
      assert.equal((await save(page, '#plain', 'txt')).toString(), text)
      await view('ai').tap()
      const data = await json()
      assert.equal(data.method, name)
      assert.deepEqual(JSON.parse(await save(page, '#plain', 'json')), data)
      await page.tap('#save')
      assert.deepEqual(JSON.parse(await page.evaluate(() => window.copied)), data)
      const reconstructed = name === 'meihua' ? engine.meihua.cast(data.numbers, data.time) :
        name === 'liuyao' ? engine.liuyao.cast(data.inputLines, data.time) :
        engine[name].cast(data.time, { gender: data.gender, numbers: data.nums })
      assert.deepEqual(engine.output.forAI(reconstructed), data)
      assert.equal(engine.output.svg(reconstructed), svg)
      assert.equal(engine.output.text(reconstructed), text)
    }
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error()) })
    await page.tap('#save')
    assert.ok(await page.isVisible('#transfer'))
    assert.deepEqual(JSON.parse(await page.inputValue('#transfer')), await json())
    assert.deepEqual(errors, [])
    console.log(browserName, widths.length * methods.length, 'layouts, 28 exports, offline controls passed')
  } finally {
    await browser.close()
  }
}
run().catch(e => { console.error(e); process.exitCode = 1 })
