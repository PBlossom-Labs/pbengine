// The browser, the Node package and the Python wheel use this same renderer.
// Input is pbengine.chart.v1, never an invitation to re-cast or load a resource.
;(function (create) {
  if (typeof module === 'object' && module.exports) module.exports = create()
  else globalThis.PBEngineWeb = create()
})(function () {
  'use strict'
  const names = { ziwei: '紫微斗数', qimen: '奇门遁甲', bazi: '八字', liuyao: '六爻', meihua: '梅花', liuren: '大六壬', xiaoliuren: '小六壬' }
  const branches = '子丑寅卯辰巳午未申酉戌亥'
  const compass = ['巳午未申', '辰  酉', '卯  戌', '寅丑子亥']
  const numbers = '〇一二三四五六七八九'
  const readings = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻']
  const keys = ['year', 'month', 'day', 'hour']
  const join = (...items) => items.filter(Boolean).join(' · ')
  const clock = time => time.slice(0, 16).replace('T', ' ')
  // Older chart.v1 exports gave the dun but omitted the direction.
  const doorDirection = c => c.doorDirection ?? ({ 阳遁: '顺行', 阴遁: '逆行' })[c.dun]
  const qname = p => p.name + numbers[p.number] + '宫'
  const copy = value => JSON.parse(JSON.stringify(value))

  function check(c) {
    if (c?.schema !== 'pbengine.chart.v1' || !Object.hasOwn(names, c.method)) {
      throw new TypeError('请传入 PBEngine 的完整盘面数据')
    }
    const marks = c.method === 'ziwei' ? branches : c.method === 'qimen' ? '123456789' : ''
    if (marks && (c.palaces.length !== marks.length ||
      [...marks].some(k => !c.palaces.some(p => c.method === 'ziwei' ? p.branch === k : p.number === +k)))) {
      throw new TypeError('宫位缺失或重复')
    }
  }

  // Identify palaces by earthly branch / Luo Shu number, never by screen order.
  function focus(c, key) {
    check(c)
    const base = { schema: 'pbengine.focus.v1', method: c.method, version: c.version, rules: c.rules }
    if (c.warning) base.warning = c.warning
    if (c.method === 'ziwei' && typeof key === 'string' && key.length === 1 && branches.includes(key)) {
      const at = offset => c.palaces.find(p => p.branch === branches[(branches.indexOf(key) + offset) % 12])
      const target = at(0), opposite = at(6), trine = [at(4), at(8)]
      const set = [target, opposite, ...trine].map(p => p.branch)
      return copy({ ...base, scope: '三方四正', yearPillar: c.yearPillar, bureau: c.bureau, direction: c.direction,
        target, opposite, trine, transformations: c.transformations.filter(t => set.includes(t.branch)) })
    }
    if (c.method === 'qimen' && Number.isInteger(key) && key >= 1 && key <= 9) {
      return copy({ ...base, scope: '单宫', pillars: c.pillars, solarTerm: c.solarTerm,
        dun: c.dun, ju: c.ju, yuan: c.yuan, xunShou: c.xunShou, hiddenStem: c.hiddenStem, xunPalace: c.xunPalace,
        doorSteps: c.doorSteps, doorDirection: doorDirection(c),
        zhiFu: c.zhiFu, zhiShi: c.zhiShi, target: c.palaces.find(p => p.number === key) })
    }
    throw new RangeError('紫微请指定地支，奇门请指定一到九的宫数')
  }

  function mount(host, data, { details, selected, onSelect } = {}) {
    check(data)
    const c = copy(data), m = c.method
    const doc = host.ownerDocument
    function el(tag, value = '', cls = '') {
      const n = doc.createElement(tag)
      if (cls) n.className = cls
      if (value !== '') n.textContent = value
      return n
    }
    const section = el('section', '', 'pbe-board')
    section.setAttribute('aria-label', names[m] + '盘面')
    if (c.warning) section.append(el('p', c.warning, 'pbe-warning'))
    const grid = el('div', '', 'pbe-grid pbe-' + m)
    const info = el('div', '', 'pbe-info')
    info.setAttribute('aria-live', 'polite')
    section.append(grid)
    if (!details) section.append(info)
    const title = el('h2'), list = el('dl')
    const heading = (name, tag) => {
      title.textContent = name
      if (tag) title.append(el('small', tag))
    }
    const row = (name, value) => {
      if (value) list.append(el('dt', name), el('dd', value))
    }
    const note = el('p')
    function finish() {
      info.replaceChildren(title, list)
      if (note.textContent) info.append(note)
    }
    const add = (parent, value, cls = '', tag = 'span') => {
      const child = el(tag, value, cls)
      parent.append(child)
      return child
    }
    const small = (n, text, cls) => add(n, text, cls, 'small')
    const main = (n, text, accent) => add(n, text, accent ? 'pbe-accent' : '', 'strong')
    const cell = (cls = '') => add(grid, '', 'pbe-cell ' + cls)
    const cap = text => add(section, text, 'pbe-caption')
    const pillars = () => keys.map(k => c.pillars[k]).join('　')
    let key = null
    if (m === 'ziwei' || m === 'qimen') {
      const ziwei = m === 'ziwei'
      const layout = ziwei ? compass : ['492', '357', '816']
      const buttons = new Map()
      if (ziwei) {
        const center = cell('pbe-center')
        const l = c.lunar
        small(center, join(c.yearPillar + '年', c.hourBranch + '时', c.gender === 'female' ? '女' : '男'))
        main(center, c.bureau.name, true)
        small(center, '农历' + (l.isLeap ? '闰' : '') + l.month + '月' + l.day + '日', 'pbe-extra')
        small(center, '命在' + c.lifePalace + '　身在' + c.bodyPalace)
        small(center, '命主 ' + c.lifeRuler + '　身主 ' + c.bodyRuler, 'pbe-extra')
        small(center, '大限' + c.direction + ' · 虚岁', 'pbe-extra')
      }
      function select(value, move = false) {
        const part = focus(c, value), p = part.target
        key = value
        list.replaceChildren()
        for (const [k, b] of buttons) {
          b.tabIndex = k === key ? 0 : -1
          b.setAttribute('aria-pressed', String(k === key))
          if (ziwei) {
            const relation = k === key ? '' : k === part.opposite.branch ? '对宫' :
              part.trine.some(t => t.branch === k) ? '三合' : ''
            b.dataset.relation = relation
            b.querySelector('.pbe-relation').textContent = relation
          }
        }
        if (ziwei) {
          const star = s => {
            const level = p.brightness[s]
            const t = c.transformations.find(t => t.star === s)
            return s + (t ? '化' + t.type : '') + (level ? '（' + (level === '不' ? '不得地' : level) + '）' : '')
          }
          heading(p.name, join(p.stem + p.branch, p.isBody && '身宫'))
          row('主星', p.majorStars.map(star).join('、') || '无主星')
          row('辅星', p.minorStars.map(star).join('、'))
          row('对宫', part.opposite.name + '（' + part.opposite.branch + '）')
          row('三合', part.trine.map(t => t.name + '（' + t.branch + '）').join('、'))
          row('杂曜', p.otherStars.join('、'))
          row('大限', p.decade.start + '–' + p.decade.end + ' 虚岁')
          row('小限', p.minorAges.join('、'))
          row('长生', p.growth)
          row('博士', p.doctor)
          row('将前', p.generalCycle)
          row('岁前', p.yearCycle)
          row('换年', c.rules.year)
          if (c.lunar.isLeap) note.textContent = '闰月初一至十五按本月，十六起按下月。'
        } else {
          heading(qname(p), p.direction + ' · ' + p.element)
          const origin = n => n ? '（本位' + numbers[n] + '宫）' : ''
          const guest = s => s ? '，寄' + s : ''
          row('八神', p.deity)
          row('九星', p.star && p.star + origin(p.heavenOrigin) + (p.starGuest ? '、' + p.starGuest + origin(5) : ''))
          row('八门', p.door && p.door + origin(p.doorOrigin))
          row('天盘', p.heavenStem && p.heavenStem + guest(p.heavenGuest))
          row('地盘', p.earthStem + guest(p.earthGuest))
          row('宫支', p.branches.join('、'))
          row('标记', join(p.voidBranches.length && p.voidBranches.join('') + '空', p.horse && '驿马'))
          const landing = x => x.name + ' · ' + (x.rawPalace === 5 ? '中五寄坤二' : numbers[x.palace] + '宫')
          row('值符', landing(c.zhiFu))
          row('值使', landing(c.zhiShi))
          row('交节', c.solarTerm + ' ' + c.termStart)
          row('符头', c.fuTou)
          row('旬首', c.xunShou + '遁' + c.hiddenStem)
          note.textContent = c.rules.school + '拆补法。'
        }
        finish()
        if (move) buttons.get(key).focus()
        if (onSelect && host.contains(section)) onSelect(key, part)
      }
      layout.forEach((line, r) => [...line].forEach((mark, col) => {
        if (mark === ' ') return
        const k = ziwei ? mark : +mark
        const p = c.palaces.find(p => ziwei ? p.branch === k : p.number === k)
        const b = add(grid, '', 'pbe-cell pbe-pick', 'button')
        b.type = 'button'
        b.dataset.pos = r + '-' + col
        b.dataset.palace = k
        buttons.set(k, b)
        if (ziwei) {
          const label = small(b, p.name + (p.isBody ? ' · 身' : ''), 'pbe-label')
          add(label, '', 'pbe-relation')
          main(b, p.majorStars.join(' ') || '无主星')
          small(b, p.minorStars.join(' '), 'pbe-extra pbe-minor')
          const changes = c.transformations.filter(t => t.branch === mark)
          const line = small(b, p.stem + p.branch)
          if (changes.length) add(line, ' · ' + changes.map(t => t.type).join(''), 'pbe-accent')
          small(b, join(p.decade.start + '–' + p.decade.end, p.growth), 'pbe-extra')
        } else if (k === 5) {
          small(b, c.solarTerm + c.yuan)
          main(b, c.dun + numbers[c.ju] + '局', true)
          small(b, '中五寄坤')
          small(b, '地' + p.earthStem + ' · 马在' + c.horse, 'pbe-extra')
        } else {
          small(b, join(p.name + numbers[k], p.deity))
          main(b, joinStars(p), k === c.zhiFu.palace)
          main(b, p.door, k === c.zhiShi.palace)
          const stems = small(b, '', 'pbe-stems')
          const guest = s => s ? '寄' + s : ''
          add(stems, '天' + p.heavenStem + guest(p.heavenGuest))
          add(stems, '地' + p.earthStem + guest(p.earthGuest))
          const mark = join(p.voidBranches.length && p.voidBranches.join('') + '空', p.horse && '驿马')
          if (mark) small(b, mark, 'pbe-extra pbe-accent')
        }
        b.onclick = () => select(k)
        b.onkeydown = e => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
          e.preventDefault()
          const dx = +(e.key === 'ArrowRight') - (e.key === 'ArrowLeft')
          const dy = +(e.key === 'ArrowDown') - (e.key === 'ArrowUp')
          const n = layout.length
          let x = col, y = r
          do {
            x = (x + dx + n) % n
            y = (y + dy + n) % n
          } while (layout[y][x] === ' ')
          select(ziwei ? layout[y][x] : +layout[y][x], true)
        }
      }))
      select(selected ?? (ziwei ? c.lifePalace : c.zhiFu.palace))
      if (!ziwei) cap(pillars() + '　·　时旬空 ' + c.voidBranches.join(''))
    } else {
      drawOther()
      finish()
    }
    if (m === 'ziwei' || m === 'qimen') {
      const explain = el('details', '', 'pbe-explain')
      const guide = text => explain.append(el('p', text))
      if (m === 'ziwei') {
        const p = c.placement, n = p.addedDays
        explain.append(el('summary', '紫微星为什么在' + p.ziweiBranch + '宫？'))
        guide('按农历 ' + c.effectiveMonth + ' 月' + c.hourBranch + '时安命宫，得' + p.lifePillar +
          '，依纳音定为' + c.bureau.name + '。')
        const day = c.lunar.day
        const dividend = n ? day + '，补 ' + n + ' 得 ' + (day + n) : day
        const move = n ? '补数为' + (n % 2 ? '奇数，逆' : '偶数，顺') + '行 ' + n + ' 步' : '没有补数，停在原位'
        guide('农历日数为 ' + dividend + '，除以 ' + c.bureau.number + ' 得 ' + p.quotient + '。从寅宫起，寅算第一宫，顺数到第 ' +
          p.quotient + ' 宫。' + move + '，紫微落' + p.ziweiBranch + '宫。')
        guide('北京时间 23 点换日。闰月' + c.rules.leapMonth + '。')
      } else {
        const door = c.zhiShi, start = numbers[c.xunPalace], end = numbers[door.rawPalace]
        explain.append(el('summary', '值使' + door.name + '为什么在' + numbers[door.palace] + '宫？'))
        guide(c.solarTerm + c.yuan + '取' + c.dun + numbers[c.ju] + '局。' + c.pillars.hour + '时属' +
          c.xunShou + '旬，' + c.xunShou + '遁' + c.hiddenStem + '，' + c.hiddenStem + '在地盘' + start + '宫。')
        if (Number.isInteger(c.doorSteps)) {
          const move = c.doorSteps ? doorDirection(c) + ' ' + c.doorSteps + ' 步' : '当值旬首，走零步'
          guide('值使从' + start + '宫起，' + move + '，落' + end + '宫' + (door.rawPalace === 5 ? '，寄坤二宫' : '') + '。')
        }
        guide(c.rules.ju + '。' + c.rules.center + '。')
      }
      section.insertBefore(explain, details ? null : info)
    }
    host.replaceChildren(section)
    if (details) details.replaceChildren(info)
    if (key != null && onSelect) onSelect(key, focus(c, key))
    return { get selected() { return key }, focus: () => key == null ? null : focus(c, key) }

    function joinStars(p) { return [p.star, p.starGuest].filter(Boolean).join(' ') }

    function drawOther() {
      if (m === 'bazi') {
        keys.forEach((k, i) => {
          const d = c.details[k], n = cell()
          small(n, '年月日时'[i] + '柱')
          add(n, d.stemGod)
          main(n, d.ganZhi, k === 'day')
          small(n, d.stemElement + '　' + d.branchElement)
          const hidden = add(n, '', 'pbe-hidden')
          d.hidden.forEach(h => small(hidden, h.stem + ' · ' + h.god))
          small(n, d.naYin)
          small(n, d.growth)
          small(n, d.voidBranches.join('') + '空')
        })
        heading('节月', c.pillars.month)
        for (const t of [c.monthStart, c.monthEnd]) row(t.name, clock(t.time))
        row('换年', c.rules.year)
        row('日主', c.dayMaster + c.details.day.stemElement)
        if (c.luck) {
          const a = c.luck.startAge
          row('大运', c.luck.direction + '，取' + c.luck.reference)
          row('起运', a.years + '年' + a.months + '月' + a.days + '日' + a.hours + '时')
          row('交运', clock(c.luck.start))
          cap('大运' + c.luck.direction + ' · 各步起始年份')
          const steps = add(section, '', 'pbe-grid pbe-luck')
          for (const d of c.luck.decades) {
            const n = add(steps, '', 'pbe-cell')
            small(n, d.start.slice(0, 4))
            main(n, d.ganZhi)
            small(n, d.stemGod)
          }
        }
      } else if (m === 'liuyao') {
        small(cell(), '六神')
        for (const [label, h] of [['本卦', c.original], ['变卦', c.changed]]) {
          const n = cell()
          small(n, label)
          main(n, h.name)
        }
        for (let i = 5; i >= 0; i--) {
          const old = c.original.lines[i], index = cell()
          small(index, readings[i])
          main(index, old.spirit, old.isChanging)
          for (const h of [c.original, c.changed]) {
            const l = h.lines[i], n = cell()
            main(n, l.relative + l.ganZhi + l.element, old.isChanging)
            small(n, join(l.isYang ? '阳' : '阴', l.role, l.isVoid && '空', h === c.original && old.isChanging && '动'))
          }
        }
        cap(pillars())
        heading(c.original.name, c.movingLines.length ? '之 ' + c.changed.name : '静卦')
        row('月建', c.monthBranch)
        row('日辰', c.pillars.day)
        row('旬空', c.voidBranches.join(''))
        row('动爻', c.movingLines.map(i => readings[i - 1]).join('、') || '无')
        row('本卦', readings[c.original.shi - 1] + '持世，' + readings[c.original.ying - 1] + '为应')
        row('伏神', c.original.lines.filter(l => l.hidden).map(l =>
          readings[l.number - 1] + '伏' + l.hidden.relative + l.hidden.ganZhi + l.hidden.element).join('、'))
        note.textContent = '初爻在最下方。老阴、老阳为动爻，六亲按本卦宫五行排。'
      } else if (m === 'meihua') {
        for (const card of c.cards) {
          const n = cell(), suffix = card.key === 'hu' ? '互' : ''
          small(n, card.title)
          main(n, card.name)
          const lines = add(n, '', 'pbe-hex')
          for (let j = 5; j >= 0; j--) {
            const yang = card.linesBottomUp[j] === '阳'
            const line = add(lines, '', yang ? '' : 'pbe-yin', 'i')
            const moving = !suffix && j + 1 === c.movingLine
            if (moving) line.classList.add('pbe-accent')
            line.setAttribute('role', 'img')
            line.setAttribute('aria-label', readings[j] + (yang ? '阳' : '阴') + (moving ? '，变化位' : ''))
          }
          small(n, '体' + suffix + card.tiName + ' · 用' + suffix + card.yongName)
          small(n, card.relation || (card.fromBian ? '取变卦' : '取本卦中四爻'))
        }
        cap(pillars())
        heading(c.cards[0].name, readings[c.movingLine - 1] + '动')
        const ben = c.cards[0]
        const element = name => name === ben.upperName ? ben.upperElement : ben.lowerElement
        row('体卦', ben.tiName + element(ben.tiName))
        row('用卦', ben.yongName + element(ben.yongName))
        row('互卦', c.cards[2].name)
        row('变卦', c.cards[1].name)
        row('报数', c.numbers.join(' · '))
      } else if (m === 'liuren') {
        const generals = { 贵: '贵人', 蛇: '螣蛇', 雀: '朱雀', 合: '六合', 勾: '勾陈', 龙: '青龙',
          空: '天空', 虎: '白虎', 常: '太常', 玄: '玄武', 阴: '太阴', 后: '天后' }
        const center = cell('pbe-center')
        small(center, c.monthGeneral + '将 · ' + c.hourBranch + '时')
        main(center, c.courseTypes.join('、') || '大六壬', true)
        small(center, c.xun + '旬 · ' + c.emptyBranches + '空')
        for (const mark of compass.join('').replaceAll(' ', '')) {
          const p = c.twelveGenerals.find(x => x.earth === mark), n = cell()
          small(n, generals[p.general])
          main(n, p.heaven)
          small(n, '临' + mark)
        }
        cap(c.ganzhi)
        heading(c.courseTypes.join('、') || '大六壬')
        row('月将', c.monthGeneral)
        row('占时', c.hourBranch)
        row('贵人', c.nobleMode + c.nobleBranch)
        row('旬空', c.emptyBranches)
        row('四课', c.fourLessons.map(l => l.subject + '上' + l.upper).join('、'))
        for (const t of c.threeTransmissions) row(t.name, join((t.stem || '空') + t.branch, t.sixRelative, generals[t.general]))
        const overrides = [c.monthGeneralOverridden && '月将', c.hourBranchOverridden && '占时', c.nobleModeOverridden && '贵人'].filter(Boolean)
        row('涉害取法', c.rules.sheHai)
        note.textContent = join(c.rules.clock, overrides.length && '手选' + overrides.join('、'))
      } else {
        c.steps.forEach((s, i) => {
          const n = cell()
          small(n, s.label)
          main(n, s.palace, i === 2)
        })
        cap('农历' + c.lunar)
        heading(c.palace.name, join(c.palace.element, c.palace.god))
        row('起课', c.by === 'num' ? '报数 ' + c.nums.join(' · ') : '农历月、日、时')
        row('三宫', c.steps.map(s => s.palace).join(' → '))
      }
    }
  }

  return { mount, focus, names }
})
