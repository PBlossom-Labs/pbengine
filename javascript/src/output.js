// Convert an existing cast, never cast again. Machine exports omit reports,
// caller questions, notes and presentation fields. Preserve the raw cast separately.
const { algorithmVersion } = require('../package.json')

const PILLARS = 'year month day hour'
const COMMON = 'zone year month day'

// Only scalars and scalar lists pass here. Every nested record has its own
// field list, so adding metadata to a cast never opts it into AI exports.
function scalar(value) {
  if (value === null || ['string', 'boolean'].includes(typeof value) || Number.isFinite(value)) return value
  throw new TypeError('排盘字段有误')
}
function pick(source, keys) {
  const fields = typeof keys === 'string' ? keys.split(' ') : keys
  return Object.fromEntries(fields.map(key => {
    const value = source[key]
    return [key, Array.isArray(value) ? value.map(scalar) : scalar(value)]
  }))
}

function shape(chart) {
  if (!chart || typeof chart !== 'object') throw new TypeError('请传入 PBEngine 排盘结果')
  const c = chart
  const schema = 'pbengine.chart.v1'
  const base = c.method ? { schema, ...pick(c, 'method version time') } : {}
  if (c.method === 'ziwei') {
    return {
      ...base, rules: pick(c.rules, 'zone year day leapMonth transformations brightness decade minorAges'),
      ...pick(c, 'gender effectiveMonth yearPillar hourBranch lifePalace bodyPalace lifeRuler bodyRuler direction'),
      lunar: pick(c.lunar, 'year month day isLeap'),
      bureau: pick(c.bureau, 'name element number'),
      placement: pick(c.placement, 'tigerStem lifePillar addedDays quotient ziweiBranch tianfuBranch'),
      transformations: c.transformations.map(t => pick(t, 'type star branch')),
      palaces: c.palaces.map(p => ({
        ...pick(p, 'branch stem name isBody majorStars minorStars otherStars growth doctor generalCycle yearCycle minorAges'),
        brightness: pick(p.brightness, [...p.majorStars, ...p.minorStars].filter(s => Object.hasOwn(p.brightness, s))),
        decade: pick(p.decade, 'start end'),
      })),
    }
  }
  if (c.method === 'qimen') {
    const source = c.doorDirection === undefined
      ? { ...c, doorDirection: ({ 阳遁: '顺行', 阴遁: '逆行' })[c.dun] } : c
    return {
      ...base, rules: pick(c.rules, COMMON + ' school ju center void horse'), pillars: pick(c.pillars, PILLARS),
      ...pick(source, 'solarTerm termStart yuan fuTou dun ju xunShou hiddenStem xunPalace doorSteps doorDirection voidBranches horse'),
      zhiFu: pick(c.zhiFu, 'name rawPalace palace'), zhiShi: pick(c.zhiShi, 'name rawPalace palace'),
      pillarVoids: pick(c.pillarVoids, PILLARS),
      palaces: c.palaces.map(p => pick(p, 'number name direction element branches earthStem earthGuest heavenOrigin heavenStem heavenGuest star starGuest doorOrigin door deity voidBranches horse')),
    }
  }
  if (c.method === 'bazi') {
    return {
      ...base, rules: pick(c.rules, COMMON + ' growth luck'), pillars: pick(c.pillars, PILLARS),
      ...pick(c, 'gender dayMaster'), monthStart: pick(c.monthStart, 'name time'), monthEnd: pick(c.monthEnd, 'name time'),
      details: Object.fromEntries(PILLARS.split(' ').map(key => {
        const d = c.details[key]
        return [key, {
          ...pick(d, 'ganZhi stemElement branchElement stemGod naYin growth xun voidBranches'),
          hidden: d.hidden.map(h => pick(h, 'stem element god')),
        }]
      })),
      luck: c.luck && {
        ...pick(c.luck, 'direction reference start'), startAge: pick(c.luck.startAge, 'years months days hours'),
        decades: c.luck.decades.map(d => pick(d, 'ganZhi stemGod start endExclusive')),
      },
    }
  }
  if (c.method === 'liuyao') {
    function hexagram(h, original) {
      return {
        ...pick(h, 'name number upperName lowerName palace palaceElement stage shi ying'),
        lines: h.lines.map(line => ({
          ...pick(line, 'number isYang ganZhi element relative isVoid spirit role'),
          ...(original ? {
            ...pick(line, 'value isChanging'),
            hidden: line.hidden && pick(line.hidden, 'stem branch ganZhi element relative isVoid'),
          } : {}),
        })),
      }
    }
    return {
      ...base, rules: {
        ...pick(c.rules, COMMON + ' lineOrder movingValues relatives shiYing hidden'),
        lineValues: pick(c.rules.lineValues, '6 7 8 9'),
      },
      pillars: pick(c.pillars, PILLARS), ...pick(c, 'inputLines movingLines monthBranch dayBranch xun voidBranches'),
      original: hexagram(c.original, true), changed: hexagram(c.changed, false),
    }
  }
  const legacy = { schema, version: algorithmVersion, rules: { zone: 'UTC+8', day: '23:00' } }
  const clock = str => str.replace(' ', 'T') + '+08:00'
  if (!c.method && c.cards && c.historyPillars) {
    return {
      ...legacy, method: 'meihua', time: clock(c.timestamp),
      pillars: Object.fromEntries(PILLARS.split(' ').map((k, i) => [k, scalar(c.historyPillars[i])])),
      numbers: c.inputNums.map(scalar), movingLine: scalar(c.moving_line), bodyPosition: scalar(c.body_position),
      cards: c.cards.map(card => ({
        ...pick(card, 'key title name upperName lowerName upperElement lowerElement tiName yongName'),
        ...(card.key === 'hu' ? { fromBian: scalar(card.huDetail.fromBian) } : { relation: scalar(card.relationDesc) }),
        linesBottomUp: card.lines.map(l => l.isYang ? '阳' : '阴').reverse(),
      })),
    }
  }
  if (!c.method && c.liuren) {
    const l = c.liuren
    return {
      ...legacy, method: 'liuren', time: clock(c.calendar.solar),
      ...pick(c.calendar, 'trueSolarTime lunar jieqiPrev jieqiNext ganzhi'),
      version: l.sheHai ? '0.1.1' : legacy.version, sheHai: scalar(l.sheHai ?? 'pb'),
      ...pick(l, 'monthGeneral monthGeneralOverridden hourBranch hourBranchOverridden nobleMode nobleModeOverridden nobleBranch nobleEarth xun emptyBranches courseTypes'),
      hiddenStems: l.hiddenStems.map(s => scalar(s.ganzhi)),
      twelveGenerals: l.twelveGenerals.map(g => pick(g, 'earth heaven general')),
      fourLessons: l.fourLessons.map(r => pick(r, 'name subject lower upper relation general')),
      threeTransmissions: l.threeTransmissions.map(t => pick(t, 'name branch stem isEmpty element sixRelative general earth')),
    }
  }
  if (!c.method && c.palace && c.steps) {
    return {
      ...legacy, method: 'xiaoliuren', time: clock(c.timestamp || c.solar), ...pick(c, 'lunar by nums'),
      steps: c.steps.map(s => pick(s, 'key label palace')), palace: pick(c.palace, 'index name element god'),
    }
  }
  throw new TypeError('请传入 PBEngine 排盘结果')
}

