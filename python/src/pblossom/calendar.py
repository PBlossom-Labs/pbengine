"""PB 的北京时间历法，与 JavaScript 版共用农历和节气数据口径。"""

import re
from bisect import bisect_right
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from importlib.resources import files
from math import floor, fmod, isfinite, radians, sin
from typing import TypeAlias

Instant: TypeAlias = datetime | str | int | float
_HOUR_MINUTE = r"(?:[01][0-9]|2[0-3]):[0-5][0-9]"
_ISO = re.compile(
    r"[0-9]{4}-[0-9]{2}-[0-9]{2}[T ]" + _HOUR_MINUTE
    + r"(?::[0-5][0-9](?:\.[0-9]+)?)?(?:Z|[+-](?:[01][0-9]|2[0-3]):?[0-5][0-9])"
)

EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
DAY_MS = 86_400_000
BEIJING_OFFSET_MS = 8 * 3_600_000
LUNAR_DAYS = 73_414
GAN = "甲乙丙丁戊己庚辛壬癸"
ZHI = "子丑寅卯辰巳午未申酉戌亥"
WEEK_LABELS = tuple("星期" + day for day in "日一二三四五六")
MONTH_LABELS = "正二三四五六七八九十冬腊"
DAY_PREFIX = "初十廿三"
DAY_LABELS = "一二三四五六七八九十"
ZHONGQI_NAMES = (
    "春分", "谷雨", "小满", "夏至", "大暑", "处暑",
    "秋分", "霜降", "小雪", "冬至", "大寒", "雨水",
)
SOLAR_TERM_NAMES = (
    "春分", "清明", "谷雨", "立夏", "小满", "芒种",
    "夏至", "小暑", "大暑", "立秋", "处暑", "白露",
    "秋分", "寒露", "霜降", "立冬", "小雪", "大雪",
    "冬至", "小寒", "大寒", "立春", "雨水", "惊蛰",
)
JIE_NAMES = (
    "立春", "惊蛰", "清明", "立夏", "芒种", "小暑",
    "立秋", "白露", "寒露", "立冬", "大雪", "小寒",
)


def _epoch_ms(date: datetime) -> int:
    delta = date - EPOCH
    return delta.days * DAY_MS + delta.seconds * 1000 + delta.microseconds // 1000


LUNAR_START = _epoch_ms(datetime(1900, 1, 1, tzinfo=timezone.utc))
J2000 = _epoch_ms(datetime(2000, 1, 1, 12, tzinfo=timezone.utc))


def as_instant_ms(value: Instant) -> int:
    """把有明确时区的日期或真实 Unix 毫秒数转为真实 Unix 毫秒数。"""
    if isinstance(value, str):
        # Some Python versions normalize 24:00 or +08:99 to a different instant.
        if not _ISO.fullmatch(value):
            raise ValueError("请使用有效的带时区时间，例如 2026-12-20T10:00:00+08:00")
        value = datetime.fromisoformat(value)
    if isinstance(value, datetime):
        if value.utcoffset() is None:
            raise ValueError("时间必须带时区，例如 2026-12-20T10:00:00+08:00")
        return _epoch_ms(value)
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        raise TypeError("时间必须是带时区的 datetime、ISO 8601 字符串或 Unix 毫秒数")
    if isinstance(value, float) and not isfinite(value):
        raise ValueError("时间必须是有限的 Unix 毫秒数")
    return int(value)


def instant_to_wall(value: Instant) -> int:
    """把真实时刻换成北京时间钟面值，以 UTC 毫秒数表示钟面字段。"""
    return as_instant_ms(value) + BEIJING_OFFSET_MS


def to_wall(date: Instant) -> int | float:
    """延续 PB 历法约定，数字为已编码的钟面值，日期对象为真实时刻。"""
    if isinstance(date, (int, float)):
        return as_instant_ms(date)
    return instant_to_wall(date)


def _wall_datetime(wall: int | float) -> datetime:
    return EPOCH + timedelta(milliseconds=wall)


def wall_parts(wall: int | float) -> dict[str, int]:
    date = _wall_datetime(wall)
    return {
        "y": date.year,
        "m": date.month,
        "d": date.day,
        "h": date.hour,
        "mi": date.minute,
        "s": date.second,
        "week": (date.weekday() + 1) % 7,
    }


def pad(number: int) -> str:
    return str(number).rjust(2, "0")


def format_date(date: Instant) -> str:
    date = _wall_datetime(to_wall(date))
    return date.date().isoformat()


def format_date_time(date: Instant) -> str:
    date = _wall_datetime(to_wall(date))
    return f"{date.date().isoformat()} {date.hour:02d}:{date.minute:02d}"


@lru_cache(maxsize=1)
def _lunar_months() -> tuple[bytes, tuple[int, ...]]:
    encoded = files("pblossom").joinpath("data", "lunar_months.bin").read_bytes()
    starts = []
    total_days = 0
    for month in encoded:
        starts.append(total_days)
        total_days += 30 if month & 0x40 else 29
    if total_days < LUNAR_DAYS:
        raise ValueError("PB 农历数据不完整")
    return encoded, tuple(starts)


