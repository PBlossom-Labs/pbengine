"""时家奇门，转盘拆补法。只返回可复算的盘面。"""

from .calendar import GAN, ZHI, Instant
from .chart_time import chart_time


# 每行由节气决定，三列依次为上、中、下元。
YANG = {
    "冬至": "174", "小寒": "285", "大寒": "396", "立春": "852", "雨水": "963", "惊蛰": "174",
    "春分": "396", "清明": "417", "谷雨": "528", "立夏": "417", "小满": "528", "芒种": "639",
}
YIN = {
    "夏至": "936", "小暑": "825", "大暑": "714", "立秋": "258", "处暑": "147", "白露": "936",
    "秋分": "714", "寒露": "693", "霜降": "582", "立冬": "693", "小雪": "582", "大雪": "471",
}
CYCLE = tuple(GAN[i % 10] + ZHI[i % 12] for i in range(60))
HIDDEN = dict(zip(CYCLE[::10], "戊己庚辛壬癸"))
RING = (1, 8, 3, 4, 9, 2, 7, 6)
DEITIES = ("值符", "螣蛇", "太阴", "六合", "白虎", "玄武", "九地", "九天")
NUMERALS = "〇一二三四五六七八九"
# 宫数直接作下标。中五天禽随天芮转，不另设门。
NAMES = "〇坎坤震巽中乾兑艮离"
STARS = (None, "天蓬", "天芮", "天冲", "天辅", "天禽", "天心", "天柱", "天任", "天英")
DOORS = (None, "休门", "死门", "伤门", "杜门", None, "开门", "惊门", "生门", "景门")
HOMES = (
    ("北", "水", "子"), ("西南", "土", "未申"), ("东", "木", "卯"),
    ("东南", "木", "辰巳"), ("中央", "土", ""), ("西北", "金", "戌亥"),
    ("西", "金", "酉"), ("东北", "土", "丑寅"), ("南", "火", "午"),
)


def _host(palace):
    return 2 if palace == 5 else palace


def _voids(pillar):
    first = CYCLE.index(pillar) // 10 * 10
    return [ZHI[(first + 10) % 12], ZHI[(first + 11) % 12]]


def _origins(start, target):
    """把原位 start 转到 target，返回各宫的星或门来自哪一宫。"""
    shift = (RING.index(target) - RING.index(start)) % 8
    return dict(zip(RING[shift:] + RING[:shift], RING))


def _rotate(earth, step, xun_palace, zhi_fu, zhi_shi, void_branches, horse):
    stars = _origins(_host(xun_palace), zhi_fu["palace"])
    doors = _origins(_host(xun_palace), zhi_shi["palace"])
    # 阴遁只逆排八神，外圈星、门各自的相对次序不变。
    first = RING.index(zhi_fu["palace"])
    deities = {RING[(first + step * i) % 8]: name for i, name in enumerate(DEITIES)}
    palaces = []
    for number, (direction, element, branches) in enumerate(HOMES, 1):
        heaven_origin = stars.get(number)
        door_origin = doors.get(number)
        palaces.append({
            "number": number, "name": NAMES[number], "direction": direction,
            "element": element, "branches": list(branches),
            "earthStem": earth[number], "earthGuest": earth[5] if number == 2 else None,
            "heavenOrigin": heaven_origin, "heavenStem": earth.get(heaven_origin),
            "heavenGuest": earth[5] if heaven_origin == 2 else None,
            "star": STARS[heaven_origin] if heaven_origin else None,
            "starGuest": STARS[5] if heaven_origin == 2 else None,
            "doorOrigin": door_origin, "door": DOORS[door_origin] if door_origin else None,
            "deity": deities.get(number),
            "voidBranches": [b for b in void_branches if b in branches], "horse": horse in branches,
        })
    return palaces


def _location(n):
    return NAMES[n] + NUMERALS[n] + "宫" + ("，寄坤二宫" if n == 5 else "")