function warning(d) {
  const t = d.time.slice(0, 16)
  if ((d.method === 'ziwei' || d.method === 'xiaoliuren') && t >= '2057-09-27T23:00' && t < '2057-10-27T23:00') {
    return '此月朔时接近午夜。PB 取 9 月 29 日为农历九月初一，与香港天文台预报相差一天。'
  }
  if ((d.method === 'qimen' && t === d.termStart.replace(' ', 'T')) ||
      (d.method === 'bazi' && t === d.monthStart.time.slice(0, 16))) {
    return '正值交节这一分钟。PB 按分钟换节，按秒或四舍五入的历表可能排出不同结果。'
  }
}

function forAI(chart) {
  // Plain, independent JSON even when a caller later annotates the original cast.
  const data = shape(chart)
  const caution = warning(data)
  if (caution) data.warning = caution
  if (data.method === 'meihua') {
    Object.assign(data.rules, {
      year: '立春', month: '十二节·按分', numbers: '依次为上卦、下卦、动爻，分别除以八、八、六，整除取除数',
      body: '动爻所在卦为用，另一卦为体', lineOrder: '初爻至上爻',
    })
  } else if (data.method === 'liuren') {
    // The exact correction would also reveal the caller's longitude.
    data.rules.year = '立春'
    data.rules.month = '十二节·按分'
    data.rules.lunarDay = '00:00'
    data.rules.clock = data.trueSolarTime ? '真太阳时' : '北京时间'
    data.rules.monthGeneral = '前后中气定月将，手选优先'
    data.rules.sheHai = data.sheHai === 'tanyuan' ? '《大六壬探原》，计起点，按贼克方向数' : 'PB，不计起点，只数上神受克'
    delete data.trueSolarTime
  } else if (data.method === 'xiaoliuren') {
    data.rules.count = data.by === 'num' ? '第一数从大安起一，后两数各从上一步的落宫起一' :
      '大安起正月，闰月按本月，月上起初一，日上起子时'
  }
  return data
}

function text(chart) {
  const c = shape(chart)
  const caution = warning(c)
  if (c.method !== 'meihua') return chart.reportText + (caution ? '\n' + caution : '')
  const rows = [
    '梅花　' + c.time, '四柱　' + Object.values(c.pillars).join('　'),
    '报数　' + c.numbers.join(' ') + '　' + '初二三四五上'[c.movingLine - 1] + '爻动',
  ]
  for (const card of c.cards) {
    const suffix = card.key === 'hu' ? '互' : ''
    rows.push([card.title, card.name, '上' + card.upperName + '下' + card.lowerName,
      '体' + suffix + card.tiName + '用' + suffix + card.yongName,
      card.relation || (card.fromBian ? '取变卦' : '取本卦中四爻')].join('　'))
  }
  return rows.join('\n')
}

module.exports = { forAI, text }
