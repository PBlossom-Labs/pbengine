import json
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from pblossom import qimen


EXAMPLES = json.loads((Path(__file__).resolve().parents[2] / "fixtures/qimen.json").read_text(encoding="utf-8"))


class QimenTest(unittest.TestCase):
    def test_external_charts(self):
        for example in EXAMPLES:
            with self.subTest(at=example["at"]):
                chart = qimen.cast(example["at"])
                self.assertEqual(chart["time"], example["at"])
                for key, expected in example.items():
                    if key not in ("at", "grid"):
                        self.assertEqual(chart[key], expected, key)
                for row in example["grid"]:
                    palace = chart["palaces"][row[0] - 1]
                    fields = ("number", "deity", "door", "heavenStem", "star", "earthStem", "heavenGuest")
                    self.assertEqual([palace[k] for k in fields], row)
                    self.assertEqual(palace["starGuest"], "天禽" if row[6] else None)
                    self.assertEqual(palace["earthGuest"], example["grid"][4][5] if row[0] == 2 else None)
                self.assertEqual(chart, qimen.cast(datetime.fromisoformat(example["at"]).astimezone(timezone.utc)))
                self.assertEqual(chart, json.loads(json.dumps(chart)))

    def test_boundaries(self):
        for time, expected in (
            ("06-05T22:59:59", ("庚戌", "小满", "上元", "阳遁", 5)),
            ("06-05T23:47:59", ("辛亥", "小满", "上元", "阳遁", 5)),
            ("06-05T23:48:00", ("辛亥", "芒种", "上元", "阳遁", 6)),
            ("06-21T16:23:59", ("丙寅", "芒种", "上元", "阳遁", 6)),
            ("06-21T16:24:00", ("丙寅", "夏至", "上元", "阴遁", 9)),
            ("12-22T04:49:59", ("庚午", "大雪", "中元", "阴遁", 7)),
            ("12-22T04:50:00", ("庚午", "冬至", "中元", "阳遁", 7)),
            ("12-30T22:59:59", ("戊寅", "冬至", "下元", "阳遁", 4)),
            ("12-30T23:00:00", ("己卯", "冬至", "上元", "阳遁", 1)),
            ("12-31T00:00:00", ("己卯", "冬至", "上元", "阳遁", 1)),
        ):
            c = qimen.cast(f"2026-{time}+08:00")
            self.assertEqual((c["pillars"]["day"], c["solarTerm"], c["yuan"], c["dun"], c["ju"]), expected, time)

    def test_center_and_time_marks(self):
        c = qimen.cast("2022-02-16T04:00:00Z")
        self.assertEqual(c["termStart"], "2022-02-04 04:50")
        self.assertEqual(c["pillarVoids"], {
            "year": ["辰", "巳"], "month": ["辰", "巳"], "day": ["辰", "巳"], "hour": ["申", "酉"],
        })
        self.assertEqual([p["number"] for p in c["palaces"] if p["horse"]], [2])
        self.assertEqual([p["number"] for p in c["palaces"] if p["voidBranches"]], [2, 7])
        self.assertIn("值使开门落中五宫，寄坤二宫", c["reportText"])
        self.assertRegex(c["reportText"], "天芮.*天禽")
        self.assertNotIn("None", c["reportText"])

    def test_all_terms_and_hours(self):
        """对照《统宗》分组歌诀，另核地盘与星、门的转动起点。"""
        start = datetime.fromisoformat("2026-01-01T00:00:00+08:00")
        terms, boards = {}, set()
        horse_groups = {"申子辰": "寅", "寅午戌": "申", "巳酉丑": "亥", "亥卯未": "巳"}
        horses = {branch: horse for branches, horse in horse_groups.items() for branch in branches}
        for hour in range(0, 365 * 24, 2):
            c = qimen.cast(start + timedelta(hours=hour))
            terms[c["solarTerm"], c["yuan"]] = (c["dun"], c["ju"])
            key = (c["dun"], c["ju"], c["pillars"]["hour"])
            if key in boards:
                continue
            boards.add(key)
            ps = c["palaces"]
            self.assertEqual(c["horse"], horses[c["pillars"]["hour"][1]])
            self.assertEqual(ps[c["xunPalace"] - 1]["earthStem"], c["hiddenStem"])
            self.assertEqual(ps[c["zhiFu"]["palace"] - 1]["deity"], "值符")
            self.assertEqual(ps[c["zhiShi"]["palace"] - 1]["door"], c["zhiShi"]["name"])
            for p in ps:
                if p["number"] == 5:
                    self.assertIsNone(p["heavenOrigin"])
                    self.assertIsNone(p["doorOrigin"])
                    continue
                self.assertEqual(p["heavenStem"], ps[p["heavenOrigin"] - 1]["earthStem"])
                self.assertEqual(p["star"], "天" + "蓬芮冲辅禽心柱任英"[p["heavenOrigin"] - 1])
                self.assertEqual(p["door"], "休死伤杜_开惊生景"[p["doorOrigin"] - 1] + "门")
                if c["pillars"]["hour"][0] == "甲":
                    self.assertEqual(p["heavenOrigin"], p["number"])
                    self.assertEqual(p["doorOrigin"], p["number"])
        self.assertEqual(len(boards), 18 * 60)
        expected = {}
        for dun, groups in (
            ("阳遁", ("冬至惊蛰174", "小寒285", "大寒春分396", "立春852", "雨水963", "清明立夏417", "谷雨小满528", "芒种639")),
            ("阴遁", ("夏至白露936", "小暑825", "大暑秋分714", "立秋258", "处暑147", "寒露立冬693", "霜降小雪582", "大雪471")),
        ):
            for group in groups:
                for i in range(0, len(group) - 3, 2):
                    for yuan, ju in zip(("上元", "中元", "下元"), group[-3:]):
                        expected[group[i:i + 2], yuan] = (dun, int(ju))
        self.assertEqual(terms, expected)
