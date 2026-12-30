const test = require('node:test')
const assert = require('node:assert/strict')
const engine = require('@pblossom/engine')
const invalid = require('../../fixtures/replay-invalid.json')
const at = '2024-01-13T12:00:00+08:00'
const numbers = [1, 2, 3]
const lines = [6, 7, 8, 9, 7, 8]
const gender = 'female'
const overrides = { monthGeneral: '戌', hourBranch: '卯', nobleMode: 'night' }

test('复算得到与七门直接调用相同的原盘', async () => {
  const { replay } = await import('@pblossom/engine')
  assert.equal(replay, engine.replay)
  for (const [record, chart] of [
    [{ method: 'meihua', numbers }, engine.meihua.cast(numbers, at)],
    [{ method: 'xiaoliuren' }, engine.xiaoliuren.cast(at)],
    [{ method: 'xiaoliuren', numbers }, engine.xiaoliuren.cast(at, { numbers })],
    [{ method: 'liuren', overrides: { monthGeneral: null } }, engine.liuren.cast(at)],
    [{ method: 'liuren', sheHai: 'tanyuan' }, engine.liuren.cast(at, { sheHai: 'tanyuan' })],
    [{ method: 'liuren', longitude: 116.39, overrides }, engine.liuren.cast(at, { longitude: 116.39, ...overrides })],
    [{ method: 'bazi' }, engine.bazi.cast(at)],
    [{ method: 'bazi', dayBoundary: '23:00', gender }, engine.bazi.cast(at, { gender })],
    [{ method: 'ziwei', gender }, engine.ziwei.cast(at, { gender })],
    [{ method: 'qimen' }, engine.qimen.cast(at)],
    [{ method: 'liuyao', lines }, engine.liuyao.cast(lines, at)],
  ]) {
    const chartFromRecord = replay({ at, ...record })
    assert.deepEqual(chartFromRecord, chart)
    assert.equal(engine.output.forAI(chartFromRecord).method, record.method)
  }
})

test('严格校验记录、时间和不支持的取法', () => {
  const { replay } = engine
  for (const record of [null, 'PB1', [], { method: 'qimen' }, { method: 'bazi', at, gender: undefined },
    { method: 'liuren', at, overrides: { nobleMode: undefined } }, { method: 'liuren', at, longitude: NaN },
    ...invalid.at.map(at => ({ method: 'qimen', at })), ...invalid.conditions.map(fields => ({ at, ...fields }))]) {
    assert.throws(() => replay(record), JSON.stringify(record))
  }
  assert.throws(() => replay({ method: 'bazi', at, dayBoundary: '00:00' }), /23:00/)
  for (const time of ['1899-12-31T16:00:00Z', '2100-12-31T14:59:59+00:00', '2026-01-01T00:00:00+18:00',
    '2026-01-01T00:00:00-18:00']) {
    assert.deepEqual(replay({ method: 'qimen', at: time }), engine.qimen.cast(time))
  }
})

test('小六壬只拒绝新旧 JS 落宫有分歧的合法报数', () => {
  const max = Number.MAX_SAFE_INTEGER
  for (const numbers of [[6, max, max], [3, max, 1], [4, 1, max]]) {
    assert.throws(() => engine.replay({ method: 'xiaoliuren', at, numbers }), /旧版/)
  }
  const numbers = [1, max, max]
  assert.deepEqual(engine.replay({ method: 'xiaoliuren', at, numbers }), engine.xiaoliuren.cast(at, { numbers }))
})
