"""将记录中的 JSON 条件交给现有排盘入口，不解码、不补造取法。"""

import re

from pblossom import bazi, liuren, liuyao, meihua, qimen, xiaoliuren, ziwei

_TIME = re.compile(
    r"(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|(?!-00:00)[+-](?:(?:0\d|1[0-7]):[0-5]\d|18:00))",
    re.ASCII,
)
_FIELDS = {
    "meihua": {"numbers"}, "xiaoliuren": {"numbers"}, "liuren": {"longitude", "overrides", "sheHai"},
    "bazi": {"gender", "dayBoundary"}, "ziwei": {"gender"}, "qimen": set(), "liuyao": {"lines"},
}


def _check_legacy_numbers(numbers):
    # 复现旧 JS 两次加法的浮点运算顺序。每步落宫相同才可复算。
    a, b, c = numbers
    m = (a - 1) % 6
    d = (m + b - 1) % 6
    if (float(m + b) - 1) % 6 != d or float(d + c - 1) % 6 != (d + c - 1) % 6:
        raise ValueError("小六壬报数与旧版 JS 落宫有分歧，请核对原盘和版本")


def replay(record: dict) -> dict:
    """按 method 和带时区的 at 复算七门，返回相应 cast 的原盘。"""
    if not isinstance(record, dict) or not isinstance(record.get("method"), str) or record["method"] not in _FIELDS:
        raise ValueError("请提供包含已知 method 的复算记录")
    method, at = record["method"], record.get("at")
    if not isinstance(at, str) or not _TIME.fullmatch(at):
        raise ValueError("at 须为精确到秒的带时区时间，偏移不超过 18 小时")
    for key, value in record.items():
        if key not in {"method", "at"} and key not in _FIELDS[method]:
            raise ValueError(f"不支持的复算字段 {key}")
        if value is None:
            raise ValueError(f"{key} 不能为空")
        if key in ("numbers", "lines") and not isinstance(value, list):
            raise ValueError(f"{key} 须为整数列表")
    if method == "meihua":
        if "numbers" not in record:
            raise ValueError("梅花须提供三个报数")
        return meihua.cast(record["numbers"], at)
    if method == "xiaoliuren":
        numbers = record.get("numbers")
        chart = xiaoliuren.cast(at, numbers=numbers)
        if numbers is not None:
            _check_legacy_numbers(numbers)
        return chart
    if method == "liuren":
        longitude = record.get("longitude")
        if longitude is not None and (type(longitude) not in (int, float) or not -180 <= longitude <= 180
                                      or round(longitude, 2) != longitude):
            raise ValueError("longitude 须为 -180 至 180 之间最多两位小数的经度")
        overrides = record.get("overrides", {})
        if not isinstance(overrides, dict) or overrides.keys() - {"monthGeneral", "hourBranch", "nobleMode"}:
            raise ValueError("overrides 只支持 monthGeneral、hourBranch、nobleMode")
        return liuren.cast(at, longitude=longitude, month_general=overrides.get("monthGeneral"),
                           hour_branch=overrides.get("hourBranch"), noble_mode=overrides.get("nobleMode"),
                           she_hai=record.get("sheHai", "pb"))
    if method == "bazi":
        if record.get("dayBoundary", "23:00") != "23:00":
            raise ValueError("八字只支持 23:00 换日")
        return bazi.cast(at, gender=record.get("gender"))
    if method == "ziwei":
        return ziwei.cast(at, gender=record.get("gender"))
    if method == "qimen":
        return qimen.cast(at)
    if method == "liuyao":
        return liuyao.cast(record.get("lines"), at)
