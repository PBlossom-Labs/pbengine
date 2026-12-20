# PBlossom Core · Python

需要 Python 3.11 或更高版本，运行时只用标准库。在本目录执行 `uv run python` 即可试用。发行包名为 `pblossom-core`，导入名为 `pblossom`。旧版同名模块请放在另一个虚拟环境中。

```python
from pblossom import calendar, liuren, meihua, xiaoliuren

at = "2026-10-25T14:30:00+08:00"
print(calendar.get_calendar_info(at)["lunar"])
print([card["name"] for card in meihua.cast([1, 2, 3], at)["cards"]])
# ['天泽履', '乾为天', '风火家人']
print([row["branch"] for row in liuren.cast(at)["liuren"]["threeTransmissions"]])
# ['子', '申', '辰']
print(xiaoliuren.cast(at, numbers=[1, 2, 3])["palace"]["name"])  # 赤口
print(xiaoliuren.cast(at)["palace"]["name"])  # 大安
```

三个 `cast` 入口接受带时区的 ISO 时间、带时区的 datetime 或 Unix 毫秒时间戳，按北京时间排盘。直接使用 `calendar.get_calendar_info` 时，数字代表编码后的北京时间钟面值，建议像示例一样传带时区的字符串。

梅花按本卦、变卦、互卦的顺序返回。大六壬可用 `longitude` 校正真太阳时，也可用 `month_general`、`hour_branch`、`noble_mode` 指定月将、占时和昼夜贵人。三个入口都可用 `question` 附备注。此版本只提供历法和基础盘面。

在本目录执行 `uv run python -m unittest discover -s tests` 运行测试。
