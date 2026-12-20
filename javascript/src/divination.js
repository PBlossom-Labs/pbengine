const { getCalendarInfo, getHourGanZhi, toWall, wallParts, pad } = require('./calendar.js')
const { HEXAGRAMS_DATA } = require('./hexagrams.js')
const { ZHI_ELEMENTS, elementLineClass, yinYangClass, makeGanzhiParts } = require('./elements.js')

const HEX_DATA = HEXAGRAMS_DATA
const YAO_TO_NUM = {}

Object.keys(HEX_DATA.trigrams).forEach((key) => {
  const yao = HEX_DATA.trigrams[key].yao
  YAO_TO_NUM[yao.join('-')] = Number(key)
})

const WUXING_SHENG = HEX_DATA.wuxing.sheng
const WUXING_KE = HEX_DATA.wuxing.ke

function normalizeNumber(num, maxVal) {
  const result = num % maxVal
  return result === 0 ? maxVal : result
}

function getTrigramInfo(num) {
  return HEX_DATA.trigrams[String(num)]
}

function getHexName(upperNum, lowerNum) {
  const key = `${upperNum}-${lowerNum}`
  const hexagram = HEX_DATA.hexagrams[key]
  return hexagram && hexagram.name ? hexagram.name : `${getTrigramInfo(upperNum).name}${getTrigramInfo(lowerNum).name}`
}

function analyzeRelation(ti, yong) {
  if (ti === yong) return '体用比和'
  if (WUXING_SHENG[ti] === yong) return '体生用'
  if (WUXING_SHENG[yong] === ti) return '用生体'
  if (WUXING_KE[ti] === yong) return '体克用'
  if (WUXING_KE[yong] === ti) return '用克体'
  return '关系持平'
}

function makeRelationParts(desc) {
  if (!desc) return [{ text: desc, bold: false }]
  const BOLD = ['克', '生', '比和']
  const cleaned = desc.replace(/\s+/g, '')
  if (cleaned === '体用比和') {
    return [{ text: '体用', bold: false }, { text: '比和', bold: true }]
  }
  for (var i = 0; i < BOLD.length; i++) {
    var word = BOLD[i]
    var idx = cleaned.indexOf(word)
    if (idx >= 0) {
      var parts = []
      if (idx > 0) parts.push({ text: cleaned.slice(0, idx), bold: false })
      parts.push({ text: word, bold: true })
      var after = cleaned.slice(idx + word.length)
      if (after) parts.push({ text: after, bold: false })
      return parts
    }
  }
  return [{ text: cleaned, bold: false }]
}

function analyzeLingRelation(zhi, ti) {
  const zhiElement = ZHI_ELEMENTS[zhi]
  if (zhiElement === ti) return '比和'
  if (WUXING_SHENG[zhiElement] === ti) return '生体'
  if (WUXING_SHENG[ti] === zhiElement) return '体泄'
  if (WUXING_KE[zhiElement] === ti) return '克体'
  if (WUXING_KE[ti] === zhiElement) return '体克'
  return ''
}

function makeLingData(calendarInfo, hourGz, tiElement) {
  const pillars = [
    { label: '年', value: calendarInfo.gzYear },
    { label: '月', value: calendarInfo.gzMonth },
    { label: '日', value: calendarInfo.gzDay },
    { label: '时', value: hourGz },
  ]

  return pillars.map((item) => {
    const zhi = item.value.charAt(1)
    const element = ZHI_ELEMENTS[zhi]
    return {
      label: item.label,
      zhi,
      element,
      elementClass: elementLineClass(element),
      yyClass: yinYangClass(zhi),
      rel: analyzeLingRelation(zhi, tiElement),
    }
  })
}

function makeLines(yaoLines, changeYao, tiPos, upper, lower) {
  const lines = []

  for (let index = 5; index >= 0; index -= 1) {
    let roleLabel = ''
    if (index === 4) roleLabel = tiPos === 'upper' ? '体' : '用'
    if (index === 1) roleLabel = tiPos === 'lower' ? '体' : '用'
    const trigram = index >= 3 ? upper : lower

    lines.push({
      key: `line-${index}`,
      isYang: yaoLines[index] === 1,
      isChanging: changeYao === index + 1,
      roleLabel,
      lineClass: elementLineClass(trigram.element),
      sideName: trigram.name,
      sideElement: trigram.element,
      sideNature: trigram.nature,
    })
  }

  return lines
}

