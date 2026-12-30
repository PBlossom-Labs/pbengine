const { chartTime } = require('./chart-time.js')

// 每个节气依次列上、中、下元。拆补法在交节时换行，日符头决定取哪一列。
const YANG = {
  冬至: '174', 小寒: '285', 大寒: '396', 立春: '852', 雨水: '963', 惊蛰: '174',
  春分: '396', 清明: '417', 谷雨: '528', 立夏: '417', 小满: '528', 芒种: '639',
}
const YIN = {
  夏至: '936', 小暑: '825', 大暑: '714', 立秋: '258', 处暑: '147', 白露: '936',
  秋分: '714', 寒露: '693', 霜降: '582', 立冬: '693', 小雪: '582', 大雪: '471',
}
const GAN = '甲乙丙丁戊己庚辛壬癸'
const ZHI = '子丑寅卯辰巳午未申酉戌亥'
const HIDDEN = { 甲子: '戊', 甲戌: '己', 甲申: '庚', 甲午: '辛', 甲辰: '壬', 甲寅: '癸' }
const INSTRUMENTS = '戊己庚辛壬癸丁丙乙'
const RING = [1, 8, 3, 4, 9, 2, 7, 6]
const DEITIES = ['值符', '螣蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天']
const NUMERALS = '〇一二三四五六七八九'
// 宫数直接作下标。中宫另存本干与天禽，不另设一扇门。
const NAMES = '〇坎坤震巽中乾兑艮离'
const STARS = [null, '天蓬', '天芮', '天冲', '天辅', '天禽', '天心', '天柱', '天任', '天英']
const DOORS = [null, '休门', '死门', '伤门', '杜门', null, '开门', '惊门', '生门', '景门']
const HOMES = [
  ['北', '水', '子'], ['西南', '土', '未申'], ['东', '木', '卯'],
  ['东南', '木', '辰巳'], ['中央', '土', ''], ['西北', '金', '戌亥'],
  ['西', '金', '酉'], ['东北', '土', '丑寅'], ['南', '火', '午'],
]

function mod(n, base) { return ((n % base) + base) % base }
function host(n) { return n === 5 ? 2 : n }
function fly(n, steps) { return mod(n - 1 + steps, 9) + 1 }

// 五日一元追到甲或己，十时一旬追到甲。两者都要同时回推天干、地支。
function headOf(pillar, length) {
  const stem = GAN.indexOf(pillar[0])
  const offset = stem % length
  return GAN[stem - offset] + ZHI[mod(ZHI.indexOf(pillar[1]) - offset, 12)]
}

function voidsOf(pillar) {
  const branch = ZHI.indexOf(headOf(pillar, 10)[1])
  return [ZHI[(branch + 10) % 12], ZHI[(branch + 11) % 12]]
}

function rotate(earth, step, xunPalace, zhiFu, zhiShi, voidBranches, horse) {
  // 九宫飞数只用来确定落宫。余星、余门保持外八宫顺序，只有八神随阴阳改变方向。
  const start = RING.indexOf(host(xunPalace))
  const starIndex = RING.indexOf(zhiFu.palace)
  const doorIndex = RING.indexOf(zhiShi.palace)
  return HOMES.map(([direction, element, branches], i) => {
    const number = i + 1
    const pos = RING.indexOf(number)
    const heavenOrigin = pos < 0 ? null : RING[mod(start + pos - starIndex, 8)]
    const doorOrigin = pos < 0 ? null : RING[mod(start + pos - doorIndex, 8)]
    return {
      number, name: NAMES[number], direction, element, branches: [...branches],
      earthStem: earth[number], earthGuest: number === 2 ? earth[5] : null,
      heavenOrigin, heavenStem: heavenOrigin ? earth[heavenOrigin] : null,
      heavenGuest: heavenOrigin === 2 ? earth[5] : null,
      star: heavenOrigin ? STARS[heavenOrigin] : null, starGuest: heavenOrigin === 2 ? STARS[5] : null,
      doorOrigin, door: doorOrigin ? DOORS[doorOrigin] : null,
      deity: pos < 0 ? null : DEITIES[mod(step * (pos - starIndex), 8)],
      voidBranches: voidBranches.filter(branch => branches.includes(branch)), horse: branches.includes(horse),
    }
  })
}

function location(n) {
  return NAMES[n] + NUMERALS[n] + '宫' + (n === 5 ? '，寄坤二宫' : '')
}

