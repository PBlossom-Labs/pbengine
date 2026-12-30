# 紫微斗数本命盘

传入出生时刻和性别，`ziwei.cast` 会排出十二宫、命身、五行局、十四主星、十四辅星、三十八杂曜、生年四化、四组十二神和大小限。结果只含盘面与排盘依据，不作吉凶判断。

## 试排一例

按北京时间 2024 年 2 月 10 日零点，男命。下面两段都能读到命宫是丙寅，紫微星在酉宫。

```js
const { ziwei } = require('@pblossom/engine')
const chart = ziwei.cast('2024-02-10T00:00:00+08:00', { gender: 'male' })
console.log(chart.reportText)
console.log(chart.placement.lifePillar, chart.placement.ziweiBranch) // 丙寅 酉
console.log(chart.palaces.find(p => p.name === '命宫'))
```

```python
from pbengine import ziwei

chart = ziwei.cast("2024-02-10T00:00:00+08:00", gender="male")
print(chart["reportText"])
print(chart["placement"]["lifePillar"], chart["placement"]["ziweiBranch"])  # 丙寅 酉
print(next(p for p in chart["palaces"] if p["name"] == "命宫"))
```

这天是甲辰年正月初一。正月从寅宫起，子时就在起点，命宫和身宫都在寅。甲年寅宫的天干是丙，丙寅纳音属火，所以取火六局。

要定紫微星的位置，先把农历日数补到局数的整数倍。初一加五得六，除以六得一，从寅起数一宫仍是寅。补数是奇数，就往回走五步，经过丑、子、亥、戌，停在酉。补数是偶数则顺行，整除时原地不动。天府与紫微关于寅申轴对称，这张盘的天府在未。

命宫里没有主星，仍有禄存、天马、火星等。程序读取时保留空的 `majorStars` 数组，不把对宫星曜填进来。首个大限为虚岁 6 至 15 岁，随后顺行到父母宫，管 16 至 25 岁。

## 时间与流派

- **输入。** 时刻可用带时区的 ISO 8601 字符串、JavaScript `Date`、带时区的 Python `datetime` 或 Unix 毫秒数。性别 `gender` 必填，取 `male` 或 `female`，用来决定行限等的顺逆。
- **换日与年界。** 统一转到 UTC+8，不校正真太阳时。北京时间 23 点进入次日子时，以排盘农历的正月初一换年。例如 2024 年 2 月 9 日 22:59 仍用癸卯，到了 23:00 已用甲辰。输入时刻本身保留在 `time`。这里的生年干支与按立春换年的四柱可能不同。
- **闰月。** 初一至十五按同名月安星，十六起按下一月安星，农历日数照用。例如 2023 年 4 月 5 日 23:00 的排盘日期是闰二月十六，`lunar.month` 为 2，`effectiveMonth` 为 3，起紫微时用 16。民用日历日期可查香港天文台的 [2023 年表](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2023.pdf)和 [2024 年表](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2024.pdf)。
- **星曜。** 命主按命宫地支定，身主按生年地支定，子午年均取火星。天马取年马。丙丁年魁钺在亥酉，辛年在午寅。火铃先按年支定子时起点，再顺数至生时。封诰从寅起子时顺数。生年四化用南派表，庚年为太阳、武曲、太阴、天同，壬年为天梁、紫微、左辅、武曲，顺序均为禄、权、科、忌。
- **容易混淆的星名。** 杂曜中的解神按生月排，年解按生年排。旬空取生年所在旬的两个空支中与年干阴阳相同的一支。地空与地劫按时辰排，天空另按年支排。
- **年龄。** 以虚岁列大小限。大限从命宫起，第一限的起岁等于局数，每十年移一宫。阳男阴女顺行，阴男阳女逆行，十二长生、博士十二神同向。小限按男顺女逆，每年一宫，列出 1 至 120 岁。将前、岁前按出生年支排，未另选流年。

## 读盘字段

直接阅读用 `reportText`。程序和 AI 可以读取下列字段。保留 `time`、`gender`、`method`、`version` 和 `rules`，便于以后核对输入和排法。

| 字段 | 含义 |
| --- | --- |
| `lunar`、`effectiveMonth` | 排盘农历的 `year`、`month`、`day`、`isLeap` 和安星实际使用的月份 |
| `yearPillar`、`hourBranch` | 生年干支与时辰地支 |
| `lifePalace`、`bodyPalace`、`lifeRuler`、`bodyRuler` | 命宫与身宫的地支、命主与身主的星名 |
| `bureau`、`direction` | 局名 `name`、五行 `element`、局数 `number` 和大限方向 |
| `placement` | 寅宫天干 `tigerStem`、命宫干支 `lifePillar`、补数 `addedDays`、商 `quotient`、紫微与天府的地支 `ziweiBranch`、`tianfuBranch` |
| `transformations` | 按禄、权、科、忌排列，每项有化象 `type`、星名 `star` 和地支 `branch`。同一宫可以有多项，四化也可能落在辅星上 |
| `palaces` | 固定从子宫到亥宫，`palaces[0]` 是子宫。每宫有天干 `stem`、地支 `branch`、宫名 `name`、是否兼身宫 `isBody`。仆役宫称交友 |
| 每宫的星曜 | `majorStars` 是十四主星，`minorStars` 是六吉、六煞、禄存和天马，`otherStars` 是杂曜。三组都用星名数组 |
| 每宫的 `brightness` | 星名到庙旺等级的映射。十四主星及文昌、文曲、擎羊、陀罗、火星、铃星、禄存有值。取庙、旺、得、利、平、不、陷，其中“不”指不得地。无条目的星不定等级 |
| 每宫的十二神 | `growth` 为长生，`doctor` 为博士，`generalCycle` 为将前，`yearCycle` 为岁前。同名星可出现在不同组里 |
| 每宫的年龄 | `decade.start` 和 `decade.end` 是含首尾的大限虚岁，`minorAges` 是小限虚岁列表 |

## 依据与复核

命身、宫干、五行局、主星及庙旺表可查[《紫微斗数全书》卷二](https://zh.wikisource.org/zh/紫微斗數全書/卷二)。该转录本的闰月、魁钺、壬年化科、长生与首限起宫等记法和上述口径有差异。现代排法参考紫微研习社的[安星诀](https://github.com/SylarLong/iztro/blob/1a7f2a9e37b0eef91d4928e37aa3c768102a6f39/docs/learn/setup.html)。其中封诰一条采用卷二的顺行法。

[七张参考盘](../fixtures/ziwei.json)来自本地独立运行的 [iztro 2.7.1](https://www.npmjs.com/package/iztro/v/2.7.1)，用于两端测试，不是运行时依赖。参考盘按地支逐宫记录，星名排序后比较。庙旺等级单独依据卷二，不能把不同版本的亮度表混用。盘面相符只说明这些规则下的排盘结果可以复算。
