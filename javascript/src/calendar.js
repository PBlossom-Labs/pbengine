const { LUNAR_DAYS, LUNAR_MONTHS_BASE64 } = require('./calendar-data.js')
const { ZHONGQI_DATA, SOLAR_TERM_DATA } = require('./solar-term-data.js')

const GAN_LIST = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
const ZHI_LIST = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
const WEEK_LABELS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const MONTH_LABELS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊']
const DAY_PREFIX = ['初', '十', '廿', '三']
const DAY_LABELS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
const HOUR_START_MAP = {
  甲: 0,
  己: 0,
  乙: 2,
  庚: 2,
  丙: 4,
  辛: 4,
  丁: 6,
  壬: 6,
  戊: 8,
  癸: 8,
}
const ZQ_NAMES = ['春分', '谷雨', '小满', '夏至', '大暑', '处暑', '秋分', '霜降', '小雪', '冬至', '大寒', '雨水']
const SOLAR_TERM_NAMES = [
  '春分', '清明', '谷雨', '立夏', '小满', '芒种',
  '夏至', '小暑', '大暑', '立秋', '处暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪',
  '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰',
]
const JIE_NAMES = ['立春', '惊蛰', '清明', '立夏', '芒种', '小暑', '立秋', '白露', '寒露', '立冬', '大雪', '小寒']
const MONTH_BRANCH_BY_JIE = {
  立春: '寅',
  惊蛰: '卯',
  清明: '辰',
  立夏: '巳',
  芒种: '午',
  小暑: '未',
  立秋: '申',
  白露: '酉',
  寒露: '戌',
  立冬: '亥',
  大雪: '子',
  小寒: '丑',
}
const MONTH_START_GAN_BY_YEAR_GAN = {
  甲: 2,
  己: 2,
  乙: 4,
  庚: 4,
  丙: 6,
  辛: 6,
  丁: 8,
  壬: 8,
  戊: 0,
  癸: 0,
}
const MG_BY_ZQ_NAME = {
  春分: 0, 谷雨: 1, 小满: 2, 夏至: 3, 大暑: 4, 处暑: 5,
  秋分: 6, 霜降: 7, 小雪: 8, 冬至: 9, 大寒: 10, 雨水: 11,
}
const ZHONGQI_ITEMS = ZHONGQI_DATA.map((row) => {
  const parts = row.split('|')
  const name = parts[0]
  const timeText = parts[1]
  const nums = timeText.match(/\d+/g).map(Number)
  return {
    name,
    timeText,
    time: Date.UTC(nums[0], nums[1] - 1, nums[2], nums[3], nums[4], 0),
  }
})
const SOLAR_TERM_ITEMS = SOLAR_TERM_DATA.map((row) => {
  const parts = row.split('|')
  const name = parts[0]
  const timeText = parts[1]
  const nums = timeText.match(/\d+/g).map(Number)
  return {
    name,
    timeText,
    time: Date.UTC(nums[0], nums[1] - 1, nums[2], nums[3], nums[4], 0),
  }
})

// 内部一律用“钟面时间”计算：把年月日时分秒按 UTC 编成毫秒数（下称 wall），不经过设备时区。
// 用户输入的就是北京时间的钟面读数，按本地 Date 算会让设备时区的夏令时混进来：
// 中国 1986–1991 年夏天（以及 1940 年代、1919 年）、设备在有夏令时的地区时，日柱和农历日期会差一天。
// 对外的函数既接受 Date（读它的本地年月日时分秒），也接受 wall 毫秒数。
const DAY_MS = 86400000
const BEIJING_OFFSET_MS = 8 * 3600000

function toWall(date) {
  if (typeof date === 'number') return date
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds())
}

function wallParts(wall) {
  const d = new Date(wall)
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), week: d.getUTCDay() }
}

function formatWallDateTime(wall) {
  const p = wallParts(wall)
  return `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`
}

// 农历：每个农历月一个字节（见 calendar-data.js），首次用到时展开成各月的起始天数，查某天用二分
let lunarMonths = null

function decodeBase64(value) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const input = value.replace(/=+$/, '')
  const bytes = new Uint8Array(Math.floor(input.length * 6 / 8))
  let buffer = 0, pending = 0, index = 0
  for (const character of input) {
    buffer = (buffer << 6) | alphabet.indexOf(character)
    pending += 6
    if (pending >= 8) {
      pending -= 8
      bytes[index++] = (buffer >>> pending) & 0xff
    }
  }
  return bytes
}

function getLunarMonths() {
  if (!lunarMonths) {
    const bytes = decodeBase64(LUNAR_MONTHS_BASE64)
    const starts = new Array(bytes.length)
    let day = 0
    for (let i = 0; i < bytes.length; i++) {
      starts[i] = day
      day += bytes[i] & 0x40 ? 30 : 29
    }
    lunarMonths = { bytes, starts }
  }
  return lunarMonths
}

