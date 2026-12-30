// 小六壬（六壬时课）
// 底本：《玉匣记》杂占篇“李淳风六壬时课”（维基文库本），五行、六神与《事林广记》壬集卷七一致。
// 起法【原文】：正月起大安数到本月，月上起初一数到本日，日上起子时数到本时，落在哪宫就以哪宫推占。
// 闰月按本月数，晚子时（23 点起）按次日子时，与梅花、六壬的日柱一致（推断，原文未写）。

const calendarUtils = require('./calendar.js')

const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']

const PALACES = [
  { name: '大安', element: '木', god: '青龙' },
  { name: '留连', element: '水', god: '玄武' },
  { name: '速喜', element: '火', god: '朱雀' },
  { name: '赤口', element: '金', god: '白虎' },
  { name: '小吉', element: '木', god: '六合' },
  { name: '空亡', element: '土', god: '勾陈' },
]

// 时辰序：子=0 … 亥=11；23 点起为子时
function hourIndexOf(h) { return h === 23 ? 0 : Math.floor((h + 1) / 2) % 12 }

// 纯算法：农历月、日（从 1 数）、时辰序 → 三宫序号
function castIndexes(month, day, hourIndex) {
  const m = (month - 1) % 6
  // 先取余，避免大报数与宫序相加后超过安全整数范围。
  const d = (m + (day - 1) % 6) % 6
  const t = (d + hourIndex % 6) % 6
  return { month: m, day: d, hour: t }
}

const MONTH_LABEL = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊']
const DAY_LABEL = (n) => n <= 10 ? `初${['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][n - 1]}`
  : n < 20 ? `十${['一', '二', '三', '四', '五', '六', '七', '八', '九'][n - 11]}`
    : n === 20 ? '二十' : n < 30 ? `廿${['一', '二', '三', '四', '五', '六', '七', '八', '九'][n - 21]}` : '三十'

// 报数：三个正整数，返回 [a, b, c]；不合规返回 null
function cleanNums(nums) {
  if (!Array.isArray(nums) || nums.length !== 3) return null
  const n = nums.map(Number)
  return n.every((x) => Number.isInteger(x) && x >= 1) ? n : null
}

// 两种起法：报三个数（a+b+c−2 落宫，大安为 1），或按农历月、日、时（《玉匣记》）。
// dateStr: YYYY-MM-DD，timeStr: HH:MM[:SS]（钟面时间，报数时只作记录时间）
function performXiaoliuren({ dateStr, timeStr, question = '', nums = null }) {
  const [y, mo, d] = String(dateStr).split('-').map(Number)
  const [h, mi, s] = String(timeStr || '00:00').split(':').map(Number)
  const wall = Date.UTC(y, mo - 1, d, h || 0, mi || 0, s || 0)
  if (!Number.isFinite(wall)) throw new Error('开始时间无效')
  const lunar = calendarUtils.getLunarMonthDay(wall)
  const hourIndex = hourIndexOf(h || 0)
  const n = cleanNums(nums)
  const idx = n ? castIndexes(n[0], n[1], n[2] - 1) : castIndexes(lunar.month, lunar.day, hourIndex)
  const palace = PALACES[idx.hour]
  const lunarText = `${lunar.isLeap ? '闰' : ''}${MONTH_LABEL[lunar.month - 1]}月${DAY_LABEL(lunar.day)} ${ZHI[hourIndex]}时`
  const pad = (n) => String(n).padStart(2, '0')
  const solar = `${y}-${pad(mo)}-${pad(d)} ${pad(h || 0)}:${pad(mi || 0)}`
  const timestamp = solar + ':' + pad(s || 0)
  const labels = n ? n.map(String) : [`${lunar.isLeap ? '闰' : ''}${MONTH_LABEL[lunar.month - 1]}月`, DAY_LABEL(lunar.day), `${ZHI[hourIndex]}时`]
  const steps = [
    { key: 'month', label: labels[0], palace: PALACES[idx.month].name },
    { key: 'day', label: labels[1], palace: PALACES[idx.day].name },
    { key: 'hour', label: labels[2], palace: palace.name },
  ]
  // 结果页只写一行起法，不展开三宫
  const castText = n ? `报数 ${n.join(' · ')}` : `农历 ${lunarText}`
  const reportText = [
    '【小六壬】',
    `时间：${timestamp}（农历${lunarText}）`,
    question ? `备注：${question}` : '',
    `起课：${n ? `报数 ${n.join(' ')}，` : ''}${steps.map((x) => `${x.label}${n ? ' ' : ''}${x.palace}`).join(' → ')}`,
    `落宫：${palace.name} ${palace.element} ${palace.god}`,
    n ? '' : '依《玉匣记》李淳风六壬时课',
  ].filter(Boolean).join('\n')
  return {
    question,
    solar,
    timestamp,
    lunar: lunarText,
    by: n ? 'num' : 'time',
    nums: n,
    castText,
    steps,
    palace: { index: idx.hour, name: palace.name, element: palace.element, god: palace.god },
    reportText,
  }
}

module.exports = { PALACES, castIndexes, cleanNums, hourIndexOf, performXiaoliuren }
