# 六爻纳甲

把六次得到的爻值按先后顺序传给 `liuyao.cast(lines, at)`。第一次的结果是最下面的初爻，第六次的结果是最上面的上爻。时间字符串须带时区。引擎只排盘，不代掷、不选用神、不作预测。

| 爻值 | 本卦 | 是否发动 | 变卦 |
| --- | --- | --- | --- |
| 6 | 老阴 | 动 | 阳 |
| 7 | 少阳 | 静 | 阳 |
| 8 | 少阴 | 静 | 阴 |
| 9 | 老阳 | 动 | 阴 |

## 试排一例

这组爻值对应《增删卜易》动变章的水天需之天水讼。初、三、四、上爻动。演示日期另取北京时间 2026 年 10 月 25 日 14 时 30 分。

```js
const { liuyao } = require('@pblossom/engine')
const chart = liuyao.cast([9, 7, 9, 6, 7, 6], '2026-10-25T14:30:00+08:00')
console.log(chart.reportText)
console.log(chart.changed.lines[3].relative)  // 父母
```

```python
from pbengine import liuyao

chart = liuyao.cast([9, 7, 9, 6, 7, 6], "2026-10-25T14:30:00+08:00")
print(chart["reportText"])
print(chart["changed"]["lines"][3]["relative"])  # 父母
```

看第四爻就能复核变卦六亲的取法。水天需属坤宫，五行属土。第四爻从阴变阳，天水讼的第四爻纳壬午，午属火。火生土，所以这一爻的六亲是父母。天水讼自身属离宫，两卦六亲都按原来的坤宫土来定。

## 读取盘面

直接读盘可用 `reportText`，逐行从上爻排到初爻。动卦的竖线左边是本卦和伏神，右边是变卦。程序和 AI 可以直接取以下字段，无需从排版文字还原。

| 字段 | 含义 |
| --- | --- |
| `method`、`version`、`rules` | 方法标识、算法版本、换日换月和装卦规则 |
| `time`、`pillars` | 北京时间和年、月、日、时四柱。北京时间 23 点起用次日日柱，月柱按实际交节时刻切换 |
| `monthBranch`、`dayBranch` | 月建和日辰的地支。完整日柱见 `pillars.day` |
| `xun`、`voidBranches` | 日柱所属旬的旬首和两个空支，如甲子旬空戌、亥 |
| `inputLines`、`movingLines` | 原始六个爻值和动爻位置。位置从 1 到 6。静卦的动爻列表为空 |
| `original`、`changed` | 本卦和变卦。两者都有 `name`、卦序 `number`、上下卦 `upperName` 和 `lowerName`、宫 `palace`、宫五行 `palaceElement`、宫中次序 `stage`、世爻 `shi`、应爻 `ying` 和六条 `lines` |
| 两卦的 `lines` | **数组从初爻到上爻**。`lines[0]` 是初爻。`number` 是爻位，`isYang` 标阴阳，`role` 为世、应或空字符串，`spirit` 为六神 |
| 两卦的爻和伏神 | `stem`、`branch`、`ganZhi` 为干、支、干支组合。`element` 取地支五行，`relative` 是六亲，`isVoid` 表示该支是否在当天的旬空中 |
| 本卦每一爻 | `value` 为原始爻值，`isChanging` 为是否发动，`hidden` 为该位置的伏神，未列伏神时为 `null` |

变卦重排六个爻的纳甲和世应，静爻的支也可能随内外卦改变。判断哪一爻动，请用 `movingLines` 或本卦的 `isChanging`。静卦也返回完整的 `changed`，卦名和六爻都和本卦相同。

## 规则与校验依据

- [《周易要义》卷一上](https://zh.wikisource.org/wiki/周易要義_%28四庫全書本%29/卷01上)说明七、八不变，九、六变。每次只接受六个数值为 6、7、8、9 的整数，不能用爻值字符串、空位或不足六个的序列。
- [《卜筮正宗全书》卷二](https://www.shidianguji.com/zh/book/HY1439/chapter/1m70sj37zlik4)列八宫、世应与伏神。从各宫首卦依次变初至五爻，返变第四爻得游魂，再还原下卦得归魂。世位依次为六、一、二、三、四、五、四、三，应位与世位相差三。本卦缺哪一类六亲，就从本宫首卦取相应的爻列在同一位置。这里列出所有缺项，保留已在变卦中出现的那一类。
- [《增删卜易》](https://zh.wikisource.org/wiki/增刪卜易)的浑天甲子、六亲歌、世应、动变、六神、旬空和飞伏神诸章提供装卦规则与例盘。卷首纳甲歌为整理者增订。六神按日干从初爻起排，甲乙起青龙、丙丁起朱雀、戊起勾陈、己起螣蛇、庚辛起白虎、壬癸起玄武。电子本“屯之震”例的三、四爻六神与同章总表相反，采用总表。
- [四例及六十四卦宫序](../fixtures/liuyao.json)用于两种语言的回归测试。原书例盘缺少的干支、伏神、变卦世应等字段按上面的表补齐。演示日期的日干支核对了香港天文台的[2024 年 8 月](https://www.hko.gov.hk/tc/gts/astron2024/files/2024cal08.pdf)、[2026 年 3 月](https://www.hko.gov.hk/tc/gts/astron2026/files/2026cal03.pdf)和[2026 年 10 月](https://www.hko.gov.hk/tc/gts/astron2026/files/2026cal10.pdf)月历。
