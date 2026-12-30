const test = require('node:test')
const assert = require('node:assert/strict')
const { bazi, meihua, xiaoliuren } = require('..')
const { chartTime } = require('../src/chart-time.js')
const fixtures = require('../../fixtures/bazi.json')

test('四个独立样本，核对四柱、纳音、地势、十神、旬空及大运', () => {
  for (const f of fixtures) {
    const c = bazi.cast(f.at, { gender: f.gender })
    const cols = Object.values(c.details)
    assert.deepEqual(Object.values(c.pillars), f.pillars)
    assert.deepEqual(cols.map(x => x.stemGod), f.stemGods)
    assert.deepEqual(cols.map(x => x.naYin), f.naYin)
    assert.deepEqual(cols.map(x => x.growth), f.growth)
    assert.deepEqual(cols.map(x => x.voidBranches.join('')), f.voids)
    assert.deepEqual(c.luck.decades.slice(0, 3).map(x => x.ganZhi), f.firstThree)
    if (f.startDate) assert.equal(c.luck.start.slice(0, 10), f.startDate)
    assert.equal(c.luck.decades.length, 10)
    assert.ok(c.luck.decades.every((x, i, arr) => x.start < x.endExclusive && (!i || x.start === arr[i - 1].endExclusive)))
    assert.deepEqual(c, bazi.cast(Date.parse(f.at), { gender: f.gender }))
  }
  const { details, luck } = bazi.cast(fixtures[0].at)
  assert.equal(luck, null)
  assert.deepEqual(details.day.hidden.map(x => x.stem + x.god), ['丙正官', '戊正印', '庚劫财'])
})

test('按节不按中气排月柱，交节当分为新月，农历年不跟立春走', () => {
  const before = bazi.cast('2024-02-04T16:26:59.999+08:00')
  const after = bazi.cast('2024-02-04T08:27:00Z', { gender: 'female' })
  assert.equal(before.pillars.year + before.pillars.month, '癸卯乙丑')
  assert.equal(after.pillars.year + after.pillars.month, '甲辰丙寅')
  assert.equal(after.luck.minutes, 0)
  assert.deepEqual(before.monthEnd, after.monthStart)
  assert.equal(bazi.cast('2024-02-21T02:00:00Z').monthStart.name, '立春')
  assert.equal(chartTime(after.time).lunar.year, 2023)
  assert.equal(chartTime('2024-02-09T22:59:59+08:00').lunar.year, 2023)
  assert.equal(chartTime('2024-02-09T23:00:00+08:00').lunar.year, 2024)
  assert.equal(chartTime('2024-12-31T23:59:59+08:00').lunar.year, 2024)
  assert.equal(chartTime('1900-01-01T00:00:00+08:00').lunar.year, 1899)
  assert.equal(bazi.cast('1940-02-29T15:28:00+08:00', { gender: 'male' }).luck.start, '1941-12-18T05:28:00+08:00')
})

test('拒绝模糊时刻和无效参数，大报数先取余', () => {
  const at = fixtures[0].at
  for (const t of ['2000-01-01', '2024-02-30T00:00:00Z', '2024-02-29T24:00Z',
    '2024-01-01T11:33+08:60', '2100-12-31T23:00:00+08:00', NaN, true, null, new Date(NaN)]) {
    assert.throws(() => bazi.cast(t))
  }
  assert.throws(() => bazi.cast(at, { gender: true }))
  assert.throws(() => meihua.cast([1,,3], at), /正整数/)
  const max = Number.MAX_SAFE_INTEGER
  assert.deepEqual(xiaoliuren.cast(at, { numbers: [6, max, max] }).steps.map(s => s.palace), ['空亡', '空亡', '空亡'])
  assert.equal(xiaoliuren.cast(at, { numbers: [6, max - 1, max - 1] }).palace.name, '赤口')
})
