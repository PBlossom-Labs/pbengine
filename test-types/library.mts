// A library wrapping the engine must be able to emit its own declarations.
import { bazi, calendar, liuren, liuyao, meihua, output, qimen, xiaoliuren, ziwei } from '@pblossom/engine'
import web from '@pblossom/engine/web'

export const birth = bazi.cast(0, { gender: 'female' })
export const plain = bazi.cast(0)
export const pillars = calendar.at(0)
export const rows = liuren.cast(0).liuren.threeTransmissions
export const raw = meihua.cast([1, 2, 3], 0)
export const data = output.forAI(raw)
export const day = output.forAI(birth)
export const plainDay = output.forAI(plain)
export const small = output.forAI(xiaoliuren.cast(0))
export const board = output.forAI(ziwei.cast(0, { gender: 'female' }))
export const other = output.forAI(qimen.cast(0))
export const first = web.focus(board, '午')
export const second = web.focus(other, 1)
export const liu = output.forAI(liuyao.cast([6, 7, 8, 9, 6, 9], 0))
export const methods = output.forAI(liuren.cast(0))
