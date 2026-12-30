import json
from pathlib import Path
import unittest

from pbengine.ziwei import cast


REFERENCE = Path(__file__).resolve().parents[2] / "fixtures" / "ziwei.json"
CHARTS = json.loads(REFERENCE.read_text(encoding="utf-8"))["charts"]


def palace_row(p):
    return [
        p["stem"] + p["branch"], p["name"],
        *(" ".join(sorted(p[key])) for key in ("majorStars", "minorStars", "otherStars")),
        p["growth"], p["doctor"], p["generalCycle"], p["yearCycle"],
        p["decade"]["start"], p["minorAges"][0],
    ]


class ZiweiTest(unittest.TestCase):
    def test_external_charts(self):
        for ref in CHARTS:
            with self.subTest(at=ref["at"]):
                c = cast(ref["at"], gender=ref["gender"])
                for key in ("gender", "lunar", "yearPillar", "lifePalace", "bodyPalace", "lifeRuler", "bodyRuler"):
                    self.assertEqual(c[key], ref[key])
                self.assertEqual(c["bureau"]["name"], ref["bureau"])
                self.assertEqual([t["star"] for t in c["transformations"]], ref["transformations"])
                self.assertEqual([t["type"] for t in c["transformations"]], list("禄权科忌"))
                self.assertEqual([palace_row(p) for p in c["palaces"]], ref["palaces"])
                self.assertEqual([p["branch"] for p in c["palaces"] if p["isBody"]], [c["bodyPalace"]])
                for t in c["transformations"]:
                    p = next(p for p in c["palaces"] if p["branch"] == t["branch"])
                    self.assertIn(t["star"], p["majorStars"] + p["minorStars"])
                self.assertEqual(json.loads(json.dumps(c)), c)

    def test_classic_jia_year(self):
        for hour, life, body in (("00", "寅", "寅"), ("01", "丑", "卯"), ("03", "子", "辰")):
            c = cast(f"2024-02-10T{hour}:00:00+08:00", gender="male")
            self.assertEqual((c["lifePalace"], c["bodyPalace"]), (life, body))
        c = cast("2024-02-10T00:00:00+08:00", gender="male")
        self.assertEqual(c["bureau"], {"name": "火六局", "element": "火", "number": 6})
        self.assertEqual(c["palaces"][2]["stem"], "丙")
        self.assertEqual(c["palaces"][2]["majorStars"], [])
        self.assertIn("紫微", c["palaces"][9]["majorStars"])
        self.assertIn("天府", c["palaces"][7]["majorStars"])
        self.assertEqual(c["palaces"][9]["brightness"], {"紫微": "旺", "贪狼": "利"})
        self.assertEqual(c["palaces"][2]["brightness"], {"禄存": "庙", "火星": "庙"})
        self.assertIn("廉贞化禄", c["reportText"])

    def test_lunar_year_day_and_leap_month(self):
        old = cast("2024-02-09T22:59:59+08:00", gender="female")
        late = cast("2024-02-09T23:00:00+08:00", gender="female")
        self.assertEqual(old["yearPillar"], "癸卯")
        self.assertEqual(late["yearPillar"], "甲辰")
        self.assertIn("甲辰年正月初一 子时", late["reportText"])
        self.assertIn("闰二月十六 子时（按三月安星）", cast("2023-04-05T23:00:00+08:00", gender="male")["reportText"])
        self.assertEqual(late, cast("2024-02-09T15:00:00Z", gender="female"))
        self.assertEqual(late["palaces"], cast("2024-02-10T00:59:59+08:00", gender="female")["palaces"])
        for day, date, month, life in ((5, 15, 2, "卯"), (6, 16, 3, "辰")):
            c = cast(f"2023-04-0{day}T00:00:00+08:00", gender="male")
            self.assertEqual(c["lunar"], {"year": 2023, "month": 2, "day": date, "isLeap": True})
            self.assertEqual(c["effectiveMonth"], month)
            self.assertEqual(c["lifePalace"], life)

    def test_direction_and_dense_palace(self):
        for year, gender, direction in (
            (1984, "male", "顺行"), (1984, "female", "逆行"), (1985, "male", "逆行"), (1985, "female", "顺行")
        ):
            c = cast(f"{year}-10-24T18:00:00+08:00", gender=gender)
            self.assertEqual(c["direction"], direction)
            ages = sorted(a for p in c["palaces"] for a in p["minorAges"])
            self.assertEqual(ages, list(range(1, 121)))
            order = sorted(c["palaces"], key=lambda p: p["decade"]["start"])
            self.assertEqual(order[0]["name"], "命宫")
            self.assertEqual(order[1]["name"], "父母" if direction == "顺行" else "兄弟")
            for i, palace in enumerate(order):
                start = c["bureau"]["number"] + 10 * i
                self.assertEqual(palace["decade"], {"start": start, "end": start + 9})
        p = cast("1984-10-24T18:00:00+08:00", gender="male")["palaces"][1]
        self.assertCountEqual(p["minorStars"], "右弼 天魁 左辅 文昌 文曲 陀罗".split())
        self.assertCountEqual(p["majorStars"], ["七杀", "廉贞"])

    def test_brightness_coverage(self):
        levels, years = set(), set()
        for year in range(1984, 2044):
            for month in (3, 9):
                day = year % 28 + 1
                hour = 2 * ((year + month) % 12)
                c = cast(f"{year}-{month:02d}-{day:02d}T{hour:02d}:00:00+08:00", gender="female")
                years.add(c["yearPillar"])
                stars = set()
                for p in c["palaces"]:
                    stars.update(p["majorStars"] + p["minorStars"] + p["otherStars"])
                    ranked = [s for s in p["minorStars"] if s in ("文昌", "文曲", "禄存", "擎羊", "陀罗", "火星", "铃星")]
                    self.assertCountEqual(p["brightness"], p["majorStars"] + ranked)
                    for star, level in p["brightness"].items():
                        levels.add((star, p["branch"]))
                        self.assertRegex(level, "^[庙旺得利平不陷]$")
                self.assertEqual(len(stars), 66)
        self.assertEqual(len(years), 60)
        self.assertEqual(len(levels), 18 * 12 + 3 * 8)  # 禄存、擎羊、陀罗各有八个可能的宫位

    def test_invalid_input(self):
        for gender in (None, "男", "unknown", 0, True):
            with self.assertRaisesRegex(ValueError, "gender"):
                cast(CHARTS[0]["at"], gender=gender)
        with self.assertRaises(TypeError):
            cast(CHARTS[0]["at"])
        for bad in ("2024-02-10T00:00:00", "2024-02-30T00:00:00Z", "2100-12-31T23:00:00+08:00"):
            with self.assertRaises(ValueError):
                cast(bad, gender="male")
