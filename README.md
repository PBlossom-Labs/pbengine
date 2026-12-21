# PBEngine

用 JavaScript 或 Python 在本地查历法、排盘。两种实现都按北京时间（UTC+8）计算，运行时无需联网或 API 密钥。

[JavaScript](javascript/) · [Python](python/) · [在线排盘](https://pblossom.art/) · [MIT 许可证](LICENSE)

| 模块 | 功能 |
| --- | --- |
| 历法 | 查农历、节气和年月日干支 |
| 梅花易数 | 按报数起卦，查看本卦、变卦、互卦、动爻和体用 |
| 大六壬 | 排天地盘、四课、三传和天将，可按经度校正真太阳时 |
| 小六壬 | 按时间或报数起课，查看推算步骤和落宫 |

## 快速开始

安装时需要 Git。两段代码使用相同的时间和报数，都输出 `天泽履 3 乾为天`，表示天泽履第三爻动，变为乾为天。

### JavaScript

使用 Node.js 18 或更高版本。

```sh
npm install @pblossom/engine
```

```js
const { meihua } = require('@pblossom/engine')
const chart = meihua.cast([1, 2, 3], '2026-10-25T14:30:00+08:00')
console.log(chart.cards[0].name, chart.moving_line, chart.cards[1].name)
```

### Python

在 Python 3.11 或更高版本的虚拟环境中安装。

```sh
python -m pip install 'pbengine @ git+https://github.com/PBlossom-Labs/pbengine.git#subdirectory=python'
```

```python
from pbengine import meihua

chart = meihua.cast([1, 2, 3], "2026-10-25T14:30:00+08:00")
print(chart["cards"][0]["name"], chart["moving_line"], chart["cards"][1]["name"])
```

## 版本兼容性

JavaScript 从 0.2.2 起使用 `@pblossom/engine`，只提供历法和基础排盘。旧版 `pblossom-core` 的评分和断语接口未迁移。Python 的包名和导入名为 `pbengine`。Python 仍支持 `from pblossom import meihua`。旧包 `pblossom-core` 与新版共用模块路径，请分开使用虚拟环境。

从 0.2.0 起，PBEngine 只提供历法和基础排盘。若项目依赖评分、断语或应期字段，请继续使用 0.1.0 安装包。基础排盘的算法版本仍为 0.1.0。

## 核对两种实现

准备好 Node.js 18+、Python 3.11+ 和 uv 后，在仓库根目录运行 `uv run python check_parity.py`。脚本会对比两种实现的关键字段，覆盖时区换算、子时交界和闰日等情况。
