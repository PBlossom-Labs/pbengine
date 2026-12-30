const calendarUtils = require('./calendar.js')

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']

const WUXING = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
}
const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }
const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }

const GAN_HOME = {
  甲: '寅', 乙: '辰', 丙: '巳', 丁: '未', 戊: '巳',
  己: '未', 庚: '申', 辛: '戌', 壬: '亥', 癸: '丑',
}
const NOBLE_DAY_NIGHT = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['巳', '卯'], 癸: ['巳', '卯'],
  辛: ['午', '寅'],
}
const GENERAL_ORDER = ['贵', '蛇', '雀', '合', '勾', '龙', '空', '虎', '常', '玄', '阴', '后']
const XUN_EMPTY = {
  甲子: '戌亥', 甲戌: '申酉', 甲申: '午未', 甲午: '辰巳', 甲辰: '寅卯', 甲寅: '子丑',
}
const YANG = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 子: 1, 寅: 1, 辰: 1, 午: 1, 申: 1, 戌: 1 }
const XING = {
  寅: '巳', 巳: '申', 申: '寅',
  丑: '戌', 戌: '未', 未: '丑',
  子: '卯', 卯: '子',
  辰: '辰', 午: '午', 酉: '酉', 亥: '亥',
}
const CHONG = {
  子: '午', 丑: '未', 寅: '申', 卯: '酉', 辰: '戌', 巳: '亥',
  午: '子', 未: '丑', 申: '寅', 酉: '卯', 戌: '辰', 亥: '巳',
}
const GAN_HE = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' }
const SANHE_NEXT = {
  申: '子', 子: '辰', 辰: '申',
  亥: '卯', 卯: '未', 未: '亥',
  寅: '午', 午: '戌', 戌: '寅',
  巳: '酉', 酉: '丑', 丑: '巳',
}
const YIMA = {
  申: '寅', 子: '寅', 辰: '寅',
  寅: '申', 午: '申', 戌: '申',
  亥: '巳', 卯: '巳', 未: '巳',
  巳: '亥', 酉: '亥', 丑: '亥',
}
const MENG = { 寅: 1, 申: 1, 巳: 1, 亥: 1 }
const ZHONG = { 子: 1, 午: 1, 卯: 1, 酉: 1 }
const REL = { same: '兄弟', resource: '父母', output: '子孙', wealth: '妻财', officer: '官鬼' }

// 月将 by solar longitude sector (0=春分sector, 1=谷雨sector, ...)
const MG_BY_SECTOR = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥']
const ZQ_NAMES = ['春分', '谷雨', '小满', '夏至', '大暑', '处暑', '秋分', '霜降', '小雪', '冬至', '大寒', '雨水']

const ELEMENT_CLASS = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'gold', 水: 'water' }

// ── Helpers ───────────────────────────────────────────────────────────────────

function pad(n) { return String(n).padStart(2, '0') }

function zhiAt(idx) { return ZHI[((idx % 12) + 12) % 12] }

// ── True Solar Time ───────────────────────────────────────────────────────────

// 时间都是钟面时间的 wall 毫秒数（见 calendar.js），不经过设备时区
function equationOfTime(wall) {
  // Spencer 1971 approximation, returns minutes
  const start = Date.UTC(new Date(wall).getUTCFullYear(), 0, 0)
  const doy = Math.floor((wall - start) / 86400000) // day of year (1-based)
  const B = Math.PI / 180 * (360 / 365) * (doy - 81)
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B)
}

function toTrueSolarTime(wall, longitude) {
  const corrMin = (longitude - 120.0) * 4.0 + equationOfTime(wall)
  return Math.trunc(wall + corrMin * 60000)
}

// ── Solar Longitude & Month General ──────────────────────────────────────────

function getSolarLongitude(wall) {
  // Simplified VSOP87, accurate to ~0.5°; wall is Beijing clock time
  const d = (wall - 8 * 3600000 - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000
  const L = (280.46646 + 0.9856474 * d) % 360
  const M = ((357.52911 + 0.98560028 * d) % 360) * Math.PI / 180
  const C = 1.914602 * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M)
  return ((L + C) % 360 + 360) % 360
}

