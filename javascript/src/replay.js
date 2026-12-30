// Replay accepts the JSON conditions only. The native cast entry points retain
// responsibility for calendar limits, branch names, gender and line values.
const TIME = /^(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|(?!-00:00)[+-](?:(?:0\d|1[0-7]):[0-5]\d|18:00))$/
const FIELDS = {
  meihua: ['numbers'], xiaoliuren: ['numbers'], liuren: ['longitude', 'overrides', 'sheHai'],
  bazi: ['gender', 'dayBoundary'], ziwei: ['gender'], qimen: [], liuyao: ['lines'],
}

function isRecord(value) {
  return value != null && typeof value === 'object' &&
    [null, Object.prototype].includes(Object.getPrototypeOf(value))
}

function checkFields(obj, names, nullable = false) {
  for (const key of Reflect.ownKeys(obj)) {
    if (!names.includes(key)) throw new TypeError('不支持的复算字段 ' + String(key))
    if (obj[key] === undefined || (!nullable && obj[key] === null)) {
      throw new TypeError(key + ' 不能为空')
    }
  }
}

function checkLegacyNumbers([a, b, c]) {
  // Old JS evaluated m + b before subtracting 1, but subtracted 1 from c first.
  const m = (a - 1) % 6
  const d = (m + b - 1) % 6
  if (d !== (m + (b - 1) % 6) % 6 || (d + (c - 1)) % 6 !== (d + (c - 1) % 6) % 6) {
    throw new RangeError('小六壬报数与旧版 JS 落宫有分歧，请核对原盘和版本')
  }
}

function replay(record, charts) {
  if (!isRecord(record) || !Object.hasOwn(record, 'method') ||
      typeof record.method !== 'string' || !Object.hasOwn(FIELDS, record.method)) {
    throw new TypeError('请提供包含已知 method 的复算记录')
  }
  const { method, at } = record
  checkFields(record, ['method', 'at', ...FIELDS[method]])
  if (!Object.hasOwn(record, 'at') || typeof at !== 'string' || !TIME.test(at)) {
    throw new TypeError('at 须为精确到秒的带时区时间，偏移不超过 18 小时')
  }
  switch (method) {
    case 'meihua': return charts.meihua.cast(record.numbers, at)
    case 'xiaoliuren': {
      const chart = charts.xiaoliuren.cast(at, { numbers: record.numbers })
      if (record.numbers) checkLegacyNumbers(record.numbers)
      return chart
    }
    case 'liuren': {
      const { longitude, overrides = {}, sheHai } = record
      if (longitude !== undefined && (!Number.isFinite(longitude) || Math.round(longitude * 100) / 100 !== longitude)) {
        throw new RangeError('longitude 须为最多两位小数的经度')
      }
      if (!isRecord(overrides)) throw new TypeError('overrides 须为对象')
      checkFields(overrides, ['monthGeneral', 'hourBranch', 'nobleMode'], true)
      const { monthGeneral, hourBranch, nobleMode } = overrides
      return charts.liuren.cast(at, { longitude, monthGeneral, hourBranch, nobleMode, sheHai })
    }
    case 'bazi':
      if (record.dayBoundary !== undefined && record.dayBoundary !== '23:00') {
        throw new RangeError('八字只支持 23:00 换日')
      }
      return charts.bazi.cast(at, { gender: record.gender })
    case 'ziwei': return charts.ziwei.cast(at, { gender: record.gender })
    case 'qimen': return charts.qimen.cast(at)
    case 'liuyao': return charts.liuyao.cast(record.lines, at)
  }
}

module.exports = { replay }
