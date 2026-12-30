import type { Branch, FiveElement, Trigram, Gender, Instant, PalaceNumber, Pillars } from './shared.js'

export {}

type Stem = '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸'
type Direction = '顺行' | '逆行'
type Voids = [Branch, Branch]
type PillarRules = { zone: 'UTC+8'; year: '立春'; month: '十二节·按分'; day: '23:00' }

export interface BaseChart {
  version: string
  time: string
  reportText: string
}

export interface BaziOptions {
  /** 省略或传 null 时只排四柱。 */
  gender?: Gender | null
}

type TenGod = '比肩' | '劫财' | '食神' | '伤官' | '偏财' | '正财' | '七杀' | '正官' | '偏印' | '正印'

export interface BaziPillar<God extends TenGod | '日主' = TenGod> {
  ganZhi: string
  stemElement: FiveElement
  branchElement: FiveElement
  stemGod: God
  hidden: { stem: Stem; element: FiveElement; god: TenGod }[]
  naYin: string
  growth: string
  xun: string
  voidBranches: Voids
}

export interface BaziLuck {
  direction: Direction
  reference: string
  minutes: number
  startAge: { years: number; months: number; days: number; hours: number }
  start: string
  decades: (BaziPillar & { start: string; endExclusive: string })[]
}

export interface BaziBase extends BaseChart {
  method: 'bazi'
  pillars: Pillars
  dayMaster: Stem
  rules: PillarRules & { growth: string; luck: string }
  monthStart: { name: string; time: string }
  monthEnd: { name: string; time: string }
  details: { year: BaziPillar; month: BaziPillar; day: BaziPillar<'日主'>; hour: BaziPillar }
}

type WithLuck = BaziBase & { gender: Gender; luck: BaziLuck }
type WithoutLuck = BaziBase & { gender: null; luck: null }
export type BaziChart = WithLuck | WithoutLuck
export const bazi: {
  cast(at: Instant, options?: { gender?: null }): WithoutLuck
  cast(at: Instant, options: { gender: Gender }): WithLuck
  cast(at: Instant, options?: BaziOptions): BaziChart
}

export interface ZiweiOptions {
  gender: Gender
}

export interface ZiweiPalace {
  branch: Branch
  stem: Stem
  name: '命宫' | '兄弟' | '夫妻' | '子女' | '财帛' | '疾厄' | '迁移' | '交友' | '官禄' | '田宅' | '福德' | '父母'
  isBody: boolean
  majorStars: string[]
  minorStars: string[]
  otherStars: string[]
  brightness: Partial<Record<string, '庙' | '旺' | '得' | '利' | '平' | '不' | '陷'>>
  growth: string
  doctor: string
  generalCycle: string
  yearCycle: string
  decade: { start: number; end: number }
  minorAges: number[]
}

export interface ZiweiChart extends BaseChart {
  method: 'ziwei'
  gender: Gender
  rules: {
    zone: 'UTC+8'
    year: '农历正月初一'
    day: '23:00'
    leapMonth: string
    transformations: string
    brightness: string
    decade: string
    minorAges: string
  }
  lunar: { year: number; month: number; day: number; isLeap: boolean }
  effectiveMonth: number
  yearPillar: string
  hourBranch: Branch
  lifePalace: Branch
  bodyPalace: Branch
  lifeRuler: string
  bodyRuler: string
  bureau: { name: string; element: FiveElement; number: 2 | 3 | 4 | 5 | 6 }
  direction: Direction
  placement: {
    tigerStem: Stem
    lifePillar: string
    addedDays: number
    quotient: number
    ziweiBranch: Branch
    tianfuBranch: Branch
  }
  transformations: { type: '禄' | '权' | '科' | '忌'; star: string; branch: Branch }[]
  palaces: ZiweiPalace[]
}

export const ziwei: { cast(at: Instant, options: ZiweiOptions): ZiweiChart }

type OuterPalace = Exclude<PalaceNumber, 5>
type Instrument = Exclude<Stem, '甲'>
type QimenTarget = { name: string; rawPalace: PalaceNumber; palace: OuterPalace }