function getMonthGeneralInfo(date) {
  const info = calendarUtils.getZhongqiInfo ? calendarUtils.getZhongqiInfo(date) : null
  const idx = info ? info.sectorIndex : Math.floor(getSolarLongitude(date) / 30)
  return {
    monthGeneral: MG_BY_SECTOR[idx],
    prevQiName: info ? info.prevText : ZQ_NAMES[idx],
    nextQiName: info ? info.nextText : ZQ_NAMES[(idx + 1) % 12],
  }
}

// ── Hour Branch ───────────────────────────────────────────────────────────────

function getHourBranch(wall) {
  const h = new Date(wall).getUTCHours()
  if (h === 23) return '子'
  return ZHI[Math.floor((h + 1) / 2) % 12]
}

// ── Xun & Hidden Stems ────────────────────────────────────────────────────────

function getXun(dayGz) {
  const gi = GAN.indexOf(dayGz[0])
  const zi = ZHI.indexOf(dayGz[1])
  return '甲' + zhiAt(zi - gi)
}

function getHiddenStems(dayGz) {
  const xun = getXun(dayGz)
  const startZi = ZHI.indexOf(xun[1])
  return GAN.map((gan, i) => ({
    stem: gan,
    branch: zhiAt(startZi + i),
    ganzhi: gan + zhiAt(startZi + i),
  }))
}

function stemForBranch(branch, hiddenStems) {
  const item = hiddenStems.find(h => h.branch === branch)
  return item ? item.stem : ''
}

// ── Heaven-Earth Plate ────────────────────────────────────────────────────────

function buildPlate(monthGeneral, hourBranch) {
  const gi = ZHI.indexOf(monthGeneral)
  const hi = ZHI.indexOf(hourBranch)
  const plate = []
  const skyByEarth = {}
  const earthBySky = {}
  for (let i = 0; i < 12; i++) {
    const earth = ZHI[i]
    const sky = zhiAt(gi + i - hi)
    skyByEarth[earth] = sky
    earthBySky[sky] = earth
    plate.push({ earth, heaven: sky, heavenElement: WUXING[sky] })
  }
  return { plate, skyByEarth, earthBySky }
}

// ── Relations ─────────────────────────────────────────────────────────────────

function relation(upper, lower) {
  const ue = WUXING[upper], le = WUXING[lower]
  if (ue === le) return '比和'
  if (KE[ue] === le) return '上克下'
  if (KE[le] === ue) return '下贼上'
  if (SHENG[ue] === le) return '上生下'
  if (SHENG[le] === ue) return '下生上'
  return '无涉'
}

function relativeToDay(dayGan, branch) {
  const de = WUXING[dayGan], be = WUXING[branch]
  if (de === be) return REL.same
  if (SHENG[be] === de) return REL.resource
  if (SHENG[de] === be) return REL.output
  if (KE[de] === be) return REL.wealth
  if (KE[be] === de) return REL.officer
  return ''
}

// ── Four Lessons ──────────────────────────────────────────────────────────────

function buildFourLessons(dayGz, skyByEarth) {
  const dg = dayGz[0], db = dayGz[1]
  const fL = GAN_HOME[dg], fU = skyByEarth[fL]
  const sL = fU, sU = skyByEarth[sL]
  const tL = db, tU = skyByEarth[tL]
  const foL = tU, foU = skyByEarth[foL]
  return [
    ['壹', dg, fL, fU], ['貳', fU, sL, sU],
    ['叁', db, tL, tU], ['肆', tU, foL, foU],
  ].map(([name, subject, lower, upper]) => ({
    name, subject, lower, upper,
    lowerElement: WUXING[subject], upperElement: WUXING[upper],
    upperElementClass: ELEMENT_CLASS[WUXING[upper]],
    relation: relation(upper, subject),
  }))
}

// ── Three Transmissions ───────────────────────────────────────────────────────

// PB 参考《六壬大全》卷七甲午例，不计起点，沿用数上神受克的旧口径。
// 《大六壬探原》卷上推演篇计起点，上克下数上神所克，下贼上数上神受克。
// 两法都不计本家，地支和寄干分别计。
const STEMS_AT_BRANCH = {}
Object.keys(GAN_HOME).forEach((g) => { (STEMS_AT_BRANCH[GAN_HOME[g]] = STEMS_AT_BRANCH[GAN_HOME[g]] || []).push(g) })

