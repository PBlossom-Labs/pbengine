# 一张盘的三种读法

先用 `cast` 得到一张盘，再把这份结果交给 `output`。切换视图、复制和下载都沿用原来的时间与取数。模型可以直接读字段，不需要辨认截图或重新起盘。

| 用途 | JavaScript | Python | 结果 |
| --- | --- | --- | --- |
| 给人读 | `output.text(chart)` | `output.text(chart)` | 中文纯文本 |
| 保存网页 | `require('@pblossom/engine/page').html(chart)` | `output.html(chart)` | 自带样式、脚本和排盘数据的 HTML 字符串，离线可用 |
| 给 AI 或程序 | `output.forAI(chart)` | `output.for_ai(chart)` | 可直接转成 JSON 的独立对象 |

三种接口都接收原始排盘结果。网页组件另可直接使用完整的 `pbengine.chart.v1` 数据，如[紫微十二宫](ziwei.json)和[奇门九宫](qimen.json)。如需重新计算，请另外保存原始输入、软件版本和完整盘面。

## 嵌入自己的网页

页面准备一个空的 `<div id="pan"></div>`。在支持导入 CSS 的打包工具中加载组件，把从 JavaScript 或 Python 得到的 `data` 交给它。也可以直接加载包里的 `board.css` 和 `board.js`，通过全局的 `PBEngineWeb` 调用。

```js
import web from '@pblossom/engine/web'
import '@pblossom/engine/web.css'

const panel = web.mount(document.querySelector('#pan'), data, {
  onSelect(key, part) {
    // 首次选宫和每次切换都会触发。示例只在本地显示当前宫名。
    console.log(key, part.target.name)
  }
})
const current = panel.focus()
```

- `mount` 支持七门。紫微和奇门可以点宫或按方向键移动。默认选命宫或值符所在宫。可传 `selected` 指定初始宫位，紫微用地支如 `'午'`，奇门用数字如 `8`。另传 `details` 容器可把详情放在旁边。其他五门直接展示全盘，`panel.focus()` 返回 `null`。
- `web.focus(data, key)` 不需要浏览器。紫微返回本宫、对宫、三合两宫与相关四化，奇门返回选中的一宫和局、旬首、值符、值使等依据。结果为 `pbengine.focus.v1`，可直接交给局部问答，不可用于重建全盘。省略了准确时刻和性别，干支和大限等仍可能透露个人信息。

## 追问换了宫，沿用原盘

例如北京时间 1984 年 10 月 24 日 18 点的女命。第一次问命宫，只传命宫相关的四宫。这四宫没有田宅宫，无法据此判断田宅宫有没有主星。追问时从同一份原盘查出田宅所在的地支，再取它的四宫。

```python
from pbengine import ziwei, output

chart = ziwei.cast("1984-10-24T18:00:00+08:00", gender="female")
first = output.focus(chart, chart["lifePalace"])
home = next(p["branch"] for p in chart["palaces"] if p["name"] == "田宅")
follow_up = output.focus(chart, home)
print(follow_up["target"]["majorStars"])  # ['武曲', '破军']
```

```js
const { ziwei, output } = require('@pblossom/engine')
const web = require('@pblossom/engine/web')
const data = output.forAI(ziwei.cast('1984-10-24T18:00:00+08:00', { gender: 'female' }))
const first = web.focus(data, data.lifePalace)
const home = data.palaces.find(p => p.name === '田宅').branch
const followUp = web.focus(data, home)
console.log(followUp.target.majorStars) // ['武曲', '破军']
```

两端均返回 `pbengine.focus.v1`。紫微按地支选，奇门按宫数选。模型先读 `scope`，只引用给出的字段。未包含的宫位不能当成空宫，`majorStars: []` 才表示该宫无主星。涉及全盘分布时一次给完整数据。两次取数都在本地完成，调用方自行决定是否把结果交给模型。

## 复算时的差异

