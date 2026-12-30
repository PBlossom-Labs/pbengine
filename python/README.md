# PBEngine for Python

用 Python 标准库查中国历法、排七种传统术数盘。结果可以直接在终端里读，也可以保存成一份能点选宫位的离线网页。生成和查看都不需要 Node.js。

[中文首页](https://github.com/PBlossom-Labs/pbengine) · [English guide](https://github.com/PBlossom-Labs/pbengine/blob/main/README.en.md#python) · [七门示例](https://github.com/PBlossom-Labs/pbengine/blob/main/docs/calls.md#python)

## 安装

以下示例使用仓库中的 0.3 开发版。准备好 Git、Python 3.11 或更高版本和 uv，在新目录里运行。

```sh
git clone https://github.com/PBlossom-Labs/pbengine.git
cd pbengine
uv venv
uv pip install ./python
```

已经在仓库的 `python` 目录里时，用 `uv pip install .`。旧的 `from pblossom import meihua` 仍可使用，请把 `pblossom-core` 装在另一个虚拟环境里，以免导入重名模块。

## 保存一张紫微盘

将这段代码存为仓库根目录下的 `chart.py`，用 `uv run python chart.py` 运行。它会在当前目录新建 `ziwei.html`，遇到同名文件时停止，保留原文件。

```python
from pbengine import output, ziwei

birth = "2000-08-16T04:00:00+08:00"
chart = ziwei.cast(birth, gender="female")

print(chart["lifePalace"], chart["bureau"]["name"])
with open("ziwei.html", "x", encoding="utf-8") as page:
    page.write(output.html(chart))
```

终端会打印 `午 木三局`。打开网页，在上排找到命宫。点选任意一宫，页面会标出对宫与两个三合宫。

## 读取盘面

如果拿到的是排盘条件，使用 `from pbengine import replay` 后调用 `replay(record)`。也支持[从 PBCode 读码复算](https://github.com/PBlossom-Labs/pbengine/blob/main/docs/replay.md)。

接着使用上面的 `chart`。下面的代码取出命宫的主星，再列出三方四正中的另外三宫。

```python
part = output.focus(chart, chart["lifePalace"])
print(part["target"]["majorStars"])
print(part["opposite"]["name"])
print([p["name"] for p in part["trine"]])
```

```text
['紫微']
迁移
['官禄', '财帛']
```

- **纯文字**　`output.text(chart)` 返回中文报告，可能含有问事或备注。
- **全盘**　`output.for_ai(chart)` 返回可序列化的字典，保留盘面与取法，去掉原问和经度。出生时刻和性别仍可能在其中。
- **局部**　`output.focus(chart, key)` 支持紫微和奇门。紫微用地支，奇门用 1 至 9 的宫数。追问其他宫位时，仍从原盘取数。

## 换一种排法

各模块都用 `cast` 排盘。只查历法时用 `calendar.at`。两者接受带时区的 ISO 8601 字符串、带时区的 `datetime` 或 Unix 毫秒数。旧接口 `calendar.get_calendar_info` 仍把数字视为北京时间钟面值。

| 方法 | 除时间外的输入 |
| --- | --- |
| 紫微斗数 | `gender` 必填，取 `"male"` 或 `"female"` |
| 八字 | 省略 `gender` 时只排四柱，`luck` 为 `None` |
| 奇门遁甲 | 无须额外输入，按时家转盘拆补法排九宫 |
| 六爻纳甲 | 自下而上给出六个爻值，6、9 为动爻，7、8 为静爻 |
| 梅花 | 三个正整数 |
| 大六壬 | 可传经度、月将、占时、贵人或涉害取法 |
| 小六壬 | 默认用农历月日时，也可传三个正整数 |

结果只含排盘数据和计算依据。分享前请核对其中的个人信息，复算时保留原始参数和版本。

[历法边界与取法](https://github.com/PBlossom-Labs/pbengine/blob/main/docs/output.md#复算时的差异) · [开发与验收](https://github.com/PBlossom-Labs/pbengine/blob/main/STANDARD.md)
