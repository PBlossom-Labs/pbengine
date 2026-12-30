# 从记录复算 · Replay a record

[中文首页](../README.md) · [English](../README.en.md) · [七门调用](calls.md)

只要有原始排盘条件，直接调用 `replay(record)`。记录可以来自自己的数据库、表单或 PBCode。返回值与对应的 `cast` 一样，可以继续导出网页和 AI 数据。

Use `replay(record)` with inputs from your database, a form or PBCode. It returns the native chart for that method. The same chart drives HTML and AI exports.

## 无需编码库 · Plain data

在 PBEngine 根目录运行 JavaScript，或在已安装本地 Python 包的环境运行第二段。结果都是水天需、三爻动、变水泽节。

Run JavaScript in the PBEngine checkout or use the [Python package](../python/README.md). Both examples return 水天需, moving line 3 and 水泽节.

```js
const { replay, output } = require('@pblossom/engine')
const chart = replay({
  method: 'meihua',
  at: '2026-12-10T14:03:27+08:00',
  numbers: [6, 1, 3]
})
const data = output.forAI(chart)
console.log(data.cards[0].name, data.movingLine, data.cards[1].name)
```

```python
from pbengine import replay, output

chart = replay({
    "method": "meihua",
    "at": "2026-12-10T14:03:27+08:00",
    "numbers": [6, 1, 3],
})
data = output.for_ai(chart)
print(data["cards"][0]["name"], data["movingLine"], data["cards"][1]["name"])
```

## 跨应用 · With PBCode

下面需要 PBEngine 0.3.0-dev.5 和 [PBCode](https://github.com/PBlossom-Labs/pbcode) 1.1 开发版源码。将两个目录放在同一级。在旁边另建空目录，选一种语言安装。发布包可能尚未包含这些接口。

Use development sources for PBEngine 0.3.0-dev.5 and PBCode 1.1. Place the two checkouts next to an empty example directory. From that directory install the pair for your language. Registry versions may lack these APIs.

### JavaScript

```sh
npm install ../pbengine ../pbcode
```

```js
const { pack, unpack } = require('@pblossom/code')
const { replay, output } = require('@pblossom/engine')

const code = pack({
  method: 'liuren',
  at: '2024-01-13T12:00:00+08:00',
  sheHai: 'tanyuan'
})
const chart = replay(unpack(code))
console.log(code, output.forAI(chart).sheHai)
```

### Python

```sh
uv venv
uv pip install ../pbengine/python ../pbcode/python
```

将下面代码保存为 `demo.py`，在该目录运行 `uv run python demo.py`。<br>
Save this as `demo.py` and run `uv run python demo.py` in that directory.

```python
from pbcode import unpack
from pbengine import replay, output

code = "PB1000G6085G3PS7PGC140G2SXJ8BK"
chart = replay(unpack(code))
print(output.for_ai(chart)["sheHai"])
```

这条码应读出 `tanyuan`，三传为子未寅。同一时间用默认 `pb`，三传为寅酉辰。若只收到带附注的旧码，请保留原码。`unpack` 只提取排盘输入。

Expect `tanyuan` and the three transmissions 子未寅. The default `pb` yields 寅酉辰 at the same instant. Keep the original code if you need its annotations. Only calculation inputs pass through `unpack`.

## 输入约定 · Record fields

`method` 和 `at` 必填。时间带秒与明确偏移，PBE 换算到 UTC+8。JavaScript 对象与 Python 字典使用相同的键。省略不用的字段。下表中 ? 表示可选。

Supply `method` and `at` with seconds and an explicit offset. PBE computes in UTC+8. Use the same keys in both languages and omit unused fields. A question mark marks an optional input.

| method | Fields |
| --- | --- |
| meihua | numbers · 三个正整数 / three positive integers |
| xiaoliuren | numbers? · 省略时按日期起盘 / omit for calendar mode |
| liuren | longitude? · overrides? · sheHai? |
| bazi | gender? · dayBoundary? |
| ziwei | gender · male / female |
| qimen | 无其他参数 / no other inputs |
| liuyao | lines · 初至上，每爻 6–9 / six values, bottom first |

- 大六壬的 `longitude` 最多两位小数。`overrides` 可含 `monthGeneral`、`hourBranch`、`nobleMode`。顶层 `sheHai` 可选 `pb` 或 `tanyuan`。八字默认 23 点换日。旧码中零报数、部分极大报数导致的新旧小六壬分歧、八字零点换日或未知字段都会阻止复算。详情见[取法](output.md#复算时的差异)。
- Da Liu Ren accepts longitude to two decimal places. Put the three manual settings inside `overrides` and keep `sheHai` at the top level. Unsupported inputs include midnight BaZi rollover, zero numbers, ambiguous historical Xiao Liu Ren results and unknown fields.
- 保留原记录与软件版本。只分享用户愿意透露的条件。不要把问题、姓名或完整结果塞进复算对象。<br>
  Keep the original record and software version. Share birth details only by choice. Omit names, questions and computed results from replay input.