function makeCard(key, title, upperNum, lowerNum, yaoLines, changeYao, tiPos, calendarInfo, hourGz) {
  const upper = getTrigramInfo(upperNum)
  const lower = getTrigramInfo(lowerNum)
  const tiElement = tiPos === 'upper' ? upper.element : lower.element
  const yongElement = tiPos === 'upper' ? lower.element : upper.element

  return {
    key,
    title,
    name: getHexName(upperNum, lowerNum),
    upperNum,
    lowerNum,
    upperSymbol: upper.symbol,
    lowerSymbol: lower.symbol,
    upperName: upper.name,
    lowerName: lower.name,
    upperElement: upper.element,
    lowerElement: lower.element,
    upperNature: upper.nature,
    lowerNature: lower.nature,
    upperText: `${upper.name}${upper.element} ${upper.nature}`,
    lowerText: `${lower.name}${lower.element} ${lower.nature}`,
    tiElement,
    yongElement,
    // 体、用的卦名：页面和导出图上体用一行写卦名，五行由色条表示（与体互、用互同一写法）
    tiName: tiPos === 'upper' ? upper.name : lower.name,
    yongName: tiPos === 'upper' ? lower.name : upper.name,
    relationDesc: analyzeRelation(tiElement, yongElement),
    relationParts: makeRelationParts(analyzeRelation(tiElement, yongElement)),
    relationClass: elementLineClass(tiElement),
    lines: makeLines(yaoLines, changeYao, tiPos, upper, lower),
    lingData: makeLingData(calendarInfo, hourGz, tiElement),
  }
}

// 互卦取本卦二至四爻为下互、三至五爻为上互；与体卦同一侧的是体互，另一侧是用互（体卦上下位置全程不变）。
function relationToTi(el, ti) {
  if (el === ti) return '比和'
  if (WUXING_SHENG[el] === ti) return '生体'
  if (WUXING_SHENG[ti] === el) return '体生'
  if (WUXING_KE[ti] === el) return '体克'
  if (WUXING_KE[el] === ti) return '克体'
  return ''
}
// 纯乾、纯坤没有互卦（“互其变卦”）：直接拿变卦的上下卦当互卦，体位当体互、用位当用互。
function makeHuCard(benLines, bianUpper, bianLower, bianLines, tiPos, benTiElement, calendarInfo, hourGz) {
  const pure = benLines.every((v) => v === benLines[0])
  let upperNum = bianUpper, lowerNum = bianLower, lines = bianLines
  if (!pure) {
    const lowerLines = [benLines[1], benLines[2], benLines[3]]
    const upperLines = [benLines[2], benLines[3], benLines[4]]
    lowerNum = YAO_TO_NUM[lowerLines.join('-')]
    upperNum = YAO_TO_NUM[upperLines.join('-')]
    lines = lowerLines.concat(upperLines)
  }
  // 互卦没有动爻
  const card = makeCard('hu', '互卦', upperNum, lowerNum, lines, 0, tiPos, calendarInfo, hourGz)
  const upper = getTrigramInfo(upperNum)
  const lower = getTrigramInfo(lowerNum)
  const tiHu = tiPos === 'upper' ? upper : lower
  const yongHu = tiPos === 'upper' ? lower : upper
  const tiRel = relationToTi(tiHu.element, benTiElement)
  const yongRel = relationToTi(yongHu.element, benTiElement)
  const row = (label, tri, rel) => ({ label, zhi: tri.name, element: tri.element, elementClass: elementLineClass(tri.element), rel })
  return Object.assign(card, {
    relationClass: elementLineClass(benTiElement),
    tiElement: tiHu.element,
    yongElement: yongHu.element,
    roleKeys: ['体互', '用互'],
    lingData: [row('体互', tiHu, tiRel), row('用互', yongHu, yongRel)],
    huDetail: {
      fromBian: pure,
      benTi: `${tiPos === 'upper' ? '上' : '下'}卦`,
      benTiElement,
      rows: [
        { key: 'ti', label: '体互', name: tiHu.name, element: tiHu.element, rel: tiRel },
        { key: 'yong', label: '用互', name: yongHu.name, element: yongHu.element, rel: yongRel },
      ],
    },
  })
}

function formatRelWithElements(desc, tiEl, yongEl) {
  if (desc === '体用比和') return `体(${tiEl})用(${yongEl})比和`
  return desc.replace('体', `体(${tiEl})`).replace('用', `用(${yongEl})`)
}

