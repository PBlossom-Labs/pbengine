/** 带时区的 ISO 8601 字符串、Date 或 Unix 毫秒。字符串有效性及历表范围由运行时校验。 */
export type Instant = string | Date | number
export type Branch = '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥'
export type FiveElement = '木' | '火' | '土' | '金' | '水'
export type Trigram = '乾' | '兑' | '离' | '震' | '巽' | '坎' | '艮' | '坤'
export type Gender = 'male' | 'female'
export type PalaceNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
/** 三个正的安全整数。 */
export type Triple = readonly [number, number, number]
export interface Pillars {
  year: string
  month: string
  day: string
  hour: string
}
