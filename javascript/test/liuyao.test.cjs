const test = require('node:test')
const assert = require('node:assert/strict')
const { cast } = require('../src/liuyao.js')
const { cases, palaces } = require('../../fixtures/liuyao.json')

const { inputLines, at } = cases[0]
const label = line => line && line.relative + line.ganZhi + line.element

for (const ref of cases) {
  test('六爻核对《增删卜易》' + ref.chapter + ' ' + ref.original.name, () => {
    const c = cast(ref.inputLines, ref.at)
    assert.equal(c.pillars.day, ref.day)
    for (const key of ['inputLines', 'movingLines', 'monthBranch', 'xun', 'voidBranches']) {
      assert.deepEqual(c[key], ref[key], key)
    }
    for (const key of ['original', 'changed']) {
      const { name, palace, shi, ying, lines } = c[key]
      assert.deepEqual({ name, palace, shi, ying, lines: lines.map(label) }, ref[key])
      assert.deepEqual(lines.map(l => l.spirit), ref.spirits)
      assert.deepEqual(lines.map(l => l.number), [1, 2, 3, 4, 5, 6])
      for (const l of lines) {
        assert.equal(l.stem + l.branch, l.ganZhi)
        assert.equal(l.isVoid, ref.voidBranches.includes(l.branch))
        assert.equal(l.role, l.number === shi ? '世' : l.number === ying ? '应' : '')
      }
    }
    assert.deepEqual(c.original.lines.map(l => label(l.hidden)), ref.hidden)
    assert.deepEqual(c.original.lines.map(l => l.value), ref.inputLines)
    assert.deepEqual(c.original.lines.filter(l => l.isChanging).map(l => l.number), c.movingLines)
    assert.deepEqual(JSON.parse(JSON.stringify(c)), c)
    assert.deepEqual(cast(ref.inputLines, new Date(ref.at).toISOString()), c)
    assert.match(c.reportText, /上爻　.*\n五爻　.*\n四爻　.*\n三爻　.*\n二爻　.*\n初爻　/)
    assert.ok(c.reportText.includes(c.movingLines.length ? ref.changed.name : '静卦，六爻不变'))
  })
}

test('六十四卦宫序、世应、纳甲、伏神与全部 4096 组动静', () => {
  const stages = ['本宫', '一世', '二世', '三世', '四世', '五世', '游魂', '归魂']
  // 依八纯卦整列核对，分别取内卦前三爻和外卦后三爻。
  const pure = {
    乾: '甲子甲寅甲辰壬午壬申壬戌', 坤: '乙未乙巳乙卯癸丑癸亥癸酉',
    震: '庚子庚寅庚辰庚午庚申庚戌', 巽: '辛丑辛亥辛酉辛未辛巳辛卯',
    坎: '戊寅戊辰戊午戊申戊戌戊子', 离: '己卯己丑己亥己酉己未己巳',
    艮: '丙辰丙午丙申丙戌丙子丙寅', 兑: '丁巳丁卯丁丑丁亥丁酉丁未',
  }
  const pairs = new Set()
  for (let i = 0; i < 4 ** 6; i++) {
    const values = Array.from({ length: 6 }, (_, n) => 6 + (i >> (2 * n) & 3))
    const { original: a, changed: b, movingLines, voidBranches } = cast(values, at)
    pairs.add(a.number + '-' + b.number)
    assert.deepEqual(a.lines.map(l => l.isYang), values.map(n => n === 7 || n === 9))
    assert.deepEqual(b.lines.map(l => l.isYang), a.lines.map(l => l.isChanging ? !l.isYang : l.isYang))
    assert.deepEqual(movingLines, values.flatMap((n, j) => n === 6 || n === 9 ? [j + 1] : []))
    if (movingLines.length) continue
    const stage = stages.indexOf(a.stage)
    assert.equal(palaces[a.palace][stage], a.number)
    assert.equal(a.shi, [6, 1, 2, 3, 4, 5, 4, 3][stage])
    assert.equal(Math.abs(a.ying - a.shi), 3)
    assert.equal(a.lines.map(l => l.ganZhi).join(''), pure[a.lowerName].slice(0, 6) + pure[a.upperName].slice(6))
    for (const { number, hidden } of a.lines) {
      if (!hidden) continue
      assert.equal(hidden.ganZhi, pure[a.palace].slice(2 * number - 2, 2 * number))
      assert.equal(hidden.isVoid, voidBranches.includes(hidden.branch))
    }
    const visible = new Set(a.lines.map(l => l.relative))
    const hidden = a.lines.filter(l => l.hidden).map(l => l.hidden.relative)
    assert.ok(hidden.every(name => !visible.has(name)))
    assert.deepEqual(new Set([...visible, ...hidden]), new Set(['兄弟', '父母', '子孙', '妻财', '官鬼']))
  }
  assert.equal(pairs.size, 4096)
})

test('六十日逐日核对六神起例和日旬，晚子时交旬，立秋交月', () => {
  const spirits = ['青龙', '青龙', '朱雀', '朱雀', '勾陈', '螣蛇', '白虎', '白虎', '玄武', '玄武']
  const empty = ['戌亥', '申酉', '午未', '辰巳', '寅卯', '子丑']
  const start = Date.parse('2026-10-17T12:00:00+08:00')
  for (let i = 0; i < 60; i++) {
    const c = cast(inputLines, start + i * 86400000)
    assert.equal(c.original.lines[0].spirit, spirits[i % 10])
    assert.equal(c.voidBranches.join(''), empty[Math.floor(i / 10)])
  }
  assert.equal(cast(inputLines, '2026-10-26T22:59:59+08:00').xun, '甲子')
  assert.equal(cast(inputLines, '2026-10-26T23:00:00+08:00').xun, '甲戌')
  assert.equal(cast(inputLines, '2024-08-07T08:08:59+08:00').monthBranch, '未')
  assert.equal(cast(inputLines, '2024-08-07T08:09:00+08:00').monthBranch, '申')
})

test('六爻不补缺失输入，也不接受不带时区的时间', () => {
  for (const bad of [null, '777777', Array(6), [], [7, 8], [...inputLines, 7]]) {
    assert.throws(() => cast(bad, at), TypeError)
  }
  for (const bad of [5, 10, 7.5, NaN, '7', true, null]) {
    assert.throws(() => cast([bad, 7, 7, 7, 7, 7], at), TypeError)
  }
  assert.throws(() => cast(inputLines, '2026-10-25T14:30:00'), /时区/)
})