def lunar_at(offset: int) -> dict:
    encoded, starts = _lunar_months()
    day = min(max(offset, 0), LUNAR_DAYS - 1)
    index = bisect_right(starts, day) - 1
    code = encoded[index]
    return {"month": code & 0x0F, "day": day - starts[index] + 1, "isLeap": bool(code & 0x80)}


def day_gan_zhi(offset: int) -> str:
    return GAN[offset % 10] + ZHI[(offset + 10) % 12]


@lru_cache(maxsize=2)
def _term_table(filename: str) -> tuple[tuple[int, ...], tuple[tuple[str, str], ...]]:
    content = files("pblossom").joinpath("data", filename).read_text(encoding="utf-8")
    terms = []
    times = []
    for row in content.splitlines():
        name, clock = row.split("|")
        terms.append((name, clock))
        times.append(_epoch_ms(datetime.fromisoformat(clock).replace(tzinfo=timezone.utc)))
    return tuple(times), tuple(terms)


@lru_cache(maxsize=1)
def _jie_times() -> tuple[tuple[int, ...], tuple[str, ...], dict[int, int]]:
    times, terms = _term_table("solar_terms.txt")
    jie = [(time, name) for time, (name, _) in zip(times, terms) if name in JIE_NAMES]
    lichun = {int(clock[:4]): time for time, (name, clock) in zip(times, terms) if name == "立春"}
    return tuple(time for time, _ in jie), tuple(name for _, name in jie), lichun


def _solar_longitude(wall: float) -> float:
    days = (wall - BEIJING_OFFSET_MS - J2000) / DAY_MS
    mean_longitude = fmod(280.46646 + 0.9856474 * days, 360)
    mean_anomaly = radians(fmod(357.52911 + 0.98560028 * days, 360))
    correction = (
        1.914602 * sin(mean_anomaly)
        + 0.019993 * sin(2 * mean_anomaly)
        + 0.000289 * sin(3 * mean_anomaly)
    )
    return (mean_longitude + correction) % 360


def _angle_diff(wall: float, target: int) -> float:
    return (_solar_longitude(wall) - target + 540) % 360 - 180


def _find_solar_term_time(wall: float, target: int, *, before: bool) -> float:
    if before:
        while _angle_diff(wall, target) > 0:
            wall -= DAY_MS
        lo, hi = wall, wall + DAY_MS
    else:
        while _angle_diff(wall, target) < 0:
            wall += DAY_MS
        lo, hi = wall - DAY_MS, wall
    for _ in range(32):
        middle = (lo + hi) / 2
        if _angle_diff(middle, target) >= 0:
            hi = middle
        else:
            lo = middle
    return hi


def _term_pair(date: Instant, filename: str, names: tuple[str, ...]) -> dict:
    minute = floor(to_wall(date) / 60_000) * 60_000
    times, terms = _term_table(filename)
    index = bisect_right(times, minute)
    if 0 < index < len(times):
        previous, following = terms[index - 1], terms[index]
        sector = names.index(previous[0])
    else:
        step = 360 // len(names)
        sector = floor(_solar_longitude(minute) / step)
        next_sector = (sector + 1) % len(names)
        prev_time = _find_solar_term_time(minute, sector * step, before=True)
        next_time = _find_solar_term_time(minute, next_sector * step, before=False)
        previous = (names[sector], format_date_time(prev_time))
        following = (names[next_sector], format_date_time(next_time))
    return {
        "prevName": previous[0],
        "nextName": following[0],
        "prevTime": previous[1],
        "nextTime": following[1],
        "prevText": " ".join(previous),
        "nextText": " ".join(following),
        "sectorIndex": sector,
    }


def get_zhongqi_info(date: Instant) -> dict:
    return _term_pair(date, "zhongqi.txt", ZHONGQI_NAMES)


def _short_term_time(clock: str) -> str:
    return clock[5:10].replace("-", ".") + clock[10:]


def get_solar_term_info(date: Instant) -> dict:
    terms = _term_pair(date, "solar_terms.txt", SOLAR_TERM_NAMES)
    terms["prevShort"] = _short_term_time(terms["prevTime"])
    terms["nextShort"] = _short_term_time(terms["nextTime"])
    return terms


def _year_gan_zhi(wall: int | float) -> str:
    year = _wall_datetime(wall).year
    _, _, lichun = _jie_times()
    if year in lichun and wall < lichun[year]:
        year -= 1
    offset = year - 1984
    return GAN[offset % 10] + ZHI[offset % 12]


def _jie_pair(wall: int | float) -> tuple[tuple[str, int], tuple[str, int]]:
    """本节起点和下个节的起点，限公开支持的钟面区间。"""
    times, names, _ = _jie_times()
    i = bisect_right(times, wall)
    if not 0 < i < len(times):
        raise ValueError("时刻超出节令表范围")
    return (names[i - 1], times[i - 1]), (names[i], times[i])


