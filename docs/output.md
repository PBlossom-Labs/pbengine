# 一张盘的三种读法

先用 `cast` 得到一张盘，再把这份结果交给 `output`。切换视图、复制和下载都沿用原来的时间与取数。模型可以直接读字段，不需要辨认截图或重新起盘。

| 用途 | JavaScript | Python | 结果 |
| --- | --- | --- | --- |
| 给人读 | `output.text(chart)` | `output.text(chart)` | 中文纯文本 |
| 绘制或保存 | `output.svg(chart)` | `output.svg(chart)` | UTF-8 静态 SVG 字符串，宽 1200，比例随方法变化 |
| 给 AI 或程序 | `output.forAI(chart)` | `output.for_ai(chart)` | 可直接转成 JSON 的独立对象 |

三种接口的输入都是原始排盘结果。精简过的 AI 数据不用于重新渲染或充当备份。要复算，请另外保存原始输入、软件版本和完整盘面。

可以直接对照[紫微本命盘](ziwei.svg)与[十二宫数据](ziwei.json)，或[奇门九宫盘](qimen.svg)与[九宫数据](qimen.json)。每一对都来自同一次排盘。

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

只问这一宫时，调用方可以只给模型 `method`、`rules`、`zhiFu` 和这一宫。要看全局时再带上其他宫。可配合这样的提问。

> 请按给定盘面说明值符星落在哪里，列出你依据的字段。区分主星和寄星，缺少的信息请直接指出。不要重新排盘。

## 传给别人之前

引擎和离线示例都不会发送数据。AI 导出只选取排盘字段，省略备注、问题原文、精确经度、校正后钟面、样式和人读报告。数据仍可能含出生时刻、性别和报数，分享前请先核对。旧大六壬和小六壬的文字报告可能含原始问题，大六壬文字也可能含经度。图片会标示排盘时刻。