- 时间按 UTC+8 计算。从 1900-01-01 00:00 起，到 2100-12-31 23:00 之前。大六壬经度校时限 1900-01-02 至 2100-12-29。所有 `cast` 与 `calendar.at` 均接受含时区偏移的 ISO 8601 字符串、Unix 毫秒数、JavaScript `Date` 或带时区的 Python `datetime`。
- 民用农历在零点换日，日柱、紫微、小六壬在 23 点换日。紫微遇闰月自十六起按次月安星。梅花、小六壬报数各取三个 1 至 9007199254740991 的整数。
- 大六壬用 `longitude` 校正真太阳时。手选月将、占时和昼夜贵人时，JavaScript 使用 `monthGeneral`、`hourBranch`、`nobleMode`，Python 对应用 `month_general`、`hour_branch`、`noble_mode`。
- 输入保留到秒，节令表只到分。交节附近，取整方式可能影响结果。例如 PB 表中 2026 年夏至为 16:24，[香港天文台六月月历](https://www.hko.gov.hk/tc/gts/astron2026/files/2026cal06.pdf)列 16:25。
- 此开发版中紫微、奇门、八字和六爻的排法版本均为 `1.0.0`，大六壬为 `0.1.1`，梅花和小六壬为 `0.1.0`。
- 大六壬默认 `sheHai: 'pb'`，Python 用 `she_hai="pb"`。涉害时不计起点，只数上神受克。选 `tanyuan` 则计起点，按上下贼克方向分别计数。北京时间 2024 年 1 月 13 日 12:00，分别得寅酉辰和子未寅。新版先按上神去重再判课体，旧盘缺少取法字段时按 PB 读取。对照[《大六壬探原》原表](https://upload.wikimedia.org/wikipedia/commons/7/73/NLC416-12jh005312-44906_大六壬探原.pdf#page=60)时，探原取法有两处中传或末传与所见版本不同。保留按盘顺推的结果，未强行改表。
- 北京时间 2026 年 2 月 10 日中午，紫微按农历正月初一换年，仍是乙巳。八字按立春换年，已是丙午。先核对两份数据的 `rules.year`，再比较 `yearPillar` 和 `pillars.year`。
- 奇门若旬首在中五，值使从五起数，落五才寄二。比较不同工具时先对照[值使的起算位置](qimen.md)。
- `warning` 是可选字段。八字在换月当分钟、奇门在换气当分钟会提示历表精度。按 23 点换日，2057 年 9 月 27 日 23:00 到 10 月 27 日 23:00 前的紫微和小六壬会提示农历分歧。PB 取 9 月 29 日为九月初一，[香港天文台年表](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2057.pdf)取 9 月 28 日。天文台把这次新月列入[可能有一天差异的日期](https://www.hko.gov.hk/tc/gts/time/conversion.htm)。

## 先读哪几个字段

所有 AI 数据都有 `schema`、`method`、`version`、`time` 和 `rules`。当前结构标识是 `pbengine.chart.v1`。`version` 指该门排法的版本。`time` 是带 `+08:00` 的北京时间，保留到秒。`rules.zone` 与 `rules.day` 给出时区和日界，其他取法依方法而异。字段名为英文，星名、干支和宫位等值保留中文原词。

| `method` | 先读 | 经常看错的地方 |
| --- | --- | --- |
| [`ziwei`](ziwei.md) | `lifePalace`、`bodyPalace`、`bureau`、`transformations`、`palaces` | 数组从子到亥，按 `branch` 对应四化。`brightness` 里的「不」指不得地，和「化忌」分开看。无主星时该宫仍可以有辅星 |
| [`qimen`](qimen.md) | `dun`、`ju`、`yuan`、`zhiFu`、`zhiShi`、`palaces` | 宫数从一到九。`palace` 是实际落宫，`rawPalace` 是寄宫前的位置。天禽另在 `starGuest`，天芮本位在二、天禽本位在五 |
| [`bazi`](bazi.md) | `pillars`、`details`、`dayMaster`、`luck` | `luck: null` 表示只排四柱。大运只列每步干支、干神和起止时间，藏干等完整信息在原盘 |
| [`liuyao`](liuyao.md) | `inputLines`、`movingLines`、`original`、`changed` | 数组从初爻到上爻，图上自下而上。变卦六亲依本卦宫五行，世应按各自宫序 |
| `meihua` | `numbers`、`movingLine`、`bodyPosition`、`cards` | 三张卡依次是本、变、互。互卦的 `tiName`、`yongName` 表示体互、用互。`fromBian` 标明乾坤纯卦取变卦为互的情况 |
| `liuren` | `ganzhi`、`monthGeneral`、`hourBranch`、`fourLessons`、`threeTransmissions`、`twelveGenerals` | `jieqiPrev` 和 `jieqiNext` 是前后两个中气。`lunar` 是零点换日的民用农历，日柱从 23 点算次日。各项 `Overridden` 为真时以手选结果为准。`rules.clock` 标明有无真太阳时校正 |
| `xiaoliuren` | `by`、`nums`、`steps`、`palace` | `time` 表示依农历月、日、时，`num` 表示三数起课。`steps` 保留每步所用的标签和宫名 |

## 例如，值符星落在哪一宫

```js
const { qimen, output } = require('@pblossom/engine')
const chart = qimen.cast('2026-01-01T12:00:00+08:00')
const data = output.forAI(chart)
const p = data.palaces.find(p => p.number === data.zhiFu.palace)
console.log(data.zhiFu.name, p.name, p.number, p.star, p.starGuest)
// 天禽 艮 8 天芮 天禽
const json = JSON.stringify(data)
```

```python
import json
from pbengine import qimen, output

chart = qimen.cast("2026-01-01T12:00:00+08:00")
data = output.for_ai(chart)
p = next(p for p in data["palaces"] if p["number"] == data["zhiFu"]["palace"])
print(data["zhiFu"]["name"], p["name"], p["number"], p["star"], p["starGuest"])
# 天禽 艮 8 天芮 天禽
payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
```

只问艮八宫时，用 `output.focus(chart, 8)` 或 `web.focus(data, 8)`。如果追问值使如何落宫，依次看 `xunPalace`、`doorDirection`、`doorSteps`、`zhiShi.rawPalace` 和 `zhiShi.palace`。可配合这样的提问。

> 请按给定盘面说明值符星落在哪里，列出你依据的字段。区分主星和寄星，缺少的信息请直接指出。不要重新排盘。

## 传给别人之前

引擎和离线示例都不会发送数据。AI 导出只选取排盘字段，省略备注、问题原文、精确经度、校正后钟面、样式和人读报告。数据仍可能含出生时刻、性别和报数，分享前请先核对。旧大六壬和小六壬的文字报告可能含原始问题，大六壬文字也可能含经度。保存的网页中有完整的 AI 数据，即使当时只点开了一宫。
