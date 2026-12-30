import type { Chart, ChartData, QimenData, ZiweiData } from './output.js'
import type { Branch, PalaceNumber } from './shared.js'

/** 在 Node.js 中从原盘生成可独立打开的交互网页。 */
export function html(chart: Chart): string
export const layout: string
export const css: string
export const js: string
export function compose<D extends ChartData>(layout: string, css: string, js: string, data: D,
  selected?: ([D] extends [ZiweiData] ? Branch : [D] extends [QimenData] ? PalaceNumber : never) | null): string
