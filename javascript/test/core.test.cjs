const test = require('node:test')
const assert = require('node:assert/strict')
const core = require('..')
const at = '2026-10-25T14:30:00+08:00'

test('两种模块入口共用同一套排盘算法', async () => {
  assert.equal((await import('../index.mjs')).default, core)
  assert.equal(core.algorithmVersion, '0.1.0')
})

test('历法按北京时间计算，拒绝缺少时区的字符串', () => {
  assert.equal(core.calendar.at(at).gzDay, '壬申')
  assert.deepEqual(core.calendar.at(at), core.calendar.at(new Date(at)))
  assert.deepEqual(core.calendar.at(at), core.calendar.at(Date.parse(at)))
  assert.throws(() => core.calendar.at('2026-10-25T14:30:00'), TypeError)
})

test('梅花的本卦、变卦、互卦和动爻', () => {
  const result = core.meihua.cast([1, 2, 3], at)
  assert.deepEqual(result.cards.map(c => c.name), ['天泽履', '乾为天', '风火家人'])
  assert.equal(result.moving_line, 3)
  assert.equal(result.body_position, 'upper')
  assert.equal(core.meihua.cast([8, 8, 6], at).cards[2].huDetail.fromBian, true)
  assert.deepEqual(Object.keys(result.cards[2].huDetail).sort(), ['benTi', 'benTiElement', 'fromBian', 'rows'])
})

test('大六壬保留四课三传及手选占时', () => {
  const result = core.liuren.cast(at)
  assert.deepEqual(Object.keys(result).sort(), ['calendar', 'liuren', 'question', 'reportText'])
  assert.equal(result.liuren.fourLessons.length, 4)
  assert.deepEqual(result.liuren.threeTransmissions.map(t => t.branch), ['子', '申', '辰'])
  assert.equal(core.liuren.cast(at, { hourBranch: '卯' }).liuren.hourBranch, '卯')
})

test('小六壬按时间或报数起课，只返回落宫资料', () => {
  assert.deepEqual(core.xiaoliuren.cast(at).steps.map(s => s.palace), ['速喜', '空亡', '大安'])
  const result = core.xiaoliuren.cast(at, { numbers: [1, 2, 3] })
  assert.deepEqual(result.palace, { index: 3, name: '赤口', element: '金', god: '白虎' })
})
