const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const core = require('..')
const loadPackage = require('node:module').createRequire(path.resolve(__dirname, '../../package.json'))
const { html } = loadPackage('@pblossom/engine/page')
const web = loadPackage('@pblossom/engine/web')
const { meihua, liuren, xiaoliuren, bazi, ziwei, qimen, liuyao, output } = core
const at = '2026-01-01T12:00:55+08:00'
const question = '只留在原记录&<私记>'

function charts(time) {
  return {
    ziwei: ziwei.cast(time, { gender: 'female' }),
    qimen: qimen.cast(time),
    bazi: bazi.cast(time, { gender: 'male' }),
    liuyao: liuyao.cast([9, 7, 9, 6, 7, 6], time),
    meihua: meihua.cast([6, 1, 3], time, { question }),
    liuren: liuren.cast(time, { question, longitude: 120.86 }),
    xiaoliuren: xiaoliuren.cast(time, { question }),
  }
}

function annotate(node) {
  if (!node || typeof node !== 'object') return
  for (const child of Object.values(node)) annotate(child)
  if (!Array.isArray(node)) node.note = question
}

test('七门与 ESM 入口一致，独立 AI 数据只含规定字段，交互网页不带备注', async () => {
  const esm = await import('../index.mjs')
  assert.equal(esm.output, output)
  for (const [method, chart] of Object.entries(charts(at))) {
    assert.equal(esm[method], core[method])
    const untouched = structuredClone(chart)
    const data = output.forAI(chart)
    assert.equal(data.method, method)
    assert.equal(data.time, at)
    assert.equal(data.schema, 'pbengine.chart.v1')
    assert.equal(data.rules.zone, 'UTC+8')
    assert.equal(data.rules.day, '23:00')
    assert.deepEqual(JSON.parse(JSON.stringify(data)), data)
    assert.doesNotMatch(JSON.stringify(data), /只留在原记录|reportText|question|longitude|trueSolarTime/)
    const page = html(chart)
    assert.match(page, /^<!doctype html>/)
    assert.deepEqual(JSON.parse(page.match(/id="chart">(.+?)<\/script>/s)[1]), { data, selected: null })
    assert.doesNotMatch(page, /只留在原记录|<svg|<img|<canvas|href=/)
    assert.ok(output.text(chart).includes('12:00:55'))
    assert.deepEqual(chart, untouched)
    annotate(chart)
    assert.deepEqual(output.forAI(chart), data)
    assert.equal(html(chart), page)
    assert.ok(!JSON.stringify(data).includes('只留在原记录'))
  }
  assert.throws(() => output.forAI({}))
  assert.throws(() => html(null))
})

test('时间同一瞬间、子时、跨日真太阳时和不合法的时区', () => {
  const expected = charts(at)
  for (const v of ['2026-01-01T04:00:55Z', '2026-01-01 12:00:55+0800', new Date(at), Date.parse(at)]) {
    assert.deepEqual(charts(v), expected)
  }
  for (const t of ['2024-02-29T24:00Z', '2026-01-01T12:00+08:99', '2026-01-01T12:00:55']) {
    for (const cast of [
      () => ziwei.cast(t, { gender: 'male' }), () => qimen.cast(t), () => bazi.cast(t),
      () => meihua.cast([1, 2, 3], t), () => liuyao.cast([7, 8, 7, 8, 7, 8], t),
      () => liuren.cast(t), () => xiaoliuren.cast(t),
    ]) assert.throws(cast)
  }
  const west = liuren.cast('2026-01-01T03:04:59+08:00', { longitude: -74.01 })
  assert.match(output.text(west), /真太阳时 2025-12-31 .*西经74.01°/)
  assert.equal(output.forAI(west).rules.clock, '真太阳时')
  assert.equal(output.forAI(liuren.cast(at)).rules.clock, '北京时间')
  assert.equal(expected.xiaoliuren.solar, '2026-01-01 12:00')
  assert.deepEqual(charts(-32400000.5), charts(-32400000))
})

test('说明页的两张实盘可重建，天禽与天芮分列，不得地不简写', () => {
  const z = ziwei.cast('2000-08-16T04:00:00+08:00', { gender: 'female' })
  const q = qimen.cast('2026-01-01T12:00:00+08:00')
  for (const c of [z, q]) {
    const sample = ext => fs.readFileSync(path.join(__dirname, '../../docs', c.method + ext), 'utf8').trim()
    assert.deepEqual(JSON.parse(sample('.json')), output.forAI(c))
  }
  assert.match(output.text(z), /（不得地）/)
  const cell = output.forAI(q).palaces[7]
  assert.deepEqual([cell.heavenOrigin, cell.star, cell.starGuest, cell.heavenGuest], [2, '天芮', '天禽', '己'])
  const m = meihua.cast([6, 1, 3], at)
  assert.match(output.text(m), /体互离用互兑/)
  const data = output.forAI(z)
  data.palaces[0].minorAges.pop()
  data.palaces[6].majorStars[0] = '修改副本'
  assert.equal(z.palaces[0].minorAges.length, 10)
  assert.deepEqual(z.palaces[6].majorStars, ['紫微'])
  z.palaces[0].name = '</script><img src=x>$&'
  assert.ok(!html(z).includes(z.palaces[0].name))
  assert.equal(JSON.parse(html(z).match(/id="chart">(.+?)<\/script>/s)[1]).data.palaces[0].name, z.palaces[0].name)
})

