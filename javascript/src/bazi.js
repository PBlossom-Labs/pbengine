// 子平四柱。所有时间都以北京时间钟面毫秒计算，不受设备时区和夏令时影响。
const { chartTime } = require('./chart-time.js')
const { getJiePair } = require('./calendar.js')
const { GANZHI_ELEMENTS } = require('./elements.js')

const STEMS = '甲乙丙丁戊己庚辛壬癸'
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'
const CYCLE = Array.from({ length: 60 }, (_, i) => STEMS[i % 10] + BRANCHES[i % 12])
const HIDDEN = ['癸', '己癸辛', '甲丙戊', '乙', '戊乙癸', '丙戊庚', '丁己', '己丁乙', '庚壬戊', '辛', '戊辛丁', '壬甲']
const NAYIN = ('海中金 炉中火 大林木 路旁土 剑锋金 山头火 涧下水 城头土 白蜡金 杨柳木 ' +
  '泉中水 屋上土 霹雳火 松柏木 长流水 沙中金 山下火 平地木 壁上土 金箔金 ' +
  '覆灯火 天河水 大驿土 钗钏金 桑柘木 大溪水 沙中土 天上火 石榴木 大海水').split(' ')
const BIRTH = '亥午寅酉寅酉巳子申卯'
const STAGES = '长生 沐浴 冠带 临官 帝旺 衰 病 死 墓 绝 胎 养'.split(' ')
const GODS = '比肩 劫财 食神 伤官 偏财 正财 七杀 正官 偏印 正印'.split(' ')
const NAMES = { year: '年柱', month: '月柱', day: '日柱', hour: '时柱' }

function tenGod(master, stem) {
  const a = STEMS.indexOf(master), b = STEMS.indexOf(stem)
  // 五行按相生次序排列。同性取偏、异性取正，食伤与比劫同样分列。
  const relation = (Math.floor(b / 2) - Math.floor(a / 2) + 5) % 5
  return GODS[2 * relation + ((a ^ b) & 1)]
}

function describe(ganZhi, master, day = false) {
  const [stem, branch] = ganZhi
  const index = CYCLE.indexOf(ganZhi)
  const i = STEMS.indexOf(master)
  const j = BRANCHES.indexOf(branch)
  const steps = (j - BRANCHES.indexOf(BIRTH[i])) * (i % 2 ? -1 : 1)
  const first = index - index % 10
  return {
    ganZhi, stemElement: GANZHI_ELEMENTS[stem], branchElement: GANZHI_ELEMENTS[branch],
    stemGod: day ? '日主' : tenGod(master, stem),
    hidden: Array.from(HIDDEN[j], stem => ({
      stem, element: GANZHI_ELEMENTS[stem], god: tenGod(master, stem),
    })),
    naYin: NAYIN[Math.floor(index / 2)], growth: STAGES[(steps + 12) % 12],
    xun: CYCLE[first], voidBranches: [BRANCHES[(first + 10) % 12], BRANCHES[(first + 11) % 12]],
  }
}

function addMonths(wall, count) {
  const d = new Date(wall)
  const day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + count)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  return d.setUTCDate(Math.min(day, last))
}

function beijing(wall) {
  return new Date(wall).toISOString().slice(0, 19) + '+08:00'
}

function luckCycles(wall, pillars, gender, prev, next) {
  const yangYear = STEMS.indexOf(pillars.year[0]) % 2 === 0
  const step = yangYear === (gender === 'male') ? 1 : -1
  const reference = step === 1 ? next : prev
  // 节令表到分，起运也在同一精度相减。三天折一年，一分钟折两小时。
  const birth = Math.floor(wall / 60000) * 60000
  const minutes = Math.abs(reference.time - birth) / 60000
  const years = Math.floor(minutes / 4320)
  const months = Math.floor(minutes / 360) % 12
  const days = Math.floor(minutes / 12) % 30
  const hours = minutes % 12 * 2
  const start = addMonths(addMonths(birth, years * 12), months) + (days * 24 + hours) * 3600000
  const offset = CYCLE.indexOf(pillars.month)
  const decades = Array.from({ length: 10 }, (_, i) => ({
    start: beijing(addMonths(start, i * 120)), endExclusive: beijing(addMonths(start, (i + 1) * 120)),
    ...describe(CYCLE[(offset + step * (i + 1) + 60) % 60], pillars.day[0]),
  }))
  return { direction: step === 1 ? '顺行' : '逆行', reference: reference.name,
    minutes, startAge: { years, months, days, hours }, start: beijing(start), decades }
}

function report(chart) {
  const { time, details, dayMaster, monthStart, monthEnd, luck, gender } = chart
  const rows = ['八字四柱　' + time, '日主 ' + dayMaster + '　' +
    monthStart.name + ' ' + monthStart.time.slice(0, 16).replace('T', ' ') + ' 至 ' +
    monthEnd.name + ' ' + monthEnd.time.slice(0, 16).replace('T', ' ')]
  for (const key of Object.keys(NAMES)) {
    const d = details[key]
    const hidden = d.hidden.map(x => x.stem + '·' + x.god).join(' ')
    rows.push([NAMES[key], d.ganZhi, d.stemGod, '藏 ' + hidden, d.naYin, d.growth,
      d.xun + '旬 ' + d.voidBranches.join('') + '空'].join('　'))
  }
  if (luck) {
    const a = luck.startAge
    rows.push((gender === 'male' ? '男' : '女') + '　大运' + luck.direction + '　' +
      a.years + '年' + a.months + '月' + a.days + '日' + a.hours + '时起运　' + luck.start)
    rows.push(luck.decades.map(x => x.start.slice(0, 4) + ' ' + x.ganZhi).join('　'))
  }
  return rows.join('\n')
}

function cast(at, { gender = null } = {}) {
  if (gender !== null && gender !== 'male' && gender !== 'female') {
    throw new TypeError('gender 须为 male 或 female，省略时不排大运')
  }
  const { time, wall, pillars } = chartTime(at)
  const dayMaster = pillars.day[0]
  const { prev, next } = getJiePair(wall)
  const details = {}
  for (const key of Object.keys(NAMES)) details[key] = describe(pillars[key], dayMaster, key === 'day')
  const chart = {
    method: 'bazi', version: '1.0.0', time, gender, pillars, dayMaster,
    rules: { zone: 'UTC+8', year: '立春', month: '十二节·按分', day: '23:00',
      growth: '日干起长生，阳顺阴逆，土随火', luck: '阳男阴女顺，阴男阳女逆，三日折一年，按分' },
    monthStart: { name: prev.name, time: beijing(prev.time) },
    monthEnd: { name: next.name, time: beijing(next.time) },
    details, luck: gender === null ? null : luckCycles(wall, pillars, gender, prev, next),
  }
  return { ...chart, reportText: report(chart) }
}

module.exports = { cast }
