"""小六壬按《玉匣记》六壬时课计算，支持报数与农历月日时起课。"""

from functools import lru_cache
from importlib.resources import files
import json
from math import isfinite
from typing import Sequence

from . import calendar


@lru_cache(maxsize=1)
def _palaces() -> list[dict]:
    path = files("pblossom").joinpath("data", "xiaoliuren.json")
    return json.loads(path.read_text(encoding="utf-8"))


def hour_index_of(hour: int) -> int:
    return ((hour + 1) // 2) % 12


def cast_indexes(month: int, day: int, hour_index: int) -> dict[str, int]:
    """农历月、日从一开始计数，时辰从子时零开始计数。"""
    month_palace = (month - 1) % 6
    day_palace = (month_palace + day - 1) % 6
    hour_palace = (day_palace + hour_index) % 6
    return {"month": month_palace, "day": day_palace, "hour": hour_palace}


def clean_nums(numbers: Sequence[int] | None) -> list[int] | None:
    if not isinstance(numbers, (list, tuple)) or len(numbers) != 3:
        return None
    cleaned = []
    for number in numbers:
        try:
            numeric = float(number)
        except (TypeError, ValueError, OverflowError):
            return None
        if not isfinite(numeric) or not numeric.is_integer() or not 1 <= numeric <= 2**53 - 1:
            return None
        cleaned.append(int(numeric))
    return cleaned


def _cast(
    parts: dict[str, int], wall: int | float, numbers: list[int] | None, question: str,
) -> dict:
    lunar = calendar.get_lunar_month_day(wall)
    hour_index = hour_index_of(parts["h"])
    if numbers:
        indexes = cast_indexes(numbers[0], numbers[1], numbers[2] - 1)
    else:
        indexes = cast_indexes(lunar["month"], lunar["day"], hour_index)

    palaces = _palaces()
    palace = palaces[indexes["hour"]]
    month_text = ("闰" if lunar["isLeap"] else "") + calendar.MONTH_LABELS[lunar["month"] - 1] + "月"
    day_text = calendar.day_label(lunar["day"])
    hour_text = calendar.ZHI[hour_index] + "时"
    lunar_text = month_text + day_text + " " + hour_text
    solar = f"{parts['y']:04d}-{parts['m']:02d}-{parts['d']:02d} {parts['h']:02d}:{parts['mi']:02d}"
    timestamp = f"{solar}:{parts['s']:02d}"
    numbers_text = [str(number) for number in numbers] if numbers else []
    labels = numbers_text or [month_text, day_text, hour_text]

    steps = []
    separator = " " if numbers else ""
    for key, label in zip(("month", "day", "hour"), labels):
        steps.append({"key": key, "label": label, "palace": palaces[indexes[key]]["name"]})
    report_steps = " → ".join(step["label"] + separator + step["palace"] for step in steps)
    cast_prefix = "报数 " + " ".join(numbers_text) + "，" if numbers else ""
    report = [
        "【小六壬】",
        f"时间：{timestamp}（农历{lunar_text}）",
        f"备注：{question}" if question else "",
        "起课：" + cast_prefix + report_steps,
        f"落宫：{palace['name']} {palace['element']} {palace['god']}",
        "" if numbers else "依《玉匣记》李淳风六壬时课",
    ]
    return {
        "question": question,
        "solar": solar,
        "timestamp": timestamp,
        "lunar": lunar_text,
        "by": "num" if numbers else "time",
        "nums": numbers,
        "castText": "报数 " + " · ".join(numbers_text) if numbers else "农历 " + lunar_text,
        "steps": steps,
        "palace": {
            "index": indexes["hour"],
            **palace,
        },
        "reportText": "\n".join(line for line in report if line),
    }


def perform_xiaoliuren(params: dict) -> dict:
    """兼容现行 PB 的北京时间钟面字段 dateStr、timeStr、nums 和 question。"""
    try:
        year, month, day = (int(part) for part in str(params.get("dateStr")).split("-"))
        clock = [int(part) for part in (params.get("timeStr") or "00:00").split(":")]
        hour, minute, second = (clock + [0, 0])[:3]
        wall = calendar.wall_from_parts(year, month, day, hour, minute, second)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError("开始时间无效") from exc
    parts = {"y": year, "m": month, "d": day, "h": hour, "mi": minute, "s": second}
    return _cast(parts, wall, clean_nums(params.get("nums")), params.get("question", ""))


def cast(at: calendar.Instant, *, numbers: Sequence[int] | None = None, question: str = "") -> dict:
    """按固定 UTC+8 起课，传入三个正整数时使用报数起法。"""
    wall = calendar.instant_to_wall(at)
    calendar.check_supported_wall(wall)
    cleaned = clean_nums(numbers)
    if numbers is not None and (cleaned is None or any(type(n) is not int for n in numbers)):
        raise ValueError("小六壬报数需要三个正整数")
    return _cast(calendar.wall_parts(wall), wall, cleaned, question)
