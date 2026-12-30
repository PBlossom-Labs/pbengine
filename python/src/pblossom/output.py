"""在同一份排盘结果上生成文字、交互网页或供 AI 使用的精简数据。"""

from importlib.resources import files
import json

from . import ALGORITHM_VERSION
from .calendar import ZHI

_PILLARS = "year month day hour"
_COMMON = "zone year month day"


def _scalar(value):
    if value is None or type(value) in (bool, int, str):
        return value
    raise TypeError("排盘字段有误")


def _pick(source, keys):
    """只读所列的标量和标量数组。嵌套结构逐层挑选，排除调用方后加的备注。"""
    result = {}
    for key in keys.split() if isinstance(keys, str) else keys:
        value = source[key]
        result[key] = list(map(_scalar, value)) if isinstance(value, list) else _scalar(value)
    return result


def _clock(value):
    return value.replace(" ", "T") + "+08:00"


def _hexagram(h, original):
    def line_data(line):
        row = _pick(line, "number isYang ganZhi element relative isVoid spirit role")
        if original:
            row.update(_pick(line, "value isChanging"))
            row["hidden"] = line["hidden"] and _pick(line["hidden"], "stem branch ganZhi element relative isVoid")
        return row

    return {
        **_pick(h, "name number upperName lowerName palace palaceElement stage shi ying"),
        "lines": [line_data(line) for line in h["lines"]],
    }


def _ziwei_palace(p):
    ranked = [s for s in p["majorStars"] + p["minorStars"] if s in p["brightness"]]
    return {
        **_pick(p, "branch stem name isBody majorStars minorStars otherStars growth doctor generalCycle yearCycle minorAges"),
        "brightness": _pick(p["brightness"], ranked), "decade": _pick(p["decade"], "start end"),
    }


def _bazi_detail(d):
    return {
        **_pick(d, "ganZhi stemElement branchElement stemGod naYin growth xun voidBranches"),
        "hidden": [_pick(h, "stem element god") for h in d["hidden"]],
    }


