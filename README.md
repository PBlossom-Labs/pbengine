# PBEngine

用 JavaScript、TypeScript 或 Python 在本地查历法、排七种中国传统盘。一次计算可以得到**交互网页、中文排盘报告和给 AI 的 JSON 数据**。运行时不需要联网、安装第三方库或提供密钥。

[直接试排](#直接试排) · [在代码里用](#在代码里用) · [给 AI 的字段](docs/output.md) · [Python](python/) · [MIT 许可证](LICENSE)

## 直接试排

本页对应仓库的 **0.3 开发版**。旧版安装包只包含梅花、大六壬和小六壬。使用这里的七种排法，请从本版源码开始。

在仓库根目录用 Node.js 18 或更高版本运行一次。

```sh
npm run viewer
```

打开生成的 `dist/PBEngine.html`。文件可以单独复制到另一台电脑，双击后在浏览器里离线使用。选择方法和时间，点选紫微或奇门的宫位看详情。窄屏先看简盘，点「放大」查看细项。点「保存网页」后，重开文件仍可选宫。切到「文字」或「AI 数据」可以复制或下载。

| 方法 | 需要提供 | 可以查看 |
| --- | --- | --- |
| [紫微斗数](docs/ziwei.md) | 出生时刻、性别 | 本命十二宫、命身宫、五行局、66 颗星、生年四化、庙旺和大小限 |
| [奇门遁甲](docs/qimen.md) | 排盘时刻 | 时家转盘拆补法的阴阳遁、元局、值符值使、九宫星门神、空亡和驿马 |
| [八字](docs/bazi.md) | 出生时刻，性别可选 | 四柱、十神、藏干、纳音、十二长生、旬空。给出性别时另排起运和十步大运 |
| [六爻纳甲](docs/liuyao.md) | 初爻至上爻的六个爻值、时刻 | 本变卦、八宫、世应、纳甲、六亲、六神、动爻与伏神 |
| 梅花 | 三个正整数、时刻 | 本卦、变卦、互卦、动爻、体用与五行关系 |
| 大六壬 | 排盘时刻 | 天地盘、四课、三传和天将。代码入口还支持经度校时和手选月将、占时、昼夜贵人 |
| 小六壬 | 排盘时刻，可另给三数 | 依农历月日时或报数起课的三步与落宫 |

### 紫微本命盘

试排页默认是 2000 年 8 月 16 日寅时，女。点命宫，可同时看到对宫迁移、三合官禄和财帛。展开「紫微星为什么在午宫？」看推算步骤。可以单独复制这四宫，也可以读[完整十二宫数据](docs/ziwei.json)。

### 时家奇门盘

切到奇门。2026 年 1 月 1 日午时为阳遁四局。值符天禽随天芮落在艮八宫。点选艮宫或查看[同盘的 AI 数据](docs/qimen.json)，可以分清哪颗星原在中五宫。

## 在代码里用

下面的示例用同一个北京时间。命宫在午，命宫主星为紫微。`chart` 是完整结果，`output` 从这张盘直接生成各类输出。

### JavaScript

在本仓库可直接使用包名。其他项目可以用 `npm install /path/to/pbengine` 安装本地目录。支持 CommonJS 和 ESM。

```js
const { ziwei, output } = require('@pblossom/engine')
const chart = ziwei.cast('2000-08-16T04:00:00+08:00', { gender: 'female' })
console.log(chart.lifePalace, chart.palaces.find(p => p.name === '命宫').majorStars)
console.log(output.text(chart))
const page = require('@pblossom/engine/page').html(chart)
require('node:fs').writeFileSync('ziwei.html', page)
const data = output.forAI(chart)
```

### TypeScript

从 0.3.0-dev.4 开始，类型声明随 JavaScript 包提供，无需另装类型包。用上面的本地安装方式，Node 项目选 `NodeNext`，前端打包项目可用 `bundler` 解析模块。建议开启 `strict`。

```ts
import { ziwei, output } from '@pblossom/engine'
import web from '@pblossom/engine/web'

const chart = ziwei.cast('2000-08-16T04:00:00+08:00', { gender: 'female' })
const data = output.forAI(chart)
const home = web.focus(data, data.lifePalace)
console.log(home.target.majorStars, home.opposite.name)
```

输入 `web.focus(data,` 时，紫微提示地支，奇门提示 1 至 9 的宫数。处理多种盘时，用 `Chart` 表示原盘、`ChartData` 表示 AI 数据，先看 `data.method` 再取该门的字段。CommonJS 项目可用 `import engine = require('@pblossom/engine')`。

大六壬用 `{ sheHai: 'tanyuan' }`。直接传入 Python 的 `she_hai` 会在类型检查时报错。类型提示不能核验运行时收到的任意 JSON，也不能替你判断日期和报数是否合法。纯 JavaScript 的旧行为保持不变。

### Python

使用 Python 3.11 或更高版本。在虚拟环境中从仓库根目录运行 `uv pip install ./python`。

```python
from pathlib import Path
from pbengine import ziwei, output

chart = ziwei.cast("2000-08-16T04:00:00+08:00", gender="female")
print(chart["lifePalace"], next(p["majorStars"] for p in chart["palaces"] if p["name"] == "命宫"))
print(output.text(chart))
Path("ziwei.html").write_text(output.html(chart), encoding="utf-8")
data = output.for_ai(chart)
```

两种语言保存的网页都能离线选宫，无需安装前端框架。已有网页可直接[嵌入盘面](docs/output.md#嵌入自己的网页)，使用同一份 JSON。

### 其他入口

两种语言共用模块和方法名。参数不同的地方列在表里。`at` 是带时区的时刻，例如 `2026-10-25T14:30:00+08:00`。

| 方法 | JavaScript | Python |
| --- | --- | --- |
| 历法 | `calendar.at(at)` | `calendar.at(at)` |
| 奇门 | `qimen.cast(at)` | `qimen.cast(at)` |
| 八字 | `bazi.cast(at, { gender: 'male' })` | `bazi.cast(at, gender="male")` |
| 六爻 | `liuyao.cast([9, 7, 9, 6, 7, 6], at)` | `liuyao.cast([9, 7, 9, 6, 7, 6], at)` |
| 梅花 | `meihua.cast([1, 2, 3], at)` | `meihua.cast([1, 2, 3], at)` |
| 大六壬 | `liuren.cast(at, { longitude: 120.86 })` | `liuren.cast(at, longitude=120.86)` |
| 小六壬 | `xiaoliuren.cast(at, { numbers: [1, 2, 3] })` | `xiaoliuren.cast(at, numbers=[1, 2, 3])` |

## 复算前看这里

- **时区和范围。** 所有 `cast` 和 `calendar.at` 接受带时区的 ISO 8601 字符串、Unix 毫秒或对应语言的日期对象。Python `datetime` 须带时区。换算到 UTC+8 后，支持 1900-01-01 00:00 至 2100-12-31 23:00 之前。大六壬使用经度时限 1900-01-02 至 2100-12-29。时间精度到秒，节令按内置表取到分。
- **换日和换年。** 民用农历日期在零点变更。日柱、紫微和小六壬的起盘日按 23 点换日。紫微以农历年定生年，四柱以立春定年。接近交节时，取整方式可能影响结果。例如 PB 表中 2026 年夏至为 16:24，[香港天文台六月月历](https://www.hko.gov.hk/tc/gts/astron2026/files/2026cal06.pdf)列 16:25。
- **取数。** 梅花与小六壬报数须为三个正整数，每个不超过 `9007199254740991`。六爻依次给出六个 6、7、8、9，最先所得的一爻在图的最下方。
- **边界。** 大六壬的涉害取法默认沿用 PB，也可[按《大六壬探原》复算](docs/output.md#复算时的差异)。盘面只描述给定条件下的结果，不给出评分、应期或吉凶断语。AI 导出不包含问题原文和经度，仍可能带有出生时间与性别。
- **版本。** `pbengine.chart.v1` 是 AI 数据格式。四个新增模块的排法版本从 `1.0.0` 起，大六壬数据为 `0.1.1`，梅花和小六壬仍为 `0.1.0`。JavaScript 包名为 `@pblossom/engine`。Python 保留 `from pblossom import meihua`，与旧 `pblossom-core` 使用不同虚拟环境以免模块重名。

## 验证

维护者请先看[开发与验收规范](STANDARD.md)。在源码仓库根目录用 Node.js、npm、Python 与 uv 运行。跨语言检查比较七门的文字盘、网页中的数据和 AI 数据，以及除梅花外六门的完整字段。梅花原接口保留各自的展示字段。分门测试与[固定例盘](fixtures/)另外核对规则。

```sh
npm ci --ignore-scripts
npm run check
npm run check -- --packages
```

第二条包含第一条，并在临时目录离线构建和安装两个包后复测，需要已有的 Python 构建缓存。修改网页与导出时还需另备 `playwright-core` 和浏览器，仅开发时使用。先生成离线页，再运行 `node examples/check-viewer.cjs chromium` 和 `node examples/check-viewer.cjs webkit`。可用 `PB_BROWSER_PATH` 指定已有的浏览器可执行文件。
