# PBEngine

[简体中文](README.md) · [Try the viewer](#try-the-viewer) · [Code](#use-the-library) · [Methods](#calendar-and-charting-methods)

PBEngine calculates Chinese calendar dates and seven kinds of traditional charts offline. It needs no API key or third-party runtime dependencies.

One calculation gives you **an interactive chart, a Chinese report and structured data**. Select the Life Palace in a Zi Wei Dou Shu chart to share just the four relevant palaces with an AI assistant as JSON. No screenshot required.

> These examples use the **0.3 development source tree**. Older packages cover only Meihua, Da Liu Ren and Xiao Liu Ren.

## Try the viewer

From the repository root, run the following command with Node.js 18 or later. It creates or replaces `dist/PBEngine.html`.

```sh
npm run viewer
```

Open the file in a browser. The viewer uses Chinese labels. Its default Zi Wei Dou Shu chart uses August 16, 2000 at 04:00 UTC+8, with gender set to female.

Select **命宫** (Life Palace) in the top row. The main star is 紫微 (Zi Wei). Look for the opposite palace 迁移 (Travel) and the two related palaces 官禄 (Career) and 财帛 (Wealth).

<p align="center">
  <a href="docs/ziwei.png"><img src="docs/ziwei.png" width="560" alt="A Zi Wei Dou Shu chart with the Life Palace selected in the top row. Markers identify Travel, Career and Wealth as the three related palaces."></a>
</p>

On a small screen, choose 放大 to zoom in. 保存网页 saves an interactive copy that works offline. Use 文字 for the text report or AI 数据 for JSON.

For a second example, select 奇门遁甲 (Qimen Dunjia) and use January 1, 2026 at 12:00 UTC+8. Select 艮 (palace 8) to see how 天禽 is placed alongside 天芮. [Inspect the nine palaces as JSON](docs/qimen.json).

## Use the library

[JavaScript](#javascript) · [TypeScript](#typescript) · [Python](#python)

The three examples below reproduce the chart above. Each prints **`午 紫微 迁移`**. These are the Earthly Branch of the Life Palace, its main star and the name of the opposite palace. JSON keys are in English. Chart terms retain their Chinese names.

### JavaScript

Save this as `demo.cjs` at the repository root and run `node demo.cjs`. To work in another project, run `npm install /path/to/pbengine` there, replacing the path with your local checkout. Both CommonJS and ES modules are supported.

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

The JavaScript package includes type declarations starting with `0.3.0-dev.4`. Use an `.mts` file in a TypeScript project with `NodeNext` for Node.js, or `bundler` resolution for a bundled app. Enable `strict` for more precise checks.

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

The second argument to `web.focus` depends on the chart. Pass a branch such as `'午'` for Zi Wei Dou Shu or a palace number from 1 to 9 for Qimen. Use `Chart` for raw results and `ChartData` for exports. Check `data.method` to narrow a union. Validate dates and external JSON at runtime.

### Python

Use Python 3.11 or later. Activate a virtual environment and run `uv pip install ./python` at the repository root. The Python package can generate an interactive chart without Node.js.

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

### Work with the same chart

- **Text** — Call `output.text(chart)` in either language.
- **Interactive HTML** — Use `require('@pblossom/engine/page').html(chart)` in JavaScript or `output.html(chart)` in Python. Save the returned string as a UTF-8 HTML file. For an existing app, [embed the chart component](docs/output.md#嵌入自己的网页).
- **Structured data** — `data` contains [all twelve palaces](docs/ziwei.json). `part` contains a selection. When a follow-up question concerns a different palace, [select it from the original chart](docs/output.md#追问换了宫沿用原盘). A palace missing from a selection tells you nothing about its stars.

Exports stay on your device. Full JSON (`pbengine.chart.v1`) omits the original question and longitude but may include birth time and gender. A selection (`pbengine.focus.v1`) omits exact time and gender, though calendar fields may still reveal personal information. Check notes and inputs before sharing text or HTML.

## Calendar and charting methods

Use `calendar.at(at)` for calendar data alone. Each chart takes a timestamp. The table lists any additional inputs. The linked technical notes are in Chinese.

| Method | Inputs and results |
| --- | --- |
| [Zi Wei Dou Shu](docs/ziwei.md) | Birth time and gender. Twelve palaces, Life and Body placements, five-element bureau, 66 stars, birth-year transformations, star strength and major and minor periods. |
| [Qimen Dunjia](docs/qimen.md) | Hourly rotating chart using the Chai Bu rule. Nine palaces with stars, doors, deities, chief star, duty door, void branches and travel horse. |
| [BaZi](docs/bazi.md) | Four Pillars, Ten Gods, hidden stems, Na Yin, twelve growth stages and void branches. Supply gender to include the start date and ten luck cycles. |
| [Liu Yao](docs/liuyao.md) | Six values from bottom to top, each 6, 7, 8 or 9. Original and changed hexagrams, moving lines, Na Jia assignments, relationships, spirits and hidden lines. |
| Meihua | Three positive integers. Original, changed and nuclear hexagrams, moving line, body and function, and five-element relationships. |
| Da Liu Ren | Heaven and Earth plates, four lessons, three transmissions and heavenly generals. Optional longitude correction and manual overrides for month general, hour branch and day or night nobleman. |
| Xiao Liu Ren | Three steps and a final palace from the lunar calendar and hour, or from three positive integers. |

[Examples for every module](docs/calls.md) · [Field reference in Chinese](docs/output.md#先读哪几个字段) · [Python guide in Chinese](python/README.md)

## Reproducing a chart

- **Time range** — `cast` and `calendar.at` accept ISO 8601 strings with an offset, Unix milliseconds, JavaScript `Date` objects or timezone-aware Python `datetime` objects. After conversion to UTC+8, the interval starts at 1900-01-01 00:00 and ends just before 2100-12-31 23:00. Da Liu Ren longitude correction covers 1900-01-02 through 2100-12-29 inclusive.
- **Date boundaries** — The civil lunar date changes at midnight. The day pillar, Zi Wei Dou Shu and Xiao Liu Ren advance at 23:00. Zi Wei Dou Shu uses Lunar New Year. BaZi uses the Start of Spring. Inputs have second precision, while the solar term table has minute precision. [See boundary examples in Chinese](docs/output.md#复算时的差异).
- **Inputs and conventions** — Each number for Meihua and Xiao Liu Ren must be at most `9007199254740991`. Da Liu Ren defaults to PB's She Hai rule and also supports the Tan Yuan convention. The library computes chart placements. It does not score outcomes, predict dates or issue readings.
- **Versions** — Keep the original inputs, full result and versions. Package releases, calculation rules and export schemas are versioned independently. Python still supports `from pblossom import meihua`. Install the old `pblossom-core` in a separate environment to avoid import conflicts.

## Verification

Run these commands in the source tree with Node.js, npm, Python and uv. The offline packaging check requires cached Python build dependencies.

```sh
npm ci --ignore-scripts
npm run check -- --packages
```

Tests exercise both the source tree and installed packages. They compare text, embedded chart data and AI exports across all seven methods. Raw results are also compared for six methods. Meihua retains language-specific display fields. Agreement between implementations alone cannot establish that a rule is correct.

[Reference charts](fixtures/) · [Development guide in Chinese](STANDARD.md) · [MIT license](LICENSE)
