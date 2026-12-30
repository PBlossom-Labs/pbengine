"""新排盘共用的北京时间。交节按原钟面，晚子时日柱与农历按次日。"""

from . import calendar as cal


def chart_time(at: cal.Instant) -> dict:
    wall = cal.instant_to_wall(at)
    cal.check_supported_wall(wall)
    calendar = cal.get_calendar_info(wall)
    parts = cal.wall_parts(wall)
    hour_index = (parts["h"] + 1) // 2 % 12
    pillars = {
        "year": calendar["gzYear"],
        "month": calendar["gzMonth"],
        "day": calendar["gzDay"],
        "hour": cal.get_hour_gan_zhi(calendar["gzDay"][0], hour_index),
    }
    lunar = cal.get_lunar_month_day(wall)
    date = cal.wall_parts(wall + 3_600_000)
    lunar_year = date["y"] - int(date["m"] <= 2 and lunar["month"] >= 11)
    return {
        "wall": wall,
        "time": f'{calendar["solarDate"]}T{parts["h"]:02d}:{parts["mi"]:02d}:{parts["s"]:02d}+08:00',
        "pillars": pillars,
        "calendar": calendar,
        "lunar": {"year": lunar_year, **lunar},
        "hourIndex": hour_index,
    }
