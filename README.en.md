<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/engine-dark.png">
    <img src="docs/engine.png" width="100%" alt="PBEngine">
  </picture>
</p>

<p align="center">
  <strong>Chinese calendar and charting library</strong>
</p>
<p align="center">
  <a href="README.md">中文</a> · <a href="#try-the-viewer">Viewer</a> · <a href="#use-the-library">Code</a> · <a href="docs/calls.md">Examples</a>
</p>

PBEngine calculates seven kinds of traditional Chinese charts offline, with no third-party runtime dependencies. Explore a chart in a browser, generate a Chinese report or pass a selection to an AI assistant as JSON. All three views use the same calculation.

## Try the viewer

Use Node.js 18 or later to build the viewer from the **0.3 development version**. Older packages include only Meihua, Da Liu Ren and Xiao Liu Ren.

```sh
git clone https://github.com/PBlossom-Labs/pbengine.git
cd pbengine
npm run viewer
```

Open `dist/PBEngine.html` in a browser. The controls and chart labels are in Chinese. Select **命宫** (Life Palace) on the default Zi Wei Dou Shu chart. The four cells below show that palace, its opposite and two related palaces. Click the image to see where they sit on the chart.

<p align="center">
  <a href="docs/ziwei.png">
    <picture>
      <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/focus-small-dark.png">
      <source media="(max-width: 600px)" srcset="docs/focus-small.png">
      <source media="(prefers-color-scheme: dark)" srcset="docs/focus-dark.png">
      <img src="docs/focus.png" width="688" alt="Life, Travel, Career and Wealth palaces. The Life Palace contains Zi Wei. Travel sits opposite it. Open the full twelve-palace chart.">
    </picture>
  </a>
</p>

Choose 保存网页 to keep an interactive offline copy. Use AI 数据 for the [full JSON export](docs/ziwei.json), or copy just the four palaces for a question about the Life Palace.

## Use the library

Both examples reproduce the viewer’s default chart for August 16, 2000 at 04:00 UTC+8, with gender set to female. Look for `['紫微']` (Zi Wei) in the list of main stars and `迁移` (Travel) as the opposite palace.

### JavaScript and TypeScript

Save the example as `demo.mjs` in the repository root and run `node demo.mjs`. In an existing app, [install the local checkout](docs/calls.md#安装与类型). TypeScript declarations are included.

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

With Python 3.11 or later, activate a virtual environment and run `uv pip install ./python` from the repository root. Python can also [generate interactive HTML](python/README.md) without Node.js.

```python
from pbengine import ziwei, output

birth = "2000-08-16T04:00:00+08:00"
chart = ziwei.cast(birth, gender="female")
part = output.focus(chart, chart["lifePalace"])

print(part["target"]["majorStars"])
print(part["opposite"]["name"])
```

To explore another palace, find its branch in the original chart and pass that branch as the second argument to `focus`. [See a follow-up query](docs/output.md#追问换了宫沿用原盘).

## Calendar and charting methods

Call `calendar.at` for the lunar date, stems and branches, and neighboring solar terms. Each charting method applies its own calendar rules.

| Method | Selected results |
| :--- | :--- |
| [Zi Wei Dou Shu](docs/ziwei.md) | Twelve palaces, stars, birth-year transformations and luck periods |
| [Qimen Dunjia](docs/qimen.md) | Nine palaces, chief star and duty door under the hourly Chai Bu method |
| [BaZi](docs/bazi.md) | Four Pillars, Ten Gods, hidden stems and luck cycles |
| [Liu Yao](docs/liuyao.md) | Original and changed hexagrams, moving and hidden lines |
| [Meihua](docs/calls.md#meihua) | Three numbers yield the original, nuclear and changed hexagrams |
| [Da Liu Ren](docs/calls.md#da-liu-ren) | Heaven and Earth plates, four lessons, three transmissions and heavenly generals |
| [Xiao Liu Ren](docs/calls.md#xiao-liu-ren) | Three steps and a final palace from a lunar date and hour or three numbers |

[All seven examples](docs/calls.md) · [Embed a chart](docs/output.md#嵌入自己的网页) · [JSON fields](docs/output.md#先读哪几个字段)

## Reproducing results

Pass inputs from your database to `replay(record)`, or use `replay(unpack(code))` with PBCode. [Replay a record in JavaScript or Python](docs/replay.md).

At noon on February 10, 2026 in Beijing, Zi Wei Dou Shu gives the year **乙巳** while BaZi gives **丙午**. The Start of Spring has passed, so BaZi has advanced to the new year. Zi Wei Dou Shu waits until Lunar New Year.

Keep the original inputs, package version and calculation version. Compare `rules` in the exports before comparing chart values. PBEngine calculates placements and leaves interpretation to the reader. Check birth details and notes before sharing a chart.

The technical guides are in Chinese. The examples use English field names and preserve Chinese chart terms.

[Time limits and rules](docs/calls.md#timing-and-exports) · [Reference charts](fixtures/) · [Development guide](STANDARD.md) · [MIT license](LICENSE)
