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
