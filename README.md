# PBlossom Core

用 JavaScript 或 Python 在本地排盘。两套实现共用北京时间口径，运行时无需联网或 API 密钥。

[在线排盘](https://pblossom.art/) · [JavaScript](javascript/) · [Python](python/) · [MIT 许可](LICENSE)

| 模块 | 可以得到 |
| --- | --- |
| 历法 | 农历、节气与年月日干支 |
| 梅花易数 | 本卦、变卦、互卦、动爻与体用 |
| 大六壬 | 天地盘、四课、三传与天将，可按经度校正真太阳时 |
| 小六壬 | 按时间或报数起课，查看推算步骤和落宫 |

## 第一个例子

在仓库根目录运行。以北京时间 2026 年 10 月 25 日 14 点 30 分为例，报数 1、2、3，得到天泽履，三爻动，变为乾为天。

### JavaScript · Node.js 18+

```js
const { meihua } = require('./javascript')
const chart = meihua.cast([1, 2, 3], '2026-10-25T14:30:00+08:00')
console.log(chart.cards[0].name, chart.moving_line, chart.cards[1].name)
```

### Python · 3.11+

先在独立虚拟环境中运行 `pip install ./python`，再执行以下代码。

```python
from pblossom import meihua

chart = meihua.cast([1, 2, 3], "2026-10-25T14:30:00+08:00")
print(chart["cards"][0]["name"], chart["moving_line"], chart["cards"][1]["name"])
```

## 版本与复核

本仓库的 0.2.0 版只提供历法与基础排盘。此前发布的 0.1.0 安装包还包含评分、断语和应期。依赖这些字段的项目请保留原版本。基础排盘规则的版本号仍为 0.1.0。

在仓库根目录运行 `uv run python check_parity.py`，可对照两个语言版本在同一时刻的排盘结果。需要 Node.js 和 Python 3.11 或更高版本。
