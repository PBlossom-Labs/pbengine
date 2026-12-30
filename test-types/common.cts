import engine = require('@pblossom/engine')
import web = require('@pblossom/engine/web')
import page = require('@pblossom/engine/page')

const at = '2000-08-16T04:00:00+08:00'
const chart: engine.ZiweiChart = engine.ziwei.cast(at, { gender: 'female' })
const data = engine.output.forAI(chart)
const home = web.focus(data, data.lifePalace)
if (home.target.name !== '命宫' || !page.html(chart).includes(data.time)) throw Error('CommonJS')
function checkTypes() {
  // @ts-expect-error mixing Python and JS options
  engine.liuren.cast(at, { she_hai: 'pb' })
  // @ts-expect-error cannot pass a branch to a numeric palace
  web.focus(engine.output.forAI(engine.qimen.cast(at)), '午')
}

const record: engine.ReplayRecord = { method: 'ziwei', at, gender: 'female' }
const replayed: engine.ZiweiChart = engine.replay(record)
if (replayed.lifePalace !== chart.lifePalace) throw Error('CommonJS replay')
