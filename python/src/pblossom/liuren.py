"""大六壬排盘。"""

from datetime import datetime, timezone
from math import cos, floor, isfinite, pi, sin, trunc

from . import calendar

GAN = "甲乙丙丁戊己庚辛壬癸"
ZHI = "子丑寅卯辰巳午未申酉戌亥"
WUXING = {
    **dict(zip(GAN, "木木火火土土金金水水")),
    **dict(zip(ZHI, "水土木木土火火土金金土水")),
}
SHENG = dict(zip("木火土金水", "火土金水木"))
KE = dict(zip("木土水火金", "土水火金木"))
GAN_HOME = dict(zip(GAN, "寅辰巳未巳未申戌亥丑"))
NOBLE_DAY_NIGHT = dict(zip(GAN, (
    "丑未", "子申", "亥酉", "亥酉", "丑未", "子申", "丑未", "午寅", "巳卯", "巳卯",
)))
GENERAL_ORDER = "贵蛇雀合勾龙空虎常玄阴后"
GENERAL_NAMES = dict(zip(GENERAL_ORDER, (
    "贵人", "螣蛇", "朱雀", "六合", "勾陈", "青龙", "天空", "白虎", "太常", "玄武", "太阴", "天后",
)))
XUN_EMPTY = dict(zip(("甲子", "甲戌", "甲申", "甲午", "甲辰", "甲寅"),
                      ("戌亥", "申酉", "午未", "辰巳", "寅卯", "子丑")))
YANG = frozenset(GAN[::2] + ZHI[::2])
XING = dict(zip(ZHI, "卯戌巳子辰申午丑寅酉未亥"))
CHONG = dict(zip(ZHI, ZHI[6:] + ZHI[:6]))
GAN_HE = dict(zip(GAN, GAN[5:] + GAN[:5]))
SANHE_NEXT = dict(zip(ZHI, "辰巳午未申酉戌亥子丑寅卯"))
YIMA = dict(zip(ZHI, "寅亥申巳寅亥申巳寅亥申巳"))
MENG = frozenset("寅申巳亥")
ZHONG = frozenset("子午卯酉")
MONTH_GENERALS = "戌酉申未午巳辰卯寅丑子亥"
ZHONGQI = ("春分", "谷雨", "小满", "夏至", "大暑", "处暑", "秋分", "霜降", "小雪", "冬至", "大寒", "雨水")
ELEMENT_CLASS = dict(zip("木火土金水", ("wood", "fire", "earth", "gold", "water")))
STEMS_AT_BRANCH = {branch: [stem for stem in GAN if GAN_HOME[stem] == branch] for branch in ZHI}
DAY_MS = 86_400_000
BEIJING_OFFSET_MS = 8 * 3_600_000


def _wall_datetime(wall):
    return datetime.fromtimestamp(wall / 1000, timezone.utc)


def _true_solar_time(wall, longitude):
    # Spencer 1971 时差近似，与现行 PB 使用同一计算次序。
    day_of_year = _wall_datetime(wall).timetuple().tm_yday
    angle = pi / 180 * (360 / 365) * (day_of_year - 81)
    equation = 9.87 * sin(2 * angle) - 7.53 * cos(angle) - 1.5 * sin(angle)
    return trunc(wall + ((longitude - 120) * 4 + equation) * 60_000)


def _month_general(wall):
    info = calendar.get_zhongqi_info(wall)
    if info:
        return MONTH_GENERALS[info["sectorIndex"]], info["prevText"], info["nextText"]
    # 历表缺项时，沿用 JS 的简化太阳黄经计算。
    epoch = datetime(2000, 1, 1, 12, tzinfo=timezone.utc).timestamp() * 1000
    day = (wall - BEIJING_OFFSET_MS - epoch) / DAY_MS
    mean = (280.46646 + 0.9856474 * day) % 360
    anomaly = (357.52911 + 0.98560028 * day) % 360 * pi / 180
    correction = 1.914602 * sin(anomaly) + 0.019993 * sin(2 * anomaly) + 0.000289 * sin(3 * anomaly)
    index = floor(((mean + correction) % 360) / 30)
    return MONTH_GENERALS[index], ZHONGQI[index], ZHONGQI[(index + 1) % 12]


