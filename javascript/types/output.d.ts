import type { Pillars, Triple } from './shared.js'
import type { MeihuaChart, LiurenChart, XiaoliurenChart } from './classic.js'
import type { BaziChart, ZiweiChart, QimenChart, LiuyaoChart } from './charts.js'

export {}

export type Chart = MeihuaChart | LiurenChart | XiaoliurenChart | BaziChart | ZiweiChart | QimenChart | LiuyaoChart

export interface ChartEnvelope {
  schema: 'pbengine.chart.v1'
  warning?: string
}

export interface ClassicData extends ChartEnvelope {
  time: string
  version: string
  rules: { zone: 'UTC+8'; day: '23:00' }
}

type Card = Pick<MeihuaChart['cards'][number],
  'name' | 'upperName' | 'lowerName' | 'upperElement' | 'lowerElement' | 'tiName' | 'yongName'
> & { linesBottomUp: ('阴' | '阳')[] }

export interface MeihuaData extends ClassicData {
  method: 'meihua'
  rules: ClassicData['rules'] & { year: string; month: string; numbers: string; body: string; lineOrder: string }
  pillars: Pillars
  numbers: Triple
  movingLine: MeihuaChart['moving_line']
  bodyPosition: MeihuaChart['body_position']
  cards: [
    Card & { key: 'ben'; title: '本卦'; relation: string },
    Card & { key: 'bian'; title: '变卦'; relation: string },
    Card & { key: 'hu'; title: '互卦'; fromBian: boolean },
  ]
}

type Plate = LiurenChart['liuren']
type Lesson = Pick<Plate['fourLessons'][number], 'name' | 'subject' | 'lower' | 'upper' | 'relation' | 'general'>
type Transmission = Pick<Plate['threeTransmissions'][number],
  'name' | 'branch' | 'stem' | 'isEmpty' | 'element' | 'sixRelative' | 'general' | 'earth'>
export type LiurenData = ClassicData & Pick<LiurenChart['calendar'], 'lunar' | 'jieqiPrev' | 'jieqiNext' | 'ganzhi'>
  & Pick<Plate, 'sheHai' | 'monthGeneral' | 'monthGeneralOverridden' | 'hourBranch' | 'hourBranchOverridden'
    | 'nobleMode' | 'nobleModeOverridden' | 'nobleBranch' | 'nobleEarth' | 'xun' | 'emptyBranches' | 'courseTypes'>
  & {
    method: 'liuren'
    rules: { year: string; month: string; lunarDay: string; clock: '真太阳时' | '北京时间'; monthGeneral: string; sheHai: string }
    hiddenStems: string[]
    twelveGenerals: Pick<Plate['twelveGenerals'][number], 'earth' | 'heaven' | 'general'>[]
    fourLessons: [Lesson, Lesson, Lesson, Lesson]
    threeTransmissions: [Transmission, Transmission, Transmission]
  }

export type XiaoliurenData<C extends XiaoliurenChart = XiaoliurenChart> = ClassicData & {
  method: 'xiaoliuren'
  rules: { count: string }
} & (C extends XiaoliurenChart ? Pick<C, 'lunar' | 'by' | 'nums' | 'steps' | 'palace'> : never)

type Luck = NonNullable<BaziChart['luck']>
type LuckData = Pick<Luck, 'direction' | 'reference' | 'start' | 'startAge'> & {
  decades: Pick<Luck['decades'][number], 'ganZhi' | 'stemGod' | 'start' | 'endExclusive'>[]
}
export type BaziData<C extends BaziChart = BaziChart> =
  ChartEnvelope & Omit<BaziChart, 'reportText' | 'gender' | 'luck'> & (
    C extends { gender: null } ? { gender: null; luck: null } :
    { gender: NonNullable<BaziChart['gender']>; luck: LuckData }
  )
export type ZiweiData = ChartEnvelope & Omit<ZiweiChart, 'reportText'>
export type QimenData = ChartEnvelope & Omit<QimenChart, 'reportText'>

type HexData<H extends LiuyaoChart['original'] | LiuyaoChart['changed']> = Omit<H, 'lines'> & {
  lines: Omit<H['lines'][number], 'stem' | 'branch'>[]
}
export type LiuyaoData = ChartEnvelope & Omit<LiuyaoChart, 'reportText' | 'original' | 'changed'> & {
  original: HexData<LiuyaoChart['original']>
  changed: HexData<LiuyaoChart['changed']>
}

/** 当前版本由原盘导出的 JSON，不含提问、备注、经度或原始报告。 */
export type ChartData<C extends Chart = Chart> =
  C extends MeihuaChart ? MeihuaData :
  C extends LiurenChart ? LiurenData :
  C extends XiaoliurenChart ? XiaoliurenData<C> :
  C extends BaziChart ? BaziData<C> :
  C extends ZiweiChart ? ZiweiData :
  C extends QimenChart ? QimenData :
  C extends LiuyaoChart ? LiuyaoData : never

export const output: {
  /** 从已有原盘取数，不重新排盘，不调用任何模型。 */
  forAI<C extends Chart>(chart: C): ChartData<C>
  text(chart: Chart): string
}
