// Run with the same playwright-core and PB_BROWSER_PATH as check-viewer.cjs.
const assert = require('node:assert/strict')
const path = require('node:path')
const { chromium } = require('playwright-core')
const { ziwei, output } = require('@pblossom/engine')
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
  } finally {
    await browser.close()
  }
}

preview().catch(error => {
  console.error(error)
  process.exitCode = 1
})
