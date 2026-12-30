import type { Branch, PalaceNumber } from './shared.js'
import type { ChartData, QimenData, ZiweiData } from './output.js'

type Part<D extends ZiweiData | QimenData> = Pick<D, 'method' | 'version' | 'rules' | 'warning'> & {
  schema: 'pbengine.focus.v1'
  target: D['palaces'][number]
}

// Node-only consumers can call focus without including lib.dom.
type Host = typeof globalThis extends { Element: { prototype: infer E } } ? E : never

declare namespace web {
  type ZiweiFocus = Part<ZiweiData> & Pick<ZiweiData, 'yearPillar' | 'bureau' | 'direction' | 'transformations'> & {
    scope: '三方四正'
    opposite: ZiweiData['palaces'][number]
    trine: [ZiweiData['palaces'][number], ZiweiData['palaces'][number]]
  }
  type QimenFocus = Part<QimenData> & Pick<QimenData,
    'pillars' | 'solarTerm' | 'dun' | 'ju' | 'yuan' | 'xunShou' | 'hiddenStem' | 'xunPalace'
    | 'doorSteps' | 'doorDirection' | 'zhiFu' | 'zhiShi'> & { scope: '单宫' }

  const names: Record<ChartData['method'], string>
  function focus(data: ZiweiData, branch: Branch): ZiweiFocus
  function focus(data: QimenData, palace: PalaceNumber): QimenFocus

  type Selection<D> = D extends ZiweiData ? Branch : D extends QimenData ? PalaceNumber : null
  type Focus<D> = D extends ZiweiData ? ZiweiFocus : D extends QimenData ? QimenFocus : null
  interface Board<D extends ChartData> {
    readonly selected: Selection<D>
    focus(): Focus<D>
  }
  function mount<D extends ChartData>(host: Host, data: D, options?: {
    details?: Host | null
    selected?: ([D] extends [ZiweiData] ? Branch : [D] extends [QimenData] ? PalaceNumber : never) | null
    onSelect?: (key: NonNullable<Selection<D>>, part: NonNullable<Focus<D>>) => void
  }): Board<D>
}

export = web