def relative(day_gan, branch):
    """某干支对日干的六亲。"""
    day, other = WUXING[day_gan], WUXING[branch]
    if day == other:
        return "兄弟"
    if SHENG[other] == day:
        return "父母"
    if SHENG[day] == other:
        return "子孙"
    if KE[day] == other:
        return "妻财"
    return "官鬼"


def _relation(upper, lower):
    upper, lower = WUXING[upper], WUXING[lower]
    if upper == lower:
        return "比和"
    if KE[upper] == lower:
        return "上克下"
    if KE[lower] == upper:
        return "下贼上"
    if SHENG[upper] == lower:
        return "上生下"
    return "下生上"


def _lessons(day_stem, day_branch, sky):
    stem_home = GAN_HOME[day_stem]
    stem_upper = sky[stem_home]
    branch_upper = sky[day_branch]
    lessons = (
        ("壹", day_stem, stem_home, stem_upper),
        ("貳", stem_upper, stem_upper, sky[stem_upper]),
        ("叁", day_branch, day_branch, branch_upper),
        ("肆", branch_upper, branch_upper, sky[branch_upper]),
    )
    return [
        {
            "name": name, "subject": subject, "lower": lower, "upper": upper,
            "lowerElement": WUXING[subject], "upperElement": WUXING[upper],
            "upperElementClass": ELEMENT_CLASS[WUXING[upper]], "relation": _relation(upper, subject),
        }
        for name, subject, lower, upper in lessons
    ]


def _harm_depth(lesson, she_hai):
    start = ZHI.index(lesson["lower"])
    home = ZHI.index(lesson["upper"])
    upper_element = WUXING[lesson["upper"]]
    # PB 不计起点，只数上神受克。《大六壬探原》卷上推演篇计起点并区分贼克方向。
    # 两法都不计本家，地支和寄干分别计。
    include_start = she_hai == "tanyuan"
    upper_attacks = include_start and lesson["relation"] == "上克下"
    depth = 0
    for step in range(0 if include_start else 1, (home - start) % 12):
        branch = ZHI[(start + step) % 12]
        for sign in [branch, *STEMS_AT_BRANCH[branch]]:
            element = WUXING[sign]
            depth += KE[upper_element] == element if upper_attacks else KE[element] == upper_element
    return depth


def _select_initial(candidates, day_is_yang, kinds, she_hai):
    # 先分贼克，再按上神数候选。四课原位保留，深浅相等时仍按干支先后取用。
    if len({lesson["upper"] for lesson in candidates}) == 1:
        return candidates[0]["upper"]
    same_polarity = [lesson for lesson in candidates if (lesson["upper"] in YANG) == day_is_yang]
    if len({lesson["upper"] for lesson in same_polarity}) == 1:
        kinds.append("比用")
        return same_polarity[0]["upper"]
    kinds.append("涉害")
    pool = same_polarity or candidates
    depths = [_harm_depth(lesson, she_hai) for lesson in pool]
    deepest = max(depths)
    pool = [lesson for lesson, depth in zip(pool, depths) if depth == deepest]
    for priority in (MENG, ZHONG):
        preferred = [lesson for lesson in pool if lesson["lower"] in priority]
        if preferred:
            pool = preferred
            break
    preferred_names = "壹貳" if day_is_yang else "叁肆"
    preferred = next((lesson for lesson in pool if lesson["name"] in preferred_names), pool[0])
    return preferred["upper"]


