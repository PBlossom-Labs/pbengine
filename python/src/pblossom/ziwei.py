"""紫微斗数本命盘。天干、地支下标均从 0 起，安星以地支为坐标，详见 docs/ziwei.md。"""

from typing import Literal

from .calendar import GAN, ZHI, MONTH_LABELS, Instant, day_label
from .chart_time import chart_time


_PALACES = "命宫 兄弟 夫妻 子女 财帛 疾厄 迁移 交友 官禄 田宅 福德 父母".split()
_LIFE_RULERS = "贪狼 巨门 禄存 文曲 廉贞 武曲 破军 武曲 廉贞 文曲 禄存 巨门".split()
_BODY_RULERS = "火星 天相 天梁 天同 文昌 天机".split()
_GROWTH = "长生 沐浴 冠带 临官 帝旺 衰 病 死 墓 绝 胎 养".split()
_DOCTORS = "博士 力士 青龙 小耗 将军 奏书 飞廉 喜神 病符 大耗 伏兵 官府".split()
_GENERALS = "将星 攀鞍 岁驿 息神 华盖 劫煞 灾煞 天煞 指背 咸池 月煞 亡神".split()
_YEARS = "岁建 晦气 丧门 贯索 官符 小耗 大耗 龙德 白虎 天德 吊客 病符".split()

# 甲到癸，每行依次为化禄、化权、化科、化忌。壬年取左辅化科。
_TRANSFORMATIONS = (
    "廉贞 破军 武曲 太阳", "天机 天梁 紫微 太阴", "天同 天机 文昌 廉贞", "太阴 天同 天机 巨门",
    "贪狼 太阴 右弼 天机", "武曲 贪狼 天梁 文曲", "太阳 武曲 太阴 天同", "巨门 太阳 文曲 文昌",
    "天梁 紫微 左辅 武曲", "破军 巨门 太阴 贪狼",
)

# 《紫微斗数全书》卷二庙旺表，子到亥。「不」为不得地，「·」为不会落入该宫。
_BRIGHTNESS = {
    "紫微": "平庙旺旺得旺庙庙旺旺得旺", "天机": "庙陷得旺利平庙陷得旺利平",
    "太阳": "陷不旺庙旺旺旺得得平不陷", "武曲": "旺庙得利庙平旺庙得利庙平",
    "天同": "旺不利平平庙陷不旺平平庙", "廉贞": "平利庙平利陷平利庙平利陷",
    "天府": "庙庙庙得庙得旺庙得旺庙得", "太阴": "庙庙旺陷陷陷不不利旺旺庙",
    "贪狼": "旺庙平利庙陷旺庙平利庙陷", "巨门": "旺不庙庙陷旺旺不庙庙陷旺",
    "天相": "庙庙庙陷得得庙得庙陷得得", "天梁": "庙旺庙庙庙陷庙旺陷得庙陷",
    "七杀": "旺庙庙旺庙平旺庙庙旺庙平", "破军": "庙旺得陷旺平庙旺得陷旺平",
    "文昌": "得庙陷利得庙陷利得庙陷利", "文曲": "得庙平旺得庙陷旺得庙陷旺",
    "擎羊": "陷庙·陷庙·陷庙·陷庙·", "陀罗": "·庙陷·庙陷·庙陷·庙陷",
    "火星": "陷得庙利陷得庙利陷得庙利", "铃星": "陷得庙利陷得庙利陷得庙利",
    "禄存": "庙·庙庙·庙庙·庙庙·庙",
}


