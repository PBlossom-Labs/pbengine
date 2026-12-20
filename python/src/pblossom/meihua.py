"""梅花易数三数起卦。"""

from datetime import datetime, timezone
from importlib.resources import files
import json

from . import calendar

TABLES = json.loads(files(__package__).joinpath("data", "meihua.json").read_text(encoding="utf-8"))
TRIGRAMS = TABLES["trigrams"]
YAO_TO_NUM = {tuple(trigram["yao"]): int(number) for number, trigram in TRIGRAMS.items()}
CARD_TITLES = {"ben": "本卦", "hu": "互卦", "bian": "变卦"}


def _relation(yong, ti):
    if yong == ti:
        return "体用比和"
    if TABLES["generates"][yong] == ti:
        return "用生体"
    if TABLES["controls"][yong] == ti:
        return "用克体"
    if TABLES["generates"][ti] == yong:
        return "体生用"
    return "体克用"


def _trigram(num):
    return TRIGRAMS[str(num)]


def _number_input(numbers):
    try:
        numbers = tuple(numbers)
    except TypeError as exc:
        raise ValueError("梅花起卦需要三个正整数") from exc
    if len(numbers) != 3 or any(type(n) is not int or not 1 <= n <= 2**53 - 1 for n in numbers):
        raise ValueError("梅花起卦需要三个不超过 JavaScript 安全整数范围的正整数")
    return numbers


def _hour_index(hour):
    return (hour + 1) // 2 % 12


def _wall_datetime(wall):
    return datetime.fromtimestamp(wall / 1000, timezone.utc)


def _card(key, upper, lower, lines, move, ti_upper):
    top, bottom = _trigram(upper), _trigram(lower)
    ti, yong = (top, bottom) if ti_upper else (bottom, top)
    return {
        "key": key, "title": CARD_TITLES[key],
        **TABLES["hexagrams"][f"{upper}-{lower}"],
        "upperNum": upper, "lowerNum": lower, "upperName": top["name"], "lowerName": bottom["name"],
        "upperElement": top["element"], "lowerElement": bottom["element"],
        "tiName": ti["name"], "yongName": yong["name"],
        "tiElement": ti["element"], "yongElement": yong["element"],
        "relationDesc": _relation(yong["element"], ti["element"]),
        "lines": [{"number": i + 1, "isYang": bool(lines[i]), "isChanging": move == i + 1}
                  for i in range(5, -1, -1)],
    }


def cast(numbers, at, *, question=""):
    """以三个正整数和带时区的时间起卦，返回本卦、变卦和互卦。"""
    numbers = _number_input(numbers)
    wall = calendar.instant_to_wall(at)
    calendar.check_supported_wall(wall)
    clock = _wall_datetime(wall)
    info = calendar.get_calendar_info(wall)
    hour_gz = calendar.get_hour_gan_zhi(info["gzDay"][0], _hour_index(clock.hour))
    upper, lower, move = (number % limit or limit for number, limit in zip(numbers, (8, 8, 6), strict=True))
    lines = _trigram(lower)["yao"] + _trigram(upper)["yao"]
    changed = lines.copy()
    changed[move - 1] = 1 - changed[move - 1]
    changed_lower, changed_upper = YAO_TO_NUM[tuple(changed[:3])], YAO_TO_NUM[tuple(changed[3:])]
    pure = upper == lower and upper in (1, 8)
    inner_lines = changed if pure else lines[1:4] + lines[2:5]
    inner_lower, inner_upper = YAO_TO_NUM[tuple(inner_lines[:3])], YAO_TO_NUM[tuple(inner_lines[3:])]
    ti_upper = move < 4
    ben = _card("ben", upper, lower, lines, move, ti_upper)
    bian = _card("bian", changed_upper, changed_lower, changed, move, ti_upper)
    hu = _card("hu", inner_upper, inner_lower, inner_lines, 0, ti_upper)
    hu["fromBian"] = pure
    hu.pop("relationDesc")
    pillars = [info["gzYear"], info["gzMonth"], info["gzDay"], hour_gz]
    return {
        "timestamp": clock.strftime("%Y-%m-%d %H:%M:%S"), "ganzhiText": " ".join(pillars),
        "historyPillars": pillars, "calendar": info, "inputNums": list(numbers), "question": question,
        "moving_line": move, "body_position": "upper" if ti_upper else "lower",
        "cards": [ben, bian, hu],
    }
