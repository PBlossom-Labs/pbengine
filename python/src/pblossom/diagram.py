"""无脚本、无外链的 SVG，布局与 JavaScript 版逐字节复核。"""

import re
from xml.sax.saxutils import escape

from .calendar import MONTH_LABELS, day_label

_INK, _SOFT, _ACCENT, _LINE = "#282620", "#696358", "#ad4025", "#d9d4c8"
_NUM = "〇一二三四五六七八九"
_TITLES = {"ziwei": "紫微斗数", "qimen": "奇门遁甲", "bazi": "八字四柱", "liuyao": "六爻纳甲",
           "meihua": "梅花", "liuren": "大六壬", "xiaoliuren": "小六壬"}
_HEIGHT = {"ziwei": 976, "qimen": 1018, "bazi": 952, "liuyao": 916,
           "meihua": 768, "liuren": 956, "xiaoliuren": 630}
_PILLARS = ("year", "month", "day", "hour")
_RING = ("巳午未申", "辰  酉", "卯  戌", "寅丑子亥")
_GENERALS = dict(zip("贵蛇雀合勾龙空虎常玄阴后", "贵人 螣蛇 朱雀 六合 勾陈 青龙 天空 白虎 太常 玄武 太阴 天后".split(), strict=True))
_INVALID = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]")


def _safe(value):
    return escape(_INVALID.sub("", str(value)))


def _ring():
    for r, row in enumerate(_RING):
        for col, b in enumerate(row):
            if b != " ":
                yield b, col, r


class _Canvas:
    def __init__(self, chart):
        self.title = _TITLES[chart["method"]]
        self.time = chart["time"]
        height = _HEIGHT[chart["method"]]
        self.parts = [
            f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="{height}" viewBox="0 0 1200 {height}" role="img">',
            f'<title>{self.title} · {_safe(self.time)}</title>',
            f'<rect width="1200" height="{height}" fill="#faf8f2"/>',
            '<g font-family="Arial, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif" text-anchor="middle">',
        ]

    def text(self, x, y, value, size=24, color=_INK, anchor="middle", serif=False):
        family = ' font-family="PB Song, Songti SC, STSong, Noto Serif CJK SC, SimSun, serif"' if serif else ""
        align = "" if anchor == "middle" else f' text-anchor="{anchor}"'
        self.parts.append(f'<text x="{x}" y="{y}" dominant-baseline="central" font-size="{size}" '
                          f'fill="{color}"{align}{family}>{_safe(value)}</text>')

    def line(self, x, y, x2, y2, color=_LINE, weight=2):
        self.parts.append(f'<path d="M{x} {y}L{x2} {y2}" stroke="{color}" '
                          f'stroke-width="{weight}" stroke-linecap="round"/>')

    def six(self, x, y, width, yang, highlight):
        color = _ACCENT if highlight else _INK
        left, right = f"{x - width / 2:g}", f"{x + width / 2:g}"
        if yang:
            self.line(left, y, right, y, color, 12)
        else:
            self.line(left, y, x - 23, y, color, 12)
            self.line(x + 23, y, right, y, color, 12)

    def grid(self, x, y, w, height, count):
        end_x, end_y = x + count * w, y + count * height
        for i in range(count + 1):
            xx, yy = x + i * w, y + i * height
            if count == 4 and i == 2:
                self.line(xx, y, xx, y + height)
                self.line(xx, end_y - height, xx, end_y)
                self.line(x, yy, x + w, yy)
                self.line(end_x - w, yy, end_x, yy)
            else:
                self.line(xx, y, xx, end_y)
                self.line(x, yy, end_x, yy)

    def stamp(self, x, y):
        self.text(x, y, self.time[:10].replace("-", "."), 23)
        self.text(x, y + 31, self.time[11:].split("+")[0], 23)
        self.text(x, y + 61, "UTC+8", 18, _SOFT)

    def head(self, subtitle):
        self.text(52, 67, self.title, 44, _INK, "start", True)
        self.text(54, 124, subtitle, 25, _ACCENT, "start")
        self.stamp(1050, 59)
        self.line(53, 166, 1147, 166)


