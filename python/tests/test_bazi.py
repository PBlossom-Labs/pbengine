import json
from datetime import datetime
from pathlib import Path
import unittest

from pbengine import bazi, xiaoliuren
from pblossom.chart_time import chart_time

CASES = json.loads((Path(__file__).resolve().parents[2] / "fixtures/bazi.json").read_text(encoding="utf-8"))


class BaziTest(unittest.TestCase):
    def test_independent_cases(self):
        for f in CASES:
            with self.subTest(f["at"]):
                chart = bazi.cast(f["at"], gender=f["gender"])
                cols = list(chart["details"].values())
                self.assertEqual(list(chart["pillars"].values()), f["pillars"])
                for field, expected in (("stemGod", "stemGods"), ("naYin", "naYin"), ("growth", "growth")):
                    self.assertEqual([c[field] for c in cols], f[expected])
                self.assertEqual(["".join(c["voidBranches"]) for c in cols], f["voids"])
                decades = chart["luck"]["decades"]
                self.assertEqual(len(decades), 10)
                self.assertEqual([d["ganZhi"] for d in decades[:3]], f["firstThree"])
                if "startDate" in f:
                    self.assertEqual(chart["luck"]["start"][:10], f["startDate"])
                for a, b in zip(decades, decades[1:]):
                    self.assertEqual(a["endExclusive"], b["start"])
                self.assertEqual(chart, bazi.cast(datetime.fromisoformat(f["at"]), gender=f["gender"]))
        chart = bazi.cast(CASES[0]["at"])
        self.assertIsNone(chart["luck"])
        self.assertEqual([x["stem"] + x["god"] for x in chart["details"]["day"]["hidden"]],
                         ["丙正官", "戊正印", "庚劫财"])

    def test_boundaries(self):
        before = bazi.cast("2024-02-04T16:26:59.999+08:00")
        after = bazi.cast("2024-02-04T08:27:00Z", gender="female")
        self.assertEqual(list(before["pillars"].values())[:2], ["癸卯", "乙丑"])
        self.assertEqual(list(after["pillars"].values())[:2], ["甲辰", "丙寅"])
        self.assertEqual(after["luck"]["minutes"], 0)
        self.assertEqual(before["monthEnd"], after["monthStart"])
        for at, year in [("1900-01-01T00:00", 1899), ("2024-02-04T16:27", 2023),
                         ("2024-02-09T22:59", 2023), ("2024-02-09T23:00", 2024), ("2024-12-31T23:59", 2024)]:
            self.assertEqual(chart_time(at + "+08:00")["lunar"]["year"], year)
        self.assertEqual(bazi.cast("1940-02-29T15:28:00+08:00", gender="male")["luck"]["start"],
                         "1941-12-18T05:28:00+08:00")

    def test_invalid(self):
        for bad in ["2024-01-01", "2024-02-30T00:00:00Z", "2024-01-01T11:33+08:60",
                    "2100-12-31T23:00+08:00", datetime(2020, 2, 2), False, None]:
            with self.assertRaises((ValueError, TypeError)):
                bazi.cast(bad)
        with self.assertRaises(ValueError):
            bazi.cast(CASES[0]["at"], gender=True)
        with self.assertRaises(ValueError):
            xiaoliuren.cast(CASES[0]["at"], numbers=[6, 2**53, 1])