// 自 1900-01-01 起第 offset 天的农历月、日；超出表的范围时按表的首尾那天算
function lunarAt(offset) {
  const { bytes, starts } = getLunarMonths()
  const o = Math.min(Math.max(offset, 0), LUNAR_DAYS - 1)
  let lo = 0, hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= o) lo = mid
    else hi = mid - 1
  }
  const b = bytes[lo]
  return { month: b & 0x0f, day: o - starts[lo] + 1, isLeap: (b & 0x80) > 0 }
}

// 日干支按天数推算：1900-01-01 甲戌
function dayGanZhi(offset) {
  return `${GAN_LIST[((offset % 10) + 10) % 10]}${ZHI_LIST[((offset + 10) % 12 + 12) % 12]}`
}

function pad(num) {
  return String(num).padStart(2, '0')
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function formatDateTime(date) {
  return `${formatDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatTermShort(timeText) {
  const nums = timeText.match(/\d+/g)
  if (!nums || nums.length < 5) return timeText
  return `${nums[1]}.${nums[2]} ${nums[3]}:${nums[4]}`
}

// wall 是北京时间的钟面读数，减 8 小时得到真实时刻
function getSolarLongitude(wall) {
  const d = (wall - BEIJING_OFFSET_MS - Date.UTC(2000, 0, 1, 12, 0, 0)) / DAY_MS
  const L = (280.46646 + 0.9856474 * d) % 360
  const M = ((357.52911 + 0.98560028 * d) % 360) * Math.PI / 180
  const C = 1.914602 * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M)
  return ((L + C) % 360 + 360) % 360
}

function signedAngleDiff(longitude, target) {
  return ((longitude - target + 540) % 360) - 180
}

function findSolarTermTime(aroundWall, targetLongitude, direction) {
  let hi
  let lo
  if (direction < 0) {
    hi = aroundWall
    while (signedAngleDiff(getSolarLongitude(hi), targetLongitude) > 0) hi -= DAY_MS
    lo = hi
    hi += DAY_MS
  } else {
    lo = aroundWall
    while (signedAngleDiff(getSolarLongitude(lo), targetLongitude) < 0) lo += DAY_MS
    hi = lo
    lo -= DAY_MS
  }

  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2
    if (signedAngleDiff(getSolarLongitude(mid), targetLongitude) >= 0) hi = mid
    else lo = mid
  }
  return hi
}

function getZhongqiInfo(date) {
  const baseTime = Math.floor(toWall(date) / 60000) * 60000
  let prev = null
  let next = null
  for (let i = 0; i < ZHONGQI_ITEMS.length; i++) {
    const item = ZHONGQI_ITEMS[i]
    if (item.time <= baseTime) prev = item
    if (item.time > baseTime) {
      next = item
      break
    }
  }
  if (prev && next) {
    return {
      prevName: prev.name,
      nextName: next.name,
      prevTime: prev.timeText,
      nextTime: next.timeText,
      prevText: `${prev.name} ${prev.timeText}`,
      nextText: `${next.name} ${next.timeText}`,
      sectorIndex: MG_BY_ZQ_NAME[prev.name],
    }
  }

  const lon = getSolarLongitude(baseTime)
  const idx = Math.floor(lon / 30)
  const prevTarget = idx * 30
  const nextTarget = ((idx + 1) % 12) * 30
  const prevTime = formatWallDateTime(findSolarTermTime(baseTime, prevTarget, -1))
  const nextTime = formatWallDateTime(findSolarTermTime(baseTime, nextTarget, 1))
  return {
    prevName: ZQ_NAMES[idx],
    nextName: ZQ_NAMES[(idx + 1) % 12],
    prevTime,
    nextTime,
    prevText: `${ZQ_NAMES[idx]} ${prevTime}`,
    nextText: `${ZQ_NAMES[(idx + 1) % 12]} ${nextTime}`,
    sectorIndex: idx,
  }
}

function getSolarTermInfo(date) {
  const baseTime = Math.floor(toWall(date) / 60000) * 60000
  let prev = null
  let next = null
  for (let i = 0; i < SOLAR_TERM_ITEMS.length; i++) {
    const item = SOLAR_TERM_ITEMS[i]
    if (item.time <= baseTime) prev = item
    if (item.time > baseTime) {
      next = item
      break
    }
  }
  if (prev && next) {
    return {
      prevName: prev.name,
      nextName: next.name,
      prevTime: prev.timeText,
      nextTime: next.timeText,
      prevShort: formatTermShort(prev.timeText),
      nextShort: formatTermShort(next.timeText),
      prevText: `${prev.name} ${prev.timeText}`,
      nextText: `${next.name} ${next.timeText}`,
      sectorIndex: SOLAR_TERM_NAMES.indexOf(prev.name),
    }
  }

  const lon = getSolarLongitude(baseTime)
  const idx = Math.floor(lon / 15)
  const prevTarget = idx * 15
  const nextTarget = ((idx + 1) % 24) * 15
  const prevTime = formatWallDateTime(findSolarTermTime(baseTime, prevTarget, -1))
  const nextTime = formatWallDateTime(findSolarTermTime(baseTime, nextTarget, 1))
  return {
    prevName: SOLAR_TERM_NAMES[idx],
    nextName: SOLAR_TERM_NAMES[(idx + 1) % 24],
    prevTime,
    nextTime,
    prevShort: formatTermShort(prevTime),
    nextShort: formatTermShort(nextTime),
    prevText: `${SOLAR_TERM_NAMES[idx]} ${prevTime}`,
    nextText: `${SOLAR_TERM_NAMES[(idx + 1) % 24]} ${nextTime}`,
    sectorIndex: idx,
  }
}

function getGanzhiYearByLichun(wall) {
  const year = wallParts(wall).y
  const lichun = SOLAR_TERM_ITEMS.find((item) => item.name === '立春' && item.timeText.indexOf(`${year}-`) === 0)
  const effectiveYear = lichun && wall < lichun.time ? year - 1 : year
  const offset = ((effectiveYear - 1984) % 60 + 60) % 60
  return `${GAN_LIST[offset % 10]}${ZHI_LIST[offset % 12]}`
}

function getCurrentJie(wall) {
  const baseTime = wall
  let prev = null
  for (let i = 0; i < SOLAR_TERM_ITEMS.length; i++) {
    const item = SOLAR_TERM_ITEMS[i]
    if (item.time > baseTime) break
    if (JIE_NAMES.indexOf(item.name) >= 0) prev = item
  }
  if (prev) return prev
  return null
}

function getGanzhiMonthByJie(wall, yearGz, fallbackMonthGz) {
  const jie = getCurrentJie(wall)
  if (!jie) return fallbackMonthGz
  const branch = MONTH_BRANCH_BY_JIE[jie.name]
  if (!branch) return fallbackMonthGz
  const yearGan = yearGz.charAt(0)
  const startGan = MONTH_START_GAN_BY_YEAR_GAN[yearGan]
  if (typeof startGan !== 'number') return fallbackMonthGz
  const monthBranches = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑']
  const offset = monthBranches.indexOf(branch)
  if (offset < 0) return fallbackMonthGz
  return `${GAN_LIST[(startGan + offset) % 10]}${branch}`
}

function getDayLabel(day) {
  if (day === 10) return '初十'
  if (day === 20) return '二十'
  if (day === 30) return '三十'
  const prefix = DAY_PREFIX[Math.floor((day - 1) / 10)]
  const suffix = DAY_LABELS[(day - 1) % 10]
  return `${prefix}${suffix}`
}

function getMonthLabel(month, isLeap) {
  const label = `${MONTH_LABELS[month - 1]}月`
  return isLeap ? `闰${label}` : label
}

// 自 1900-01-01 起的第几天
function getOffset(wall) {
  const p = wallParts(wall)
  return Math.floor((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(1900, 0, 1)) / DAY_MS)
}

// 23:00 及以后（晚子时）的日柱按次日计
function getGanzhiDayOffset(wall) {
  return getOffset(wallParts(wall).h >= 23 ? wall + DAY_MS : wall)
}

function getCalendarInfo(date) {
  const wall = toWall(date)
  const parts = wallParts(wall)
  const offset = getOffset(wall)
  const dayOffset = getGanzhiDayOffset(wall)
  const { month, day, isLeap } = lunarAt(offset)
  const gzDay = dayGanZhi(dayOffset)
  // 年、月干支按立春、各节算；节气表覆盖 1898–2201，月干支的兜底值（表前无节）实际用不到
  const gzYear = getGanzhiYearByLichun(wall)
  const gzMonth = getGanzhiMonthByJie(wall, gzYear, '')
  const jieqi = getSolarTermInfo(wall)

  return {
    solarDate: `${parts.y}-${pad(parts.m)}-${pad(parts.d)}`,
    week: WEEK_LABELS[parts.week],
    lunar: `${getMonthLabel(month, isLeap)}${getDayLabel(day)}`,
    gzYear,
    gzMonth,
    gzDay,
    jieqiPrev: jieqi.prevText,
    jieqiNext: jieqi.nextText,
    jieqiPrevName: jieqi.prevName,
    jieqiNextName: jieqi.nextName,
    jieqiPrevShort: jieqi.prevShort || formatTermShort(jieqi.prevTime),
    jieqiNextShort: jieqi.nextShort || formatTermShort(jieqi.nextTime),
  }
}

// 农历月、日的数字（小六壬起课用）；23 点起的晚子时按次日算，与日柱一致
function getLunarMonthDay(date) {
  const wall = toWall(date)
  return lunarAt(getGanzhiDayOffset(wall))
}

function getHourGanZhi(dayGan, hourIndex) {
  const start = Object.prototype.hasOwnProperty.call(HOUR_START_MAP, dayGan) ? HOUR_START_MAP[dayGan] : 0
  const ganIndex = (start + hourIndex) % 10
  return `${GAN_LIST[ganIndex]}${ZHI_LIST[hourIndex]}`
}

module.exports = {
  lunarAt,
  dayGanZhi,
  pad,
  formatDate,
  formatDateTime,
  getZhongqiInfo,
  getSolarTermInfo,
  getCalendarInfo,
  getHourGanZhi,
  getLunarMonthDay,
  toWall,
  wallParts,
}
