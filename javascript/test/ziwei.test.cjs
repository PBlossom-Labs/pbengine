const test = require('node:test')
const assert = require('node:assert/strict')
const { cast } = require('..').ziwei
const { charts } = require('../../fixtures/ziwei.json')

const male = { gender: 'male' }
const female = { gender: 'female' }
const names = list => [...list].sort().join(' ')
const palaceRow = p => [
  p.stem + p.branch, p.name, names(p.majorStars), names(p.minorStars), names(p.otherStars),
  p.growth, p.doctor, p.generalCycle, p.yearCycle, p.decade.start, p.minorAges[0],
]

test('紫微独立参考盘覆盖五局、十二宫、四化、星曜及大小限', () => {
  for (const ref of charts) {
    const c = cast(ref.at, { gender: ref.gender })
    for (const key of ['gender', 'lunar', 'yearPillar', 'lifePalace', 'bodyPalace', 'lifeRuler', 'bodyRuler']) {
      assert.deepEqual(c[key], ref[key], ref.at + ' ' + key)
    }
    assert.equal(c.bureau.name, ref.bureau)
    assert.deepEqual(c.transformations.map(t => t.star), ref.transformations)
    assert.deepEqual(c.transformations.map(t => t.type), [...'禄权科忌'])
    assert.deepEqual(c.palaces.map(palaceRow), ref.palaces, ref.at)
    assert.deepEqual(c.palaces.filter(p => p.isBody).map(p => p.branch), [c.bodyPalace])
    for (const { star, branch } of c.transformations) {
      const p = c.palaces.find(p => p.branch === branch)
      assert.ok([...p.majorStars, ...p.minorStars].includes(star))
    }
    assert.deepEqual(JSON.parse(JSON.stringify(c)), c)
  }
})

test('《紫微斗数全书》卷二的甲年正月初一与庙旺表', () => {
  const day = '2024-02-10T'
  for (const [hour, life, body] of [['00', '寅', '寅'], ['01', '丑', '卯'], ['03', '子', '辰']]) {
    const c = cast(day + hour + ':00:00+08:00', male)
    assert.deepEqual([c.lifePalace, c.bodyPalace], [life, body])
  }
  const c = cast(day + '00:00:00+08:00', male)
  assert.deepEqual(c.bureau, { name: '火六局', element: '火', number: 6 })
  assert.equal(c.palaces[2].stem, '丙')
  assert.deepEqual(c.palaces[2].majorStars, [])
  assert.ok(c.palaces[9].majorStars.includes('紫微'))
  assert.ok(c.palaces[7].majorStars.includes('天府'))
  assert.deepEqual(c.palaces[9].brightness, { 紫微: '旺', 贪狼: '利' })
  assert.deepEqual(c.palaces[2].brightness, { 禄存: '庙', 火星: '庙' })
  assert.match(c.reportText, /廉贞化禄/)
})

test('农历年界不随立春提前，晚子时换日，闰月十六起按次月定宫', () => {
  const old = cast('2024-02-09T22:59:59+08:00', female)
  const next = cast('2024-02-09T23:00:00+08:00', female)
  assert.equal(old.yearPillar, '癸卯')
  assert.equal(next.yearPillar, '甲辰')
  assert.match(next.reportText, /甲辰年正月初一 子时/)
  assert.match(cast('2023-04-05T23:00:00+08:00', male).reportText, /闰二月十六 子时（按三月安星）/)
  assert.deepEqual(next, cast('2024-02-09T15:00:00Z', female))
  assert.deepEqual(next.palaces, cast('2024-02-10T00:59:59+08:00', female).palaces)
  for (const [day, date, month, life] of [[5, 15, 2, '卯'], [6, 16, 3, '辰']]) {
    const c = cast('2023-04-0' + day + 'T00:00:00+08:00', male)
    assert.deepEqual(c.lunar, { year: 2023, month: 2, day: date, isLeap: true })
    assert.equal(c.effectiveMonth, month)
    assert.equal(c.lifePalace, life)
  }
})

test('阳男阴女顺、阴男阳女逆，稠密宫不漏星，小限覆盖虚岁 1 到 120', () => {
  for (const [year, options, direction] of [
    [1984, male, '顺行'], [1984, female, '逆行'], [1985, male, '逆行'], [1985, female, '顺行'],
  ]) {
    const c = cast(year + '-10-24T18:00:00+08:00', options)
    assert.equal(c.direction, direction)
    const ages = c.palaces.flatMap(p => p.minorAges).sort((a, b) => a - b)
    assert.deepEqual(ages, Array.from({ length: 120 }, (_, i) => i + 1))
    const ord = [...c.palaces].sort((a, b) => a.decade.start - b.decade.start)
    assert.equal(ord[0].name, '命宫')
    assert.equal(ord[1].name, direction === '顺行' ? '父母' : '兄弟')
    ord.forEach(({ decade }, i) => {
      const start = c.bureau.number + 10 * i
      assert.deepEqual(decade, { start, end: start + 9 })
    })
  }
  const p = cast('1984-10-24T18:00:00+08:00', male).palaces[1]
  assert.equal(names(p.minorStars), '右弼 天魁 左辅 文昌 文曲 陀罗')
  assert.equal(names(p.majorStars), '七杀 廉贞')
})

test('六十甲子覆盖所有可落宫的庙旺组合，不给无等级的星补值', () => {
  const levels = new Set()
  const years = new Set()
  for (let year = 1984; year <= 2043; year++) {
    for (const month of [3, 9]) {
      const day = year % 28 + 1
      const hour = 2 * ((year + month) % 12)
      const c = cast(Date.UTC(year, month - 1, day, hour - 8), female)
      years.add(c.yearPillar)
      const allStars = new Set()
      for (const p of c.palaces) {
        for (const s of [...p.majorStars, ...p.minorStars, ...p.otherStars]) allStars.add(s)
        const ranked = p.minorStars.filter(s => ['文昌', '文曲', '禄存', '擎羊', '陀罗', '火星', '铃星'].includes(s))
        assert.equal(names(Object.keys(p.brightness)), names([...p.majorStars, ...ranked]))
        for (const [star, level] of Object.entries(p.brightness)) {
          levels.add(star + p.branch)
          assert.match(level, /^[庙旺得利平不陷]$/)
        }
      }
      assert.equal(allStars.size, 66)
    }
  }
  assert.equal(years.size, 60)
  assert.equal(levels.size, 18 * 12 + 3 * 8) // 禄存、擎羊、陀罗各只能落在八个宫位
})

test('拒绝缺性别、无效时刻及不受支持的出生时间', () => {
  const at = charts[0].at
  for (const gender of [undefined, null, '男', 'unknown', 0, true]) {
    assert.throws(() => cast(at, { gender }), /gender/)
  }
  assert.throws(() => cast(at), /gender/)
  for (const bad of ['2024-02-10T00:00:00', '2024-02-30T00:00:00Z', '2100-12-31T23:00:00+08:00']) {
    assert.throws(() => cast(bad, male))
  }
})