function report(c) {
  const { year, month, day, hour } = c.pillars
  const rows = [
    '时家奇门 · 转盘拆补法　' + c.time,
    year + '年 ' + month + '月 ' + day + '日 ' + hour + '时',
    c.solarTerm + c.yuan + '（' + c.termStart + '交节）　' + c.dun + NUMERALS[c.ju] + '局　符头' + c.fuTou,
    '时旬首' + c.xunShou + '遁' + c.hiddenStem + '，在地盘' + location(c.xunPalace),
    '值符' + c.zhiFu.name + '落' + location(c.zhiFu.rawPalace) + '　值使' + c.zhiShi.name + '落' + location(c.zhiShi.rawPalace),
    '时旬空亡' + c.voidBranches.join('') + '　驿马在' + c.horse,
  ]
  for (const p of c.palaces) {
    if (p.number === 5) {
      rows.push('中五宫　地盘' + p.earthStem + '寄坤二宫，天禽随天芮')
      continue
    }
    const fields = [
      location(p.number), p.deity, p.star + (p.starGuest ? '、' + p.starGuest : ''), p.door,
      '天盘' + p.heavenStem + (p.heavenGuest ? '（寄' + p.heavenGuest + '）' : ''),
      '地盘' + p.earthStem + (p.earthGuest ? '（寄' + p.earthGuest + '）' : ''),
    ]
    if (p.voidBranches.length) fields.push(p.voidBranches.join('') + '空')
    if (p.horse) fields.push('驿马')
    rows.push(fields.join('　'))
  }
  return rows.join('\n')
}

function cast(at) {
  const { time, pillars, calendar, hourIndex } = chartTime(at)
  const solarTerm = calendar.jieqiPrevName
  const termStart = calendar.jieqiPrev.slice(solarTerm.length + 1)
  const fuTou = headOf(pillars.day, 5)
  const yuanIndex = ['子午卯酉', '寅申巳亥', '辰戌丑未'].findIndex(group => group.includes(fuTou[1]))
  const yuan = ['上元', '中元', '下元'][yuanIndex]
  const step = YANG[solarTerm] ? 1 : -1
  const ju = Number((YANG[solarTerm] || YIN[solarTerm])[yuanIndex])
  const earth = Array(10)
  for (let i = 0; i < 9; i++) earth[fly(ju, step * i)] = INSTRUMENTS[i]

  const xunShou = headOf(pillars.hour, 10)
  const hiddenStem = HIDDEN[xunShou]
  const xunPalace = earth.indexOf(hiddenStem)
  const hourStem = pillars.hour[0]
  const starTarget = earth.indexOf(hourStem === '甲' ? hiddenStem : hourStem)
  // 旬首在五时，死门仍从五起数，抵达目标宫后再处理寄宫。
  const doorSteps = GAN.indexOf(hourStem)
  const doorTarget = fly(xunPalace, step * doorSteps)
  const zhiFu = { name: STARS[xunPalace], rawPalace: starTarget, palace: host(starTarget) }
  const zhiShi = { name: DOORS[host(xunPalace)], rawPalace: doorTarget, palace: host(doorTarget) }
  const pillarVoids = Object.fromEntries(Object.entries(pillars).map(([key, value]) => [key, voidsOf(value)]))
  const voidBranches = [...pillarVoids.hour]
  const horse = '寅亥申巳'[hourIndex % 4]
  const chart = {
    method: 'qimen', version: '1.0.0', time, pillars,
    rules: {
      zone: 'UTC+8', year: '立春', month: '十二节·按分', day: '23:00',
      school: '时家转盘', ju: '拆补法，按交节分钟换气，按日符头定元',
      center: '中五寄坤二，天禽随天芮。旬首在五时值使从五起数，落五才寄二', void: '时旬', horse: '时支驿马',
    },
    solarTerm, termStart, yuan, fuTou, dun: step === 1 ? '阳遁' : '阴遁', ju,
    xunShou, hiddenStem, xunPalace, doorSteps, doorDirection: step === 1 ? '顺行' : '逆行',
    zhiFu, zhiShi, pillarVoids, voidBranches, horse,
    palaces: rotate(earth, step, xunPalace, zhiFu, zhiShi, voidBranches, horse),
  }
  return { ...chart, reportText: report(chart) }
}

module.exports = { cast }
