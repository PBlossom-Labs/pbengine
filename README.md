# PBEngine

[English](README.en.md) · [直接试排](#直接试排) · [代码示例](#在代码里用) · [排法](#历法与七种排法)

PBEngine 是一个离线的中国传统历法与术数计算库。支持紫微斗数、奇门遁甲等七种排法，运行时无需第三方依赖或 API 密钥。

一次排盘，得到**交互网页、中文报告和结构化数据**。比如在紫微盘上点选命宫，就能把相关四宫的数据单独交给 AI，无需上传整张截图。

> 本页对应 **0.3 开发版源码**。旧版安装包只含梅花、大六壬和小六壬。以下示例请使用本版源码。

## 直接试排

在仓库根目录用 Node.js 18 或更高版本运行以下命令。它会生成或覆盖 `dist/PBEngine.html`。

```sh
npm run viewer
```

双击打开这个文件，先看默认的紫微盘。出生时间是北京时间 2000 年 8 月 16 日 04:00，女。点选上排的**命宫**，可以看到主星紫微，以及与命宫相关的迁移、官禄和财帛三宫。

<p align="center">
  <a href="docs/ziwei.png"><img src="docs/ziwei.png" width="560" alt="紫微斗数本命盘。命宫在午，主星为紫微。下排迁移宫标为对宫，官禄和财帛标为三合。"></a>
</p>

手机上点「放大」看细项。选「保存网页」可以把这张盘带走，离线打开仍可选宫。「文字」和「AI 数据」分别提供中文报告和可复制的 JSON。

换到奇门遁甲，用北京时间 2026 年 1 月 1 日 12:00 试排。点艮八宫，可以看到值符天禽随天芮落在这里。[查看奇门九宫数据](docs/qimen.json)

## 在代码里用

[JavaScript](#javascript) · [TypeScript](#typescript) · [Python](#python)

用上图的出生时间试一次。三段示例都会打印 **`午 紫微 迁移`**，依次是命宫地支、主星和对宫名称。

### JavaScript

在仓库根目录将示例保存为 `demo.cjs`，运行 `node demo.cjs`。在其他项目中，先用 `npm install /path/to/pbengine` 安装本地源码，把路径换成实际目录。支持 CommonJS 和 ESM。

```js
const { ziwei, output } = require('@pblossom/engine')
const web = require('@pblossom/engine/web')

const birth = '2000-08-16T04:00:00+08:00'
const chart = ziwei.cast(birth, {
  gender: 'female'
})
const data = output.forAI(chart)
const part = web.focus(data, data.lifePalace)

console.log(
  data.lifePalace,
  part.target.majorStars.join(' '),
  part.opposite.name
)
```

### TypeScript

和 JavaScript 共用一个包。从 `0.3.0-dev.4` 起自带类型声明。在 TypeScript 项目中使用 `.mts` 文件，Node 项目选 `NodeNext`，前端打包项目可用 `bundler` 解析模块。建议开启 `strict`。

```ts
import { ziwei, output } from '@pblossom/engine'
import web from '@pblossom/engine/web'

const birth = '2000-08-16T04:00:00+08:00'
const chart = ziwei.cast(birth, {
  gender: 'female'
})
const data = output.forAI(chart)
const part = web.focus(data, data.lifePalace)

console.log(
  data.lifePalace,
  part.target.majorStars.join(' '),
  part.opposite.name
)
```

`web.focus` 的第二个参数随盘变化，紫微用地支，奇门用 1 至 9 的宫数。处理多种盘时，用 `Chart` 表示原盘、`ChartData` 表示导出数据，先看 `data.method` 再读对应字段。类型检查无法验证外部 JSON 或日期是否合法。

### Python

使用 Python 3.11 或更高版本。在已激活的虚拟环境里，从仓库根目录运行 `uv pip install ./python`。只用 Python 时无需安装 Node.js。

```python
from pbengine import ziwei, output

birth = "2000-08-16T04:00:00+08:00"
chart = ziwei.cast(birth, gender="female")
data = output.for_ai(chart)
part = output.focus(chart, data["lifePalace"])

print(
    data["lifePalace"],
    *part["target"]["majorStars"],
    part["opposite"]["name"],
)
```

### 从同一张盘取数据

- **读报告**　两端都用 `output.text(chart)`。
- **生成离线网页**　JavaScript 用 `require('@pblossom/engine/page').html(chart)`，Python 用 `output.html(chart)`。将返回的字符串保存为 UTF-8 编码的 HTML 文件，或[嵌入自己的网页](docs/output.md#嵌入自己的网页)。
- **给程序或 AI**　`data` 是[完整十二宫数据](docs/ziwei.json)，`part` 只含所选宫位的相关信息。追问田宅宫时，从原盘重新取对应的四宫。[查看追问示例](docs/output.md#追问换了宫沿用原盘)

导出在本地完成。完整 JSON 格式为 `pbengine.chart.v1`，不含问题原文和经度，仍可能包含出生时间和性别。局部数据 `pbengine.focus.v1` 省去了准确时刻和性别，干支等字段仍可能透露个人信息。分享文字或网页前也请检查备注和参数。

## 历法与七种排法

`calendar.at(at)` 可单独查历法。下表列出各模块在时刻之外还需要什么。带链接的方法另有取法说明。

| 方法 | 输入与结果 |
| --- | --- |
| [紫微斗数](docs/ziwei.md) | 出生时刻和性别。排命身宫、五行局、十二宫、66 颗星、生年四化、庙旺和大小限。 |
| [奇门遁甲](docs/qimen.md) | 时家转盘拆补法。查阴阳遁、元局、值符值使、九宫星门神、空亡和驿马。 |
| [八字](docs/bazi.md) | 排四柱、十神、藏干、纳音、十二长生和旬空。给出性别时另排起运和十步大运。 |
| [六爻纳甲](docs/liuyao.md) | 自下而上给六个爻值，每个取 6、7、8 或 9。查本变卦、八宫、世应、纳甲、六亲、六神、动爻与伏神。 |
| 梅花 | 给三个正整数。查本卦、变卦、互卦、动爻、体用与五行关系。 |
| 大六壬 | 查天地盘、四课、三传和天将。代码支持经度校时，或手选月将、占时与昼夜贵人。 |
| 小六壬 | 依农历月日时或三个正整数起课，查看三步与落宫。 |

[各模块调用示例](docs/calls.md) · [字段说明](docs/output.md#先读哪几个字段) · [Python 包说明](python/README.md)

## 复算前看这里

- **时间范围**　`cast` 和 `calendar.at` 接受带时区的 ISO 8601 字符串、Unix 毫秒、JavaScript `Date` 或带时区的 Python `datetime`。换算到 UTC+8 后，从 1900-01-01 00:00 起，到 2100-12-31 23:00 之前。大六壬经度校时限 1900-01-02 至 2100-12-29。
- **换日与换年**　民用农历在零点换日，日柱、紫微和小六壬在 23 点换日。紫微按农历年，四柱以立春换年。输入精确到秒，节令表精确到分。交节附近请核对[时间和取法差异](docs/output.md#复算时的差异)。
- **取数与规则**　梅花和小六壬报数每个数不超过 `9007199254740991`。大六壬涉害默认用 PB 取法，另可按《大六壬探原》复算。排盘结果只描述给定条件下的计算，不提供评分、应期或吉凶断语。
- **版本**　软件版本、排法版本和数据格式各自独立。复算请保留原始输入、版本与完整结果。Python 兼容 `from pblossom import meihua`，请与旧 `pblossom-core` 分开安装到不同虚拟环境。

## 验证

在源码根目录准备好 Node.js、npm、Python 和 uv 后运行。打包检查使用本机缓存的 Python 构建依赖。

```sh
npm ci --ignore-scripts
npm run check -- --packages
```

检查涵盖源码与实际安装包，对照七门的文字、网页内嵌数据和 AI 数据。除梅花保留两端历史展示差异外，还比较另外六门的原盘字段。跨语言一致性不能代替独立的排法校核。

[固定例盘](fixtures/) · [开发与验收规范](STANDARD.md) · [MIT 许可证](LICENSE)
