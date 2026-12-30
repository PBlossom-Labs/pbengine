from datetime import datetime, timezone
from itertools import product
import json
from pathlib import Path
import unittest

from pblossom.liuyao import cast


REFERENCE = Path(__file__).resolve().parents[2] / "fixtures" / "liuyao.json"
FIXTURE = json.loads(REFERENCE.read_text(encoding="utf-8"))
LINES = FIXTURE["cases"][0]["inputLines"]
AT = FIXTURE["cases"][0]["at"]


def label(line):
    return line and line["relative"] + line["ganZhi"] + line["element"]


class LiuyaoTest(unittest.TestCase):
    def test_classic_charts(self):
        for ref in FIXTURE["cases"]:
            with self.subTest(chapter=ref["chapter"]):
                c = cast(ref["inputLines"], ref["at"])
                self.assertEqual(c["pillars"]["day"], ref["day"])
                for key in ("inputLines", "movingLines", "monthBranch", "xun", "voidBranches"):
                    self.assertEqual(c[key], ref[key])
                for key in ("original", "changed"):
                    h = c[key]
                    for field in ("name", "palace", "shi", "ying"):
                        self.assertEqual(h[field], ref[key][field])
                    self.assertEqual([label(line) for line in h["lines"]], ref[key]["lines"])
                    self.assertEqual([line["spirit"] for line in h["lines"]], ref["spirits"])
                    for i, line in enumerate(h["lines"], 1):
                        self.assertEqual(line["number"], i)
                        self.assertEqual(line["stem"] + line["branch"], line["ganZhi"])
                        self.assertEqual(line["isVoid"], line["branch"] in ref["voidBranches"])
                        self.assertEqual(line["role"], {h["shi"]: "世", h["ying"]: "应"}.get(i, ""))
                lines = c["original"]["lines"]
                self.assertEqual([label(line["hidden"]) for line in lines], ref["hidden"])
                self.assertEqual([line["value"] for line in lines], ref["inputLines"])
                self.assertEqual([line["number"] for line in lines if line["isChanging"]], c["movingLines"])
                self.assertEqual(json.loads(json.dumps(c)), c)
                self.assertEqual(cast(ref["inputLines"], datetime.fromisoformat(ref["at"]).astimezone(timezone.utc)), c)
                self.assertRegex(c["reportText"], r"上爻　.*\n五爻　.*\n四爻　.*\n三爻　.*\n二爻　.*\n初爻　")
                self.assertIn(ref["changed"]["name"] if c["movingLines"] else "静卦，六爻不变", c["reportText"])

    def test_all_hexagram_pairs(self):
        stages = ("本宫", "一世", "二世", "三世", "四世", "五世", "游魂", "归魂")
        # 对照《六亲歌章》，按木、火、土、金、水列出本宫对应的六亲。
        relatives = {
            "金": "妻财 官鬼 父母 兄弟 子孙".split(), "木": "兄弟 子孙 妻财 官鬼 父母".split(),
            "火": "父母 兄弟 子孙 妻财 官鬼".split(), "土": "官鬼 父母 兄弟 子孙 妻财".split(),
            "水": "子孙 妻财 官鬼 父母 兄弟".split(),
        }
        pairs = set()
        for values in product((6, 7, 8, 9), repeat=6):
            c = cast(values, AT)
            a, b = c["original"], c["changed"]
            pairs.add((a["number"], b["number"]))
            self.assertEqual([line["isYang"] for line in a["lines"]], [n in (7, 9) for n in values])
            self.assertEqual([line["isYang"] for line in b["lines"]],
                             [line["isYang"] != line["isChanging"] for line in a["lines"]])
            self.assertEqual(c["movingLines"], [i for i, n in enumerate(values, 1) if n in (6, 9)])
            for line in a["lines"] + b["lines"]:
                self.assertEqual(line["relative"], relatives[a["palaceElement"]]["木火土金水".index(line["element"])])
            if c["movingLines"]:
                continue
            stage = stages.index(a["stage"])
            self.assertEqual(FIXTURE["palaces"][a["palace"]][stage], a["number"])
            self.assertEqual(a["shi"], (6, 1, 2, 3, 4, 5, 4, 3)[stage])
            self.assertEqual(abs(a["shi"] - a["ying"]), 3)
            visible = {line["relative"] for line in a["lines"]}
            hidden = {line["hidden"]["relative"] for line in a["lines"] if line["hidden"]}
            self.assertTrue(visible.isdisjoint(hidden))
            self.assertEqual(visible | hidden, {"兄弟", "父母", "子孙", "妻财", "官鬼"})
            for line in a["lines"]:
                if line["hidden"]:
                    self.assertEqual(line["hidden"]["isVoid"], line["hidden"]["branch"] in c["voidBranches"])
        self.assertEqual(len(pairs), 4096)

    def test_spirits_and_calendar_boundaries(self):
        spirits = ("青龙", "青龙", "朱雀", "朱雀", "勾陈", "螣蛇", "白虎", "白虎", "玄武", "玄武")
        empty = ("戌亥", "申酉", "午未", "辰巳", "寅卯", "子丑")
        start = int(datetime.fromisoformat("2026-10-17T12:00:00+08:00").timestamp()) * 1000
        for i in range(60):
            c = cast(LINES, start + i * 86_400_000)
            self.assertEqual(c["original"]["lines"][0]["spirit"], spirits[i % 10])
            self.assertEqual("".join(c["voidBranches"]), empty[i // 10])
        self.assertEqual(cast(LINES, "2026-10-26T22:59:59+08:00")["xun"], "甲子")
        self.assertEqual(cast(LINES, "2026-10-26T23:00:00+08:00")["xun"], "甲戌")
        self.assertEqual(cast(LINES, "2024-08-07T08:08:59+08:00")["monthBranch"], "未")
        self.assertEqual(cast(LINES, "2024-08-07T08:09:00+08:00")["monthBranch"], "申")

    def test_invalid_lines_and_time(self):
        for bad in (None, "777777", [], [7, 8], [*LINES, 7]):
            with self.assertRaises(ValueError):
                cast(bad, AT)
        for bad in (5, 10, 7.5, float("nan"), "7", True, None):
            with self.assertRaises(ValueError):
                cast([bad, 7, 7, 7, 7, 7], AT)
        with self.assertRaisesRegex(ValueError, "时区"):
            cast(LINES, "2026-10-25T14:30:00")
