"""子平四柱及可选十步大运。节月和起运共用 PB 的十二节表。"""

from calendar import monthrange
from datetime import datetime, timedelta

from . import calendar
from .calendar import GAN, ZHI
from .chart_time import chart_time

_CYCLE = tuple(GAN[i % 10] + ZHI[i % 12] for i in range(60))
_HIDDEN = ("癸", "己癸辛", "甲丙戊", "乙", "戊乙癸", "丙戊庚", "丁己", "己丁乙", "庚壬戊", "辛", "戊辛丁", "壬甲")
_NAYIN = (
    "海中金 炉中火 大林木 路旁土 剑锋金 山头火 涧下水 城头土 白蜡金 杨柳木 "
    "泉中水 屋上土 霹雳火 松柏木 长流水 沙中金 山下火 平地木 壁上土 金箔金 "
    "覆灯火 天河水 大驿土 钗钏金 桑柘木 大溪水 沙中土 天上火 石榴木 大海水"
).split()
_BIRTH = "亥午寅酉寅酉巳子申卯"
_STAGES = "长生 沐浴 冠带 临官 帝旺 衰 病 死 墓 绝 胎 养".split()
_GODS = "比肩 劫财 食神 伤官 偏财 正财 七杀 正官 偏印 正印".split()
_NAMES = {"year": "年柱", "month": "月柱", "day": "日柱", "hour": "时柱"}


def _ten_god(master: str, stem: str) -> str:
    a, b = GAN.index(master), GAN.index(stem)
    relation = (b // 2 - a // 2) % 5
    return _GODS[2 * relation + ((a ^ b) & 1)]


def _describe(gz: str, master: str, day: bool = False) -> dict:
    stem, branch = gz
    index = _CYCLE.index(gz)
    i, j = GAN.index(master), ZHI.index(branch)
    steps = (j - ZHI.index(_BIRTH[i])) * (-1 if i % 2 else 1)
    first = index - index % 10
    return {
        "ganZhi": gz, "stemElement": "木火土金水"[GAN.index(stem) // 2], "branchElement": "水土木木土火火土金金土水"[j],
        "stemGod": "日主" if day else _ten_god(master, stem),
        "hidden": [
            {"stem": x, "element": "木火土金水"[GAN.index(x) // 2], "god": _ten_god(master, x)}
            for x in _HIDDEN[j]
        ],
        "naYin": _NAYIN[index // 2], "growth": _STAGES[steps % 12],
        "xun": _CYCLE[first], "voidBranches": [ZHI[(first + 10) % 12], ZHI[(first + 11) % 12]],
    }


def _add_months(date: datetime, count: int) -> datetime:
    years, month = divmod(date.month - 1 + count, 12)
    year = date.year + years
    last = monthrange(year, month + 1)[1]
    return date.replace(year=year, month=month + 1, day=min(date.day, last))


def _beijing(date: datetime) -> str:
    return date.strftime("%Y-%m-%dT%H:%M:%S+08:00")


def _luck_cycles(wall: int, pillars: dict, gender: str, prev: tuple, nex: tuple) -> dict:
    yang_year = GAN.index(pillars["year"][0]) % 2 == 0
    step = 1 if yang_year == (gender == "male") else -1
    name, reference = nex if step == 1 else prev
    # 先把生日与交节截到同一精度。三日折一年，余一分钟折两小时。
    birth = wall // 60_000 * 60_000
    minutes = abs(reference - birth) // 60_000
    years, remainder = divmod(minutes, 4320)
    months, remainder = divmod(remainder, 360)
    days, remainder = divmod(remainder, 12)
    hours = 2 * remainder
    start = _add_months(_add_months(calendar._wall_datetime(birth), years * 12), months) + timedelta(days=days, hours=hours)
    offset = _CYCLE.index(pillars["month"])
    decades = [
        {
            "start": _beijing(_add_months(start, i * 120)),
            "endExclusive": _beijing(_add_months(start, (i + 1) * 120)),
            **_describe(_CYCLE[(offset + step * (i + 1)) % 60], pillars["day"][0]),
        }
        for i in range(10)
    ]
    return {
        "direction": "顺行" if step == 1 else "逆行", "reference": name,
        "minutes": minutes, "startAge": {"years": years, "months": months, "days": days, "hours": hours},
        "start": _beijing(start), "decades": decades,
    }


def _report(chart: dict) -> str:
    start, end = chart["monthStart"], chart["monthEnd"]
    rows = [
        "八字四柱　" + chart["time"],
        f'日主 {chart["dayMaster"]}　{start["name"]} {start["time"][:16].replace("T", " ")} 至 '
        f'{end["name"]} {end["time"][:16].replace("T", " ")}',
    ]
    for key, label in _NAMES.items():
        d = chart["details"][key]
        hidden = " ".join(x["stem"] + "·" + x["god"] for x in d["hidden"])
        rows.append("　".join((label, d["ganZhi"], d["stemGod"], "藏 " + hidden, d["naYin"], d["growth"],
                             d["xun"] + "旬 " + "".join(d["voidBranches"]) + "空")))
    if luck := chart["luck"]:
        a = luck["startAge"]
        gender = "男" if chart["gender"] == "male" else "女"
        rows.append(f'{gender}　大运{luck["direction"]}　{a["years"]}年{a["months"]}月'
                    f'{a["days"]}日{a["hours"]}时起运　{luck["start"]}')
        rows.append("　".join(x["start"][:4] + " " + x["ganZhi"] for x in luck["decades"]))
    return "\n".join(rows)


def cast(at: calendar.Instant, *, gender: str | None = None) -> dict:
    """给定带时区的时刻排四柱，传入 male 或 female 时一并算起运和大运。"""
    if gender not in (None, "male", "female"):
        raise ValueError("gender 须为 male 或 female，省略时不排大运")
    clock = chart_time(at)
    wall, pillars = clock["wall"], clock["pillars"]
    master = pillars["day"][0]
    prev, nex = calendar._jie_pair(wall)
    chart = {
        "method": "bazi", "version": "1.0.0", "time": clock["time"], "gender": gender,
        "pillars": pillars, "dayMaster": master,
        "rules": {"zone": "UTC+8", "year": "立春", "month": "十二节·按分", "day": "23:00",
                  "growth": "日干起长生，阳顺阴逆，土随火", "luck": "阳男阴女顺，阴男阳女逆，三日折一年，按分"},
        "monthStart": {"name": prev[0], "time": _beijing(calendar._wall_datetime(prev[1]))},
        "monthEnd": {"name": nex[0], "time": _beijing(calendar._wall_datetime(nex[1]))},
        "details": {key: _describe(pillars[key], master, key == "day") for key in _NAMES},
        "luck": None if gender is None else _luck_cycles(wall, pillars, gender, prev, nex),
    }
    chart["reportText"] = _report(chart)
    return chart