function harmDepth(course, sheHai) {
  const start = ZHI.indexOf(course.lower)
  const distance = (ZHI.indexOf(course.upper) - start + 12) % 12
  const upperEl = WUXING[course.upper]
  const includeStart = sheHai === 'tanyuan'
  const upperAttacks = includeStart && course.relation === '上克下'
  const hit = (el) => upperAttacks ? KE[upperEl] === el : KE[el] === upperEl
  let total = 0
  for (let step = includeStart ? 0 : 1; step < distance; step++) {
    const earth = zhiAt(start + step)
    if (hit(WUXING[earth])) total += 1
    ;(STEMS_AT_BRANCH[earth] || []).forEach((g) => { if (hit(WUXING[g])) total += 1 })
  }
  return total
}

function selectByShehai(candidates, sheHai, dayIsYang) {
  const depths = candidates.map(c => ({ c, depth: harmDepth(c, sheHai) }))
  const maxDepth = Math.max(...depths.map(x => x.depth))
  let pool = depths.filter(x => x.depth === maxDepth).map(x => x.c)
  const meng = pool.filter(c => MENG[c.lower])
  if (meng.length) {
    pool = meng
  } else {
    const zhong = pool.filter(c => ZHONG[c.lower])
    if (zhong.length) pool = zhong
  }
  const preferredNames = dayIsYang ? ['壹', '貳'] : ['叁', '肆']
  const preferred = pool.filter(c => preferredNames.indexOf(c.name) >= 0)
  return (preferred.length ? preferred[0] : pool[0]).upper
}

function selectInitial(candidates, dayIsYang, sheHai) {
  // 先分贼克，再按上神数候选。四课原位保留，深浅相等时仍按干支先后取用。
  const distinct = new Set(candidates.map(c => c.upper))
  if (distinct.size === 1) return { initial: candidates[0].upper, extra: null }
  const matched = candidates.filter(c => Boolean(YANG[c.upper]) === dayIsYang)
  if (new Set(matched.map(c => c.upper)).size === 1) return { initial: matched[0].upper, extra: '比用' }
  const pool = matched.length ? matched : candidates
  return { initial: selectByShehai(pool, sheHai, dayIsYang), extra: '涉害' }
}