def _ziwei(d, c):
    d.grid(40, 40, 280, 224, 4)
    trans = {t["star"]: t["type"] for t in c["transformations"]}
    for branch, col, row in _ring():
        index, p = next((i, q) for i, q in enumerate(c["palaces"]) if q["branch"] == branch)
        x, y = 40 + col * 280, 40 + row * 224
        d.parts.append(f'<g data-cell="{index}">')
        if p["name"] == "命宫":
            d.line(x + 2, y, x + 278, y, "#da7756", 4)
        d.text(x + 20, y + 35, p["name"], 26, _ACCENT if p["name"] == "命宫" else _INK, "start")
        if p["isBody"]:
            d.text(x + 91, y + 35, "身宫", 19, _ACCENT, "start")
        d.text(x + 260, y + 35, p["stem"] + branch, 21, _SOFT, "end")
        if not p["majorStars"]:
            d.text(x + 20, y + 88, "无主星", 24, _SOFT, "start", True)
        for i, s in enumerate(p["majorStars"]):
            left = x + 19 + i * 125
            d.text(left, y + 87, s, 32, _INK, "start", True)
            status = p["brightness"][s]
            d.text(left + 70, y + (99 if s in trans else 88), "不得地" if status == "不" else status, 16, _SOFT, "start")
            if s in trans:
                d.text(left + 70, y + 76, "化" + trans[s], 17, _ACCENT, "start")
        for i, s in enumerate(p["minorStars"]):
            cols = 4 if len(p["minorStars"]) > 6 else 3
            start = x + 20 + i % cols * (61 if cols == 4 else 80)
            top = y + 131 + i // cols * 27
            d.text(start, top, s, 20, _SOFT, "start")
            if s in trans:
                d.text(start + 42, top, trans[s], 17, _ACCENT, "start")
        d.text(x + 20, y + 193, f'大限 {p["decade"]["start"]}–{p["decade"]["end"]}', 19, _SOFT, "start")
        d.text(x + 260, y + 193, p["growth"], 19, _SOFT, "end")
        d.parts.append("</g>")
    d.text(600, 323, d.title, 47, _INK, "middle", True)
    lunar = c["lunar"]
    month = ("闰" if lunar["isLeap"] else "") + MONTH_LABELS[lunar["month"] - 1] + "月"
    sex = "男" if c["gender"] == "male" else "女"
    d.text(600, 380, f'农历{c["yearPillar"]}年{month}{day_label(lunar["day"])}　'
                     f'{c["hourBranch"]}时　{sex}　{c["bureau"]["name"]}', 24, _ACCENT)
    d.stamp(600, 429)
    d.text(600, 543, f'命主 {c["lifeRuler"]}　身主 {c["bodyRuler"]}　大限{c["direction"]} · 虚岁', 23)
    d.line(373, 581, 827, 581)
    for i, t in enumerate(c["transformations"]):
        x = 426 + i * 116
        d.text(x, 618, "化" + t["type"], 19, _ACCENT)
        d.text(x, 660, t["star"], 28, _INK, "middle", True)


def _pillars(c):
    return "　".join(c["pillars"][k] for k in _PILLARS)


def _qimen(d, c):
    d.head(f'时家转盘　{c["solarTerm"]}{c["yuan"]}　{c["dun"]}{_NUM[c["ju"]]}局　　 ' + _pillars(c))
    d.grid(48, 202, 368, 252, 3)
    for i, n in enumerate((4, 9, 2, 3, 5, 7, 8, 1, 6)):
        p = c["palaces"][n - 1]
        x, y = 48 + i % 3 * 368, 202 + i // 3 * 252
        d.parts.append(f'<g data-cell="{n - 1}">')
        if n == 5:
            d.text(600, y + 39, f'{c["xunShou"]}遁{c["hiddenStem"]}　中五寄{p["earthStem"]}于坤', 21, _SOFT)
            d.text(600, y + 97, f'值符　{c["zhiFu"]["name"]}　{_NUM[c["zhiFu"]["palace"]]}宫', 29, _INK, "middle", True)
            d.text(600, y + 146, f'值使　{c["zhiShi"]["name"]}　{_NUM[c["zhiShi"]["palace"]]}宫', 29, _INK, "middle", True)
            d.text(600, y + 209, "旬空 " + "".join(c["voidBranches"]) + "　驿马 " + c["horse"], 22, _SOFT)
        else:
            d.text(x + 27, y + 39, p["name"] + _NUM[n] + " · " + p["direction"], 22, _SOFT, "start")
            d.text(x + 341, y + 39, p["deity"], 25, _ACCENT if p["deity"] == "值符" else _INK, "end")
            star = p["star"] + (" " + p["starGuest"] if p["starGuest"] else "")
            d.text(x + 28, y + 100, star, 31, _ACCENT if n == c["zhiFu"]["palace"] else _INK, "start", True)
            d.text(x + 28, y + 155, p["door"], 31, _ACCENT if n == c["zhiShi"]["palace"] else _INK, "start", True)
            for name, key, top in [("天", "heaven", 100), ("地", "earth", 155)]:
                guest = p[key + "Guest"]
                stem = name + " " + p[key + "Stem"] + (" 寄" + guest if guest else "")
                d.text(x + 341, y + top, stem, 24, _INK, "end")
            d.text(x + 28, y + 214, "".join(p["branches"]) + " · " + p["element"], 20, _SOFT, "start")
            marks = [("".join(p["voidBranches"]) + "空") if p["voidBranches"] else "", "驿马" if p["horse"] else ""]
            d.text(x + 341, y + 214, "　".join(filter(None, marks)), 20, _ACCENT, "end")
        d.parts.append("</g>")


