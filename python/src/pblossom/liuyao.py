"""六爻纳甲基础盘。原始爻值和两卦的爻表都从初爻排到上爻。"""

from .calendar import GAN, ZHI
from .chart_time import chart_time
from .liuren import WUXING
from .meihua import TABLES, TRIGRAMS, YAO_TO_NUM


SPIRITS = ("青龙", "朱雀", "勾陈", "螣蛇", "白虎", "玄武")
FIRST_SPIRIT = (0, 0, 1, 1, 2, 3, 4, 4, 5, 5)
LINE_NAMES = ("初爻", "二爻", "三爻", "四爻", "五爻", "上爻")
VALUES = {"6": "老阴", "7": "少阳", "8": "少阴", "9": "老阳"}

# 每卦的内外两干，以及初爻至上爻六支。爻的五行取自地支。
NAJIA = {
    "乾": ("甲壬", "子寅辰午申戌"), "坤": ("乙癸", "未巳卯丑亥酉"),
    "震": ("庚庚", "子寅辰午申戌"), "巽": ("辛辛", "丑亥酉未巳卯"),
    "坎": ("戊戊", "寅辰午申戌子"), "离": ("己己", "卯丑亥酉未巳"),
    "艮": ("丙丙", "辰午申戌子寅"), "兑": ("丁丁", "巳卯丑亥酉未"),
}


def _build_palaces():
    # 每一步在前一步上翻爻。五世返四为游魂，再还原整个内卦为归魂。
    steps = (
        ("本宫", 6, ()), ("一世", 1, (1,)), ("二世", 2, (2,)), ("三世", 3, (3,)),
        ("四世", 4, (4,)), ("五世", 5, (5,)), ("游魂", 4, (4,)), ("归魂", 3, (1, 2, 3)),
    )
    palaces = {}
    for trigram in TRIGRAMS.values():
        bits = trigram["yao"] * 2
        for stage, shi, flips in steps:
            for n in flips:
                bits[n - 1] ^= 1
            palaces[tuple(bits)] = {
                "palace": trigram["name"], "palaceElement": trigram["element"],
                "stage": stage, "shi": shi, "ying": (shi + 2) % 6 + 1,
            }
    return palaces


PALACES = _build_palaces()


def _relative(base, element):
    if base == element:
        return "兄弟"
    if TABLES["generates"][element] == base:
        return "父母"
    if TABLES["generates"][base] == element:
        return "子孙"
    if TABLES["controls"][base] == element:
        return "妻财"
    return "官鬼"