function buildThreeTransmissions(dayGz, lessons, skyByEarth, hiddenStems, sheHai) {
  const dg = dayGz[0], db = dayGz[1], dayIsYang = Boolean(YANG[dg])
  const courseTypes = []
  const fuyin = ZHI.every(z => skyByEarth[z] === z)
  const fanyin = ZHI.every(z => skyByEarth[z] === CHONG[z])
  const earthBySky = {}
  Object.keys(skyByEarth).forEach(earth => { earthBySky[skyByEarth[earth]] = earth })

  let initial, middle, final
  if (fuyin) {
    courseTypes.push('伏吟课')
    const beike = lessons.filter(c => c.relation === '下贼上')
    const yuanshou = lessons.filter(c => c.relation === '上克下')
    if (beike.length) {
      const r = selectInitial(beike, dayIsYang, sheHai)
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
    } else if (yuanshou.length) {
      const r = selectInitial(yuanshou, dayIsYang, sheHai)
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
    } else {
      initial = dayIsYang ? GAN_HOME[dg] : db
    }
    // 中传取初传所刑；初传自刑时取另一边的上神（初传是干上神就取支上神，反之取干上神）。
    // 末传取中传所刑；中传自刑，或刑回初传（如子卯相刑），取中传之冲
    middle = XING[initial] !== undefined ? XING[initial] : initial
    if (middle === initial) middle = initial === lessons[0].upper ? lessons[2].upper : lessons[0].upper
    final = XING[middle] !== undefined ? XING[middle] : middle
    if (final === middle || final === initial) final = CHONG[middle]
    if (middle === initial) courseTypes.push('自任')
  } else if (fanyin) {
    courseTypes.push('返吟课')
    const beike = lessons.filter(c => c.relation === '下贼上')
    const yuanshou = lessons.filter(c => c.relation === '上克下')
    if (beike.length) {
      const r = selectInitial(beike, dayIsYang, sheHai)
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
      middle = CHONG[initial]
      final = CHONG[middle]
    } else if (yuanshou.length) {
      const r = selectInitial(yuanshou, dayIsYang, sheHai)
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
      middle = CHONG[initial]
      final = CHONG[middle]
    } else {
      initial = YIMA[db]
      middle = lessons[2].upper
      final = lessons[0].upper
      courseTypes.push('井栏射')
    }
  } else {
    const beike = lessons.filter(c => c.relation === '下贼上')
    const yuanshou = lessons.filter(c => c.relation === '上克下')
    if (beike.length) {
      courseTypes.push('重审课')
      const r = selectInitial(beike, dayIsYang, sheHai)
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
    } else if (yuanshou.length) {
      courseTypes.push('元首课')
      const r = selectInitial(yuanshou, dayIsYang, sheHai)
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
    } else if (GAN_HOME[dg] === db) {
      // 干支同位（甲寅、庚申、丁未、己未、癸丑）四课只有两课，无克时取八专，先于遥克：
      // 阳日干上神顺数三位、阴日第四课上神逆数三位为初传，中末都取干上神
      courseTypes.push('八专课')
      initial = dayIsYang ? zhiAt(ZHI.indexOf(lessons[0].upper) + 2) : zhiAt(ZHI.indexOf(lessons[3].upper) - 2)
      middle = lessons[0].upper
      final = lessons[0].upper
    } else {
      const de = WUXING[dg]
      const haoshi = lessons.filter(c => KE[de] === WUXING[c.upper])
      const hushi = lessons.filter(c => KE[WUXING[c.upper]] === de)
      if (haoshi.length || hushi.length) {
        courseTypes.push('遥克课')
        if (hushi.length) {
          courseTypes.push('蒿矢')
          const r = selectInitial(hushi, dayIsYang, sheHai)
          initial = r.initial; if (r.extra) courseTypes.push(r.extra)
        } else {
          courseTypes.push('弹射')
          const r = selectInitial(haoshi, dayIsYang, sheHai)
          initial = r.initial; if (r.extra) courseTypes.push(r.extra)
        }
      } else {
        const distinct = {}
        lessons.forEach(c => { distinct[`${c.lower}-${c.upper}`] = true })
        const count = Object.keys(distinct).length
        if (count === 4) {
          courseTypes.push('昴星课')
          initial = dayIsYang ? skyByEarth.酉 : earthBySky.酉
          middle = dayIsYang ? lessons[2].upper : lessons[0].upper
          final = dayIsYang ? lessons[0].upper : lessons[2].upper
        } else if (count === 3) {
          courseTypes.push('别责课')
          initial = dayIsYang ? skyByEarth[GAN_HOME[GAN_HE[dg]]] : SANHE_NEXT[db]
          middle = lessons[0].upper
          final = lessons[0].upper
        } else {
          courseTypes.push('八专课')
          initial = dayIsYang ? zhiAt(ZHI.indexOf(lessons[0].upper) + 2) : zhiAt(ZHI.indexOf(lessons[3].upper) - 2)
          middle = lessons[0].upper
          final = lessons[0].upper
        }
      }
    }
    if (courseTypes.indexOf('昴星课') < 0 && courseTypes.indexOf('别责课') < 0 && courseTypes.indexOf('八专课') < 0) {
      middle = skyByEarth[initial]
      final = skyByEarth[middle]
    }
  }

  const transmissions = [initial, middle, final].map((branch, i) => {
    const stem = stemForBranch(branch, hiddenStems)
    return {
      name: ['初传', '中传', '末传'][i],
      branch, stem,
      ganzhi: stem ? stem + branch : branch,
      display: stem ? stem + branch : '空' + branch,
      isEmpty: !stem,
      element: WUXING[branch],
      sixRelative: relativeToDay(dg, branch),
    }
  })
  return { transmissions, courseTypes }
}

// ── Twelve Generals ───────────────────────────────────────────────────────────

