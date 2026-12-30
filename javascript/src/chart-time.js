const { getCalendarInfo, getHourGanZhi, getLunarMonthDay, wallParts } = require('./calendar.js')

const HOUR = 3_600_000
const ISO = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)$/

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
  // Normalize the common Python separator/offset before calling Date.parse.
  const instant = Date.parse(at.replace(' ', 'T').replace(/([+-]\d\d)(\d\d)$/, '$1:$2'))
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

// All chart methods start from one instant. Only the lunar date and day pillar
// advance at 23:00. Solar terms use the original clock, even in the Zi hour.
function chartTime(at) {
  const wall = toBeijingWall(at)
  const { dateStr, timeStr } = clockFields(wall)
  const calendar = getCalendarInfo(wall)
  const hourIndex = Math.floor((wallParts(wall).h + 1) / 2) % 12
  const { gzYear: year, gzMonth: month, gzDay: day } = calendar
  const pillars = { year, month, day, hour: getHourGanZhi(day[0], hourIndex) }
  const lunar = getLunarMonthDay(wall)
  const { y, m } = wallParts(wall + HOUR)
  // Before Lunar New Year in January/February we still have lunar month 11/12.
  const lunarYear = m <= 2 && lunar.month >= 11 ? y - 1 : y
  return {
    wall, time: dateStr + 'T' + timeStr + '+08:00', pillars, calendar,
    lunar: { year: lunarYear, ...lunar }, hourIndex,
  }
}

module.exports = { chartTime, toBeijingWall, clockFields }