def _assign(trigram, i, base, void_branches):
    stems, branches = NAJIA[trigram]
    stem, branch = stems[i // 3], branches[i]
    element = WUXING[branch]
    return {
        "stem": stem, "branch": branch, "ganZhi": stem + branch, "element": element,
        "relative": _relative(base, element), "isVoid": branch in void_branches,
    }


def _hexagram(bits, base, first_spirit, void_branches):
    lower, upper = YAO_TO_NUM[bits[:3]], YAO_TO_NUM[bits[3:]]
    lower_name, upper_name = TRIGRAMS[str(lower)]["name"], TRIGRAMS[str(upper)]["name"]
    palace = PALACES[bits]
    lines = []
    for i, bit in enumerate(bits):
        lines.append({
            "number": i + 1, "isYang": bool(bit),
            **_assign(lower_name if i < 3 else upper_name, i, base, void_branches),
            "spirit": SPIRITS[(first_spirit + i) % 6],
            "role": "世" if i + 1 == palace["shi"] else "应" if i + 1 == palace["ying"] else "",
        })
    return {
        **TABLES["hexagrams"][f"{upper}-{lower}"], "upperName": upper_name, "lowerName": lower_name,
        **palace, "lines": lines,
    }


def _report_text(chart):
    def title(h):
        return f'{h["name"]}（{h["palace"]}宫{h["palaceElement"]}，{h["stage"]}）'

    def label(line):
        void = "（空）" if line["isVoid"] else ""
        role = " " + line["role"] if line.get("role") else ""
        return line["relative"] + line["ganZhi"] + line["element"] + void + role

    pillars = chart["pillars"]
    original, changed, moving_lines = chart["original"], chart["changed"], chart["movingLines"]
    rows = [
        "六爻纳甲　" + chart["time"],
        f'{pillars["year"]}年 {pillars["month"]}月 {pillars["day"]}日 {pillars["hour"]}时',
        f'月建 {chart["monthBranch"]}　日辰 {pillars["day"]}　{chart["xun"]}旬　旬空 ' + "".join(chart["voidBranches"]),
        "爻值（初至上）　" + " ".join(map(str, chart["inputLines"])),
        "本卦　" + title(original),
    ]
    if moving_lines:
        rows.append(f'变卦　{title(changed)}　六亲按本卦{original["palace"]}宫{original["palaceElement"]}')
        rows.append("动爻　" + "、".join(LINE_NAMES[n - 1] for n in moving_lines))
    else:
        rows.append("静卦，六爻不变")
    for i in range(5, -1, -1):
        a, b = original["lines"][i], changed["lines"][i]
        row = f'{LINE_NAMES[i]}　{a["spirit"]}　{VALUES[str(a["value"])]}' + ("动 " if a["isChanging"] else " ") + label(a)
        if a["hidden"]:
            row += "　伏 " + label(a["hidden"])
        if moving_lines:
            row += " ｜ " + ("阳 " if b["isYang"] else "阴 ") + label(b)
        rows.append(row)
    return "\n".join(rows)


def cast(lines, at):
    """依次输入初爻至上爻六个 6、7、8 或 9 和带时区的时间，排本卦、变卦。"""
    if (not isinstance(lines, (list, tuple)) or len(lines) != 6
            or any(type(n) is not int or n not in (6, 7, 8, 9) for n in lines)):
        raise ValueError("请从初爻到上爻依次传入六个数，每个数须为 6、7、8 或 9")
    input_lines = list(lines)
    clock = chart_time(at)
    pillars = clock["pillars"]
    day_stem, day_branch = pillars["day"]
    stem_index = GAN.index(day_stem)
    start = (ZHI.index(day_branch) - stem_index) % 12
    void_branches = [ZHI[(start + 10) % 12], ZHI[(start + 11) % 12]]
    bits = tuple(n % 2 for n in input_lines)
    after = tuple(int(n in (6, 7)) for n in input_lines)
    # 变卦重排干支、世应。两卦六亲共用本卦宫五行。
    base = PALACES[bits]["palaceElement"]
    original = _hexagram(bits, base, FIRST_SPIRIT[stem_index], void_branches)
    changed = _hexagram(after, base, FIRST_SPIRIT[stem_index], void_branches)
    present = {line["relative"] for line in original["lines"]}
    moving_lines = []
    for i, line in enumerate(original["lines"]):
        line["value"] = input_lines[i]
        line["isChanging"] = bits[i] != after[i]
        if line["isChanging"]:
            moving_lines.append(i + 1)
        candidate = _assign(original["palace"], i, base, void_branches)
        line["hidden"] = None if candidate["relative"] in present else candidate
    chart = {
        "method": "liuyao", "version": "1.0.0", "time": clock["time"], "pillars": pillars,
        "rules": {
            "zone": "UTC+8", "year": "立春", "month": "十二节·按分", "day": "23:00",
            "lineOrder": "初爻至上爻", "lineValues": VALUES.copy(), "movingValues": [6, 9],
            "relatives": "本卦宫五行", "shiYing": "本卦与变卦各自定世应",
            "hidden": "本卦所缺六亲取本宫首卦同位爻",
        },
        "inputLines": input_lines, "movingLines": moving_lines, "monthBranch": pillars["month"][1],
        "dayBranch": day_branch, "xun": "甲" + ZHI[start], "voidBranches": void_branches,
        "original": original, "changed": changed,
    }
    return {**chart, "reportText": _report_text(chart)}