test('旧三门的 AI 数据明确取数、换日和读爻方向', () => {
  const t = '2024-02-09T23:00:00+08:00'
  const m = output.forAI(meihua.cast([8, 8, 6], t))
  assert.equal(m.rules.lineOrder, '初爻至上爻')
  assert.match(m.rules.numbers, /整除取除数/)
  assert.equal(m.movingLine, 6)
  const d = output.forAI(liuren.cast(t))
  assert.equal(d.rules.lunarDay, '00:00')
  assert.match(d.lunar, /腊月三十/)
  const s = output.forAI(xiaoliuren.cast(t))
  assert.match(s.rules.count, /闰月按本月/)
  assert.match(s.lunar, /正月初一/)
  const n = output.forAI(xiaoliuren.cast(t, { numbers: [1, 2, 3] }))
  assert.match(n.rules.count, /第一数从大安起一/)
})

test('梅花全部单动爻组合，给模型从初爻排到上爻', () => {
  for (let i = 0; i < 384; i++) {
    const c = meihua.cast([(i >> 3) % 8 + 1, i % 8 + 1, Math.floor(i / 64) + 1], at)
    const { movingLine, cards } = output.forAI(c)
    const changed = cards[0].linesBottomUp.flatMap((v, j) => v === cards[1].linesBottomUp[j] ? [] : [j + 1])
    assert.deepEqual(changed, [movingLine])
  }
})

test('三方四正按地支查找，单宫按宫数查找。局部数据独立，不含出生时刻', () => {
  const c = output.forAI(ziwei.cast('2000-08-16T04:00:00+08:00', { gender: 'female' }))
  c.palaces.reverse()
  for (const group of ['申子辰', '巳酉丑', '寅午戌', '亥卯未']) {
    for (const k of group) {
      const f = web.focus(c, k)
      assert.equal(f.target.branch, k)
      assert.deepEqual([k, ...f.trine.map(p => p.branch)].sort(), [...group].sort())
      assert.equal(f.schema, 'pbengine.focus.v1')
      assert.ok(!('time' in f || 'gender' in f))
      for (const t of f.transformations) assert.ok((group + f.opposite.branch).includes(t.branch))
    }
  }
  const f = web.focus(c, '午')
  assert.deepEqual([f.target, f.opposite, ...f.trine].map(p => p.name), ['命宫','迁移','官禄','财帛'])
  f.target.majorStars.pop()
  assert.equal(web.focus(c,'午').target.majorStars[0], '紫微')
  assert.throws(() => web.focus(c, '子丑'))
  assert.throws(() => web.focus(f, '午'))
  c.palaces[0].branch = c.palaces[1].branch
  assert.throws(() => web.focus(c, '午'))
  const q = output.forAI(qimen.cast(at))
  q.palaces.reverse()
  for (let i = 1; i <= 9; i++) assert.equal(web.focus(q,i).target.number, i)
  assert.equal(web.focus(q,8).target.starGuest, '天禽')
  for (const [time, direction] of [['2026-01-01T12:00:00+08:00', '顺行'], ['2026-07-01T12:00:00+08:00', '逆行']]) {
    const data = output.forAI(qimen.cast(time))
    assert.equal(data.doorDirection, direction)
    assert.equal(web.focus(data, 8).doorDirection, direction)
    delete data.doorDirection
    assert.equal(output.forAI(data).doorDirection, direction)
    assert.equal(web.focus(data, 8).doorDirection, direction)
  }
  assert.throws(() => web.focus(q, '8'))
  assert.throws(() => web.focus(q, 0))
})

test('整分钟换节和朔日差异只在相关区间注明，网页、文字、局部字段同步', () => {
  for (const [t, warn] of [['09-27T22:59', false], ['09-27T23:00', true], ['10-27T22:59', true], ['10-27T23:00', false]]) {
    const at = '2057-' + t + ':00+08:00'
    for (const c of [ziwei.cast(at,{gender:'male'}), xiaoliuren.cast(at)]) {
      assert.equal(Boolean(output.forAI(c).warning), warn)
      assert.equal(output.text(c).includes('朔时'), warn)
      assert.equal(html(c).includes('朔时'), warn)
    }
  }
  for (const [t, warn] of [['04:01:59', false], ['04:02:00', true], ['04:02:59', true], ['04:03:00', false]]) {
    const at = '2026-02-04T' + t + '+08:00'
    assert.equal(Boolean(web.focus(output.forAI(qimen.cast(at)),2).warning), warn)
    assert.equal(Boolean(output.forAI(bazi.cast(at)).warning), warn)
  }
})