function makeReport(result) {
  const lineLabels = ['初', '二', '三', '四', '五', '上']
  const ganzhiItems = result.ganzhiText ? result.ganzhiText.split(/\s+/) : []
  const reportGanzhi =
    ganzhiItems.length === 4
      ? `${ganzhiItems[0]}年 ${ganzhiItems[1]}月 ${ganzhiItems[2]}日 ${ganzhiItems[3]}时`
      : result.ganzhiText
  const nums = result.inputNums || []
  const moving = nums.length === 3 ? lineLabels[(normalizeNumber(nums[2], 6) || 1) - 1] + '爻动' : ''
  const cardLine = (card) => {
    const suffix = card.huDetail ? '互' : '卦'
    const role = (i) => (card.lines[i] && card.lines[i].roleLabel ? card.lines[i].roleLabel + suffix : '')
    const tri = (pos, name, el, r) => `${pos}${name}（${r ? r + '·' : ''}${el}）`
    const head = `${card.title}：${card.name}　${tri('上', card.upperName, card.upperElement, role(1))}　${tri('下', card.lowerName, card.lowerElement, role(4))}`
    const hu = card.huDetail
    if (hu) {
      const rels = hu.rows.map((r) => `${r.label}对体：${r.rel}`)
      return `${head}　${rels.join('，')}${hu.fromBian ? '（纯乾、纯坤无互卦，取变卦）' : ''}`
    }
    return `${head}　${formatRelWithElements(card.relationDesc, card.tiElement || '', card.yongElement || '')}`
  }
  return [
    '梅花易数',
    `开始时间：${result.timestamp}`,
    `四柱：${reportGanzhi}`,
    nums.length ? `数字：${nums.join(' ')}${moving ? `（${moving}）` : ''}` : '',
    ...result.cards.map(cardLine),
    result.note ? `备注：${result.note}` : '',
  ].filter(Boolean).join('\n')
}

function performDivination(inputNumbers, at) {
  // Date 沿用设备钟面；数字沿用 calendar 的 wall 约定，供无界面的计算入口跨时区使用。
  const wall = typeof at === 'number' ? at : toWall(at === undefined ? new Date() : new Date(at.getTime()))
  if (!Number.isFinite(wall)) throw new Error('开始时间无效')
  const parts = wallParts(wall)
  const n1 = normalizeNumber(inputNumbers[0], 8)
  const n2 = normalizeNumber(inputNumbers[1], 8)
  const n3 = normalizeNumber(inputNumbers[2], 6)

  const currentHour = parts.h
  // 晚子时（23 点）的日柱由 getCalendarInfo 自己按次日计，这里不能再加一天
  const calendarInfo = getCalendarInfo(wall)
  const hourIndex = currentHour === 23 ? 0 : Math.floor((currentHour + 1) / 2) % 12
  const hourGz = getHourGanZhi(calendarInfo.gzDay.charAt(0), hourIndex)
  const timestamp = `${parts.y}-${pad(parts.m)}-${pad(parts.d)} ${pad(parts.h)}:${pad(parts.mi)}:${pad(parts.s)}`
  const ganzhiText = `${calendarInfo.gzYear} ${calendarInfo.gzMonth} ${calendarInfo.gzDay} ${hourGz}`

  const benUpper = n1
  const benLower = n2
  const benUpperInfo = getTrigramInfo(benUpper)
  const benLowerInfo = getTrigramInfo(benLower)
  const benLines = benLowerInfo.yao.concat(benUpperInfo.yao)

  const bianLines = benLines.slice()
  bianLines[n3 - 1] = bianLines[n3 - 1] === 1 ? 0 : 1
  const bianLower = YAO_TO_NUM[bianLines.slice(0, 3).join('-')]
  const bianUpper = YAO_TO_NUM[bianLines.slice(3).join('-')]

  const tiPos = n3 >= 4 ? 'lower' : 'upper'
  const benCard = makeCard('ben', '本卦', benUpper, benLower, benLines, n3, tiPos, calendarInfo, hourGz)
  const cards = [
    benCard,
    makeCard('bian', '变卦', bianUpper, bianLower, bianLines, n3, tiPos, calendarInfo, hourGz),
    makeHuCard(benLines, bianUpper, bianLower, bianLines, tiPos, benCard.tiElement, calendarInfo, hourGz),
  ]

  const result = {
    timestamp,
    ganzhiText,
    ganzhiParts: makeGanzhiParts(ganzhiText),
    historyPillars: ganzhiText.split(/\s+/),
    note: '',
    // 存用户输入的原数（如 22 33 44），不存取余后的数；起卦计算用上面的 n1、n2、n3
    inputNums: [0, 1, 2].map((i) => Number(inputNumbers[i])),
    reportText: '',
    cards,
  }

  result.reportText = makeReport(result)
  return result
}

module.exports = { performDivination }
