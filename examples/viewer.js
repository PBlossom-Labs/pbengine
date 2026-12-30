// The page keeps the original cast in memory. Changing a view or exporting a
// file always uses that exact cast, including the chosen time and line order.
;(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const all = sel => Array.from(document.querySelectorAll(sel))
  const defaults = {
    ziwei: '2000-08-16T04:00:00', qimen: '2026-01-01T12:00:00',
    liuren: '2024-01-13T12:00:00',
    bazi: '2022-03-09T20:51:00',
  }
  const readings = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻']
  let method = 'ziwei', view = 'chart', mode = 'time', editedTime = false
  let sheHai = 'pb', selectedSex = null, pillarsOnly = false
  let chart = null, data = null, panel = null, content = '', chosen = null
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
      if (method === 'liuren') sheHai = 'pb'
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
    $('sheHai').hidden = method !== 'liuren'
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
      case 'liuren': return engine.liuren.cast(at, { sheHai })
      default: return engine[method].cast(at)
    }
  }
  function update() {
    pressed('[data-sex]', d => d.sex === gender())
    pressed('[data-she]', d => d.she === sheHai)
    pressed('[data-mode]', d => d.mode === mode)
    $('numbers').hidden = method !== 'meihua' && !(method === 'xiaoliuren' && mode === 'num')
    $('error').hidden = true
    chosen = null
    try {
      chart = cast()
      data = engine.output.forAI(chart)
    } catch (err) {
      chart = data = null
      $('error').textContent = err.message
      $('error').hidden = false
    }
    show()
  }
  function zoom(on) {
    $('board').classList.toggle('is-large', on)
    $('enlarge').textContent = on ? '适应' : '放大'
    $('enlarge').setAttribute('aria-pressed', String(on))
    $('picture').scrollLeft = 0
  }
  function clearFeedback() {
    $('transfer').hidden = true
    $('transfer').value = ''
    $('status').textContent = ''
  }
  function show() {
    clearFeedback()
    $('hint').textContent = ''
    $('board').replaceChildren()
    $('details').replaceChildren()
    $('report').textContent = ''
    const board = view === 'chart'
    $('picture').hidden = !board || !chart
    $('report').hidden = board || !chart
    $('empty').hidden = Boolean(chart)
    $('enlarge').hidden = !board || !chart
    $('scope').hidden = !board || !data?.palaces
    $('save').hidden = !chart || board
    $('plain').hidden = !chart
    $('plain').textContent = board ? '保存网页' : view === 'text' ? '下载 TXT' : '下载 JSON'
    pressed('[data-view]', d => d.view === view)
    panel = null
    content = ''
    if (!chart) return
    if (board) {
      panel = PBEngineWeb.mount($('board'), data, {
        details: $('details'), selected: chosen,
        onSelect(key, part) {
          clearFeedback()
          chosen = key
          $('opposite').hidden = $('trine').hidden = method !== 'ziwei'
          $('part').textContent = method === 'ziwei' ? '复制' + part.target.name + '三方四正' : '复制' + part.target.name + '宫数据'
        }
      })
      if (data.palaces) $('hint').textContent = '点选宫位查看详情，或用方向键切换。'
    } else {
      content = view === 'text' ? engine.output.text(chart) : JSON.stringify(data)
      $('report').classList.toggle('data', view === 'ai')
      $('report').textContent = view === 'text' ? content : JSON.stringify(data, null, 2)
      $('report').scrollTop = 0
      if (view === 'ai') $('hint').textContent = 'JSON 含排盘时间和所选参数，请先核对再分享。'
    }
  }
  function download(value, type, suffix) {
    const url = URL.createObjectURL(new Blob([value], {type}))
    const a = document.createElement('a')
    a.href = url
    a.download = 'PBEngine-' + method + '-' + $('date').value + suffix
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  $('plain').onclick = () => {
    if (!chart) return
    if (view === 'chart') {
      const page = compose(layout, $('pbe-css').textContent, $('pbe-js').textContent, data, chosen)
      download(page, 'text/html;charset=utf-8', '.html')
    } else if (view === 'ai') download(content, 'application/json', '.json')
    else download(content, 'text/plain;charset=utf-8', '.txt')
  }
  async function copy(value) {
    const displayed = chart, originalView = view, originalKey = chosen
    const stale = () => displayed !== chart || originalView !== view || originalKey !== chosen
    try {
      await navigator.clipboard.writeText(value)
      if (!stale()) $('status').textContent = '已复制'
    } catch {
      if (stale()) return
      $('transfer').value = value
      $('transfer').hidden = false
      $('report').hidden = true
      $('transfer').select()
      $('status').textContent = '已选中内容，请使用系统复制。'
    }
  }
  $('save').onclick = () => copy(content)
  $('part').onclick = () => copy(JSON.stringify(panel.focus()))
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
  for (const b of all('[data-she]')) b.onclick = () => { sheHai = b.dataset.she; update() }
  prepare(true, true)
})()
