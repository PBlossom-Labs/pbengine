# PBEngine · Python

在本地查历法、排紫微斗数、奇门遁甲、八字、六爻、梅花、大六壬和小六壬。运行时只使用 Python 标准库，不联网。

## 快速开始

使用 Python 3.11 或更高版本。本页对应 0.3 开发版，在虚拟环境中从本目录运行 `uv pip install .` 即可安装本地版本。

```python
import json
from pathlib import Path
from pbengine import calendar, ziwei, qimen, bazi, liuyao, meihua, liuren, xiaoliuren, output

birth = "2000-08-16T04:00:00+08:00"
chart = ziwei.cast(birth, gender="female")
print(chart["lifePalace"], chart["bureau"]["name"])  # 午 木三局
print(output.text(chart))
Path("ziwei.html").write_text(output.html(chart), encoding="utf-8")
data = output.for_ai(chart)
print(json.dumps(data, ensure_ascii=False, separators=(",", ":")))

at = "2026-10-25T14:30:00+08:00"
print(calendar.at(at)["lunar"])  # 九月十六
print(qimen.cast(at)["zhiFu"])
print(bazi.cast(birth, gender="female")["luck"]["start"])
print(liuyao.cast([9, 7, 9, 6, 7, 6], at)["movingLines"])  # [1, 3, 4, 6]
print([c["name"] for c in meihua.cast([1, 2, 3], at)["cards"]])  # 天泽履、乾为天、风火家人
print([t["branch"] for t in liuren.cast(at)["liuren"]["threeTransmissions"]])  # 子、申、辰
print(xiaoliuren.cast(at)["palace"]["name"])  # 大安
print(xiaoliuren.cast(at, numbers=[1, 2, 3])["palace"]["name"])  # 赤口
```

## 时间与参数

- `calendar.at` 和所有 `cast` 接受带时区的 ISO 8601 时间、带时区的 `datetime` 或 Unix 毫秒数。按 UTC+8 计算，支持 1900-01-01 至 2100-12-31 23 时之前。旧 `calendar.get_calendar_info` 仍将数字视为北京时间钟面值。
- 日柱在 23 点进入次日，节令表取到分钟。紫微本命用农历年，闰月十六起按次月安星。四柱用立春换年，交节换月。奇门采用时家转盘拆补法，中五寄坤二。
- 紫微的 `gender` 必填，取 `"male"` 或 `"female"`。八字省略性别时只排四柱，`luck` 为 `None`。
- 六爻依投掷顺序从初爻填到上爻，六、九为动爻。梅花和小六壬报数各接受三个 1 至 9007199254740991 的整数。
- 大六壬可用 `longitude` 校正真太阳时，经度校正限 1900-01-02 至 2100-12-29。`month_general`、`hour_branch`、`noble_mode` 分别手选月将、占时和昼夜贵人。涉害默认用 `she_hai="pb"`，可传 `she_hai="tanyuan"` 依《大六壬探原》计数。
- 梅花、大六壬、小六壬可以传入 `question`。给 AI 的字典按 `pbengine.chart.v1` 输出，不含原始问题和经度，仍可能含出生时刻和性别。文字报告可能包含备注。
- 历法和排盘提供复算数据，不推断现实事件。兼容旧导入 `from pblossom import meihua`。请勿与 `pblossom-core` 安装到同一环境。

`output.html(chart)` 将同一份盘面数据、样式和交互脚本放入一个离线网页。双击打开可以选宫，运行 Python 时无须安装 Node.js。文件含排盘时刻与参数，分享前请先核对。

## 测试

在本仓库 Python 目录运行 `PYTHONPATH=src uv run python -m unittest discover -s tests`。测试会读取仓库里的例盘。