def _transmission_branches(day_stem, day_branch, lessons, sky, earth, she_hai):
    kinds = []
    is_yang = day_stem in YANG
    beike = [lesson for lesson in lessons if lesson["relation"] == "下贼上"]
    yuanshou = [lesson for lesson in lessons if lesson["relation"] == "上克下"]
    stem_upper, branch_upper = lessons[0]["upper"], lessons[2]["upper"]

    if all(sky[branch] == branch for branch in ZHI):
        kinds.append("伏吟课")
        if beike or yuanshou:
            initial = _select_initial(beike or yuanshou, is_yang, kinds, she_hai)
        else:
            initial = GAN_HOME[day_stem] if is_yang else day_branch
        middle = XING[initial]
        if middle == initial:
            middle = branch_upper if initial == stem_upper else stem_upper
        final = XING[middle]
        if final in (middle, initial):
            final = CHONG[middle]
        if middle == initial:
            kinds.append("自任")
        return (initial, middle, final), kinds

    if all(sky[branch] == CHONG[branch] for branch in ZHI):
        kinds.append("返吟课")
        if beike or yuanshou:
            initial = _select_initial(beike or yuanshou, is_yang, kinds, she_hai)
            return (initial, CHONG[initial], initial), kinds
        kinds.append("井栏射")
        return (YIMA[day_branch], branch_upper, stem_upper), kinds

    if beike or yuanshou:
        kinds.append("重审课" if beike else "元首课")
        initial = _select_initial(beike or yuanshou, is_yang, kinds, she_hai)
        return (initial, sky[initial], sky[sky[initial]]), kinds

    def bazhuan():
        upper, offset = (stem_upper, 2) if is_yang else (lessons[3]["upper"], -2)
        return (ZHI[(ZHI.index(upper) + offset) % 12], stem_upper, stem_upper), ["八专课"]

    # 干支同位的无克课先用八专，早于遥克。
    if GAN_HOME[day_stem] == day_branch:
        return bazhuan()

    day_element = WUXING[day_stem]
    hushi = [lesson for lesson in lessons if KE[WUXING[lesson["upper"]]] == day_element]
    haoshi = [lesson for lesson in lessons if KE[day_element] == WUXING[lesson["upper"]]]
    if hushi or haoshi:
        kinds = ["遥克课", "蒿矢" if hushi else "弹射"]
        initial = _select_initial(hushi or haoshi, is_yang, kinds, she_hai)
        return (initial, sky[initial], sky[sky[initial]]), kinds

    distinct = {(lesson["lower"], lesson["upper"]) for lesson in lessons}
    if len(distinct) == 4:
        branches = (sky["酉"], branch_upper, stem_upper) if is_yang else (earth["酉"], stem_upper, branch_upper)
        return branches, ["昴星课"]
    if len(distinct) == 3:
        initial = sky[GAN_HOME[GAN_HE[day_stem]]] if is_yang else SANHE_NEXT[day_branch]
        return (initial, stem_upper, stem_upper), ["别责课"]
    return bazhuan()


def _generals(day_stem, hour_branch, earth, noble_mode):
    is_day = hour_branch in "卯辰巳午未申" if noble_mode is None else noble_mode == "day"
    noble = NOBLE_DAY_NIGHT[day_stem][0 if is_day else 1]
    noble_earth = earth[noble]
    direction = -1 if noble_earth in "巳午未申酉戌" else 1
    start = ZHI.index(noble)
    generals = {ZHI[(start + direction * offset) % 12]: general
                for offset, general in enumerate(GENERAL_ORDER)}
    return generals, "昼贵" if is_day else "夜贵", noble, noble_earth