def _bureau(stem: int, branch: int) -> dict:
    # 命宫干支纳音。天干两两分组，地支每六支循环一遍。
    element = "木金水火土"[(stem // 2 + branch % 6 // 2 + 1) % 5]
    number = 2 + "水木金土火".index(element)
    return {"name": element + "〇一二三四五六"[number] + "局", "element": element, "number": number}


def _major_stars(ziwei: int, tianfu: int) -> dict[str, int]:
    return {
        "紫微": ziwei, "天机": ziwei - 1, "太阳": ziwei - 3, "武曲": ziwei - 4,
        "天同": ziwei - 5, "廉贞": ziwei - 8,
        "天府": tianfu, "太阴": tianfu + 1, "贪狼": tianfu + 2, "巨门": tianfu + 3,
        "天相": tianfu + 4, "天梁": tianfu + 5, "七杀": tianfu + 6, "破军": tianfu + 10,
    }


def _minor_stars(stem: int, year: int, month: int, hour: int) -> dict[str, int]:
    lu = ZHI.index("寅卯巳午巳午申酉亥子"[stem])
    # year 为生年地支序号。对 4 取余依次对应申子辰、巳酉丑、寅午戌、亥卯未。
    group = year % 4
    return {
        "左辅": 4 + month, "右弼": 10 - month, "文昌": 10 - hour, "文曲": 4 + hour,
        "天魁": ZHI.index("丑子亥亥丑子丑午卯卯"[stem]), "天钺": ZHI.index("未申酉酉未申未寅巳巳"[stem]),
        "禄存": lu, "天马": ZHI.index("寅亥申巳"[group]), "擎羊": lu + 1, "陀罗": lu - 1,
        "火星": ZHI.index("寅卯丑酉"[group]) + hour, "铃星": ZHI.index("戌戌卯戌"[group]) + hour,
        "地空": 11 - hour, "地劫": 11 + hour,
    }


def _other_stars(stem: int, year: int, month: int, day: int, hour: int,
                 life: int, body: int, minor: dict[str, int]) -> dict[str, int]:
    season = (year + 1) // 3 % 4
    cut = 8 - 2 * (stem % 5)
    # 旬空只标与年干阴阳相同的一支。解神按月、年解按年，各自安放。
    return {
        "天伤": life - 7, "天使": life - 5, "天才": life + year, "天寿": body + year,
        "台辅": 6 + hour, "封诰": 2 + hour,
        "三台": minor["左辅"] + day - 1, "八座": minor["右弼"] - day + 1,
        "恩光": minor["文昌"] + day - 2, "天贵": minor["文曲"] + day - 2,
        "天刑": 9 + month, "天姚": 1 + month, "解神": 8 + 2 * (month // 2),
        "天巫": ZHI.index("巳申寅亥"[month % 4]), "天月": ZHI.index("戌巳辰寅未卯亥未寅午戌寅"[month]),
        "阴煞": 2 - 2 * month,
        "天官": ZHI.index("未辰巳寅卯酉亥酉戌午"[stem]), "天福": ZHI.index("酉申子亥卯寅午巳午巳"[stem]),
        "天厨": ZHI.index("巳午子巳午申寅午酉亥"[stem]),
        "截路": cut, "空亡": cut + 1, "旬空": year - stem - 2 + stem % 2,
        "天空": year + 1, "天哭": 6 - year, "天虚": 6 + year, "龙池": 4 + year, "凤阁": 10 - year,
        "红鸾": 3 - year, "天喜": 9 - year, "孤辰": 2 + 3 * season, "寡宿": 10 + 3 * season,
        "蜚廉": ZHI.index("申酉戌巳午未寅卯辰亥子丑"[year]), "破碎": ZHI.index("巳丑酉"[year % 3]),
        "华盖": 4 - 3 * year, "咸池": 9 - 3 * year, "天德": 9 + year, "月德": 5 + year, "年解": 10 - year,
    }


def _report(c: dict) -> str:
    lunar = c["lunar"]
    month = ("闰" if lunar["isLeap"] else "") + MONTH_LABELS[lunar["month"] - 1] + "月"
    date = month + day_label(lunar["day"])
    adjusted = f'（按{MONTH_LABELS[c["effectiveMonth"] - 1]}月安星）' if lunar["isLeap"] else ""
    lines = [
        f'紫微斗数本命盘　{c["time"]}　' + ("男" if c["gender"] == "male" else "女"),
        f'农历{c["yearPillar"]}年{date} {c["hourBranch"]}时{adjusted}　23:00 换日',
        f'命宫{c["lifePalace"]}　身宫{c["bodyPalace"]}　命主{c["lifeRuler"]}　身主{c["bodyRuler"]}'
        f'　{c["bureau"]["name"]}　大限{c["direction"]}（虚岁）',
        "生年四化　" + "　".join(f'{t["star"]}化{t["type"]}（{t["branch"]}）' for t in c["transformations"]),
    ]
    for p in c["palaces"]:
        def labels(stars):
            def label(s):
                level = p["brightness"].get(s)
                if level == "不":
                    level = "不得地"
                return s + "（" + level + "）" if level else s

            return "、".join(label(s) for s in stars)

        fields = [
            p["stem"] + p["branch"] + " " + p["name"] + ("（身宫）" if p["isBody"] else ""),
            "主星 " + labels(p["majorStars"]) if p["majorStars"] else "无主星",
            "辅星 " + labels(p["minorStars"]) if p["minorStars"] else "",
            "杂曜 " + "、".join(p["otherStars"]) if p["otherStars"] else "",
            "长生十二神 " + p["growth"], "博士十二神 " + p["doctor"], "将前 " + p["generalCycle"], "岁前 " + p["yearCycle"],
            f'大限 {p["decade"]["start"]}–{p["decade"]["end"]}', "小限 " + "、".join(map(str, p["minorAges"])),
        ]
        lines.append("　".join(filter(None, fields)))
    return "\n".join(lines)


def cast(at: Instant, *, gender: Literal["male", "female"]) -> dict:
    """按农历年、北京时间子初换日排本命盘，性别用于决定大小限等的方向。"""
    if gender not in ("male", "female"):
        raise ValueError("gender 须为 male 或 female")
    clock = chart_time(at)
    lunar, hour = clock["lunar"], clock["hourIndex"]
    # 农历年从正月初一换，不能直接借用立春换年的四柱。month 从 0 起，day 从 1 起。
    stem, year = (lunar["year"] - 4) % 10, (lunar["year"] - 4) % 12
    day = lunar["day"]
    month = (lunar["month"] - 1 + int(lunar["isLeap"] and day > 15)) % 12
    life, body = (2 + month - hour) % 12, (2 + month + hour) % 12
    tiger = (2 + 2 * stem) % 10

    def palace_stem(branch):
        return (tiger + (branch - 2) % 12) % 10

    bureau = _bureau(palace_stem(life), life)
    # 寅起商数，补数奇退偶进。天府与紫微关于寅申轴对称。
    added = -day % bureau["number"]
    quotient = (day + added) // bureau["number"]
    ziwei = (2 + quotient - 1 + (-added if added % 2 else added)) % 12
    tianfu = (4 - ziwei) % 12
    major = _major_stars(ziwei, tianfu)
    minor = _minor_stars(stem, year, month, hour)
    other = _other_stars(stem, year, month, day, hour, life, body, minor)
    positions = major | minor
    transformations = [
        {"type": kind, "star": star, "branch": ZHI[positions[star] % 12]}
        for kind, star in zip("禄权科忌", _TRANSFORMATIONS[stem].split(), strict=True)
    ]

    male = gender == "male"
    step = 1 if (stem % 2 == 0) == male else -1
    first_growth = ZHI.index("申亥巳申寅"[bureau["number"] - 2])
    first_general = ZHI.index("子酉午卯"[year % 4])
    first_minor = ZHI.index("戌未辰丑"[year % 4])
    palaces = []
    for i, branch in enumerate(ZHI):
        start = bureau["number"] + 10 * ((i - life) * step % 12)
        age = 1 + (i - first_minor) * (1 if male else -1) % 12
        palaces.append({
            "branch": branch, "stem": GAN[palace_stem(i)], "name": _PALACES[(life - i) % 12], "isBody": i == body,
            "majorStars": [], "minorStars": [], "otherStars": [], "brightness": {},
            "growth": _GROWTH[(i - first_growth) * step % 12], "doctor": _DOCTORS[(i - minor["禄存"]) * step % 12],
            "generalCycle": _GENERALS[(i - first_general) % 12], "yearCycle": _YEARS[(i - year) % 12],
            "decade": {"start": start, "end": start + 9}, "minorAges": list(range(age, 121, 12)),
        })
    for key, stars in (("majorStars", major), ("minorStars", minor), ("otherStars", other)):
        for star, position in stars.items():
            i = position % 12
            palaces[i][key].append(star)
            if star in _BRIGHTNESS:
                palaces[i]["brightness"][star] = _BRIGHTNESS[star][i]

    chart = {
        "method": "ziwei", "version": "1.0.0", "time": clock["time"], "gender": gender,
        "rules": {
            "zone": "UTC+8", "year": "农历正月初一", "day": "23:00",
            "leapMonth": "初一至十五按本月，十六起按次月，日数不变",
            "transformations": "南派，壬年左辅化科", "brightness": "《紫微斗数全书》卷二庙旺表",
            "decade": "命宫起，虚岁按局数起算，阳男阴女顺，阴男阳女逆", "minorAges": "虚岁1至120，男顺女逆",
        },
        "lunar": lunar, "effectiveMonth": month + 1, "yearPillar": GAN[stem] + ZHI[year], "hourBranch": ZHI[hour],
        "lifePalace": ZHI[life], "bodyPalace": ZHI[body], "lifeRuler": _LIFE_RULERS[life],
        "bodyRuler": _BODY_RULERS[year % 6], "bureau": bureau, "direction": "顺行" if step == 1 else "逆行",
        "placement": {
            "tigerStem": GAN[tiger], "lifePillar": GAN[palace_stem(life)] + ZHI[life],
            "addedDays": added, "quotient": quotient, "ziweiBranch": ZHI[ziwei], "tianfuBranch": ZHI[tianfu],
        },
        "transformations": transformations, "palaces": palaces,
    }
    return {**chart, "reportText": _report(chart)}
