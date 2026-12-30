# 八字四柱

`bazi.cast` 先按北京时间排四柱。只想看四柱时不必提供性别。选择 `male` 或 `female` 会另外算出起运时间和十步大运。

## 试排一例

```js
const { bazi, output } = require('@pblossom/engine')
const chart = bazi.cast('2022-03-09T20:51:00+08:00', { gender: 'male' })
console.log(output.text(chart))
console.log(chart.details.month.hidden)
console.log(chart.luck.start, chart.luck.decades[0].ganZhi)
```

```python
from pbengine import bazi, output

chart = bazi.cast("2022-03-09T20:51:00+08:00", gender="male")
print(output.text(chart))
print(chart["details"]["month"]["hidden"])
print(chart["luck"]["start"], chart["luck"]["decades"][0]["ganZhi"])
```

这张盘为壬寅年、癸卯月、辛酉日、戊戌时。日主辛金，月支卯中藏乙，乙对辛为偏财。年干壬为阳，男命顺行。出生到下一个节「清明」相隔 37,829 分钟，折算为 8 年 9 个月 2 天 10 小时。2030 年 12 月 12 日 06:51 起运，依次为甲辰、乙巳、丙午。

## 同一时刻可能有几种排法

- **年、月、日。** 立春换年。节月从立春的寅月开始，依十二节切换，中气不换月。节令按内置历表精确到分，当分进入新节。23 时起按次日日干定日柱和子时的时干。未采用真太阳时或当地历史夏令时。
- **十神与十二长生。** 以日干为参照，日柱天干标「日主」。长生按日干起，阳干顺数，阴干逆数，土随火。藏干按 PB 既有次序列出，巳为丙、戊、庚。字段不表示权重。
- **起运。** 阳男阴女顺行，取下一个节。阴男阳女逆行，取本月起始的节。生时与节令都取到分，取两者相差的整分钟数。4,320 分钟折一年，360 分钟折一个月，12 分钟折一天，余一分钟折两小时。若恰在节令当分逆行，相隔为零。
- **交运日期。** 在公历出生时刻依次加年、月、天、小时。加年或月时若目标月没有同一日，取月末。例如 2 月 29 日先加一年落到次年的 2 月 28 日，再算月数。每步大运从起运时刻向后推 10 年的整数倍，左端包含、右端不包含。

## 读取字段

| 字段 | 含义 |
| --- | --- |
| `time`、`gender`、`rules` | 北京时间、所选性别、采用的规则 |
| `pillars`、`dayMaster` | 年月日时干支，日干 |
| `monthStart`、`monthEnd` | 所在节月的起止节名和交节时刻 |
| `details.year / month / day / hour` | 每柱的五行、天干十神、藏干与十神、纳音、长生、所在旬和空支 |
| `luck` | 未选性别时为 `null`。否则包含方向、参考节、相隔分钟数、起运年龄、起运时刻和十步大运 |
| `luck.decades[]` | 每步的干支、柱信息、开始时刻 `start` 和下一步开始的时刻 `endExclusive` |

## 依据和限度

顺逆与三日折一年的取法见[《三命通会》卷二「论大运」](https://zh.wikisource.org/zh-hans/三命通會/卷二)。折算到分钟和公历加法是这里的实现选择。四组[固定样本](../fixtures/bazi.json)参考了 6tail 的[四柱测试](https://github.com/6tail/lunar-python/blob/master/test/EightCharTest.py)与[起运测试](https://github.com/6tail/lunar-python/blob/master/test/YunTest.py)。复查时将 `lunar-python` 1.5.2 的换日设为 `setSect(1)`，起运取 `getYun(gender, 2)`。两方的历表可能同源，这项对照用于检查排法，不能证明实际预测效果。