def _bazi(d, c):
    sex = ("男" if c["gender"] == "male" else "女") + "　" if c["gender"] else ""
    d.head(f'日主 {c["dayMaster"]}　{sex}{c["monthStart"]["name"]} 至 {c["monthEnd"]["name"]}　立春换年　子初换日')
    for i, key in enumerate(_PILLARS):
        col, x = c["details"][key], 192 + i * 272
        if i:
            d.line(x - 136, 205, x - 136, 661)
        d.text(x, 219, "年月日时"[i] + "柱", 24, _SOFT)
        d.text(x, 280, col["stemGod"], 26, _ACCENT if key == "day" else _INK)
        d.text(x, 360, col["ganZhi"], 60, _ACCENT if key == "day" else _INK, "middle", True)
        d.text(x, 421, col["stemElement"] + "　" + col["branchElement"], 21, _SOFT)
        for j, a in enumerate(col["hidden"]):
            d.text(x, 477 + 35 * j, a["stem"] + " · " + a["god"], 23)
        d.text(x, 608, col["naYin"] + "　" + col["growth"], 22, _SOFT)
        d.text(x, 647, col["xun"] + "旬 " + "".join(col["voidBranches"]) + "空", 21, _SOFT)
    d.line(53, 704, 1147, 704)
    if luck := c["luck"]:
        d.text(600, 759, "大运" + luck["direction"] + "　" + luck["start"][:10].replace("-", ".") + " 起运", 23, _ACCENT)
        for i, row in enumerate(luck["decades"]):
            d.text(105 + i * 110, 826, row["ganZhi"], 30, _INK, "middle", True)
            d.text(105 + i * 110, 880, row["start"][:4], 21, _SOFT)
    else:
        d.text(600, 772, "节月", 26, _ACCENT)
        d.text(600, 845, "　至　".join(t["name"] + " " + t["time"][:16].replace("T", " ")
                                   for t in [c["monthStart"], c["monthEnd"]]), 26)


def _liuyao(d, c):
    moving = f'共 {len(c["movingLines"])} 爻动' if c["movingLines"] else "静卦"
    d.head(_pillars(c) + "　　" + c["xun"] + "旬　" + "".join(c["voidBranches"]) + "空　　" + moving)
    d.text(120, 242, "六神", 24, _SOFT)
    d.text(275, 242, "伏神", 24, _SOFT)
    for side, h in enumerate((c["original"], c["changed"])):
        x = 579 + side * 378
        d.text(x, 218, ("变卦　" if side else "本卦　") + h["name"], 32, _INK, "middle", True)
        d.text(x, 268, h["palace"] + "宫" + h["palaceElement"] + "　" + h["stage"], 21, _SOFT)
        for i, row in enumerate(h["lines"]):
            y, changes = 339 + (5 - i) * 91, i + 1 in c["movingLines"]
            if not side:
                d.text(120, y, row["spirit"], 23, _SOFT)
                if hidden := row["hidden"]:
                    d.text(275, y, hidden["relative"] + hidden["ganZhi"] + hidden["element"] +
                           ("空" if hidden["isVoid"] else ""), 22, _SOFT)
                if changes:
                    d.text(761, y, "动", 21, _ACCENT)
            d.six(x - 99, y, 114, row["isYang"], changes)
            d.text(x - 15, y, row["relative"] + row["ganZhi"] + row["element"], 24, _INK, "start")
            if row["role"]:
                d.text(x + 124, y, row["role"], 22, _ACCENT)
            if row["isVoid"]:
                d.text(x + 153, y, "空", 19, _SOFT)
    d.line(53, 849, 1147, 849)
    d.text(600, 884, "初爻在下　" + " · ".join(map(str, c["inputLines"])) + "　　六亲按本卦" +
           c["original"]["palace"] + "宫" + c["original"]["palaceElement"], 21, _SOFT)


