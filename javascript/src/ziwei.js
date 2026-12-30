// 紫微斗数本命盘。天干、地支下标均从 0 起，安星以地支为坐标，详见 docs/ziwei.md。
const { chartTime } = require('./chart-time.js')
const { getDayLabel, getMonthLabel } = require('./calendar.js')

const STEMS = '甲乙丙丁戊己庚辛壬癸'
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'
const PALACES = '命宫 兄弟 夫妻 子女 财帛 疾厄 迁移 交友 官禄 田宅 福德 父母'.split(' ')
const LIFE_RULERS = '贪狼 巨门 禄存 文曲 廉贞 武曲 破军 武曲 廉贞 文曲 禄存 巨门'.split(' ')
const BODY_RULERS = '火星 天相 天梁 天同 文昌 天机'.split(' ')
const GROWTH = '长生 沐浴 冠带 临官 帝旺 衰 病 死 墓 绝 胎 养'.split(' ')
const DOCTORS = '博士 力士 青龙 小耗 将军 奏书 飞廉 喜神 病符 大耗 伏兵 官府'.split(' ')
const GENERALS = '将星 攀鞍 岁驿 息神 华盖 劫煞 灾煞 天煞 指背 咸池 月煞 亡神'.split(' ')
const YEARS = '岁建 晦气 丧门 贯索 官符 小耗 大耗 龙德 白虎 天德 吊客 病符'.split(' ')

// 甲到癸，每行依次为化禄、化权、化科、化忌。壬年取左辅化科。
const TRANSFORMATIONS = [
  '廉贞 破军 武曲 太阳', '天机 天梁 紫微 太阴', '天同 天机 文昌 廉贞', '太阴 天同 天机 巨门',
  '贪狼 太阴 右弼 天机', '武曲 贪狼 天梁 文曲', '太阳 武曲 太阴 天同', '巨门 太阳 文曲 文昌',
  '天梁 紫微 左辅 武曲', '破军 巨门 太阴 贪狼',
]

// 依据《紫微斗数全书》卷二庙旺表，子到亥。「不」为不得地，「·」为不会落入该宫。
const BRIGHTNESS = {
  紫微: '平庙旺旺得旺庙庙旺旺得旺', 天机: '庙陷得旺利平庙陷得旺利平',
  太阳: '陷不旺庙旺旺旺得得平不陷', 武曲: '旺庙得利庙平旺庙得利庙平',
  天同: '旺不利平平庙陷不旺平平庙', 廉贞: '平利庙平利陷平利庙平利陷',
  天府: '庙庙庙得庙得旺庙得旺庙得', 太阴: '庙庙旺陷陷陷不不利旺旺庙',
  贪狼: '旺庙平利庙陷旺庙平利庙陷', 巨门: '旺不庙庙陷旺旺不庙庙陷旺',
  天相: '庙庙庙陷得得庙得庙陷得得', 天梁: '庙旺庙庙庙陷庙旺陷得庙陷',
  七杀: '旺庙庙旺庙平旺庙庙旺庙平', 破军: '庙旺得陷旺平庙旺得陷旺平',
  文昌: '得庙陷利得庙陷利得庙陷利', 文曲: '得庙平旺得庙陷旺得庙陷旺',
  擎羊: '陷庙·陷庙·陷庙·陷庙·', 陀罗: '·庙陷·庙陷·庙陷·庙陷',
  火星: '陷得庙利陷得庙利陷得庙利', 铃星: '陷得庙利陷得庙利陷得庙利',
  禄存: '庙·庙庙·庙庙·庙庙·庙',
}

const wrap = n => (n % 12 + 12) % 12
const branchOf = n => BRANCHES[wrap(n)]
const indexOf = branch => BRANCHES.indexOf(branch)

function bureauOf(stem, branch) {
  // 命宫干支纳音。甲乙一组，每组两干。地支分三组，午至亥复用子至巳的数。
  const element = '木金水火土'[(Math.floor(stem / 2) + Math.floor(branch % 6 / 2) + 1) % 5]
  const number = 2 + '水木金土火'.indexOf(element)
  return { name: element + '〇一二三四五六'[number] + '局', element, number }
}

function majorStars(ziwei, tianfu) {
  return {
    紫微: ziwei, 天机: ziwei - 1, 太阳: ziwei - 3, 武曲: ziwei - 4, 天同: ziwei - 5, 廉贞: ziwei - 8,
    天府: tianfu, 太阴: tianfu + 1, 贪狼: tianfu + 2, 巨门: tianfu + 3, 天相: tianfu + 4,
    天梁: tianfu + 5, 七杀: tianfu + 6, 破军: tianfu + 10,
  }
}