def _month_gan_zhi(wall: int | float, year_gan_zhi: str) -> str:
    times, names, _ = _jie_times()
    index = bisect_right(times, wall) - 1
    if index < 0:
        return ""
    month = JIE_NAMES.index(names[index])
    start = (GAN.index(year_gan_zhi[0]) % 5 + 1) * 2
    return GAN[(start + month) % 10] + ZHI[(month + 2) % 12]


def day_label(day: int) -> str:
    if day == 20:
        return "二十"
    if day == 30:
        return "三十"
    index = day - 1
    return DAY_PREFIX[index // 10] + DAY_LABELS[index % 10]


def _day_offset(wall: int | float, *, late_zi: bool) -> int:
    if late_zi:
        wall += 3_600_000
    return floor((wall - LUNAR_START) / DAY_MS)


def at(instant: Instant) -> dict:
    """与各门 cast 和 JavaScript calendar.at 一致，数字一律按 Unix 毫秒读取。"""
    wall = instant_to_wall(instant)
    check_supported_wall(wall)
    return get_calendar_info(wall)


def get_calendar_info(date: Instant) -> dict:
    """保留历史约定。数字是北京时间钟面值，原始时间戳请使用 at。"""
    wall = to_wall(date)
    parts = wall_parts(wall)
    lunar = lunar_at(_day_offset(wall, late_zi=False))
    lunar_month = ("闰" if lunar["isLeap"] else "") + MONTH_LABELS[lunar["month"] - 1] + "月"
    year = _year_gan_zhi(wall)
    terms = get_solar_term_info(wall)
    return {
        "solarDate": format_date(wall),
        "week": WEEK_LABELS[parts["week"]],
        "lunar": lunar_month + day_label(lunar["day"]),
        "gzYear": year,
        "gzMonth": _month_gan_zhi(wall, year),
        "gzDay": day_gan_zhi(_day_offset(wall, late_zi=True)),
        "jieqiPrev": terms["prevText"],
        "jieqiNext": terms["nextText"],
        "jieqiPrevName": terms["prevName"],
        "jieqiNextName": terms["nextName"],
        "jieqiPrevShort": terms["prevShort"],
        "jieqiNextShort": terms["nextShort"],
    }


def get_lunar_month_day(date: Instant) -> dict:
    """返回农历月日，晚子时按次日，供小六壬起课使用。"""
    return lunar_at(_day_offset(to_wall(date), late_zi=True))


def get_hour_gan_zhi(day_gan: str, hour_index: int) -> str:
    if hour_index not in range(12):
        raise ValueError("时辰序应为 0 至 11")
    start = (GAN.index(day_gan) % 5) * 2 if len(day_gan) == 1 and day_gan in GAN else 0
    return GAN[(start + hour_index) % 10] + ZHI[hour_index]


def wall_from_parts(
    year: int, month: int, day: int, hour: int = 0, minute: int = 0, second: int = 0,
) -> int:
    """从钟面字段编码毫秒，像 Date.UTC 一样规范化溢出的月、日、时。"""
    if 0 <= year <= 99:
        year += 1900
    years, month_index = divmod(month - 1, 12)
    first = datetime(year + years, month_index + 1, 1, tzinfo=timezone.utc)
    shifted = first + timedelta(days=day - 1, hours=hour, minutes=minute, seconds=second)
    return _epoch_ms(shifted)


def check_supported_wall(wall: int | float, *, longitude: float | None = None) -> None:
    """公开起卦入口沿用网页版的原始钟面时间范围。"""
    if not LUNAR_START <= wall < wall_from_parts(2100, 12, 31, 23):
        raise ValueError("换算后的北京时间超出支持范围：1900-01-01 00:00:00 至 2100-12-31 22:59:59")
    if longitude is not None and not (wall_from_parts(1900, 1, 2) <= wall < wall_from_parts(2100, 12, 30)):
        raise ValueError("使用经度校正时，日期须在 1900-01-02 至 2100-12-29 之间")


def jie_range(year: int, month: int) -> dict[str, str]:
    """公历 20 日所在节月。以正午归属月柱，沿用 PB 的起止日期口径。"""
    def month_gan_zhi(day: int) -> str:
        wall = wall_from_parts(year, month, day, 12)
        return _month_gan_zhi(wall, _year_gan_zhi(wall))

    gz = month_gan_zhi(20)
    start = end = 20
    while start > -20 and month_gan_zhi(start - 1) == gz:
        start -= 1
    while end < 60 and month_gan_zhi(end + 1) == gz:
        end += 1
    first = _wall_datetime(wall_from_parts(year, month, start, 12))
    last = _wall_datetime(wall_from_parts(year, month, end, 12))
    return {
        "gz": gz,
        "start": first.date().isoformat(),
        "end": last.date().isoformat(),
        "text": f"{first.month}.{first.day}–{last.month}.{last.day}",
    }
