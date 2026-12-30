const test = require('node:test')
const assert = require('node:assert/strict')
const { cast } = require('../src/qimen.js')
const examples = require('../../fixtures/qimen.json')

// 实现前记录的公开例盘。原图上南下北，各格按宫数、神、门、天盘干、星、地盘干、寄干读取。
for (const { at, grid, ...expected } of examples) {
  test('时家转盘逐宫核对 ' + at, () => {
    const chart = cast(at)
    assert.equal(chart.time, at)
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(chart[key], value, key)
    for (const row of grid) {
      const p = chart.palaces[row[0] - 1]
      assert.deepEqual([p.number, p.deity, p.door, p.heavenStem, p.star, p.earthStem, p.heavenGuest], row)
      assert.equal(p.starGuest, row[6] ? '天禽' : null)
      assert.equal(p.earthGuest, p.number === 2 ? grid[4][5] : null)
    }
    assert.deepEqual(cast(new Date(at)), chart)
    assert.deepEqual(cast(new Date(at).toISOString()), chart)
    assert.deepEqual(JSON.parse(JSON.stringify(chart)), chart)
  })
}

test('交节按 PB 历表分钟，晚子时换日不提前换气', () => {
  for (const [time, day, term, yuan, dun, ju] of [
    ['06-05T22:59:59', '庚戌', '小满', '上元', '阳遁', 5],
    ['06-05T23:47:59', '辛亥', '小满', '上元', '阳遁', 5],
    ['06-05T23:48:00', '辛亥', '芒种', '上元', '阳遁', 6],
    ['06-21T16:23:59', '丙寅', '芒种', '上元', '阳遁', 6],
    ['06-21T16:24:00', '丙寅', '夏至', '上元', '阴遁', 9],
    ['12-22T04:49:59', '庚午', '大雪', '中元', '阴遁', 7],
    ['12-22T04:50:00', '庚午', '冬至', '中元', '阳遁', 7],
    ['12-30T22:59:59', '戊寅', '冬至', '下元', '阳遁', 4],
    ['12-30T23:00:00', '己卯', '冬至', '上元', '阳遁', 1],
    ['12-31T00:00:00', '己卯', '冬至', '上元', '阳遁', 1],
  ]) {
    const c = cast('2026-' + time + '+08:00')
    assert.deepEqual([c.pillars.day, c.solarTerm, c.yuan, c.dun, c.ju], [day, term, yuan, dun, ju], time)
  }
})

test('旬空分四柱，盘上只标时空和时马，原落宫与寄宫都能复核', () => {
  const c = cast('2022-02-16T04:00:00Z')
  assert.equal(c.termStart, '2022-02-04 04:50')
  assert.deepEqual(c.pillarVoids, { year: ['辰', '巳'], month: ['辰', '巳'], day: ['辰', '巳'], hour: ['申', '酉'] })
  assert.deepEqual(c.palaces.filter(p => p.horse).map(p => p.number), [2])
  assert.deepEqual(c.palaces.filter(p => p.voidBranches.length).map(p => p.number), [2, 7])
  assert.match(c.reportText, /值使开门落中五宫，寄坤二宫/)
  assert.match(c.reportText, /天芮.*天禽/)
  assert.doesNotMatch(c.reportText, /undefined|null|NaN/)
})

test('全年逐时辰覆盖二十四节气三元和阴阳十八局的全部六十时柱', () => {
  const terms = new Set(), boards = new Set()
  const xun = { 甲子: '戊戌亥', 甲戌: '己申酉', 甲申: '庚午未', 甲午: '辛辰巳', 甲辰: '壬寅卯', 甲寅: '癸子丑' }
  const start = Date.parse('2026-01-01T00:00:00+08:00')
  for (let i = 0; i < 365 * 12; i++) {
    const c = cast(start + i * 7_200_000)
    terms.add(c.solarTerm + c.yuan)
    const id = c.dun + c.ju + c.pillars.hour
    if (boards.has(id)) continue
    boards.add(id)
    assert.equal(c.doorDirection, c.dun === '阳遁' ? '顺行' : '逆行', id)
    const delta = c.doorDirection === '顺行' ? c.doorSteps : -c.doorSteps
    assert.equal((c.xunPalace - 1 + delta + 9) % 9 + 1, c.zhiShi.rawPalace, id)
    const ps = c.palaces
    assert.equal(c.hiddenStem + c.voidBranches.join(''), xun[c.xunShou], id)
    const values = (...keys) => ps.flatMap(p => keys.map(key => p[key])).filter(Boolean).sort()
    assert.deepEqual(values('earthStem'), [...'戊己庚辛壬癸丁丙乙'].sort(), id)
    assert.deepEqual(values('heavenStem', 'heavenGuest'), values('earthStem'), id)
    assert.equal(new Set(values('door')).size, 8, id)
    assert.equal(new Set(values('deity')).size, 8, id)
    assert.equal(new Set(values('star', 'starGuest')).size, 9, id)
    const chief = ps[c.zhiFu.palace - 1]
    assert.equal(chief.deity, '值符', id)
    assert.ok([chief.star, chief.starGuest].includes(c.zhiFu.name), id)
    assert.equal(ps[c.zhiShi.palace - 1].door, c.zhiShi.name, id)
    if (c.pillars.hour[0] === '甲') {
      assert.equal(c.zhiFu.rawPalace, c.xunPalace, id)
      assert.equal(c.zhiShi.rawPalace, c.xunPalace, id)
      for (const p of ps.filter(p => p.number !== 5)) {
        assert.equal(p.heavenOrigin, p.number, id)
        assert.equal(p.doorOrigin, p.number, id)
      }
    }
    assert.equal(ps.filter(p => p.horse).length, 1, id)
    assert.deepEqual(ps.flatMap(p => p.voidBranches).sort(), [...c.voidBranches].sort(), id)
  }
  assert.equal(terms.size, 72)
  assert.equal(boards.size, 18 * 60)
})