function minorStars(stem, year, month, hour) {
  const lu = indexOf('寅卯巳午巳午申酉亥子'[stem])
  // year 为生年地支序号。对 4 取余依次对应申子辰、巳酉丑、寅午戌、亥卯未。
  const group = year % 4
  return {
    左辅: 4 + month, 右弼: 10 - month, 文昌: 10 - hour, 文曲: 4 + hour,
    天魁: indexOf('丑子亥亥丑子丑午卯卯'[stem]), 天钺: indexOf('未申酉酉未申未寅巳巳'[stem]),
    禄存: lu, 天马: indexOf('寅亥申巳'[group]), 擎羊: lu + 1, 陀罗: lu - 1,
    火星: indexOf('寅卯丑酉'[group]) + hour, 铃星: indexOf('戌戌卯戌'[group]) + hour,
    地空: 11 - hour, 地劫: 11 + hour,
  }
}

function otherStars(stem, year, month, day, hour, life, body, minor) {
  const season = Math.floor((year + 1) / 3) % 4
  const cut = 8 - 2 * (stem % 5)
  // 旬空只标与年干阴阳相同的一支。解神按月、年解按年，各自安放。
  return {
    天伤: life - 7, 天使: life - 5, 天才: life + year, 天寿: body + year,
    台辅: 6 + hour, 封诰: 2 + hour,
    三台: minor.左辅 + day - 1, 八座: minor.右弼 - day + 1,
    恩光: minor.文昌 + day - 2, 天贵: minor.文曲 + day - 2,
    天刑: 9 + month, 天姚: 1 + month, 解神: 8 + 2 * Math.floor(month / 2),
    天巫: indexOf('巳申寅亥'[month % 4]), 天月: indexOf('戌巳辰寅未卯亥未寅午戌寅'[month]),
    阴煞: 2 - 2 * month,
    天官: indexOf('未辰巳寅卯酉亥酉戌午'[stem]), 天福: indexOf('酉申子亥卯寅午巳午巳'[stem]),
    天厨: indexOf('巳午子巳午申寅午酉亥'[stem]),
    截路: cut, 空亡: cut + 1, 旬空: year - stem - 2 + stem % 2,
    天空: year + 1, 天哭: 6 - year, 天虚: 6 + year, 龙池: 4 + year, 凤阁: 10 - year,
    红鸾: 3 - year, 天喜: 9 - year, 孤辰: 2 + 3 * season, 寡宿: 10 + 3 * season,
    蜚廉: indexOf('申酉戌巳午未寅卯辰亥子丑'[year]), 破碎: indexOf('巳丑酉'[year % 3]),
    华盖: 4 - 3 * year, 咸池: 9 - 3 * year, 天德: 9 + year, 月德: 5 + year, 年解: 10 - year,
  }
}

function report(c) {
  const { lunar, yearPillar, hourBranch, gender, effectiveMonth } = c
  const date = getMonthLabel(lunar.month, lunar.isLeap) + getDayLabel(lunar.day)
  const adjusted = lunar.isLeap ? '（按' + getMonthLabel(effectiveMonth, false) + '安星）' : ''
  const lines = [
    '紫微斗数本命盘　' + c.time + '　' + (gender === 'male' ? '男' : '女'),
    '农历' + yearPillar + '年' + date + ' ' + hourBranch + '时' + adjusted + '　23:00 换日',
    '命宫' + c.lifePalace + '　身宫' + c.bodyPalace + '　命主' + c.lifeRuler + '　身主' + c.bodyRuler +
      '　' + c.bureau.name + '　大限' + c.direction + '（虚岁）',
    '生年四化　' + c.transformations.map(t => t.star + '化' + t.type + '（' + t.branch + '）').join('　'),
  ]
  for (const p of c.palaces) {
    const label = s => {
      const level = p.brightness[s]
      return level ? s + '（' + (level === '不' ? '不得地' : level) + '）' : s
    }
    lines.push([
      p.stem + p.branch + ' ' + p.name + (p.isBody ? '（身宫）' : ''),
      p.majorStars.length ? '主星 ' + p.majorStars.map(label).join('、') : '无主星',
      p.minorStars.length ? '辅星 ' + p.minorStars.map(label).join('、') : '',
      p.otherStars.length ? '杂曜 ' + p.otherStars.join('、') : '',
      '长生十二神 ' + p.growth, '博士十二神 ' + p.doctor, '将前 ' + p.generalCycle, '岁前 ' + p.yearCycle,
      '大限 ' + p.decade.start + '–' + p.decade.end, '小限 ' + p.minorAges.join('、'),
    ].filter(Boolean).join('　'))
  }
  return lines.join('\n')
}

