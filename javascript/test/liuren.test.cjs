const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { calendar, liuren } = require('..')

function check(date, day, monthGeneral, hourBranch, uppers, branches, kinds) {
  const at = date + 'T12:00:00+08:00'
  assert.equal(calendar.at(at).gzDay, day)
  const { liuren: chart, reportText } = liuren.cast(at, { monthGeneral, hourBranch })
  const context = day + '日' + monthGeneral + '将' + hourBranch + '时'
  assert.equal(chart.fourLessons.map(x => x.upper).join(''), uppers, context)
  assert.equal(chart.threeTransmissions.map(x => x.branch).join(''), branches, context)
  assert.deepEqual(chart.courseTypes, kinds, context)
  assert.ok(reportText.includes('课体：' + kinds.join('、') + '\n'), context)
}

test('保留四课，取用时同一上神只算一个候选', () => {
  // 《大六壬探原》卷上推演篇，影印本第 60、73 页。按干上神查表。
  check('2024-01-01', '甲子', '戌', '子', '子戌戌申', '戌申午', ['元首课'])
  check('2024-01-01', '甲子', '寅', '子', '辰午寅辰', '辰午申', ['重审课'])
  check('2024-01-03', '丙寅', '酉', '子', '寅亥亥申', '亥申巳', ['遥克课', '蒿矢'])
  check('2024-02-20', '甲寅', '亥', '子', '丑子丑子', '子亥戌', ['重审课', '比用'])
  check('2024-02-20', '甲寅', '午', '子', '申寅申寅', '寅申寅', ['返吟课'])
})

test('《六壬大全》卷七的涉害、别责、八专、伏吟和井栏例', () => {
  check('2024-01-04', '丁卯', '亥', '丑', '巳卯丑亥', '亥酉未', ['重审课', '涉害'])
  check('2024-02-06', '庚子', '申', '戌', '午辰戌申', '午辰寅', ['元首课', '涉害'])
  check('2024-01-31', '甲午', '午', '辰', '辰午申戌', '辰午申', ['重审课', '涉害'])
  check('2024-02-22', '丙辰', '辰', '卯', '午未巳午', '亥午午', ['别责课'])
  check('2024-02-25', '己未', '酉', '未', '酉亥酉亥', '酉酉酉', ['八专课'])
  check('2024-01-29', '壬辰', '酉', '酉', '亥亥辰辰', '亥辰戌', ['伏吟课'])
  check('2024-02-07', '辛丑', '亥', '巳', '辰戌未丑', '亥未辰', ['返吟课', '井栏射'])
})

test('涉害保留 PB 默认值，可选《大六壬探原》计起点并区分贼克方向', () => {
  for (const [at, pb, tanyuan] of [
    ['2024-01-04T18:00:00+08:00', '未亥卯', '亥卯未'], // 丁卯日，亥临未，下贼上
    ['2024-01-13T12:00:00+08:00', '寅酉辰', '子未寅'], // 丙子日，子临巳，上克下
  ]) {
    const original = liuren.cast(at)
    assert.deepEqual(liuren.cast(at, { sheHai: 'pb' }), original)
    const other = liuren.cast(at, { sheHai: 'tanyuan' })
    assert.deepEqual(original.liuren.fourLessons, other.liuren.fourLessons)
    for (const [result, method, branches, name] of [
      [original, 'pb', pb, 'PB'], [other, 'tanyuan', tanyuan, '《大六壬探原》'],
    ]) {
      assert.equal(result.liuren.sheHai, method)
      assert.equal(result.liuren.threeTransmissions.map(t => t.branch).join(''), branches)
      assert.ok(result.reportText.includes('涉害取法：' + name))
    }
  }
  for (const sheHai of [null, '', 'other', 1]) {
    assert.throws(() => liuren.cast('2024-01-01T12:00:00+08:00', { sheHai }), RangeError)
  }
})

test('《大六壬探原》六十日各十二局逐日复算', () => {
  // 影印本 NLC416-12jh005312-44906 第 60–76 页，按日、干上神顺序手录，UTF-8 连写。
  // 初传照录。三传摘要仅按天地盘订正两处，丁酉干上亥的亥卯午作亥卯未，甲辰干上巳的申辰寅作申亥寅。
  const initials = createHash('sha256')
  const triples = createHash('sha256')
  for (let i = 0; i < 60; i++) {
    const at = Date.UTC(2024, 0, 1 + i, 4) // 甲子日起，北京时间正午
    const hourBranch = '寅辰巳未巳未申戌亥丑'[i % 10] // 月将加日干寄宫，干上即所查之神
    for (const monthGeneral of '子辰申丑巳酉寅午戌卯未亥') {
      const { liuren: chart } = liuren.cast(at, { hourBranch, monthGeneral, sheHai: 'tanyuan' })
      assert.equal(chart.fourLessons[0].upper, monthGeneral)
      const branches = chart.threeTransmissions.map(t => t.branch).join('')
      initials.update(branches[0])
      triples.update(branches)
    }
  }
  assert.equal(initials.digest('hex'), '492cbcd2e5d967698b4e0b5ad7ade6c374b36ab89a2fa8de503d4cb0fe627fc9')
  assert.equal(triples.digest('hex'), 'c8d8dba189483de7d485bcc8b4fcb556a62fdb3a376641eb989cd7b54a720ad4')
})