function buildTwelveGenerals(dayGan, hourBranch, skyByEarth, forcedMode) {
  const isDay = forcedMode === 'day' ? true
              : forcedMode === 'night' ? false
              : ['卯', '辰', '巳', '午', '未', '申'].indexOf(hourBranch) >= 0
  const nobleBranch = NOBLE_DAY_NIGHT[dayGan][isDay ? 0 : 1]
  const nobleEarth = ZHI.find(e => skyByEarth[e] === nobleBranch) || nobleBranch
  const reverse = ['巳', '午', '未', '申', '酉', '戌'].indexOf(nobleEarth) >= 0
  const ni = ZHI.indexOf(nobleBranch)
  const generalsBySky = {}
  for (let offset = 0; offset < 12; offset++) {
    const sky = zhiAt(reverse ? ni - offset : ni + offset)
    generalsBySky[sky] = GENERAL_ORDER[offset]
  }
  const generals = ZHI.map(earth => ({
    earth, heaven: skyByEarth[earth],
    heavenElement: WUXING[skyByEarth[earth]],
    heavenElementClass: ELEMENT_CLASS[WUXING[skyByEarth[earth]]],
    general: generalsBySky[skyByEarth[earth]] || '',
  }))
  return { generals, mode: isDay ? '昼贵' : '夜贵', nobleBranch, nobleEarth, generalsBySky }
}

// ── Report Text ───────────────────────────────────────────────────────────────

// 遁干、十二宫逐条、四课的五行这些 AI 能从盘面自己推的不再列；天将并进天地盘一行。
// 导入只认「北京时间」，月将、占时、贵人、东经有就照用（覆写的盘也能还原）
const GENERAL_FULL = { 贵: '贵人', 蛇: '螣蛇', 雀: '朱雀', 合: '六合', 勾: '勾陈', 龙: '青龙', 空: '天空', 虎: '白虎', 常: '太常', 玄: '玄武', 阴: '太阴', 后: '天后' }
function buildReport(data) {
  const { calendar: cal, liuren: lr, question } = data
  const full = (g) => GENERAL_FULL[g] || g || ''
  const genOf = {}
  lr.twelveGenerals.forEach((x) => { genOf[x.heaven] = x.general })
  const plateLine = lr.heavenEarthPlate.map((x) => `${x.heaven}临${x.earth}${genOf[x.heaven] ? `（${full(genOf[x.heaven])}）` : ''}`).join('　')
  const lessonLine = lr.fourLessons.map((x) => `${x.name} ${x.subject}上${x.upper}${x.general ? full(x.general) : ''}（${x.relation}）`).join('　')
  const transLine = lr.threeTransmissions.map((x) => `${x.name.charAt(0)} ${x.display} ${x.sixRelative} ${full(x.general)}`).join('　')
  let solar = ''
  if (cal.trueSolarTime) {
    const clock = cal.trueSolarTime.slice(0, 10) === cal.solar.slice(0, 10) ? cal.trueSolarTime.slice(11) : cal.trueSolarTime
    const side = cal.longitude < 0 ? '西经' : '东经'
    solar = `（真太阳时 ${clock}，${side}${Math.abs(cal.longitude).toFixed(2)}°）`
  }
  const mark = (on) => (on ? '（覆写）' : '')
  return [
    '大六壬',
    `北京时间：${cal.solar}${solar}`,
    `干支：${cal.ganzhi}`,
    `月将：${lr.monthGeneral}将${mark(lr.monthGeneralOverridden)}　占时：${lr.hourBranch}时${mark(lr.hourBranchOverridden)}　贵人：${lr.nobleMode} ${lr.nobleBranch}，落地盘 ${lr.nobleEarth}${mark(lr.nobleModeOverridden)}`,
    `旬空：${lr.xun}旬，${lr.emptyBranches}空`,
    lr.sheHai === 'tanyuan' ? '涉害取法：《大六壬探原》（计起点，按贼克方向数）' : '涉害取法：PB（不计起点，只数上神受克）',
    `课体：${lr.courseTypes.length ? lr.courseTypes.join('、') : '未识别'}`,
    `天地盘：${plateLine}`,
    `四课：${lessonLine}`,
    `三传：${transLine}`,
    question ? `备注：${question}` : '',
  ].filter(Boolean).join('\n')
}

