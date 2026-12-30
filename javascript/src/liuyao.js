const { chartTime } = require('./chart-time.js')
const { HEXAGRAMS_DATA: { trigrams, hexagrams, dizhi, wuxing } } = require('./hexagrams.js')

const GAN = '甲乙丙丁戊己庚辛壬癸'
const ZHI = '子丑寅卯辰巳午未申酉戌亥'
const SPIRITS = ['青龙', '朱雀', '勾陈', '螣蛇', '白虎', '玄武']
const FIRST_SPIRIT = [0, 0, 1, 1, 2, 3, 4, 4, 5, 5]
const LINE_NAMES = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻']
const VALUES = { 6: '老阴', 7: '少阳', 8: '少阴', 9: '老阳' }

// 每卦的内外两干，以及初爻至上爻六支。爻的五行取自地支。
const NAJIA = {
  乾: ['甲壬', '子寅辰午申戌'], 坤: ['乙癸', '未巳卯丑亥酉'],
  震: ['庚庚', '子寅辰午申戌'], 巽: ['辛辛', '丑亥酉未巳卯'],
  坎: ['戊戊', '寅辰午申戌子'], 离: ['己己', '卯丑亥酉未巳'],
  艮: ['丙丙', '辰午申戌子寅'], 兑: ['丁丁', '巳卯丑亥酉未'],
}
const TRIGRAM_NUM = new Map(Object.entries(trigrams).map(([n, t]) => [t.yao.join(''), n]))

function buildPalaces() {
  // 每一步在前一步上翻爻。五世返四为游魂，再还原整个内卦为归魂。
  const steps = [
    ['本宫', 6, []], ['一世', 1, [1]], ['二世', 2, [2]], ['三世', 3, [3]],
    ['四世', 4, [4]], ['五世', 5, [5]], ['游魂', 4, [4]], ['归魂', 3, [1, 2, 3]],
  ]
  const palaces = new Map()
  for (const { name, element, yao } of Object.values(trigrams)) {
    const bits = [...yao, ...yao]
    for (const [stage, shi, flips] of steps) {
      for (const n of flips) bits[n - 1] ^= 1
      palaces.set(bits.join(''), {
        palace: name, palaceElement: element, stage, shi, ying: (shi + 2) % 6 + 1,
      })
    }
  }
  return palaces
}
const PALACES = buildPalaces()

function relative(base, element) {
  if (base === element) return '兄弟'
  if (wuxing.sheng[element] === base) return '父母'
  if (wuxing.sheng[base] === element) return '子孙'
  if (wuxing.ke[base] === element) return '妻财'
  return '官鬼'
}

function assign(trigram, i, base, voidBranches) {
  const [stems, branches] = NAJIA[trigram]
  const stem = stems[i < 3 ? 0 : 1]
  const branch = branches[i]
  const element = dizhi[branch]
  return {
    stem, branch, ganZhi: stem + branch, element,
    relative: relative(base, element), isVoid: voidBranches.includes(branch),
  }
}

function hexagram(bits, base, firstSpirit, voidBranches) {
  const lower = TRIGRAM_NUM.get(bits.slice(0, 3).join(''))
  const upper = TRIGRAM_NUM.get(bits.slice(3).join(''))
  const lowerName = trigrams[lower].name
  const upperName = trigrams[upper].name
  const palace = PALACES.get(bits.join(''))
  const lines = bits.map((bit, i) => ({
    number: i + 1, isYang: Boolean(bit),
    ...assign(i < 3 ? lowerName : upperName, i, base, voidBranches),
    spirit: SPIRITS[(firstSpirit + i) % 6],
    role: i + 1 === palace.shi ? '世' : i + 1 === palace.ying ? '应' : '',
  }))
  return { ...hexagrams[upper + '-' + lower], upperName, lowerName, ...palace, lines }
}

function reportText(chart) {
  const { time, pillars, monthBranch, xun, voidBranches, original, changed, movingLines } = chart
  const title = h => h.name + '（' + h.palace + '宫' + h.palaceElement + '，' + h.stage + '）'
  const label = line => line.relative + line.ganZhi + line.element +
    (line.isVoid ? '（空）' : '') + (line.role ? ' ' + line.role : '')
  const rows = [
    '六爻纳甲　' + time,
    pillars.year + '年 ' + pillars.month + '月 ' + pillars.day + '日 ' + pillars.hour + '时',
    '月建 ' + monthBranch + '　日辰 ' + pillars.day + '　' + xun + '旬　旬空 ' + voidBranches.join(''),
    '爻值（初至上）　' + chart.inputLines.join(' '),
    '本卦　' + title(original),
  ]
  if (movingLines.length) {
    rows.push('变卦　' + title(changed) + '　六亲按本卦' + original.palace + '宫' + original.palaceElement,
      '动爻　' + movingLines.map(n => LINE_NAMES[n - 1]).join('、'))
  } else {
    rows.push('静卦，六爻不变')
  }
  for (let i = 5; i >= 0; i--) {
    const a = original.lines[i]
    const b = changed.lines[i]
    let row = LINE_NAMES[i] + '　' + a.spirit + '　' + VALUES[a.value] + (a.isChanging ? '动 ' : ' ') + label(a)
    if (a.hidden) row += '　伏 ' + label(a.hidden)
    if (movingLines.length) row += ' ｜ ' + (b.isYang ? '阳 ' : '阴 ') + label(b)
    rows.push(row)
  }
  return rows.join('\n')
}

function cast(lines, at) {
  if (!Array.isArray(lines) || lines.length !== 6 || ![...lines].every(n => [6, 7, 8, 9].includes(n))) {
    throw new TypeError('请从初爻到上爻依次传入六个数，每个数须为 6、7、8 或 9')
  }
  const inputLines = [...lines]
  const { time, pillars } = chartTime(at)
  const dayBranch = pillars.day[1]
  const stemIndex = GAN.indexOf(pillars.day[0])
  const start = (ZHI.indexOf(dayBranch) - stemIndex + 12) % 12
  const voidBranches = [ZHI[(start + 10) % 12], ZHI[(start + 11) % 12]]
  const bits = inputLines.map(n => n % 2)
  const after = inputLines.map(n => Number(n === 6 || n === 7))
  // 变卦重排干支、世应。两卦六亲共用本卦宫五行。
  const base = PALACES.get(bits.join('')).palaceElement
  const original = hexagram(bits, base, FIRST_SPIRIT[stemIndex], voidBranches)
  const changed = hexagram(after, base, FIRST_SPIRIT[stemIndex], voidBranches)
  const present = new Set(original.lines.map(line => line.relative))
  const movingLines = []
  original.lines.forEach((line, i) => {
    line.value = inputLines[i]
    line.isChanging = bits[i] !== after[i]
    if (line.isChanging) movingLines.push(i + 1)
    const candidate = assign(original.palace, i, base, voidBranches)
    line.hidden = present.has(candidate.relative) ? null : candidate
  })
  const chart = {
    method: 'liuyao', version: '1.0.0', time, pillars,
    rules: {
      zone: 'UTC+8', year: '立春', month: '十二节·按分', day: '23:00',
      lineOrder: '初爻至上爻', lineValues: { ...VALUES }, movingValues: [6, 9],
      relatives: '本卦宫五行', shiYing: '本卦与变卦各自定世应',
      hidden: '本卦所缺六亲取本宫首卦同位爻',
    },
    inputLines, movingLines, monthBranch: pillars.month[1], dayBranch, xun: '甲' + ZHI[start],
    voidBranches, original, changed,
  }
  return { ...chart, reportText: reportText(chart) }
}

module.exports = { cast }
