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
  if (!$('#error').hidden || !$('#board .pbe-cell') || $('#board svg, #board canvas, #board img')) errors.push('排盘失败 ' + $('#error').textContent)
  if (/undefined|NaN|\[object Object\]/.test(document.body.innerText)) errors.push('字段缺失')
  for (const el of document.querySelectorAll('button,input,select,.pbe-cell,.pbe-cell small,.pbe-cell strong')) {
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

// Measure actual text runs, including line breaks after reflow.
function inspectBoard() {
  const errors = []
  for (const cell of document.querySelectorAll('.pbe-cell')) {
    const box = cell.getBoundingClientRect()
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
    const rects = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) {
        if (r.width < 1) continue
        if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) {
          errors.push('越界 ' + node.textContent)
        }
        if (rects.some(t => r.left < t.right - 2 && r.right > t.left + 2 &&
            r.top < t.bottom - 2 && r.bottom > t.top + 2)) errors.push('重叠 ' + node.textContent)
        rects.push(r)
      }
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
        issues.push(...await page.evaluate(inspectBoard))
        if (issues.length) errors.push([width, name, issues])
      }
    }
    for (const [date, hour] of [['1940-05-09', '06'], ['1984-10-24', '18'], ['1987-04-28', '06']]) {
      await method('ziwei').click()
      await page.click('[data-sex=male]')
      await page.fill('#date', date)
      await page.fill('#time', hour + ':00:00')
      errors.push(...await page.evaluate(inspectBoard))
    }
    await page.click('#reset')
    await page.click('.pbe-pick[data-pos="0-0"]')
    await page.keyboard.press('ArrowRight')
    assert.match(await page.textContent('#details h2'), /命宫/)
    assert.match(await page.textContent('#details'), /换年\s*农历正月初一/)
    await page.click('.pbe-explain summary')
    assert.match(await page.innerText('.pbe-explain'), /紫微落午宫/)
    assert.equal(await page.locator('[data-relation=对宫] .pbe-relation').evaluate(el =>
      getComputedStyle(el).display.endsWith('flex') && parseFloat(getComputedStyle(el, '::before').width) > 0), true)
    await page.click('#part')
    const zi = JSON.parse(await page.evaluate(() => window.copied))
    assert.deepEqual([zi.target.name, zi.opposite.name, ...zi.trine.map(x => x.name)], ['命宫','迁移','官禄','财帛'])
    assert.equal(await page.locator('[data-relation=三合]').count(), 2)
    assert.equal(await page.locator('[data-relation=对宫]').count(), 1)
    await page.setViewportSize({ width: 375, height: 812 })
    await method('qimen').tap()
    const selected = page.locator('.pbe-pick[aria-pressed=true]')
    assert.match(await selected.innerText(), /天芮 天禽/)
    assert.match(await page.textContent('#details'), /天芮（本位二宫）、天禽（本位五宫）/)
    await page.tap('.pbe-explain summary')
    assert.match(await page.innerText('.pbe-explain'), /从五宫起，顺行 8 步，落四宫/)
    await page.tap('#part')
    const qm = JSON.parse(await page.evaluate(() => window.copied))
    assert.equal(qm.doorDirection, '顺行')
    assert.equal(qm.target.number, 8)
    assert.equal(qm.target.starGuest, '天禽')
    assert.ok(!('time' in qm))
    await page.tap('.pbe-pick[data-pos="1-1"]')
    assert.match(await page.textContent('#details h2'), /中五宫/)
    await page.tap('#enlarge')
    assert.ok(await page.isVisible('#board.is-large .pbe-grid'))
    await page.keyboard.press('Escape')
    assert.ok(!await page.isVisible('#board.is-large'))
    await view('ai').tap()
    await view('chart').tap()
    assert.equal(await selected.getAttribute('data-palace'), '5')
    await method('liuren').tap()
    await page.click('#reset')
    await view('ai').tap()
    const trans = c => c.threeTransmissions.map(t => t.branch).join('')
    assert.equal(trans(await json()), '寅酉辰')
    await page.tap('[data-she=tanyuan]')
    const alternative = await json()
    assert.equal(trans(alternative), '子未寅')
    assert.equal(alternative.sheHai, 'tanyuan')
    await view('chart').tap()
    assert.match(await page.textContent('#details'), /大六壬探原/)
    await page.click('#reset')
    await method('meihua').tap()
    const first = page.locator('#values input').first()
    await first.fill('')
    await first.pressSequentially('12345678901234567')
    assert.equal(await first.inputValue(), '12345678901234567')
    assert.ok(await page.isVisible('#error'))
    assert.ok(!await page.isVisible('#save'))
    assert.equal(await page.locator('#board .pbe-board').count(), 0)
    await first.fill('9007199254740991')
    await view('ai').tap()
    assert.equal((await json()).numbers[0], Number.MAX_SAFE_INTEGER)
    await method('xiaoliuren').tap()
    await page.tap('[data-mode=num]')
    await view('ai').tap()
    assert.equal((await json()).by, 'num')
    await method('bazi').tap()
    assert.match(await page.textContent('#details'), /换年\s*立春/)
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
      const saved = (await save(page, '#plain', 'html')).toString()
      assert.doesNotMatch(saved, /<svg|<img|<canvas|<script src=/i)
      const record = JSON.parse(saved.match(/id="chart">(.+?)<\/script>/s)[1])
      const offline = await browser.newPage({ locale: 'zh-CN', viewport: { width: 375, height: 812 } })
      offline.setDefaultTimeout(4000)
      offline.on('pageerror', e => errors.push(e.message))
      offline.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })
      const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pbe-'))
      const filename = path.join(dir, name + '.html')
      try {
        fs.writeFileSync(filename, saved)
        await offline.goto(pathToFileURL(filename).href)
      } finally {
        fs.unlinkSync(filename)
        fs.rmdirSync(dir)
      }
      assert.equal(await offline.locator('.pbe-cell').count(), await page.locator('.pbe-cell').count())
      assert.equal(await offline.textContent('.pbe-grid'), await page.textContent('.pbe-grid'))
      if (record.data.palaces) {
        const pick = offline.locator('.pbe-pick[aria-pressed=false]').first()
        const key = await pick.getAttribute('data-palace')
        await pick.click()
        assert.equal(await offline.getAttribute('[aria-pressed=true]', 'data-palace'), key)
      }
      await offline.close()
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
      assert.deepEqual(record.data, data)
      assert.equal(engine.output.text(reconstructed), text)
    }
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error()) })
    await page.tap('#save')
    assert.ok(await page.isVisible('#transfer'))
    assert.deepEqual(JSON.parse(await page.inputValue('#transfer')), await json())
    // A Python/Node JSON response can be embedded twice without shared selection.
    const checks = await page.evaluate(() => {
      const first = document.createElement('div'), second = document.createElement('div')
      const data = engine.output.forAI(engine.ziwei.cast('2000-08-16T04:00:00+08:00', {gender:'female'}))
      const a = PBEngineWeb.mount(first, data), b = PBEngineWeb.mount(second, data)
      first.querySelector('[data-palace=子]').click()
      const good = a.selected === '子' && b.selected === '午' && b.focus().target.name === '命宫'
      const t = '2026-01-01T12:00:00+08:00'
      for (let i = 0; i < 384; i++) {
        const n = (i >> 6) + 1
        const cast = engine.meihua.cast([(i >> 3) % 8 + 1, i % 8 + 1, n], t)
        PBEngineWeb.mount(first, engine.output.forAI(cast))
        const rows = [...first.querySelectorAll('.pbe-hex')]
        if (rows.length !== 3 || first.querySelectorAll('.pbe-hex .pbe-accent').length !== 2) return false
        for (const row of rows.slice(0, 2)) if (!row.children[6-n].classList.contains('pbe-accent')) return false
        if (rows[0].children[6-n].className === rows[1].children[6-n].className) return false
      }
      return good
    })
    assert.ok(checks)
    assert.deepEqual(errors, [])
    console.log(browserName, widths.length * methods.length, 'layouts, 21 exports, offline controls passed')
  } finally {
    await browser.close()
  }
}
run().catch(e => { console.error(e); process.exitCode = 1 })