/** 中五宫只留地盘本干。按 number 区分中宫和外八宫。 */
export type QimenPalace = {
  earthStem: Instrument
} & ({
  number: 5
  name: '中'
  direction: '中央'
  element: '土'
  branches: []
  earthGuest: null
  heavenOrigin: null
  heavenStem: null
  heavenGuest: null
  star: null
  starGuest: null
  doorOrigin: null
  door: null
  deity: null
  voidBranches: []
  horse: false
} | {
  number: OuterPalace
  name: Trigram
  direction: string
  element: FiveElement
  branches: Branch[]
  earthGuest: Instrument | null
  heavenOrigin: OuterPalace
  heavenStem: Instrument
  heavenGuest: Instrument | null
  star: string
  starGuest: '天禽' | null
  doorOrigin: OuterPalace
  door: string
  deity: string
  voidBranches: Branch[]
  horse: boolean
})

export interface QimenChart extends BaseChart {
  method: 'qimen'
  pillars: Pillars
  rules: PillarRules & { school: '时家转盘'; ju: string; center: string; void: '时旬'; horse: '时支驿马' }
  solarTerm: string
  termStart: string
  yuan: '上元' | '中元' | '下元'
  fuTou: string
  dun: '阳遁' | '阴遁'
  ju: PalaceNumber
  xunShou: string
  hiddenStem: '戊' | '己' | '庚' | '辛' | '壬' | '癸'
  xunPalace: PalaceNumber
  doorSteps: number
  doorDirection: Direction
  zhiFu: QimenTarget
  zhiShi: QimenTarget
  pillarVoids: Record<keyof Pillars, Voids>
  voidBranches: Voids
  horse: '寅' | '亥' | '申' | '巳'
  palaces: QimenPalace[]
}

export const qimen: { cast(at: Instant): QimenChart }

type Six<T> = [T, T, T, T, T, T]
type LineNumber = 1 | 2 | 3 | 4 | 5 | 6
export type LiuyaoValue = 6 | 7 | 8 | 9
/** 初爻在前，上爻在后。 */
export type LiuyaoLines = Readonly<Six<LiuyaoValue>>

export interface LiuyaoAssignment {
  stem: Stem
  branch: Branch
  ganZhi: string
  element: FiveElement
  relative: '兄弟' | '父母' | '子孙' | '妻财' | '官鬼'
  isVoid: boolean
}

export interface LiuyaoLine extends LiuyaoAssignment {
  number: LineNumber
  isYang: boolean
  spirit: '青龙' | '朱雀' | '勾陈' | '螣蛇' | '白虎' | '玄武'
  role: '世' | '应' | ''
}

export interface LiuyaoOriginalLine extends LiuyaoLine {
  value: LiuyaoValue
  isChanging: boolean
  hidden: LiuyaoAssignment | null
}

export interface LiuyaoHexagram<Line extends LiuyaoLine> {
  name: string
  number: number
  upperName: Trigram
  lowerName: Trigram
  palace: Trigram
  palaceElement: FiveElement
  stage: '本宫' | '一世' | '二世' | '三世' | '四世' | '五世' | '游魂' | '归魂'
  shi: LineNumber
  ying: LineNumber
  lines: Six<Line>
}

export interface LiuyaoChart extends BaseChart {
  method: 'liuyao'
  pillars: Pillars
  rules: PillarRules & {
    lineOrder: '初爻至上爻'
    lineValues: { 6: '老阴'; 7: '少阳'; 8: '少阴'; 9: '老阳' }
    movingValues: [6, 9]
    relatives: string
    shiYing: string
    hidden: string
  }
  inputLines: Six<LiuyaoValue>
  movingLines: LineNumber[]
  monthBranch: Branch
  dayBranch: Branch
  xun: string
  voidBranches: Voids
  original: LiuyaoHexagram<LiuyaoOriginalLine>
  changed: LiuyaoHexagram<LiuyaoLine>
}

export const liuyao: { cast(lines: LiuyaoLines, at: Instant): LiuyaoChart }