function cast(at, { gender } = {}) {
  if (gender !== 'male' && gender !== 'female') throw new TypeError('gender 须为 male 或 female')
  const { time, lunar, hourIndex: hour } = chartTime(at)
  // 农历年从正月初一换，不能直接借用立春换年的四柱。month 从 0 起，day 从 1 起。
  const stem = (lunar.year - 4) % 10
  const year = (lunar.year - 4) % 12
  const month = wrap(lunar.month - 1 + Number(lunar.isLeap && lunar.day > 15))
  const life = wrap(2 + month - hour)
  const body = wrap(2 + month + hour)
  const tiger = (2 + 2 * stem) % 10
  const palaceStem = branch => (tiger + wrap(branch - 2)) % 10
  const bureau = bureauOf(palaceStem(life), life)
  // 日数补齐为局数的倍数，寅起商数，补数奇退偶进。天府与紫微关于寅申轴对称。
  const quotient = Math.ceil(lunar.day / bureau.number)
  const addedDays = quotient * bureau.number - lunar.day
  const ziwei = wrap(2 + quotient - 1 + (addedDays % 2 ? -addedDays : addedDays))
  const tianfu = wrap(4 - ziwei)
  const major = majorStars(ziwei, tianfu)
  const minor = minorStars(stem, year, month, hour)
  const other = otherStars(stem, year, month, lunar.day, hour, life, body, minor)
  const positions = { ...major, ...minor }
  const transformations = TRANSFORMATIONS[stem].split(' ').map((star, i) => ({
    type: '禄权科忌'[i], star, branch: branchOf(positions[star]),
  }))

  const male = gender === 'male'
  const step = (stem % 2 === 0) === male ? 1 : -1
  const firstGrowth = indexOf('申亥巳申寅'[bureau.number - 2])
  const firstGeneral = indexOf('子酉午卯'[year % 4])
  const firstMinor = indexOf('戌未辰丑'[year % 4])
  const palaces = Array.from(BRANCHES, (branch, i) => {
    const start = bureau.number + 10 * wrap((i - life) * step)
    const age = 1 + wrap((i - firstMinor) * (male ? 1 : -1))
    return {
      branch, stem: STEMS[palaceStem(i)], name: PALACES[wrap(life - i)], isBody: i === body,
      majorStars: [], minorStars: [], otherStars: [], brightness: {},
      growth: GROWTH[wrap((i - firstGrowth) * step)], doctor: DOCTORS[wrap((i - minor.禄存) * step)],
      generalCycle: GENERALS[wrap(i - firstGeneral)], yearCycle: YEARS[wrap(i - year)],
      decade: { start, end: start + 9 }, minorAges: Array.from({ length: 10 }, (_, n) => age + n * 12),
    }
  })
  for (const [key, stars] of [['majorStars', major], ['minorStars', minor], ['otherStars', other]]) {
    for (const [star, position] of Object.entries(stars)) {
      const i = wrap(position)
      palaces[i][key].push(star)
      if (BRIGHTNESS[star]) palaces[i].brightness[star] = BRIGHTNESS[star][i]
    }
  }
  const chart = {
    method: 'ziwei', version: '1.0.0', time, gender,
    rules: {
      zone: 'UTC+8', year: '农历正月初一', day: '23:00',
      leapMonth: '初一至十五按本月，十六起按次月，日数不变',
      transformations: '南派，壬年左辅化科', brightness: '《紫微斗数全书》卷二庙旺表',
      decade: '命宫起，虚岁按局数起算，阳男阴女顺，阴男阳女逆', minorAges: '虚岁1至120，男顺女逆',
    },
    lunar, effectiveMonth: month + 1, yearPillar: STEMS[stem] + BRANCHES[year], hourBranch: BRANCHES[hour],
    lifePalace: BRANCHES[life], bodyPalace: BRANCHES[body], lifeRuler: LIFE_RULERS[life], bodyRuler: BODY_RULERS[year % 6],
    bureau, direction: step === 1 ? '顺行' : '逆行',
    placement: {
      tigerStem: STEMS[tiger], lifePillar: STEMS[palaceStem(life)] + BRANCHES[life],
      addedDays, quotient, ziweiBranch: BRANCHES[ziwei], tianfuBranch: BRANCHES[tianfu],
    },
    transformations, palaces,
  }
  return { ...chart, reportText: report(chart) }
}

module.exports = { cast }
