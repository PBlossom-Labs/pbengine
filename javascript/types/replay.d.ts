import type { Gender, Triple } from './shared.js'
import type { MeihuaChart, LiurenChart, LiurenOptions, XiaoliurenChart } from './classic.js'
import type { BaziChart, ZiweiChart, QimenChart, LiuyaoChart, LiuyaoLines } from './charts.js'
import type { Chart } from './output.js'

/** 仅含排盘条件。at 必须带时区并精确到秒。八字 00:00 记录可识别，但复算会抛错。 */
export type ReplayRecord = { at: string } & (
  | { method: 'meihua'; numbers: Triple }
  | { method: 'xiaoliuren'; numbers?: Triple }
  | { method: 'liuren'; longitude?: number; sheHai?: 'pb' | 'tanyuan'
      overrides?: Pick<LiurenOptions, 'monthGeneral' | 'hourBranch' | 'nobleMode'> }
  | { method: 'bazi'; gender?: Gender; dayBoundary?: '23:00' | '00:00' }
  | { method: 'ziwei'; gender: Gender }
  | { method: 'qimen' }
  | { method: 'liuyao'; lines: LiuyaoLines }
)

type Conditions<M extends ReplayRecord['method']> = Extract<ReplayRecord, { method: M }>

export function replay(record: Conditions<'meihua'>): MeihuaChart
export function replay(record: Conditions<'xiaoliuren'> & { numbers: Triple }): XiaoliurenChart<'num'>
export function replay(record: Conditions<'xiaoliuren'> & { numbers?: never }): XiaoliurenChart<'time'>
export function replay(record: Conditions<'xiaoliuren'>): XiaoliurenChart
export function replay(record: Conditions<'liuren'>): LiurenChart
export function replay(record: Conditions<'bazi'> & { dayBoundary: '00:00' }): never
export function replay(record: Conditions<'bazi'> & { gender: Gender }): Extract<BaziChart, { gender: Gender }>
export function replay(record: Conditions<'bazi'> & { gender?: never }): Extract<BaziChart, { gender: null }>
export function replay(record: Conditions<'bazi'>): BaziChart
export function replay(record: Conditions<'ziwei'>): ZiweiChart
export function replay(record: Conditions<'qimen'>): QimenChart
export function replay(record: Conditions<'liuyao'>): LiuyaoChart
export function replay(record: ReplayRecord): Chart