// ── Main Entry ────────────────────────────────────────────────────────────────

function performLiuren(params) {
  const { dateStr, timeStr, question, longitude, overrides = {} } = params
  const { sheHai = 'pb' } = overrides
  if (!['pb', 'tanyuan'].includes(sheHai)) throw new RangeError('涉害取法须为 pb 或 tanyuan')
  // dateStr: 'YYYY-MM-DD', timeStr: 'HH:MM[:SS]'
  const [yr, mo, dy] = dateStr.split('-').map(Number)
  const [hr, mi, se = 0] = timeStr.split(':').map(Number)
  const dtInput = Date.UTC(yr, mo - 1, dy, hr, mi, se)

  // Apply TST if longitude provided
  let dt = dtInput
  let trueSolarTimeStr = null
  if (longitude != null) {
    dt = toTrueSolarTime(dtInput, longitude)
    const p = calendarUtils.wallParts(dt)
    trueSolarTimeStr = `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`
  }

  const hourBranch = overrides.hourBranch || getHourBranch(dt)

  // Calendar info from TST date/time; keep seconds so jieqi boundaries are precise.
  const calInfo = calendarUtils.getCalendarInfo(dt)
  const dayGz = calInfo.gzDay
  const hourIdx = ZHI.indexOf(hourBranch)
  const hourGz = calendarUtils.getHourGanZhi(dayGz[0], hourIdx)

  // Month general
  const mgInfo = getMonthGeneralInfo(dt)
  const monthGeneral = overrides.monthGeneral || mgInfo.monthGeneral

  // Compute plate, lessons, transmissions, generals
  const hiddenStems = getHiddenStems(dayGz)
  const xun = getXun(dayGz)
  const { plate, skyByEarth, earthBySky } = buildPlate(monthGeneral, hourBranch)
  const fourLessons = buildFourLessons(dayGz, skyByEarth)
  const { transmissions, courseTypes } = buildThreeTransmissions(dayGz, fourLessons, skyByEarth, hiddenStems, sheHai)
  const { generals, mode, nobleBranch, nobleEarth, generalsBySky } = buildTwelveGenerals(dayGz[0], hourBranch, skyByEarth, overrides.nobleMode || null)

  // Attach generals and earth to lessons and transmissions
  for (const lesson of fourLessons) {
    lesson.general = generalsBySky[lesson.upper] || ''
  }
  for (const t of transmissions) {
    t.general = generalsBySky[t.branch] || ''
    t.earth = earthBySky[t.branch] || t.branch
  }

  const solarStr = `${yr}-${pad(mo)}-${pad(dy)} ${pad(hr)}:${pad(mi)}:${pad(se)}`
  const lunarStr = `${calInfo.lunar} ${hourBranch}时`
  const ganzhiStr = `${calInfo.gzYear}年 ${calInfo.gzMonth}月 ${dayGz}日 ${hourGz}时`

  const data = {
    question: (question || '').trim(),
    calendar: {
      solar: solarStr,
      trueSolarTime: trueSolarTimeStr,
      longitude: longitude != null ? Math.round(longitude * 100) / 100 : null,
      lunar: lunarStr,
      jieqiPrev: mgInfo.prevQiName,
      jieqiNext: mgInfo.nextQiName,
      ganzhi: ganzhiStr,
    },
    liuren: {
      sheHai,
      monthGeneral,
      monthGeneralOverridden: Boolean(overrides.monthGeneral),
      hourBranch,
      hourBranchOverridden: Boolean(overrides.hourBranch),
      nobleMode: mode,
      nobleModeOverridden: Boolean(overrides.nobleMode),
      nobleBranch,
      nobleEarth,
      xun,
      emptyBranches: XUN_EMPTY[xun] || '',
      hiddenStems,
      heavenEarthPlate: plate,
      fourLessons,
      threeTransmissions: transmissions,
      twelveGenerals: generals,
      courseTypes,
    },
  }
  data.reportText = buildReport(data)
  return data
}

module.exports = { performLiuren, buildReport }
