// Run with the same playwright-core and PB_BROWSER_PATH as check-viewer.cjs.
const assert = require('node:assert/strict')
const path = require('node:path')
const { chromium } = require('playwright-core')
const { ziwei, output } = require('@pblossom/engine')
const { focus } = require('@pblossom/engine/web')
const sample = require('../docs/ziwei.json')
const { html } = require('./page.cjs')

async function preview() {
  const chart = ziwei.cast(sample.time, { gender: sample.gender })
  assert.deepEqual(output.forAI(chart), sample)
  const browser = await chromium.launch({ executablePath: process.env.PB_BROWSER_PATH })
  try {
    const page = await browser.newPage({
      viewport: { width: 720, height: 880 }, deviceScaleFactor: 2, colorScheme: 'light'
    })
    await page.setContent(html(chart))
    await page.locator('.pbe-grid').screenshot({ path: path.join(__dirname, '../docs/ziwei.png') })
    // Present the four cells returned by the README example, in API order.
    const { target, opposite, trine } = focus(sample, sample.lifePalace)
    const branches = [target, opposite, ...trine].map(p => p.branch)
    await page.locator('.pbe-grid').evaluate((grid, keys) => {
      const cells = keys.map(k => grid.querySelector(`[data-palace="${k}"]`))
      grid.replaceChildren(...cells)
    }, branches)
    await page.addStyleTag({ content: `
      .pbe-ziwei .pbe-cell { padding: 18px 0; gap: 6px }
      .pbe-ziwei .pbe-cell small:not(.pbe-label) { display: none }
      .pbe-ziwei .pbe-cell .pbe-label { font-size: 17px }
      .pbe-ziwei .pbe-cell strong { font-size: 26px }
    ` })
    for (const narrow of [false, true]) {
      if (narrow) {
        await page.addStyleTag({ content:
          '.pbe-ziwei { width: 344px; grid-template-columns: repeat(2, minmax(0, 1fr)) }'
        })
      }
      for (const colorScheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme })
        const file = 'focus' + (narrow ? '-small' : '') + (colorScheme === 'dark' ? '-dark' : '')
        await page.locator('.pbe-grid').screenshot({
          path: path.join(__dirname, '../docs/' + file + '.png'), animations: 'disabled'
        })
      }
    }
  } finally {
    await browser.close()
  }
}

preview().catch(error => {
  console.error(error)
  process.exitCode = 1
})
