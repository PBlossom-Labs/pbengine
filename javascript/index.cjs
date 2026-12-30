const { algorithmVersion } = require('./package.json')
const calendarUtils = require('./src/calendar.js')
const divination = require('./src/divination.js')
const liurenUtils = require('./src/liuren.js')
const small = require('./src/xiaoliuren.js')
const bazi = require('./src/bazi.js')
const ziwei = require('./src/ziwei.js')
const qimen = require('./src/qimen.js')
const liuyao = require('./src/liuyao.js')

const { toBeijingWall, clockFields } = require('./src/chart-time.js')
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'

function validateNumbers(numbers) {
  if (!Array.isArray(numbers) || numbers.length !== 3 || !Array.from(numbers).every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new TypeError('报数须为三个正整数')
  }
}

function validateBranch(branch, name) {
  if (branch != null && (typeof branch !== 'string' || branch.length !== 1 || !BRANCHES.includes(branch))) {
    throw new RangeError(name + '须为一个地支')
  }
}

function castMeihua(numbers, at, { question = '' } = {}) {
  validateNumbers(numbers)
  const wall = toBeijingWall(at)
  const result = divination.performDivination(numbers, wall)
  const [ben] = result.cards
  const movingLine = ben.lines.length - ben.lines.findIndex(line => line.isChanging)
  return {
    ...result, note: question, question, moving_line: movingLine,
    body_position: movingLine <= 3 ? 'upper' : 'lower',
  }
}

function castLiuren(at, {
  question = '', longitude = null, monthGeneral, hourBranch, nobleMode, sheHai = 'pb',
} = {}) {
  if (longitude != null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
    throw new RangeError('longitude 须在 -180 至 180 之间')
  }
  validateBranch(monthGeneral, '月将')
  validateBranch(hourBranch, '占时')
  if (nobleMode != null && !['day', 'night'].includes(nobleMode)) throw new RangeError('贵人模式须为 day 或 night')
  const wall = toBeijingWall(at, longitude)
  return liurenUtils.performLiuren({
    ...clockFields(wall), longitude, question, overrides: { monthGeneral, hourBranch, nobleMode, sheHai },
  })
}

function castXiaoliuren(at, { numbers = null, question = '' } = {}) {
  if (numbers != null) validateNumbers(numbers)
  return small.performXiaoliuren({ ...clockFields(toBeijingWall(at)), nums: numbers, question })
}

const charts = {
  meihua: { cast: castMeihua },
  liuren: { cast: castLiuren },
  xiaoliuren: { cast: castXiaoliuren },
  bazi, ziwei, qimen, liuyao,
}
const { replay } = require('./src/replay.js')

module.exports = {
  algorithmVersion,
  calendar: { at: at => calendarUtils.getCalendarInfo(toBeijingWall(at)) },
  ...charts,
  replay: record => replay(record, charts),
  output: require('./src/output.js'),
}
