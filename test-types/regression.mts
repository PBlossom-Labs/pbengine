import engine, { bazi, calendar, liuren, liuyao, meihua, output, qimen, replay, xiaoliuren, ziwei } from '@pblossom/engine'
import type { Branch, Chart, ChartData, LiurenOptions, ReplayRecord, XiaoliurenChart } from '@pblossom/engine'
import web from '@pblossom/engine/web'
import { html, compose, layout, css, js } from '@pblossom/engine/page'

const at = '2024-01-13T12:00:00+08:00'
const chart = liuren.cast(at, { sheHai: 'tanyuan' })
const transmissions = output.forAI(chart).threeTransmissions.map(t => t.branch).join('')
if (transmissions !== '子未寅') throw new Error(transmissions)

const options = { sheHai: 'pb', hourBranch: '午', nobleMode: 'day' } satisfies LiurenOptions
const raw = engine.liuren.cast(new Date(at), options)
const data = output.forAI(raw)
if (data.sheHai !== 'pb' || data.threeTransmissions.map(t => t.branch).join('') !== '寅酉辰') throw Error('pb')
if (calendar.at(Date.parse(at)).gzDay !== '丙子') throw Error('calendar')
const numbers = [1, 2, 3] as const
const mei = output.forAI(meihua.cast(numbers, at))
const zi = output.forAI(ziwei.cast(at, { gender: 'female' }))
const qi = output.forAI(qimen.cast(at))
const target: Branch = web.focus(zi, zi.lifePalace).target.branch
if (target !== zi.lifePalace || web.focus(qi, 5).target.number !== 5) throw Error('focus')
if (!html(chart).includes('pbengine.chart.v1')) throw Error('page')
const six = liuyao.cast([6, 7, 9, 8, 7, 8], at)
const line: boolean = six.original.lines[0].isChanging
const byTime: null = xiaoliuren.cast(at).nums
const byNumber: number = output.forAI(xiaoliuren.cast(at, { numbers })).nums[2]
const plain: null = output.forAI(bazi.cast(at)).luck
const luck = output.forAI(bazi.cast(at, { gender: 'male' })).luck
if (!line || byTime !== null || byNumber !== 3 || plain !== null || !luck.start) throw Error('variants')

function checkTypes(c: Chart) {
  const d: ChartData = output.forAI(c)
  if (d.method === 'ziwei') web.focus(d, d.bodyPalace)
  if (d.method === 'qimen') web.focus(d, d.zhiFu.palace)
  // @ts-expect-error the method must be known to preselect a palace
  compose(layout, css, js, d, '丑')
  // @ts-expect-error a number-based chart must contain its three numbers
  const bad: XiaoliurenChart = { ...xiaoliuren.cast(at), by: 'num', nums: null }
  // @ts-expect-error Python keyword silently chooses the wrong rule in JavaScript.
  liuren.cast(at, { she_hai: 'tanyuan' })
  // @ts-expect-error unknown rule
  liuren.cast(at, { sheHai: 'other' })
  // @ts-expect-error invalid branch
  liuren.cast(at, { monthGeneral: '甲' })
  // @ts-expect-error missing gender
  ziwei.cast(at)
  // @ts-expect-error invalid gender
  bazi.cast(at, { gender: 'unknown' })
  // @ts-expect-error three numbers required
  meihua.cast([1, 2], at)
  // @ts-expect-error six lines required
  liuyao.cast([6, 7], at)
  // @ts-expect-error illegal line
  liuyao.cast([6, 7, 8, 9, 7, 10], at)
  // @ts-expect-error choose a branch, not a palace number
  web.focus(zi, 1)
  // @ts-expect-error invalid palace
  web.focus(qi, 10)
  // @ts-expect-error full charts only
  output.forAI(mei)
  // @ts-expect-error the exported data has no question
  data.question
  // @ts-expect-error the exported data has no longitude
  data.longitude
  // @ts-expect-error caller metadata is not projected
  output.forAI({ ...bazi.cast(at), privateNote: 'local' }).privateNote
  // @ts-expect-error only on the raw chart
  luck.minutes
  // @ts-expect-error only on the raw chart
  output.forAI(six).original.lines[0]!.stem
  // @ts-expect-error only on the raw chart
  mei.reportText
}

function mixedOptions() {
  const copied = { longitude: 120, she_hai: 'tanyuan' }
  // @ts-expect-error a shared field must not hide a Python option on a variable
  liuren.cast(at, copied)
}

const replayed = output.forAI(replay({ method: 'liuren', at, overrides: { nobleMode: null }, sheHai: 'tanyuan' }))
if (replayed.threeTransmissions.map(t => t.branch).join('') !== '子未寅') throw Error('replay')
const emptyLuck: null = engine.replay({ method: 'bazi', at }).luck
const first: number = replay({ method: 'xiaoliuren', at, numbers }).nums[0]
if (emptyLuck !== null || first !== 1) throw Error('replay variants')

function checkReplay(record: ReplayRecord) {
  const chart: Chart = replay(record)
  // @ts-expect-error missing gender
  replay({ method: 'ziwei', at })
  // @ts-expect-error time must be a string
  replay({ method: 'qimen', at: new Date(at) })
  // @ts-expect-error wrong rule location
  replay({ method: 'liuren', at, overrides: { sheHai: 'tanyuan' } })
  // @ts-expect-error unknown rule
  replay({ method: 'bazi', at, dayBoundary: 'unknown' })
  // @ts-expect-error no extra fields
  replay({ method: 'qimen', at, gender: 'male' })
  // @ts-expect-error missing numbers
  replay({ method: 'meihua', at })
  // @ts-expect-error invalid line
  replay({ method: 'liuyao', at, lines: [6, 7, 8, 9, 7, 5] })
}