def _meihua(d, c):
    d.head(_pillars(c) + "　　" + "初二三四五上"[c["movingLine"] - 1] + "爻动")
    for i, card in enumerate(c["cards"]):
        x = 232 + i * 368
        if i:
            d.line(x - 184, 221, x - 184, 632)
        d.text(x, 229, card["title"], 23, _SOFT)
        d.text(x, 297, card["name"], 40, _INK, "middle", True)
        for j, v in enumerate(card["linesBottomUp"]):
            d.six(x, 365 + (5 - j) * 36, 185, v == "阳", i != 2 and j + 1 == c["movingLine"])
        suffix = "互" if card["key"] == "hu" else ""
        d.text(x, 611, "体" + suffix + " " + card["tiName"] + "　用" + suffix + " " + card["yongName"], 24, _INK)
        d.text(x, 658, card.get("relation") or ("取变卦" if card.get("fromBian") else "取本卦中四爻"), 21, _SOFT)
    d.text(600, 722, "报数　" + " · ".join(map(str, c["numbers"])), 22, _SOFT)


def _liuren(d, c):
    d.head(c["ganzhi"] + "　　 " + c["xun"] + "旬　" + c["emptyBranches"] + "空")
    d.grid(48, 201, 276, 175, 4)
    for branch, col, row in _ring():
        g = next(p for p in c["twelveGenerals"] if p["earth"] == branch)
        x, y = 186 + col * 276, 201 + row * 175
        d.text(x, y + 40, _GENERALS[g["general"]], 21, _SOFT)
        d.text(x, y + 89, g["heaven"], 37, _INK, "middle", True)
        d.text(x, y + 139, "临 " + branch, 21, _SOFT)
    d.text(600, 418, "　".join(c["courseTypes"]) or "未识别", 30, _ACCENT, "middle", True)
    d.text(600, 471, c["monthGeneral"] + "将　" + c["hourBranch"] + "时　" + c["nobleMode"] + c["nobleBranch"], 23)
    d.text(384, 533, "四课", 22, _SOFT, "start")
    d.text(811, 533, "　".join(r["subject"] + "上" + r["upper"] for r in c["fourLessons"]), 22, _INK, "end")
    d.line(381, 568, 819, 568)
    for i, t in enumerate(c["threeTransmissions"]):
        y = 607 + i * 42
        d.text(384, y, t["name"], 22, _SOFT, "start")
        d.text(811, y, "　".join([(t["stem"] or "空") + t["branch"], t["sixRelative"], _GENERALS[t["general"]]]),
               22, _INK, "end")
    manual = [name for key, name in [("monthGeneral", "月将"), ("hourBranch", "占时"), ("nobleMode", "贵人")]
              if c[key + "Overridden"]]
    notes = [c["trueSolarTime"] and "真太阳时 " + c["trueSolarTime"], manual and "手选" + "、".join(manual)]
    if any(notes):
        d.text(600, 928, "　".join(filter(None, notes)), 20, _SOFT)


def _xiaoliuren(d, c):
    d.head(("报数起课" if c["by"] == "num" else "时间起课") + "　　农历" + c["lunar"])
    for i, s in enumerate(c["steps"]):
        x = 232 + i * 368
        if i:
            d.line(x - 184, 253, x - 184, 418)
        d.text(x, 268, s["label"], 25, _SOFT)
        d.text(x, 367, s["palace"], 56, _ACCENT if i == 2 else _INK, "middle", True)
    d.line(53, 475, 1147, 475)
    d.text(600, 542, "落宫　" + " · ".join(c["palace"][key] for key in ["name", "element", "god"]), 30)


_METHODS = {"ziwei": _ziwei, "qimen": _qimen, "bazi": _bazi, "liuyao": _liuyao,
            "meihua": _meihua, "liuren": _liuren, "xiaoliuren": _xiaoliuren}


def render(chart):
    canvas = _Canvas(chart)
    _METHODS[chart["method"]](canvas, chart)
    return "".join(canvas.parts) + "</g></svg>"
