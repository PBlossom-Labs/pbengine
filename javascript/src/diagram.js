// Static, standalone SVG. Only text nodes contain chart values. Coordinates,
// colors, attributes and line shapes all come from this renderer.
const { getMonthLabel, getDayLabel } = require('./calendar.js')
const INK = '#282620', SOFT = '#696358', ACCENT = '#ad4025', LINE = '#d9d4c8'
const NUM = '〇一二三四五六七八九'
const TITLES = { ziwei: '紫微斗数', qimen: '奇门遁甲', bazi: '八字四柱', liuyao: '六爻纳甲',
  meihua: '梅花', liuren: '大六壬', xiaoliuren: '小六壬' }
const HEIGHT = { ziwei: 976, qimen: 1018, bazi: 952, liuyao: 916, meihua: 768, liuren: 956, xiaoliuren: 630 }
const PILLARS = ['year', 'month', 'day', 'hour']
const RING = ['巳午未申', '辰  酉', '卯  戌', '寅丑子亥']
const GENERALS = { 贵: '贵人', 蛇: '螣蛇', 雀: '朱雀', 合: '六合', 勾: '勾陈', 龙: '青龙',
  空: '天空', 虎: '白虎', 常: '太常', 玄: '玄武', 阴: '太阴', 后: '天后' }

