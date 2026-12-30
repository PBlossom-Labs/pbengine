import { output, qimen, ziwei } from '@pblossom/engine'
import web from '@pblossom/engine/web'
import '@pblossom/engine/web.css'

const at = '2000-08-16T04:00:00+08:00'
const data = output.forAI(ziwei.cast(at, { gender: 'female' }))
const board = web.mount(document.body, data, {
  selected: data.lifePalace,
  onSelect(branch, part) {
    if (part.target.branch === branch) console.log(part.trine[0].majorStars)
  }
})
board.focus().opposite.name
const qi = output.forAI(qimen.cast(at))
web.mount(document.body, qi, { selected: 5 }).focus().target.earthStem
// @ts-expect-error mixed key types
web.mount(document.body, qi, { selected: '午' })
// @ts-expect-error renderer has no named ESM exports
import { focus } from '@pblossom/engine/web'

declare const either: typeof data | typeof qi
web.mount(document.body, either)
// @ts-expect-error narrow the method before preselecting a palace
web.mount(document.body, either, { selected: '午' })