def _shape(c):
    if not isinstance(c, dict):
        raise TypeError("请传入 PBEngine 排盘结果")
    base = {"schema": "pbengine.chart.v1"}
    method = c.get("method")
    if method in ("ziwei", "qimen", "bazi", "liuyao"):
        base.update(_pick(c, "method version time"))
    if method == "ziwei":
        return {
            **base, "rules": _pick(c["rules"], "zone year day leapMonth transformations brightness decade minorAges"),
            **_pick(c, "gender effectiveMonth yearPillar hourBranch lifePalace bodyPalace lifeRuler bodyRuler direction"),
            "lunar": _pick(c["lunar"], "year month day isLeap"), "bureau": _pick(c["bureau"], "name element number"),
            "placement": _pick(c["placement"], "tigerStem lifePillar addedDays quotient ziweiBranch tianfuBranch"),
            "transformations": [_pick(t, "type star branch") for t in c["transformations"]],
            "palaces": [_ziwei_palace(p) for p in c["palaces"]],
        }
    if method == "qimen":
        if "doorDirection" not in c:  # Earlier chart.v1
            c = {**c, "doorDirection": {"阳遁": "顺行", "阴遁": "逆行"}[c["dun"]]}
        return {
            **base, "rules": _pick(c["rules"], _COMMON + " school ju center void horse"),
            "pillars": _pick(c["pillars"], _PILLARS),
            **_pick(c, "solarTerm termStart yuan fuTou dun ju xunShou hiddenStem xunPalace doorSteps doorDirection voidBranches horse"),
            "zhiFu": _pick(c["zhiFu"], "name rawPalace palace"), "zhiShi": _pick(c["zhiShi"], "name rawPalace palace"),
            "pillarVoids": _pick(c["pillarVoids"], _PILLARS),
            "palaces": [_pick(p, "number name direction element branches earthStem earthGuest heavenOrigin heavenStem "
                              "heavenGuest star starGuest doorOrigin door deity voidBranches horse") for p in c["palaces"]],
        }
    if method == "bazi":
        luck = c["luck"]
        return {
            **base, "rules": _pick(c["rules"], _COMMON + " growth luck"), "pillars": _pick(c["pillars"], _PILLARS),
            **_pick(c, "gender dayMaster"), "monthStart": _pick(c["monthStart"], "name time"),
            "monthEnd": _pick(c["monthEnd"], "name time"),
            "details": {k: _bazi_detail(c["details"][k]) for k in _PILLARS.split()},
            "luck": None if luck is None else {
                **_pick(luck, "direction reference start"), "startAge": _pick(luck["startAge"], "years months days hours"),
                "decades": [_pick(d, "ganZhi stemGod start endExclusive") for d in luck["decades"]],
            },
        }
    if method == "liuyao":
        return {
            **base, "rules": {
                **_pick(c["rules"], _COMMON + " lineOrder movingValues relatives shiYing hidden"),
                "lineValues": _pick(c["rules"]["lineValues"], "6 7 8 9"),
            },
            "pillars": _pick(c["pillars"], _PILLARS),
            **_pick(c, "inputLines movingLines monthBranch dayBranch xun voidBranches"),
            "original": _hexagram(c["original"], True), "changed": _hexagram(c["changed"], False),
        }
    legacy = {**base, "version": ALGORITHM_VERSION, "rules": {"zone": "UTC+8", "day": "23:00"}}
    if not method and "cards" in c and "historyPillars" in c:
        return {
            **legacy, "method": "meihua", "time": _clock(c["timestamp"]),
            "pillars": dict(zip(_PILLARS.split(), map(_scalar, c["historyPillars"]), strict=True)),
            "numbers": list(map(_scalar, c["inputNums"])), "movingLine": _scalar(c["moving_line"]),
            "bodyPosition": _scalar(c["body_position"]),
            "cards": [{
                **_pick(card, "key title name upperName lowerName upperElement lowerElement tiName yongName"),
                **({"fromBian": _scalar(card["fromBian"])} if card["key"] == "hu"
                   else {"relation": _scalar(card["relationDesc"])}),
                "linesBottomUp": ["阳" if line["isYang"] else "阴" for line in reversed(card["lines"])],
            } for card in c["cards"]],
        }
    if not method and "liuren" in c:
        info = c["liuren"]
        return {
            **legacy, "method": "liuren", "time": _clock(c["calendar"]["solar"]),
            **_pick(c["calendar"], "trueSolarTime lunar jieqiPrev jieqiNext ganzhi"),
            "version": "0.1.1" if "sheHai" in info else ALGORITHM_VERSION,
            "sheHai": _scalar(info.get("sheHai", "pb")),
            **_pick(info, "monthGeneral monthGeneralOverridden hourBranch hourBranchOverridden nobleMode "
                          "nobleModeOverridden nobleBranch nobleEarth xun emptyBranches courseTypes"),
            "hiddenStems": [_scalar(s["ganzhi"]) for s in info["hiddenStems"]],
            "twelveGenerals": [_pick(g, "earth heaven general") for g in info["twelveGenerals"]],
            "fourLessons": [_pick(r, "name subject lower upper relation general") for r in info["fourLessons"]],
            "threeTransmissions": [_pick(t, "name branch stem isEmpty element sixRelative general earth")
                                   for t in info["threeTransmissions"]],
        }
    if not method and "palace" in c and "steps" in c:
        return {
            **legacy, "method": "xiaoliuren", "time": _clock(c.get("timestamp") or c["solar"]),
            **_pick(c, "lunar by nums"), "steps": [_pick(s, "key label palace") for s in c["steps"]],
            "palace": _pick(c["palace"], "index name element god"),
        }
    raise ValueError("请传入 PBEngine 排盘结果")


def _warning(d):
    t = d["time"][:16]
    if d["method"] in ("ziwei", "xiaoliuren") and "2057-09-27T23:00" <= t < "2057-10-27T23:00":
        return "此月朔时接近午夜。PB 取 9 月 29 日为农历九月初一，与香港天文台预报相差一天。"
    if (d["method"] == "qimen" and t == d["termStart"].replace(" ", "T") or
            d["method"] == "bazi" and t == d["monthStart"]["time"][:16]):
        return "正值交节这一分钟。PB 按分钟换节，按秒或四舍五入的历表可能排出不同结果。"