function escape(value) {
  return String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]/gu, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function render(c) {
  const h = HEIGHT[c.method], title = TITLES[c.method]
  const parts = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="' + h + '" viewBox="0 0 1200 ' + h + '" role="img">',
    '<title>' + title + ' · ' + escape(c.time) + '</title>',
    '<rect width="1200" height="' + h + '" fill="#faf8f2"/>',
    '<g font-family="Arial, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif" text-anchor="middle">',
  ]
  function text(x, y, value, size = 24, color = INK, anchor = 'middle', serif = false) {
    const family = serif ? ' font-family="PB Song, Songti SC, STSong, Noto Serif CJK SC, SimSun, serif"' : ''
    parts.push('<text x="' + x + '" y="' + y + '" dominant-baseline="central" font-size="' + size +
      '" fill="' + color + '"' + (anchor === 'middle' ? '' : ' text-anchor="' + anchor + '"') +
      family + '>' + escape(value) + '</text>')
  }
  function line(x, y, x2, y2, color = LINE, weight = 2) {
    parts.push('<path d="M' + x + ' ' + y + 'L' + x2 + ' ' + y2 + '" stroke="' +
      color + '" stroke-width="' + weight + '" stroke-linecap="round"/>')
  }
  function six(x, y, width, yang, highlight) {
    const draw = (a, b) => line(a, y, b, y, highlight ? ACCENT : INK, 12)
    if (yang) draw(x - width / 2, x + width / 2)
    else { draw(x - width / 2, x - 23); draw(x + 23, x + width / 2) }
  }
  function grid(x, y, w, height, count) {
    const endX = x + count * w, endY = y + count * height
    for (let i = 0; i <= count; i++) {
      const xx = x + i * w, yy = y + i * height
      if (count === 4 && i === 2) {
        line(xx, y, xx, y + height); line(xx, endY - height, xx, endY)
        line(x, yy, x + w, yy); line(endX - w, yy, endX, yy)
      } else {
        line(xx, y, xx, endY); line(x, yy, endX, yy)
      }
    }
  }
  function stamp(x, y) {
    text(x, y, c.time.slice(0, 10).replaceAll('-', '.'), 23)
    text(x, y + 31, c.time.slice(11).split('+')[0], 23)
    text(x, y + 61, 'UTC+8', 18, SOFT)
  }
  function head(subtitle) {
    text(52, 67, title, 44, INK, 'start', true)
    text(54, 124, subtitle, 25, ACCENT, 'start')
    stamp(1050, 59)
    line(53, 166, 1147, 166)
  }
  function group(i, draw) {
    parts.push('<g data-cell="' + i + '">')
    draw()
    parts.push('</g>')
  }
  function ring(draw) {
    RING.forEach((row, r) => Array.from(row).forEach((branch, col) => {
      if (branch !== ' ') draw(branch, col, r)
    }))
  }
  const pillars = () => PILLARS.map(k => c.pillars[k]).join('　')
  const sex = c.gender === 'male' ? '男' : '女'
  if (c.method === 'ziwei') {
    grid(40, 40, 280, 224, 4)
    const trans = Object.fromEntries(c.transformations.map(t => [t.star, t.type]))
    ring((branch, col, row) => {
      const index = c.palaces.findIndex(p => p.branch === branch)
      const p = c.palaces[index], x = 40 + col * 280, y = 40 + row * 224
      group(index, () => {
        if (p.name === '命宫') line(x + 2, y, x + 278, y, '#da7756', 4)
        text(x + 20, y + 35, p.name, 26, p.name === '命宫' ? ACCENT : INK, 'start')
        if (p.isBody) text(x + 91, y + 35, '身宫', 19, ACCENT, 'start')
        text(x + 260, y + 35, p.stem + branch, 21, SOFT, 'end')
        if (!p.majorStars.length) text(x + 20, y + 88, '无主星', 24, SOFT, 'start', true)
        p.majorStars.forEach((s, i) => {
          const left = x + 19 + i * 125
          text(left, y + 87, s, 32, INK, 'start', true)
          const status = p.brightness[s] === '不' ? '不得地' : p.brightness[s]
          text(left + 70, y + (trans[s] ? 99 : 88), status, 16, SOFT, 'start')
          if (trans[s]) text(left + 70, y + 76, '化' + trans[s], 17, ACCENT, 'start')
        })
        p.minorStars.forEach((s, i) => {
          const cols = p.minorStars.length > 6 ? 4 : 3
          const start = x + 20 + (i % cols) * (cols === 4 ? 61 : 80)
          const top = y + 131 + Math.floor(i / cols) * 27
          text(start, top, s, 20, SOFT, 'start')
          if (trans[s]) text(start + 42, top, trans[s], 17, ACCENT, 'start')
        })
        text(x + 20, y + 193, '大限 ' + p.decade.start + '–' + p.decade.end, 19, SOFT, 'start')
        text(x + 260, y + 193, p.growth, 19, SOFT, 'end')
      })
    })
    text(600, 323, title, 47, INK, 'middle', true)
    const l = c.lunar
    text(600, 380, '农历' + c.yearPillar + '年' + getMonthLabel(l.month, l.isLeap) + getDayLabel(l.day) + '　' +
      c.hourBranch + '时　' + sex + '　' + c.bureau.name, 24, ACCENT)
    stamp(600, 429)
    text(600, 543, '命主 ' + c.lifeRuler + '　身主 ' + c.bodyRuler + '　大限' + c.direction + ' · 虚岁', 23)
    line(373, 581, 827, 581)
    c.transformations.forEach((t, i) => {
      const x = 426 + i * 116
      text(x, 618, '化' + t.type, 19, ACCENT)
      text(x, 660, t.star, 28, INK, 'middle', true)
    })
  } else if (c.method === 'qimen') {
    head('时家转盘　' + c.solarTerm + c.yuan + '　' + c.dun + NUM[c.ju] + '局　　 ' + pillars())
    grid(48, 202, 368, 252, 3)
    ;[4, 9, 2, 3, 5, 7, 8, 1, 6].forEach((n, i) => {
      const p = c.palaces[n - 1], x = 48 + (i % 3) * 368, y = 202 + Math.floor(i / 3) * 252
      group(n - 1, () => {
        if (n === 5) {
          text(600, y + 39, c.xunShou + '遁' + c.hiddenStem + '　中五寄' + p.earthStem + '于坤', 21, SOFT)
          text(600, y + 97, '值符　' + c.zhiFu.name + '　' + NUM[c.zhiFu.palace] + '宫', 29, INK, 'middle', true)
          text(600, y + 146, '值使　' + c.zhiShi.name + '　' + NUM[c.zhiShi.palace] + '宫', 29, INK, 'middle', true)
          text(600, y + 209, '旬空 ' + c.voidBranches.join('') + '　驿马 ' + c.horse, 22, SOFT)
          return
        }
        text(x + 27, y + 39, p.name + NUM[n] + ' · ' + p.direction, 22, SOFT, 'start')
        text(x + 341, y + 39, p.deity, 25, p.deity === '值符' ? ACCENT : INK, 'end')
        const star = p.star + (p.starGuest ? ' ' + p.starGuest : '')
        text(x + 28, y + 100, star, 31, n === c.zhiFu.palace ? ACCENT : INK, 'start', true)
        text(x + 28, y + 155, p.door, 31, n === c.zhiShi.palace ? ACCENT : INK, 'start', true)
        const stem = (name, value, guest) => name + ' ' + value + (guest ? ' 寄' + guest : '')
        text(x + 341, y + 100, stem('天', p.heavenStem, p.heavenGuest), 24, INK, 'end')
        text(x + 341, y + 155, stem('地', p.earthStem, p.earthGuest), 24, INK, 'end')
        text(x + 28, y + 214, p.branches.join('') + ' · ' + p.element, 20, SOFT, 'start')
        const marks = [p.voidBranches.length ? p.voidBranches.join('') + '空' : '', p.horse ? '驿马' : '']
        text(x + 341, y + 214, marks.filter(Boolean).join('　'), 20, ACCENT, 'end')
      })
    })
  } else if (c.method === 'bazi') {
    head('日主 ' + c.dayMaster + '　' + (c.gender ? sex + '　' : '') +
      c.monthStart.name + ' 至 ' + c.monthEnd.name + '　立春换年　子初换日')
    const labels = ['年柱', '月柱', '日柱', '时柱']
    PILLARS.forEach((key, i) => {
      const d = c.details[key], x = 192 + i * 272
      if (i) line(x - 136, 205, x - 136, 661)
      text(x, 219, labels[i], 24, SOFT)
      text(x, 280, d.stemGod, 26, key === 'day' ? ACCENT : INK)
      text(x, 360, d.ganZhi, 60, key === 'day' ? ACCENT : INK, 'middle', true)
      text(x, 421, d.stemElement + '　' + d.branchElement, 21, SOFT)
      d.hidden.forEach((a, j) => text(x, 477 + 35 * j, a.stem + ' · ' + a.god, 23))
      text(x, 608, d.naYin + '　' + d.growth, 22, SOFT)
      text(x, 647, d.xun + '旬 ' + d.voidBranches.join('') + '空', 21, SOFT)
    })
    line(53, 704, 1147, 704)
    if (c.luck) {
      text(600, 759, '大运' + c.luck.direction + '　' + c.luck.start.slice(0, 10).replaceAll('-', '.') + ' 起运', 23, ACCENT)
      c.luck.decades.forEach((d, i) => {
        text(105 + i * 110, 826, d.ganZhi, 30, INK, 'middle', true)
        text(105 + i * 110, 880, d.start.slice(0, 4), 21, SOFT)
      })
    } else {
      text(600, 772, '节月', 26, ACCENT)
      text(600, 845, [c.monthStart, c.monthEnd].map(t => t.name + ' ' + t.time.slice(0, 16).replace('T', ' ')).join('　至　'), 26)
    }
  } else if (c.method === 'liuyao') {
    head(pillars() + '　　' + c.xun + '旬　' + c.voidBranches.join('') + '空　　' + (c.movingLines.length ? '共 ' + c.movingLines.length + ' 爻动' : '静卦'))
    text(120, 242, '六神', 24, SOFT)
    text(275, 242, '伏神', 24, SOFT)
    ;[c.original, c.changed].forEach((hex, side) => {
      const x = 579 + side * 378
      text(x, 218, (side ? '变卦　' : '本卦　') + hex.name, 32, INK, 'middle', true)
      text(x, 268, hex.palace + '宫' + hex.palaceElement + '　' + hex.stage, 21, SOFT)
      hex.lines.forEach((l, i) => {
        const y = 339 + (5 - i) * 91, moving = c.movingLines.includes(i + 1)
        if (!side) {
          text(120, y, l.spirit, 23, SOFT)
          if (l.hidden) text(275, y, l.hidden.relative + l.hidden.ganZhi + l.hidden.element + (l.hidden.isVoid ? '空' : ''), 22, SOFT)
          if (moving) text(761, y, '动', 21, ACCENT)
        }
        six(x - 99, y, 114, l.isYang, moving)
        text(x - 15, y, l.relative + l.ganZhi + l.element, 24, INK, 'start')
        if (l.role) text(x + 124, y, l.role, 22, ACCENT)
        if (l.isVoid) text(x + 153, y, '空', 19, SOFT)
      })
    })
    line(53, 849, 1147, 849)
    text(600, 884, '初爻在下　' + c.inputLines.join(' · ') + '　　六亲按本卦' + c.original.palace + '宫' + c.original.palaceElement, 21, SOFT)
  } else if (c.method === 'meihua') {
    head(pillars() + '　　' + '初二三四五上'[c.movingLine - 1] + '爻动')
    c.cards.forEach((card, i) => {
      const x = 232 + i * 368
      if (i) line(x - 184, 221, x - 184, 632)
      text(x, 229, card.title, 23, SOFT)
      text(x, 297, card.name, 40, INK, 'middle', true)
      card.linesBottomUp.forEach((v, j) => six(x, 365 + (5 - j) * 36, 185, v === '阳', i !== 2 && j + 1 === c.movingLine))
      const suffix = card.key === 'hu' ? '互' : ''
      text(x, 611, '体' + suffix + ' ' + card.tiName + '　用' + suffix + ' ' + card.yongName, 24, INK)
      text(x, 658, card.relation || (card.fromBian ? '取变卦' : '取本卦中四爻'), 21, SOFT)
    })
    text(600, 722, '报数　' + c.numbers.join(' · '), 22, SOFT)
  } else if (c.method === 'liuren') {
    head(c.ganzhi + '　　 ' + c.xun + '旬　' + c.emptyBranches + '空')
    grid(48, 201, 276, 175, 4)
    ring((branch, col, row) => {
      const g = c.twelveGenerals.find(p => p.earth === branch)
      const x = 186 + col * 276, y = 201 + row * 175
      text(x, y + 40, GENERALS[g.general], 21, SOFT)
      text(x, y + 89, g.heaven, 37, INK, 'middle', true)
      text(x, y + 139, '临 ' + branch, 21, SOFT)
    })
    text(600, 418, c.courseTypes.join('　') || '未识别', 30, ACCENT, 'middle', true)
    text(600, 471, c.monthGeneral + '将　' + c.hourBranch + '时　' + c.nobleMode + c.nobleBranch, 23)
    text(384, 533, '四课', 22, SOFT, 'start')
    text(811, 533, c.fourLessons.map(l => l.subject + '上' + l.upper).join('　'), 22, INK, 'end')
    line(381, 568, 819, 568)
    c.threeTransmissions.forEach((t, i) => {
      const y = 607 + i * 42
      text(384, y, t.name, 22, SOFT, 'start')
      text(811, y, [(t.stem || '空') + t.branch, t.sixRelative, GENERALS[t.general]].join('　'), 22, INK, 'end')
    })
    const manual = [c.monthGeneralOverridden && '月将', c.hourBranchOverridden && '占时', c.nobleModeOverridden && '贵人'].filter(Boolean)
    const notes = [c.trueSolarTime && '真太阳时 ' + c.trueSolarTime, manual.length && '手选' + manual.join('、')]
    if (notes.some(Boolean)) text(600, 928, notes.filter(Boolean).join('　'), 20, SOFT)
  } else if (c.method === 'xiaoliuren') {
    head((c.by === 'num' ? '报数起课' : '时间起课') + '　　农历' + c.lunar)
    c.steps.forEach((s, i) => {
      const x = 232 + i * 368
      if (i) line(x - 184, 253, x - 184, 418)
      text(x, 268, s.label, 25, SOFT)
      text(x, 367, s.palace, 56, i === 2 ? ACCENT : INK, 'middle', true)
    })
    line(53, 475, 1147, 475)
    text(600, 542, '落宫　' + [c.palace.name, c.palace.element, c.palace.god].join(' · '), 30)
  }
  return parts.join('') + '</g></svg>'
}

module.exports = { render }
