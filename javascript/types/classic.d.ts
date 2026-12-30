import type { Branch, FiveElement, Trigram, Instant, Triple } from './shared.js'

export {}

export interface CalendarInfo {
  solarDate: string
  week: string
  lunar: string
  gzYear: string
  gzMonth: string
  gzDay: string
  jieqiPrev: string
  jieqiNext: string
  jieqiPrevName: string
  jieqiNextName: string
  jieqiPrevShort: string
  jieqiNextShort: string
}

export const calendar: {
  at(at: Instant): CalendarInfo
}


export interface MeihuaOptions {
  question?: string
}

export interface MeihuaLine {
  key: string
  isYang: boolean
  isChanging: boolean
  roleLabel: '体' | '用' | ''
  lineClass: string
  sideName: Trigram
  sideElement: FiveElement
  sideNature: string
}

export interface MeihuaCard {
  name: string
  upperNum: number
  lowerNum: number
  upperSymbol: string
  lowerSymbol: string
  upperName: Trigram
  lowerName: Trigram
  upperElement: FiveElement
  lowerElement: FiveElement
  upperNature: string
  lowerNature: string
  upperText: string
  lowerText: string
  tiElement: FiveElement
  yongElement: FiveElement
  tiName: Trigram
  yongName: Trigram
  relationDesc: string
  relationParts: { text: string; bold: boolean }[]
  relationClass: string
  /** 从上爻到初爻。 */
  lines: [MeihuaLine, MeihuaLine, MeihuaLine, MeihuaLine, MeihuaLine, MeihuaLine]
}

export interface MeihuaPillarRow {
  label: '年' | '月' | '日' | '时'
  zhi: Branch
  element: FiveElement
  elementClass: string
  yyClass: string
  rel: string
}

export interface MeihuaPillarCard extends MeihuaCard {
  lingData: [MeihuaPillarRow, MeihuaPillarRow, MeihuaPillarRow, MeihuaPillarRow]
}

export interface MeihuaMutualRow {
  label: '体互' | '用互'
  zhi: Trigram
  element: FiveElement
  elementClass: string
  rel: string
}

export interface MeihuaMutualCard extends MeihuaCard {
  key: 'hu'
  title: '互卦'
  roleKeys: ['体互', '用互']
  lingData: [MeihuaMutualRow, MeihuaMutualRow]
  huDetail: {
    fromBian: boolean
    benTi: '上卦' | '下卦'
    benTiElement: FiveElement
    rows: [
      { key: 'ti'; label: '体互'; name: Trigram; element: FiveElement; rel: string },
      { key: 'yong'; label: '用互'; name: Trigram; element: FiveElement; rel: string },
    ]
  }
}

export interface MeihuaChart {
  timestamp: string
  ganzhiText: string
  ganzhiParts: { key: string; text: string; className: string }[]
  historyPillars: [string, string, string, string]
  note: string
  question: string
  inputNums: Triple
  moving_line: 1 | 2 | 3 | 4 | 5 | 6
  body_position: 'upper' | 'lower'
  cards: [
    MeihuaPillarCard & { key: 'ben'; title: '本卦' },
    MeihuaPillarCard & { key: 'bian'; title: '变卦' },
    MeihuaMutualCard,
  ]
  reportText: string
}

export const meihua: {
  cast(numbers: Triple, at: Instant, options?: MeihuaOptions): MeihuaChart
}

type SheHai = 'pb' | 'tanyuan'

export interface LiurenOptions {
  question?: string
  /** 经度 -180 至 180 度。省略或传 null 时使用北京时间。 */
  longitude?: number | null
  monthGeneral?: Branch | null
  hourBranch?: Branch | null
  nobleMode?: 'day' | 'night' | null
  sheHai?: SheHai
}

export interface LiurenPlatePosition {
  earth: Branch
  heaven: Branch
  heavenElement: FiveElement
}

export interface LiurenLesson {
  name: '壹' | '貳' | '叁' | '肆'
  subject: string
  lower: Branch
  upper: Branch
  lowerElement: FiveElement
  upperElement: FiveElement
  upperElementClass: string
  relation: string
  general: string
}

export interface LiurenTransmission {
  name: '初传' | '中传' | '末传'
  branch: Branch
  /** 旬空时为空字符串。 */
  stem: string
  ganzhi: string
  display: string
  isEmpty: boolean
  element: FiveElement
  sixRelative: string
  general: string
  earth: Branch
}

export interface LiurenChart {
  question: string
  calendar: {
    solar: string
    trueSolarTime: string | null
    longitude: number | null
    lunar: string
    jieqiPrev: string
    jieqiNext: string
    ganzhi: string
  }
  liuren: {
    sheHai: SheHai
    monthGeneral: Branch
    monthGeneralOverridden: boolean
    hourBranch: Branch
    hourBranchOverridden: boolean
    nobleMode: '昼贵' | '夜贵'
    nobleModeOverridden: boolean
    nobleBranch: Branch
    nobleEarth: Branch
    xun: string
    emptyBranches: string
    hiddenStems: { stem: string; branch: Branch; ganzhi: string }[]
    heavenEarthPlate: LiurenPlatePosition[]
    fourLessons: [LiurenLesson, LiurenLesson, LiurenLesson, LiurenLesson]
    threeTransmissions: [LiurenTransmission, LiurenTransmission, LiurenTransmission]
    twelveGenerals: (LiurenPlatePosition & { heavenElementClass: string; general: string })[]
    courseTypes: string[]
  }
  reportText: string
}

export const liuren: {
  /** 限定选项名，防止混用 Python 的 she_hai 等拼写时按默认取法出盘。 */
  cast<T extends LiurenOptions>(at: Instant, options?: T & Record<Exclude<keyof T, keyof LiurenOptions>, never>): LiurenChart
}

export interface XiaoliurenOptions {
  question?: string
  /** 省略或传 null 时按农历月、日、时起课。 */
  numbers?: Triple | null
}

type PalaceName = '大安' | '留连' | '速喜' | '赤口' | '小吉' | '空亡'
export interface XiaoliurenStep<Key> {
  key: Key
  label: string
  palace: PalaceName
}

export type XiaoliurenChart<By extends 'time' | 'num' = 'time' | 'num'> = {
  question: string
  solar: string
  timestamp: string
  lunar: string
  castText: string
  steps: [XiaoliurenStep<'month'>, XiaoliurenStep<'day'>, XiaoliurenStep<'hour'>]
  palace: { index: 0 | 1 | 2 | 3 | 4 | 5; name: PalaceName; element: FiveElement; god: string }
  reportText: string
} & (By extends 'num' ? { by: 'num'; nums: Triple } : { by: 'time'; nums: null })

export const xiaoliuren: {
  cast(at: Instant, options: XiaoliurenOptions & { numbers: Triple }): XiaoliurenChart<'num'>
  cast(at: Instant, options?: XiaoliurenOptions & { numbers?: null }): XiaoliurenChart<'time'>
  cast(at: Instant, options?: XiaoliurenOptions): XiaoliurenChart<'num'> | XiaoliurenChart<'time'>
}