def for_ai(chart: dict) -> dict:
    """返回脱离原结果的副本，排除问题、备注、经度、报告和界面专用字段。"""
    data = _shape(chart)
    if warning := _warning(data):
        data['warning'] = warning
    if data["method"] == "meihua":
        data["rules"].update(
            year="立春", month="十二节·按分", numbers="依次为上卦、下卦、动爻，分别除以八、八、六，整除取除数",
            body="动爻所在卦为用，另一卦为体", lineOrder="初爻至上爻",
        )
    elif data["method"] == "liuren":
        data["rules"].update(year="立春", month="十二节·按分", lunarDay="00:00")
        data["rules"]["clock"] = "真太阳时" if data.pop("trueSolarTime") else "北京时间"
        data["rules"]["sheHai"] = ("《大六壬探原》，计起点，按贼克方向数" if data["sheHai"] == "tanyuan"
                                    else "PB，不计起点，只数上神受克")
        data["rules"]["monthGeneral"] = "前后中气定月将，手选优先"
    elif data["method"] == "xiaoliuren":
        data["rules"]["count"] = ("第一数从大安起一，后两数各从上一步的落宫起一" if data["by"] == "num" else
                                  "大安起正月，闰月按本月，月上起初一，日上起子时")
    return data


def focus(chart: dict, key: str | int) -> dict:
    """从原盘按地支取紫微三方四正，或按宫数取奇门单宫。与网页选宫输出一致。"""
    if not isinstance(chart, dict) or chart.get("method") not in ("ziwei", "qimen") or chart.get("scope"):
        raise ValueError("请传入紫微或奇门完整排盘结果")
    ziwei = chart["method"] == "ziwei"
    if ziwei:
        if not isinstance(key, str) or len(key) != 1 or key not in ZHI:
            raise ValueError("紫微请指定地支")
    elif type(key) is not int or not 1 <= key <= 9:
        raise ValueError("奇门请指定一到九的宫数")

    data = for_ai(chart)
    label, expected = ("branch", ZHI) if ziwei else ("number", range(1, 10))
    by_key = {p[label]: p for p in data["palaces"]}
    if len(data["palaces"]) != len(expected) or set(by_key) != set(expected):
        raise ValueError("宫位缺失或重复")
    result = {"schema": "pbengine.focus.v1", **_pick(data, "method version"), "rules": data["rules"]}
    if "warning" in data:
        result["warning"] = data["warning"]
    if ziwei:
        start = ZHI.index(key)
        opposite, left, right = (ZHI[(start + i) % 12] for i in (6, 4, 8))
        selected = {key, opposite, left, right}
        result.update(scope="三方四正", yearPillar=data["yearPillar"], bureau=data["bureau"],
                      direction=data["direction"], target=by_key[key], opposite=by_key[opposite],
                      trine=[by_key[left], by_key[right]],
                      transformations=[t for t in data["transformations"] if t["branch"] in selected])
    else:
        result.update(scope="单宫", pillars=data["pillars"],
                      **_pick(data, "solarTerm dun ju yuan xunShou hiddenStem xunPalace doorSteps doorDirection"),
                      zhiFu=data["zhiFu"], zhiShi=data["zhiShi"], target=by_key[key])
    return result


def text(chart: dict) -> str:
    """输出中文文字盘，沿用旧版人读报告中的备注。"""
    c = _shape(chart)
    if c["method"] != "meihua":
        warning = _warning(c)
        return chart["reportText"] + ("\n" + warning if warning else "")
    rows = [
        "梅花　" + c["time"], "四柱　" + "　".join(c["pillars"].values()),
        "报数　" + " ".join(map(str, c["numbers"])) + "　" + "初二三四五上"[c["movingLine"] - 1] + "爻动",
    ]
    for card in c["cards"]:
        relation = card.get("relation") or ("取变卦" if card.get("fromBian") else "取本卦中四爻")
        suffix = "互" if card["key"] == "hu" else ""
        rows.append("　".join([card["title"], card["name"], "上" + card["upperName"] + "下" + card["lowerName"],
                              "体" + suffix + card["tiName"] + "用" + suffix + card["yongName"], relation]))
    return "\n".join(rows)


def html(chart: dict) -> str:
    """生成一份可离线点选的网页，只嵌入原盘的结构化字段。"""
    web = files("pblossom").joinpath("web")
    page = web.joinpath("page.html").read_text(encoding="utf-8")
    page = page.replace("/* BOARD */", web.joinpath("board.css").read_text(encoding="utf-8"))
    page = page.replace("/* SCRIPT */", web.joinpath("board.js").read_text(encoding="utf-8"))
    data = json.dumps({"data": for_ai(chart), "selected": None}, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    return page.replace("__PB_DATA__", data.replace("<", r"\u003c"))
