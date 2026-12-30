# 各模块调用示例 · Calendar and chart examples

[中文首页](../README.md) · [English guide](../README.en.md)

下面两段都用北京时间 2026 年 10 月 25 日 14:30。第一行是农历日期，接下来七行分别展示一种排法。六爻从初爻往上填，梅花和小六壬的三个数字由调用者给出。

Both examples use October 25, 2026 at 14:30 UTC+8. The first line prints the lunar date. Each of the next seven lines shows a value from a different chart. Supply Liu Yao lines from the bottom up. The three numbers for Meihua and Xiao Liu Ren are sample inputs.

## JavaScript

```js
const {
  calendar, ziwei, qimen, bazi, liuyao,
  meihua, liuren, xiaoliuren
} = require('@pblossom/engine')

const at = '2026-10-25T14:30:00+08:00'
const lines = [9, 7, 9, 6, 7, 6]
const numbers = [1, 2, 3]

console.log(calendar.at(at).lunar)
console.log(ziwei.cast(at, { gender: 'female' }).lifePalace)
console.log(qimen.cast(at).zhiFu)
console.log(bazi.cast(at, { gender: 'male' }).luck.start)
console.log(liuyao.cast(lines, at).movingLines)
console.log(meihua.cast(numbers, at).cards.map(c => c.name))
console.log(liuren.cast(at).liuren.threeTransmissions.map(t => t.branch))
console.log(xiaoliuren.cast(at, { numbers }).palace.name)
```

## Python

```python
from pbengine import (
    calendar, ziwei, qimen, bazi, liuyao,
    meihua, liuren, xiaoliuren,
)

at = "2026-10-25T14:30:00+08:00"
lines = [9, 7, 9, 6, 7, 6]
numbers = [1, 2, 3]

print(calendar.at(at)["lunar"])
print(ziwei.cast(at, gender="female")["lifePalace"])
print(qimen.cast(at)["zhiFu"])
print(bazi.cast(at, gender="male")["luck"]["start"])
print(liuyao.cast(lines, at)["movingLines"])
print([c["name"] for c in meihua.cast(numbers, at)["cards"]])
parts = liuren.cast(at)["liuren"]["threeTransmissions"]
print([t["branch"] for t in parts])
print(xiaoliuren.cast(at, numbers=numbers)["palace"]["name"])
```

## 核对结果 · Check the output

六爻的动爻为 `[1, 3, 4, 6]`，小六壬报数落在「赤口」。省略小六壬的数字时，按农历月日时起课，同一时刻落在「大安」。

In Liu Yao, lines 1, 3, 4 and 6 change. In Xiao Liu Ren, supplying the numbers gives `赤口`. Calling `xiaoliuren.cast(at)` without the numbers uses the lunar calendar and hour instead, giving `大安`.

大六壬可用经度校正真太阳时。另可用 `tanyuan` 切换涉害取法。两项可以分别使用，详见[取法对照](output.md#复算时的差异)。

Da Liu Ren accepts an optional longitude for apparent solar time. The separate `tanyuan` option selects an alternative counting rule. JavaScript and TypeScript use camelCase for these options. Python uses snake_case.

- **经度 · Longitude**
  - JavaScript — `{ longitude: 120.86 }`
  - Python — `longitude=120.86`
- **涉害 · She Hai**
  - JavaScript — `{ sheHai: 'tanyuan' }`
  - Python — `she_hai="tanyuan"`

## 安装与类型

以下命令在你的应用目录中运行，假定它和克隆下来的 `pbengine` 是同级目录。只执行与你的项目语言对应的一条。Python 需要已激活的虚拟环境。

Run the command for your project from its root, with the cloned `pbengine` folder next to it. Activate a virtual environment first if you use Python.

- JavaScript / TypeScript（Node.js 18+）— `npm install ../pbengine`
- Python 3.11+ — `uv pip install ../pbengine/python`

JavaScript 支持 CommonJS 与 ESM。TypeScript 从 `0.3.0-dev.4` 起自带类型声明。将首页代码存为 `.mts`，Node 项目用 `NodeNext`，前端打包项目可用 `bundler` 解析模块。建议开启 `strict`。原盘类型为 `Chart`，导出类型为 `ChartData`。根据 `data.method` 取各门字段。外部 JSON 和日期仍要在运行时验证。

JavaScript supports both CommonJS and ES modules. TypeScript declarations ship with the package from `0.3.0-dev.4` onward. Save the example from the main README as an `.mts` file. Use `NodeNext` for Node.js or `bundler` resolution for bundled apps, preferably with `strict` enabled. Use `Chart` for raw results and `ChartData` for exports. Narrow the latter using `data.method`. Validate external JSON and dates at runtime.

若直接在本仓库编译首页的 `demo.mts`，先用 `npm ci --ignore-scripts` 安装开发依赖，再运行下面两行。显式指定 `rootDir` 可避免 TypeScript 把包自身的入口解析到不确定的目录。

To compile the main example as `demo.mts` in this repository, install the development dependencies with `npm ci --ignore-scripts`. Set `rootDir` explicitly so TypeScript can resolve the package's own exports.

```sh
npx tsc --strict --target es2022 --module nodenext --rootDir . --outDir dist demo.mts
node dist/demo.mjs
```

## Timing and exports

- Use an ISO 8601 string with a UTC offset, Unix milliseconds, a JavaScript `Date` or a timezone-aware Python `datetime`. The supported interval in UTC+8 starts at 1900-01-01 00:00 and ends just before 2100-12-31 23:00. Da Liu Ren longitude correction covers 1900-01-02 through 2100-12-29 inclusive.
- The civil lunar date changes at midnight. The day pillar, Zi Wei Dou Shu and Xiao Liu Ren advance at 23:00. Inputs have second precision. The solar term table has minute precision. Meihua and Xiao Liu Ren take three positive integers up to `9007199254740991` when using number input.
- Both languages provide `output.text(chart)`. For interactive HTML, use `require('@pblossom/engine/page').html(chart)` in CommonJS or `output.html(chart)` in Python. Save the returned string as UTF-8.
- Full JSON (`pbengine.chart.v1`) omits the question and precise longitude but may retain birth time and gender. Call `output.forAI(chart)` in JavaScript or `output.for_ai(chart)` in Python. A selection (`pbengine.focus.v1`) omits the exact time and gender, but calendar fields can still reveal personal details. Saved HTML includes the full export even when only one palace was selected. Text reports can include the question.

## Meihua

`meihua.cast(numbers, at)` 按上卦、下卦、动爻的顺序使用三个数。例中的 1、2、3 得天泽履，第三爻动，变乾为天，互卦为风火家人。

The numbers select the upper trigram, lower trigram and moving line in that order. In this example, `cards` contains the original (天泽履), changed (乾为天) and nuclear (风火家人) hexagrams.

## Da Liu Ren

`liuren.cast(at)` 的三传在 `liuren.threeTransmissions` 中。上例依次为子、申、辰。和另一份盘不同时，先核对月将、占时、贵人及[涉害取法](output.md#复算时的差异)。

The three transmissions in this example are 子, 申 and 辰. When comparing charts, check the month general, hour branch, nobleman and She Hai rule.

## Xiao Liu Ren

`xiaoliuren.cast(at)` 按农历月日时起课。传入 `numbers` 后改用报数。对照上例的「大安」和「赤口」时，看 `palace.name` 即可。

Omit `numbers` to use the lunar calendar and hour. Supply the three numbers to switch methods. Read `palace.name` to compare the results, 大安 and 赤口.
