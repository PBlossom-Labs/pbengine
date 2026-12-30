// Run inside the temporary consumer. Check the actual nested objects against
// the declarations, including the fields omitted by output.forAI and focus.
const fs = require('node:fs')
const pb = require('@pblossom/engine')
const web = require('@pblossom/engine/web')
const lines = ["import type * as PB from '@pblossom/engine'", "import type web from '@pblossom/engine/web'"]
function sample(type, value) {
  lines.push('(' + JSON.stringify(value) + ') satisfies ' + type + ';')
}
function cast(name, chart) {
  sample('PB.' + name + 'Chart', chart)
  const data = pb.output.forAI(chart)
  sample('PB.' + name + 'Data', data)
  if (name === 'Ziwei') sample('web.ZiweiFocus', web.focus(data, data.lifePalace))
  if (name === 'Qimen') sample('web.QimenFocus', web.focus(data, 5))
}
const numbers = [1, 2, 3]
for (const at of ['2024-01-13T12:00:00+08:00', '2057-09-27T23:00:00+08:00']) {
  sample('PB.CalendarInfo', pb.calendar.at(at))
  cast('Bazi', pb.bazi.cast(at))
  cast('Bazi', pb.bazi.cast(at, { gender: 'female' }))
  cast('Ziwei', pb.ziwei.cast(at, { gender: 'male' }))
  cast('Qimen', pb.qimen.cast(at))
  cast('Liuyao', pb.liuyao.cast([6, 7, 8, 9, 7, 6], at))
  cast('Meihua', pb.meihua.cast(numbers, at))
  cast('Liuren', pb.liuren.cast(at))
  cast('Liuren', pb.liuren.cast(at, { longitude: 120, sheHai: 'tanyuan' }))
  cast('Xiaoliuren', pb.xiaoliuren.cast(at))
  cast('Xiaoliuren', pb.xiaoliuren.cast(at, { numbers }))
}
fs.writeFileSync('samples.mts', lines.join('\n'))
