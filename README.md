<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/engine-dark.png">
    <img src="docs/engine.png" width="100%" alt="PBEngine">
  </picture>
</p>

<p align="center">
  <strong>中国传统历法与术数计算库</strong>
</p>
<p align="center">
  <a href="README.en.md">English</a> · <a href="#直接试排">试排</a> · <a href="#在代码里用">接入</a> · <a href="docs/calls.md">七种排法</a>
</p>

PBEngine 支持七种排法。一次计算就能生成交互网页、中文报告和供程序或 AI 读取的 JSON。所有计算都在本地完成，无需联网或安装第三方运行库。

## 直接试排

使用 Node.js 18 或更高版本，从源码构建 **0.3 开发版**。旧版安装包只含梅花、大六壬和小六壬。

```sh
git clone https://github.com/PBlossom-Labs/pbengine.git
cd pbengine
npm run viewer
```

双击打开 `dist/PBEngine.html`。在默认的紫微盘上选中**命宫**，就能看到它的三方四正。下图把这四宫排在一起，点图可看十二宫全盘。

<p align="center">
  <a href="docs/ziwei.png">
    <picture>
      <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/focus-small-dark.png">
      <source media="(max-width: 600px)" srcset="docs/focus-small.png">
      <source media="(prefers-color-scheme: dark)" srcset="docs/focus-dark.png">
      <img src="docs/focus.png" width="688" alt="命宫紫微，迁移宫贪狼，官禄宫廉贞与天府，财帛宫武曲与天相。点开查看十二宫全盘。">
    </picture>
  </a>
</p>

「保存网页」会保留选宫功能。你可以只复制这四宫的数据，也可以导出[完整十二宫](docs/ziwei.json)。

## 在代码里用

以北京时间 2000 年 8 月 16 日 04:00 的女命为例。两段代码都能查到命宫主星「紫微」和对宫「迁移」。

### JavaScript 与 TypeScript

在仓库根目录保存为 `demo.mjs`，运行 `node demo.mjs`。[本地安装包](docs/calls.md#安装与类型)自带类型声明。

```js
import { ziwei, output } from '@pblossom/engine'
import web from '@pblossom/engine/web'

const birth = '2000-08-16T04:00:00+08:00'
const chart = ziwei.cast(birth, { gender: 'female' })
const data = output.forAI(chart)
const part = web.focus(data, data.lifePalace)

console.log(part.target.majorStars)
console.log(part.opposite.name)
```

### Python

在 Python 3.11+ 的[虚拟环境](python/README.md#安装)中，从仓库根目录运行 `uv pip install ./python`。无需 Node.js。

```python
from pbengine import ziwei, output

birth = "2000-08-16T04:00:00+08:00"
chart = ziwei.cast(birth, gender="female")
part = output.focus(chart, chart["lifePalace"])

print(part["target"]["majorStars"])
print(part["opposite"]["name"])
```

想接着看田宅宫？把 `focus` 的第二个参数换成田宅宫的地支即可。[切换宫位](docs/output.md#追问换了宫沿用原盘) · [保存网页](python/README.md)

## 历法与七种排法

`calendar.at` 可以单独查农历、干支和节气。排盘时，各模块会按自己的规则取用历法数据。

| 方法 | 可以查什么 |
| :--- | :--- |
| [紫微斗数](docs/ziwei.md) | 十二宫、星曜、生年四化与大小限 |
| [奇门遁甲](docs/qimen.md) | 时家转盘拆补法的九宫、值符与值使 |
| [八字](docs/bazi.md) | 四柱、十神、藏干、起运与大运 |
| [六爻纳甲](docs/liuyao.md) | 本卦与变卦、世应、六亲、动爻与伏神 |
| [梅花](docs/calls.md#meihua) | 三数起卦的本卦、互卦、变卦与体用 |
| [大六壬](docs/calls.md#da-liu-ren) | 天地盘、四课、三传与天将 |
| [小六壬](docs/calls.md#xiao-liu-ren) | 按农历月日时或报数推得的三步与落宫 |

[所有方法的调用示例](docs/calls.md) · [在网页里嵌入盘面](docs/output.md#嵌入自己的网页) · [AI 字段说明](docs/output.md#先读哪几个字段)

## 复算

收到别人分享的排盘记录时，用 `replay(record)` 把原始条件还原成盘。已有 PBCode 记录码可直接传入 `replay(unpack(code))`，也能从自己的数据库读取条件。[两种接入方式](docs/replay.md)

同样是北京时间 2026 年 2 月 10 日中午，紫微盘上的年柱是**乙巳**，八字盘上却是**丙午**。这一天已过立春，还没到农历正月初一。八字已经换年，紫微仍在上一年。

要复核一张盘，请保留原始输入、软件和排法版本，并核对导出数据中的 `rules`。PBEngine 提供排盘依据，解读由使用者完成。分享前请检查出生时间、性别和备注。

[时间范围与取法](docs/output.md#复算时的差异) · [固定例盘](fixtures/) · [开发与验收](STANDARD.md) · [MIT 许可证](LICENSE)
