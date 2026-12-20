const { algorithmVersion } = require('./package.json')
const calendarUtils = require('./src/calendar.js')
const divination = require('./src/divination.js')
const liurenUtils = require('./src/liuren.js')
const small = require('./src/xiaoliuren.js')

const HOUR = 3_600_000
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'
const ISO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/

function instantMs(at) {
  if (typeof at !== 'string') {
    const value = at instanceof Date ? at.getTime() : at
    if (!Number.isFinite(value)) throw new TypeError('时间须为带时区的 ISO 8601 字符串、Date 或 Unix 毫秒')
    return Math.trunc(value)
  }
  const match = ISO.exec(at)
  if (!match) throw new TypeError('时间字符串须带时区，例如 2026-10-25T14:30:00+08:00')
  const [, y, m, d, h, min, sec = '0'] = match
  const check = new Date(Date.UTC(+y, +m - 1, +d, +h, +min, +sec))
  const instant = Date.parse(at)
  if (!Number.isFinite(instant) || check.getUTCFullYear() !== +y || check.getUTCMonth() !== +m - 1 ||
      check.getUTCDate() !== +d || check.getUTCHours() !== +h ||
      check.getUTCMinutes() !== +min || check.getUTCSeconds() !== +sec) {
    throw new RangeError('日期或时间不存在')
  }
  return instant
}

function toBeijingWall(at, longitude) {
  const wall = instantMs(at) + 8 * HOUR
  if (wall < Date.UTC(1900, 0, 1) || wall >= Date.UTC(2100, 11, 31, 23)) {
    throw new RangeError('换算后的北京时间超出支持范围：1900-01-01 至 2100-12-31 22:59:59')
  }
  if (longitude != null && (wall < Date.UTC(1900, 0, 2) || wall >= Date.UTC(2100, 11, 30))) {
    throw new RangeError('使用经度校正时，日期须在 1900-01-02 至 2100-12-29 之间')
  }
  return wall
}

function clockFields(wall) {
  const [dateStr, timeStr] = new Date(wall).toISOString().slice(0, 19).split('T')
  return { dateStr, timeStr }
}

function validateNumbers(numbers) {
  if (!Array.isArray(numbers) || numbers.length !== 3 || !numbers.every(n => Number.isSafeInteger(n) && n > 0)) {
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
  question = '', longitude = null, monthGeneral, hourBranch, nobleMode,
} = {}) {
  if (longitude != null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
    throw new RangeError('longitude 须在 -180 至 180 之间')
  }
  validateBranch(monthGeneral, '月将')
  validateBranch(hourBranch, '占时')
  if (nobleMode != null && !['day', 'night'].includes(nobleMode)) throw new RangeError('贵人模式须为 day 或 night')
  const wall = toBeijingWall(at, longitude)
  return liurenUtils.performLiuren({
    ...clockFields(wall), longitude, question, overrides: { monthGeneral, hourBranch, nobleMode },
  })
}

function castXiaoliuren(at, { numbers = null, question = '' } = {}) {
  if (numbers != null) validateNumbers(numbers)
  return small.performXiaoliuren({ ...clockFields(toBeijingWall(at)), nums: numbers, question })
}

module.exports = {
  algorithmVersion,
  calendar: { at: at => calendarUtils.getCalendarInfo(toBeijingWall(at)) },
  meihua: { cast: castMeihua },
  liuren: { cast: castLiuren },
  xiaoliuren: { cast: castXiaoliuren },
}