def build_report(data):
    """以现行网页的一行一项格式输出可以复制的大六壬盘。"""
    cal, chart = data["calendar"], data["liuren"]
    names = {row["heaven"]: GENERAL_NAMES[row["general"]] for row in chart["twelveGenerals"]}
    plate = "　".join(f'{row["heaven"]}临{row["earth"]}（{names[row["heaven"]]}）'
                       for row in chart["heavenEarthPlate"])
    lessons = "　".join(f'{row["name"]} {row["subject"]}上{row["upper"]}'
                         f'{GENERAL_NAMES[row["general"]]}（{row["relation"]}）'
                         for row in chart["fourLessons"])
    transmissions = "　".join(f'{row["name"][0]} {row["display"]} {row["sixRelative"]} {GENERAL_NAMES[row["general"]]}'
                               for row in chart["threeTransmissions"])
    solar = ""
    if cal["trueSolarTime"]:
        clock = cal["trueSolarTime"]
        if clock[:10] == cal["solar"][:10]:
            clock = clock[11:]
        side = "西经" if cal["longitude"] < 0 else "东经"
        solar = f'（真太阳时 {clock}，{side}{abs(cal["longitude"]):.2f}°）'

    def mark(key):
        return "（覆写）" if chart[key + "Overridden"] else ""

    lines = [
        "大六壬", f'北京时间：{cal["solar"]}{solar}', f'干支：{cal["ganzhi"]}',
        f'月将：{chart["monthGeneral"]}将{mark("monthGeneral")}　占时：{chart["hourBranch"]}时{mark("hourBranch")}　'
        f'贵人：{chart["nobleMode"]} {chart["nobleBranch"]}，落地盘 {chart["nobleEarth"]}{mark("nobleMode")}',
        f'旬空：{chart["xun"]}旬，{chart["emptyBranches"]}空',
        ('涉害取法：《大六壬探原》（计起点，按贼克方向数）' if chart.get("sheHai") == "tanyuan"
         else '涉害取法：PB（不计起点，只数上神受克）'),
        f'课体：{"、".join(chart["courseTypes"]) or "未识别"}',
        f"天地盘：{plate}", f"四课：{lessons}", f"三传：{transmissions}",
    ]
    if data["question"]:
        lines.append(f'备注：{data["question"]}')
    return "\n".join(lines)


def _valid_override(value, values, label):
    if value is not None and (not isinstance(value, str) or value not in values):
        raise ValueError(f"{label}无效。")


