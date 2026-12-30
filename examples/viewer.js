// The page keeps the original cast in memory. Changing a view or exporting a
// file always uses that exact cast, including the chosen time and line order.
;(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const all = sel => Array.from(document.querySelectorAll(sel))
  const numberNames = '〇一二三四五六七八九'
  const defaults = {
    ziwei: '2000-08-16T04:00:00', qimen: '2026-01-01T12:00:00',
    bazi: '2022-03-09T20:51:00',
  }
  const readings = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻']
  let method = 'ziwei', view = 'chart', mode = 'time', editedTime = false
  let selectedSex = null, pillarsOnly = false
  let chart = null, svg = '', content = '', chosen = -1
  document.addEventListener('pointerdown', () => document.documentElement.setAttribute('data-pointer', ''), true)
  document.addEventListener('keydown', e => {
    if (e.key === 'Tab') document.documentElement.removeAttribute('data-pointer')
    if (e.key === 'Escape' && $('board').classList.contains('is-large')) {
      zoom(false)
      $('enlarge').focus({ preventScroll: true })
    }
  }, true)
  for (const name of readings) {
    const label = document.createElement('label'), select = document.createElement('select')
    label.textContent = name
    ;['老阴', '少阳', '少阴', '老阳'].forEach((v, i) => select.add(new Option((i + 6) + ' ' + v, String(i + 6))))
    label.append(select)
    $('yao').append(label)
  }

  function pressed(selector, test) {
    for (const button of all(selector)) button.setAttribute('aria-pressed', String(test(button.dataset)))
  }
  function clock(value) {
    const [date, time] = value.split('T')
    $('date').value = date
    $('time').value = time
  }
  function gender() {
    if (method === 'bazi' && pillarsOnly) return ''
    return selectedSex || (method === 'bazi' ? 'male' : 'female')
  }
  function keepTime() {
    editedTime = true
    if (!$('gender').hidden && gender()) selectedSex = gender()
  }
  function prepare(reset = false, initial = false) {
    const birth = method === 'ziwei' || method === 'bazi'
    if (reset) {
      editedTime = false
      if (birth) {
        selectedSex = null
        pillarsOnly = false
      }
      if (method === 'xiaoliuren') mode = 'time'
      if (initial || method === 'meihua' || method === 'xiaoliuren') {
        all('#values input').forEach((el, i) => { el.value = String(i + 1) })
      }
      if (initial || method === 'liuyao') {
        all('#yao select').forEach((el, i) => { el.value = String([9, 7, 9, 6, 7, 6][i]) })
      }
    }
    if (!editedTime) clock(defaults[method] || '2026-10-25T14:30:00')
    pressed('[data-method]', d => d.method === method)
    $('prompt').textContent = birth ? '出生时间' : '排盘时间'
    $('gender').hidden = !birth
    $('noLuck').hidden = method !== 'bazi'
    $('mode').hidden = method !== 'xiaoliuren'
    $('lines').hidden = method !== 'liuyao'
    zoom(false)
    update()
  }
  function cast() {
    const date = $('date').value, time = $('time').value
    if (!date || !time) throw new Error('请填写完整的公历日期和北京时间。')
    const at = date + 'T' + time + '+08:00'
    let numbers
    if (!$('numbers').hidden) {
      numbers = all('#values input').map(el => {
        const s = el.value.trim()
        if (!/^[0-9]+$/.test(s) || !Number.isSafeInteger(+s) || +s < 1) throw new Error('请输入三个正整数，每个数不超过 9007199254740991。')
        return +s
      })
    }
    switch (method) {
      case 'ziwei': case 'bazi': return engine[method].cast(at, { gender: gender() || null })
      case 'meihua': return engine.meihua.cast(numbers, at)
      case 'xiaoliuren': return engine.xiaoliuren.cast(at, { numbers })
      case 'liuyao': return engine.liuyao.cast(all('#yao select').map(el => +el.value), at)
      default: return engine[method].cast(at)
    }
  }
  function update() {
    pressed('[data-sex]', d => d.sex === gender())
    pressed('[data-mode]', d => d.mode === mode)
    $('numbers').hidden = method !== 'meihua' && !(method === 'xiaoliuren' && mode === 'num')
    $('error').hidden = true
    chosen = -1
    try {
      chart = cast()
      svg = engine.output.svg(chart)
      if (method === 'ziwei') chosen = chart.palaces.findIndex(p => p.name === '命宫')
      if (method === 'qimen') chosen = chart.zhiFu.palace - 1
    } catch (err) {
      chart = null
      svg = ''
      $('error').textContent = err.message
      $('error').hidden = false
    }
    show()
  }
  function node(tag, text) {
    const el = document.createElement(tag)
    el.textContent = text
    return el
  }
  function detail() {
    const box = $('details')
    box.replaceChildren()
    if (!chart) return
    const c = chart
    const title = node('h2', ''), list = node('dl', '')
    const heading = (name, tag) => {
      title.textContent = name
      if (tag) title.append(node('small', tag))
    }
    const row = (name, value) => {
      if (value) list.append(node('dt', name), node('dd', value))
    }
    const note = node('p', '')
    if (method === 'ziwei') {
      const p = c.palaces[chosen]
      const star = s => {
        const brightness = p.brightness[s]
        const t = c.transformations.find(t => t.star === s)
        return s + (t ? '化' + t.type : '') + (brightness ? '（' + (brightness === '不' ? '不得地' : brightness) + '）' : '')
      }
      heading(p.name, p.stem + p.branch + (p.isBody ? ' · 身宫' : ''))
      row('主星', p.majorStars.map(star).join('、') || '无主星')
      row('辅星', p.minorStars.map(star).join('、'))
      row('杂曜', p.otherStars.join('、'))
      row('大限', p.decade.start + '–' + p.decade.end + ' 虚岁')
      row('小限', p.minorAges.join('、'))
      row('长生', p.growth)
      row('博士', p.doctor)
      row('将前', p.generalCycle)
      row('岁前', p.yearCycle)
      if (c.lunar.isLeap) note.textContent = '闰月十五以前含十五按本月，十六起按下月。'
    } else if (method === 'qimen') {
      const p = c.palaces[chosen]
      heading(p.name + numberNames[p.number] + '宫', p.direction + ' · ' + p.element)
      const origin = n => n ? '（本位' + numberNames[n] + '宫）' : ''
      const guest = s => s ? '，寄' + s : ''
      row('八神', p.deity)
      row('九星', p.star && p.star + origin(p.heavenOrigin) + (p.starGuest ? '、' + p.starGuest + origin(5) : ''))
      row('八门', p.door && p.door + origin(p.doorOrigin))
      row('天盘', p.heavenStem && p.heavenStem + guest(p.heavenGuest))
      row('地盘', p.earthStem + guest(p.earthGuest))
      row('宫支', p.branches.join('、'))
      row('标记', [p.voidBranches.length ? p.voidBranches.join('') + '空' : '', p.horse ? '驿马' : ''].filter(Boolean).join('、'))
      const landing = x => x.name + ' · ' + (x.rawPalace === 5 ? '中五寄坤二' : numberNames[x.palace] + '宫')
      row('值符', landing(c.zhiFu))
      row('值使', landing(c.zhiShi))
      row('交节', c.solarTerm + ' ' + c.termStart)
      row('符头', c.fuTou)
      row('旬首', c.xunShou + '遁' + c.hiddenStem)
      note.textContent = '时家转盘拆补法。中五寄坤二，天禽随天芮。'
    } else if (method === 'bazi') {
      heading('节月', c.pillars.month)
      for (const t of [c.monthStart, c.monthEnd]) row(t.name, t.time.slice(0, 16).replace('T', ' '))
      row('日主', c.dayMaster + c.details.day.stemElement)
      if (c.luck) {
        const a = c.luck.startAge
        row('大运', c.luck.direction + '，取' + c.luck.reference)
        row('起运', a.years + '年' + a.months + '月' + a.days + '日' + a.hours + '时')
        row('交运', c.luck.start.slice(0, 16).replace('T', ' '))
      }
    } else if (method === 'liuyao') {
      heading(c.original.name, c.movingLines.length ? '之 ' + c.changed.name : '静卦')
      row('月建', c.monthBranch)
      row('日辰', c.pillars.day)
      row('旬空', c.voidBranches.join(''))
      row('动爻', c.movingLines.map(i => readings[i - 1]).join('、') || '无')
      row('本卦', readings[c.original.shi - 1] + '持世，' + readings[c.original.ying - 1] + '为应')
      note.textContent = '初爻在最下方。老阴、老阳为动爻，六亲按本卦宫五行排。'
    } else if (method === 'meihua') {
      heading(c.cards[0].name, readings[c.moving_line - 1] + '动')
      row('体卦', c.cards[0].tiName + c.cards[0].tiElement)
      row('用卦', c.cards[0].yongName + c.cards[0].yongElement)
      row('互卦', c.cards[2].name)
      row('变卦', c.cards[1].name)
    } else if (method === 'liuren') {
      heading(c.liuren.courseTypes.join('、') || '大六壬')
      row('月将', c.liuren.monthGeneral)
      row('占时', c.liuren.hourBranch)
      row('贵人', c.liuren.nobleMode + c.liuren.nobleBranch)
      row('旬空', c.liuren.emptyBranches)
      for (const t of c.liuren.threeTransmissions) row(t.name, t.display + ' · ' + t.sixRelative)
    } else {
      heading(c.palace.name, c.palace.element + ' · ' + c.palace.god)
      row('起课', c.castText)
      row('三宫', c.steps.map(s => s.palace).join(' → '))
    }
    box.append(title, list)
    if (note.textContent) box.append(note)
  }
  // On small screens each cell is an index into the full chart. The downloaded
  // image and the expanded view always use the original, unabridged SVG.
  function mini(top, main, bottom, accent = false) {
    const box = node('span', '')
    box.className = 'mini'
    if (top) box.append(node('small', top))
    const name = node('strong', main)
    if (accent) name.className = 'accent'
    box.append(name)
    if (bottom) box.append(node('small', bottom))
    return box
  }
  function center(top, main, bottom) {
    const el = mini(top, main, bottom, true)
    el.classList.add('core')
    $('board').append(el)
  }
  function compact() {
    const b = $('board'), c = chart
    const count = ['bazi', 'liuren', 'ziwei'].includes(method) ? 4 : 3
    b.style.setProperty('--cols', count)
    if (method === 'ziwei') {
      center(c.yearPillar + '年 · ' + c.hourBranch + '时', c.bureau.name, '命在' + c.lifePalace + '　身在' + c.bodyPalace)
    } else if (method === 'bazi') {
      Object.values(c.details).forEach((d, i) => {
        const cell = mini('年月日时'[i] + '柱', d.ganZhi, d.stemGod, i === 2)
        cell.append(node('small', d.hidden.map(h => h.stem).join('')), node('small', d.naYin), node('small', d.growth))
        b.append(cell)
      })
    } else if (method === 'liuyao') {
      const add = el => { el.classList.add('line'); b.append(el) }
      add(mini('', '六神'))
      add(mini('本卦', c.original.name))
      add(mini('变卦', c.changed.name))
      for (let i = 5; i >= 0; i--) {
        const old = c.original.lines[i]
        add(mini(readings[i], old.spirit, old.isChanging ? '动' : '', old.isChanging))
        for (const h of [c.original, c.changed]) {
          const l = h.lines[i]
          add(mini('', l.relative + l.ganZhi + l.element,
            (l.isYang ? '阳' : '阴') + [l.role, l.isVoid && '空'].filter(Boolean).map(v => ' · ' + v).join(''), old.isChanging))
        }
      }
    } else if (method === 'meihua') {
      c.cards.forEach((card, i) => {
        const suffix = card.key === 'hu' ? '互' : ''
        const cell = mini(card.title, card.name, '体' + suffix + card.tiName + ' · 用' + suffix + card.yongName)
        const lines = node('span', '')
        lines.className = 'hex'
        lines.setAttribute('aria-hidden', 'true')
        card.lines.forEach((l, j) => {
          const stroke = node('i', '')
          if (!l.isYang) stroke.classList.add('yin')
          if (i < 2 && 6 - j === c.moving_line) stroke.classList.add('accent')
          lines.append(stroke)
        })
        cell.querySelector('strong').after(lines)
        b.append(cell)
      })
    } else if (method === 'liuren') {
      center(c.liuren.monthGeneral + '将 · ' + c.liuren.hourBranch + '时',
        c.liuren.courseTypes.join('、'), c.liuren.xun + '旬 ' + c.liuren.emptyBranches + '空')
      for (const mark of '巳午未申辰酉卯戌寅丑子亥') {
        const p = c.liuren.twelveGenerals.find(x => x.earth === mark)
        b.append(mini(p.general, p.heaven, '临' + mark))
      }
    } else if (method === 'xiaoliuren') {
      c.steps.forEach((s, i) => b.append(mini(s.label, s.palace, '', i === 2)))
    }
  }
  function bindPalaces() {
    const picture = $('board')
    const height = picture.querySelector('svg').viewBox.baseVal.height
    const isZiwei = method === 'ziwei'
    const order = isZiwei ? ['巳午未申', '辰  酉', '卯  戌', '寅丑子亥'] : ['492', '357', '816']
    const [x, y, w, h] = isZiwei ? [40, 40, 280, 224] : [48, 202, 368, 252]
    const buttons = []
    order.forEach((s, r) => [...s].forEach((mark, col) => {
      if (mark === ' ') return
      const i = isZiwei ? chart.palaces.findIndex(p => p.branch === mark) : +mark - 1
      const p = chart.palaces[i]
      const button = node('button', '')
      button.className = 'pick'
      button.setAttribute('aria-label', isZiwei ? p.stem + p.branch + ' ' + p.name : p.name + numberNames[p.number] + '宫')
      button.setAttribute('aria-pressed', String(i === chosen))
      button.style.left = (x + col * w) / 12 + '%'
      button.style.top = (y + r * h) * 100 / height + '%'
      button.style.width = w / 12 + '%'
      button.style.height = h * 100 / height + '%'
      button.style.gridArea = (r + 1) + '/' + (col + 1)
      if (isZiwei) {
        const transforms = chart.transformations.filter(t => t.branch === mark).map(t => t.type).join('')
        const labels = [p.stem + p.branch, transforms].filter(Boolean)
        button.append(mini(p.name + (p.isBody ? ' · 身' : ''), p.majorStars.join('') || '无主星',
          labels.join(' · '), p.name === '命宫'))
      } else if (mark === '5') {
        button.append(mini(chart.solarTerm + chart.yuan, chart.dun + numberNames[chart.ju] + '局', '中五寄坤', true))
      } else {
        const guest = s => s ? '寄' + s : ''
        const cell = mini(p.name + numberNames[p.number] + ' · ' + p.deity,
          [p.star, p.starGuest].filter(Boolean).join(' '), '', p.number === chart.zhiFu.palace)
        const door = node('strong', p.door)
        if (p.number === chart.zhiShi.palace) door.className = 'accent'
        const stems = node('small', '')
        stems.append(node('span', '天' + p.heavenStem + guest(p.heavenGuest)),
          node('span', '地' + p.earthStem + guest(p.earthGuest)))
        stems.className = 'stems'
        cell.append(door, stems)
        button.append(cell)
      }
      button.tabIndex = i === chosen ? 0 : -1
      button.onclick = () => {
        chosen = i
        for (const b of buttons) {
          b.tabIndex = b === button ? 0 : -1
          b.setAttribute('aria-pressed', String(b === button))
        }
        detail()
      }
      button.onkeydown = e => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
        e.preventDefault()
        const dx = +(e.key === 'ArrowRight') - (e.key === 'ArrowLeft')
        const dy = +(e.key === 'ArrowDown') - (e.key === 'ArrowUp')
        const size = order.length
        let tx = col, ty = r
        do {
          tx = (tx + dx + size) % size
          ty = (ty + dy + size) % size
        } while (order[ty][tx] === ' ')
        const other = buttons.find(el => el.dataset.pos === ty + '-' + tx)
        other.focus()
        other.click()
      }
      button.dataset.pos = r + '-' + col
      buttons.push(button)
      picture.append(button)
    }))
  }
  function zoom(on) {
    $('board').classList.toggle('is-large', on)
    $('enlarge').textContent = on ? '适应' : '放大'
    $('enlarge').setAttribute('aria-pressed', String(on))
    $('picture').scrollLeft = 0
  }
  function show() {
    $('transfer').hidden = true
    $('status').textContent = ''
    $('hint').textContent = ''
    $('transfer').value = ''
    $('board').replaceChildren()
    $('report').textContent = ''
    $('picture').hidden = view !== 'chart' || !chart
    $('report').hidden = view === 'chart' || !chart
    $('empty').hidden = Boolean(chart)
    $('enlarge').hidden = view !== 'chart' || !chart
    $('save').hidden = $('plain').hidden = !chart
    $('save').textContent = view === 'chart' ? '保存图片' : '复制'
    $('plain').textContent = view === 'chart' ? 'SVG' : view === 'text' ? '下载 TXT' : '下载 JSON'
    pressed('[data-view]', d => d.view === view)
    detail()
    content = ''
    if (!chart) return
    if (view === 'chart') {
      $('board').append(document.importNode(new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement, true))
      compact()
      if (chart.palaces) {
        bindPalaces()
        $('hint').textContent = '点选宫位，查看详情'
      }
    } else {
      const data = view === 'ai' && engine.output.forAI(chart)
      content = view === 'text' ? engine.output.text(chart) : JSON.stringify(data)
      $('report').classList.toggle('data', view === 'ai')
      $('report').textContent = view === 'text' ? content : JSON.stringify(data, null, 2)
      $('report').scrollTop = 0
      if (data) $('hint').textContent = '复制的 JSON 包含排盘时间和所选参数。是否发给 AI，由你决定。'
    }
  }
  function download(file, name) {
    const url = typeof file === 'string' ? file : URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.append(a)
    a.click()
    a.remove()
    if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  const filename = () => 'PBEngine-' + method + '-' + $('date').value
  const vector = () => new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  $('plain').onclick = () => {
    if (!chart) return
    if (view === 'chart') download(vector(), filename() + '.svg')
    else {
      const json = view === 'ai'
      download(new Blob([content], {type: json ? 'application/json' : 'text/plain;charset=utf-8'}), filename() + (json ? '.json' : '.txt'))
    }
  }
  $('save').onclick = async () => {
    if (!chart) return
    const displayed = chart, originalView = view
    const status = s => { if (displayed === chart && originalView === view) $('status').textContent = s }
    if (view !== 'chart') {
      try {
        await navigator.clipboard.writeText(content)
        status('已复制')
      } catch {
        if (displayed !== chart || originalView !== view) return
        $('transfer').value = content
        $('transfer').hidden = false
        $('report').hidden = true
        $('transfer').select()
        status('已选中内容，请使用系统复制。')
      }
      return
    }
    const file = filename(), url = URL.createObjectURL(vector())
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth * 2
      canvas.height = img.naturalHeight * 2
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      // The chart is bounded (2400 × 2036 at most). Waiting for an idle
      // toBlob callback can outlive the download gesture on repeated exports.
      const png = canvas.toDataURL('image/png')
      if (!png.startsWith('data:image/png;base64,')) throw new Error()
      download(png, file + '.png')
    } catch {
      status('图片生成失败，可先保存 SVG。')
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  $('enlarge').onclick = () => zoom(!$('board').classList.contains('is-large'))
  $('reset').onclick = () => prepare(true)
  $('now').onclick = () => {
    keepTime()
    clock(new Date(Date.now() + 28800000).toISOString().slice(0, 19))
    update()
  }
  for (const input of all('input,select')) input.oninput = () => {
    if (['date', 'time'].includes(input.id)) keepTime()
    update()
  }
  for (const b of all('[data-method]')) b.onclick = () => {
    if (method === b.dataset.method) return
    method = b.dataset.method
    view = 'chart'
    prepare()
  }
  for (const b of all('[data-view]')) b.onclick = () => { view = b.dataset.view; zoom(false); show() }
  for (const b of all('[data-sex]')) b.onclick = () => {
    if (method === 'bazi') pillarsOnly = !b.dataset.sex
    if (b.dataset.sex) selectedSex = b.dataset.sex
    update()
  }
  for (const b of all('[data-mode]')) b.onclick = () => { mode = b.dataset.mode; update() }
  prepare(true, true)
})()