def _report(c):
    p = c["pillars"]
    fu, shi = c["zhiFu"], c["zhiShi"]
    rows = [
        f'时家奇门 · 转盘拆补法　{c["time"]}',
        f'{p["year"]}年 {p["month"]}月 {p["day"]}日 {p["hour"]}时',
        f'{c["solarTerm"]}{c["yuan"]}（{c["termStart"]}交节）　{c["dun"]}{NUMERALS[c["ju"]]}局　符头{c["fuTou"]}',
        f'时旬首{c["xunShou"]}遁{c["hiddenStem"]}，在地盘{_location(c["xunPalace"])}',
        f'值符{fu["name"]}落{_location(fu["rawPalace"])}　值使{shi["name"]}落{_location(shi["rawPalace"])}',
        f'时旬空亡{"".join(c["voidBranches"])}　驿马在{c["horse"]}',
    ]
    for palace in c["palaces"]:
        if palace["number"] == 5:
            rows.append(f'中五宫　地盘{palace["earthStem"]}寄坤二宫，天禽随天芮')
            continue
        fields = [
            _location(palace["number"]), palace["deity"],
            palace["star"] + ("、" + palace["starGuest"] if palace["starGuest"] else ""), palace["door"],
            "天盘" + palace["heavenStem"] + (f'（寄{palace["heavenGuest"]}）' if palace["heavenGuest"] else ""),
            "地盘" + palace["earthStem"] + (f'（寄{palace["earthGuest"]}）' if palace["earthGuest"] else ""),
        ]
        if palace["voidBranches"]:
            fields.append("".join(palace["voidBranches"]) + "空")
        if palace["horse"]:
            fields.append("驿马")
        rows.append("　".join(fields))
    return "\n".join(rows)


def cast(at: Instant) -> dict:
    """按北京时间定四柱、节气、元局及九宫，晚子时换日不提前换气。"""
    moment = chart_time(at)
    pillars, calendar = moment["pillars"], moment["calendar"]
    solar_term = calendar["jieqiPrevName"]
    term_start = calendar["jieqiPrev"].removeprefix(solar_term + " ")
    fu_tou = CYCLE[CYCLE.index(pillars["day"]) // 5 * 5]
    yuan_index = next(i for i, group in enumerate(("子午卯酉", "寅申巳亥", "辰戌丑未")) if fu_tou[1] in group)
    yuan = ("上元", "中元", "下元")[yuan_index]
    step = 1 if solar_term in YANG else -1
    ju = int((YANG if step == 1 else YIN)[solar_term][yuan_index])
    earth = {(ju - 1 + step * i) % 9 + 1: stem for i, stem in enumerate("戊己庚辛壬癸丁丙乙")}
    locations = {stem: n for n, stem in earth.items()}

    xun_index, offset = divmod(CYCLE.index(pillars["hour"]), 10)
    xun_shou = CYCLE[xun_index * 10]
    hidden_stem = HIDDEN[xun_shou]
    xun_palace = locations[hidden_stem]
    star_target = locations[hidden_stem if offset == 0 else pillars["hour"][0]]
    # 先从旬首原宫顺逆飞数，最后才处理落五寄坤。
    door_target = (xun_palace - 1 + step * offset) % 9 + 1
    zhi_fu = {"name": STARS[xun_palace], "rawPalace": star_target, "palace": _host(star_target)}
    zhi_shi = {"name": DOORS[_host(xun_palace)], "rawPalace": door_target, "palace": _host(door_target)}
    pillar_voids = {key: _voids(value) for key, value in pillars.items()}
    void_branches = pillar_voids["hour"].copy()
    horse = "寅亥申巳"[moment["hourIndex"] % 4]
    chart = {
        "method": "qimen", "version": "1.0.0", "time": moment["time"], "pillars": pillars,
        "rules": {
            "zone": "UTC+8", "year": "立春", "month": "十二节·按分", "day": "23:00",
            "school": "时家转盘", "ju": "拆补法，按交节分钟换气，按日符头定元",
            "center": "中五寄坤二，天禽随天芮。旬首在五时值使从五起数，落五才寄二", "void": "时旬", "horse": "时支驿马",
        },
        "solarTerm": solar_term, "termStart": term_start, "yuan": yuan, "fuTou": fu_tou,
        "dun": "阳遁" if step == 1 else "阴遁", "ju": ju,
        "xunShou": xun_shou, "hiddenStem": hidden_stem, "xunPalace": xun_palace, "doorSteps": offset,
        "doorDirection": "顺行" if step == 1 else "逆行",
        "zhiFu": zhi_fu, "zhiShi": zhi_shi, "pillarVoids": pillar_voids, "voidBranches": void_branches,
        "horse": horse, "palaces": _rotate(earth, step, xun_palace, zhi_fu, zhi_shi, void_branches, horse),
    }
    chart["reportText"] = _report(chart)
    return chart
