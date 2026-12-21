# PBEngine · Python

在本地查历法、排梅花易数、大六壬和小六壬。需要 Python 3.11 或更高版本，运行时只依赖标准库。

## 快速开始

在虚拟环境中从 GitHub 安装。已有源码时，也可以在本目录运行 `python -m pip install .`。

```sh
python -m pip install 'pbengine @ git+https://github.com/PBlossom-Labs/pbengine.git#subdirectory=python'
```

```python
from pbengine import calendar, liuren, meihua, xiaoliuren

at = "2026-10-25T14:30:00+08:00"
print(calendar.get_calendar_info(at)["lunar"])  # 九月十六

chart = meihua.cast([1, 2, 3], at)
print([card["name"] for card in chart["cards"]])
# ['天泽履', '乾为天', '风火家人']

transmissions = liuren.cast(at)["liuren"]["threeTransmissions"]
print([row["branch"] for row in transmissions])  # ['子', '申', '辰']

print(xiaoliuren.cast(at)["palace"]["name"])  # 大安
print(xiaoliuren.cast(at, numbers=[1, 2, 3])["palace"]["name"])  # 赤口
```

## 时间与参数

建议传入带时区的 ISO 8601 字符串或 `datetime` 对象。三个 `cast` 函数也接受 Unix 毫秒时间戳，并按北京时间（UTC+8）排盘。

**直接调用 `calendar.get_calendar_info` 时请注意**，它把数值当作已经换算到北京时间的毫秒值。若手头只有 Unix 毫秒时间戳，请先用 `calendar.instant_to_wall` 转换。

- 梅花易数的 `cards` 依次为本卦、变卦、互卦。
- 大六壬可传入 `longitude` 校正真太阳时，用 `month_general`、`hour_branch`、`noble_mode` 分别指定月将、占时和昼夜贵人。
- 小六壬默认按时间起课。传入 `numbers` 可改用报数起课。

三个 `cast` 函数都可用 `question` 添加备注。0.2.0 版只提供历法和基础排盘。

## 测试

在本目录运行 `uv run python -m unittest discover -s tests`。