def _perform(wall, *, longitude=None, month_general=None, hour_branch=None, noble_mode=None,
             she_hai="pb", question=""):
    _valid_override(month_general, tuple(ZHI), "月将")
    _valid_override(hour_branch, tuple(ZHI), "占时")
    _valid_override(noble_mode, ("day", "night"), "昼夜贵人")
    if she_hai not in ("pb", "tanyuan"):
        raise ValueError("涉害取法须为 pb 或 tanyuan")
    time = _wall_datetime(wall)
    if longitude is not None:
        if (not isinstance(longitude, (int, float)) or isinstance(longitude, bool)
                or not isfinite(longitude) or not -180 <= longitude <= 180):
            raise ValueError("经度须在 -180 至 180 之间。")
        wall = _true_solar_time(wall, longitude)
    actual = _wall_datetime(wall)
    hour = hour_branch or ZHI[((actual.hour + 1) // 2) % 12]
    info = calendar.get_calendar_info(wall)
    day_stem, day_branch = info["gzDay"]
    hour_gz = calendar.get_hour_gan_zhi(day_stem, ZHI.index(hour))
    default_general, prev_qi, next_qi = _month_general(wall)
    month = month_general or default_general
    shift = ZHI.index(month) - ZHI.index(hour)
    sky = {branch: ZHI[(index + shift) % 12] for index, branch in enumerate(ZHI)}
    earth = {upper: lower for lower, upper in sky.items()}
    lessons = _lessons(day_stem, day_branch, sky)
    branches, kinds = _transmission_branches(day_stem, day_branch, lessons, sky, earth, she_hai)
    generals, mode, noble, noble_earth = _generals(day_stem, hour, earth, noble_mode)
    xun_start = (ZHI.index(day_branch) - GAN.index(day_stem)) % 12
    xun = "甲" + ZHI[xun_start]
    hidden = [{"stem": stem, "branch": ZHI[(xun_start + index) % 12],
               "ganzhi": stem + ZHI[(xun_start + index) % 12]} for index, stem in enumerate(GAN)]
    hidden_by_branch = {row["branch"]: row["stem"] for row in hidden}
    for lesson in lessons:
        lesson["general"] = generals[lesson["upper"]]
    transmissions = []
    for name, branch in zip(("初传", "中传", "末传"), branches):
        stem = hidden_by_branch.get(branch, "")
        transmissions.append({
            "name": name, "branch": branch, "stem": stem, "ganzhi": stem + branch,
            "display": (stem or "空") + branch, "isEmpty": not stem, "element": WUXING[branch],
            "sixRelative": relative(day_stem, branch), "general": generals[branch], "earth": earth[branch],
        })
    plate = [{"earth": lower, "heaven": upper, "heavenElement": WUXING[upper]} for lower, upper in sky.items()]
    rows = [dict(row, heavenElementClass=ELEMENT_CLASS[row["heavenElement"]], general=generals[row["heaven"]])
            for row in plate]
    data = {
        "question": (question or "").strip(),
        "calendar": {
            "solar": time.strftime("%Y-%m-%d %H:%M:%S"),
            "trueSolarTime": actual.strftime("%Y-%m-%d %H:%M:%S") if longitude is not None else None,
            "longitude": floor(longitude * 100 + 0.5) / 100 if longitude is not None else None,
            "lunar": f'{info["lunar"]} {hour}时', "jieqiPrev": prev_qi, "jieqiNext": next_qi,
            "ganzhi": f'{info["gzYear"]}年 {info["gzMonth"]}月 {day_stem}{day_branch}日 {hour_gz}时',
        },
        "liuren": {
            "sheHai": she_hai,
            "monthGeneral": month, "monthGeneralOverridden": month_general is not None,
            "hourBranch": hour, "hourBranchOverridden": hour_branch is not None,
            "nobleMode": mode, "nobleModeOverridden": noble_mode is not None,
            "nobleBranch": noble, "nobleEarth": noble_earth, "xun": xun,
            "emptyBranches": XUN_EMPTY[xun], "hiddenStems": hidden, "heavenEarthPlate": plate,
            "fourLessons": lessons, "threeTransmissions": transmissions, "twelveGenerals": rows, "courseTypes": kinds,
        },
    }
    data["reportText"] = build_report(data)
    return data


def perform_liuren(params):
    """接受与现行 JavaScript 相同的北京时间字段，仅排盘。"""
    date_value, clock = params["dateStr"], params["timeStr"]
    wall = int(datetime.fromisoformat(f"{date_value}T{clock}").replace(tzinfo=timezone.utc).timestamp() * 1000)
    overrides = params.get("overrides") or {}
    return _perform(
        wall, longitude=params.get("longitude"), month_general=overrides.get("monthGeneral"),
        hour_branch=overrides.get("hourBranch"), noble_mode=overrides.get("nobleMode"),
        she_hai=overrides.get("sheHai", "pb"), question=params.get("question", ""),
    )


def cast(at, *, longitude=None, month_general=None, hour_branch=None, noble_mode=None,
         she_hai="pb", question=""):
    """按明确的瞬间排盘，涉害默认沿用 PB 取法，tanyuan 按《大六壬探原》取用。"""
    wall = calendar.instant_to_wall(at)
    calendar.check_supported_wall(wall, longitude=longitude)
    # 与 JavaScript 入口和记录中的北京时间一致。先取到整秒，再做真太阳时校正。
    wall = wall // 1000 * 1000
    return _perform(
        wall, longitude=longitude, month_general=month_general,
        hour_branch=hour_branch, noble_mode=noble_mode, she_hai=she_hai, question=question,
    )
