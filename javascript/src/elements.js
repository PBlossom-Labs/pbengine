const { HEXAGRAMS_DATA } = require('./hexagrams.js')

const HEX_DATA = HEXAGRAMS_DATA
const ZHI_ELEMENTS = HEX_DATA.dizhi
const GANZHI_ELEMENTS = Object.assign({}, HEX_DATA.tiangan, HEX_DATA.dizhi)

const ELEMENT_LINE_CLASS = {
  金: 'line-gold',
  木: 'line-wood',
  水: 'line-water',
  火: 'line-fire',
  土: 'line-earth',
}

const ELEMENT_TEXT_CLASS = {
  金: 'gz-gold',
  木: 'gz-wood',
  水: 'gz-water',
  火: 'gz-fire',
  土: 'gz-earth',
}

function elementLineClass(element) {
  return ELEMENT_LINE_CLASS[element] || 'line-earth'
}

function elementTextClass(element) {
  return ELEMENT_TEXT_CLASS[element] || 'gz-plain'
}

// 阴阳：天干按本身；地支看它的第一个藏干（本气），如子藏癸为阴、亥藏壬为阳。圆点的外圈阳白阴黑
const YANG_CHARS = '甲丙戊庚壬寅辰巳申戌亥'
const YIN_CHARS = '乙丁己辛癸子丑卯午未酉'

function yinYangClass(char) {
  if (YANG_CHARS.indexOf(char) >= 0) return 'gz-yang'
  if (YIN_CHARS.indexOf(char) >= 0) return 'gz-yin'
  return ''
}

function makeGanzhiParts(ganzhiText) {
  return String(ganzhiText || '').split('').map((char, index) => {
    const element = GANZHI_ELEMENTS[char]
    const yy = yinYangClass(char)
    return {
      key: `gz-${index}`,
      text: char,
      className: yy ? `${elementTextClass(element)} ${yy}` : elementTextClass(element),
    }
  })
}

module.exports = {
  ZHI_ELEMENTS,
  GANZHI_ELEMENTS,
  ELEMENT_LINE_CLASS,
  ELEMENT_TEXT_CLASS,
  elementLineClass,
  elementTextClass,
  yinYangClass,
  makeGanzhiParts,
}
