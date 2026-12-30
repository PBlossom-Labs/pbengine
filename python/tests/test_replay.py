import json
from pathlib import Path
import unittest

from pbengine import bazi, liuren, liuyao, meihua, output, qimen, replay, xiaoliuren, ziwei


AT = "2024-01-13T12:00:00+08:00"
INVALID = json.loads((Path(__file__).resolve().parents[2] / "fixtures/replay-invalid.json").read_text())


class ReplayTests(unittest.TestCase):
    def test_native_charts(self):
        numbers = [1, 2, 3]
        lines = [6, 7, 8, 9, 7, 8]
        overrides = dict(monthGeneral="戌", hourBranch="卯", nobleMode="night")
        for record, chart in [
            (dict(method="meihua", numbers=numbers), meihua.cast(numbers, AT)),
            (dict(method="xiaoliuren"), xiaoliuren.cast(AT)),
            (dict(method="xiaoliuren", numbers=numbers), xiaoliuren.cast(AT, numbers=numbers)),
            (dict(method="liuren", overrides={"monthGeneral": None}), liuren.cast(AT)),
            (dict(method="liuren", sheHai="tanyuan"), liuren.cast(AT, she_hai="tanyuan")),
            (dict(method="liuren", longitude=116.39, overrides=overrides),
             liuren.cast(AT, longitude=116.39, month_general="戌", hour_branch="卯", noble_mode="night")),
            (dict(method="bazi"), bazi.cast(AT)),
            (dict(method="bazi", dayBoundary="23:00", gender="female"), bazi.cast(AT, gender="female")),
            (dict(method="ziwei", gender="female"), ziwei.cast(AT, gender="female")),
            (dict(method="qimen"), qimen.cast(AT)),
            (dict(method="liuyao", lines=lines), liuyao.cast(lines, AT)),
        ]:
            with self.subTest(record=record):
                result = replay(dict(record, at=AT))
                self.assertEqual(result, chart)
                self.assertEqual(output.for_ai(result)["method"], record["method"])

    def test_reject_invalid_records(self):
        for record in [None, "PB1", [], {"method": "qimen"}, dict(method="liuren", at=AT, longitude=float("nan")),
                       dict(method="xiaoliuren", at=AT, numbers=(1, 2, 3)),
                       dict(method="liuyao", at=AT, lines=(6, 7, 8, 9, 8, 7)),
                       *(dict(method="qimen", at=at) for at in INVALID["at"]),
                       *(dict(fields, at=AT) for fields in INVALID["conditions"])]:
            with self.subTest(record=record), self.assertRaises(ValueError):
                replay(record)
        with self.assertRaisesRegex(ValueError, "23:00"):
            replay(dict(method="bazi", at=AT, dayBoundary="00:00"))

    def test_time_limits(self):
        for at in ("1899-12-31T16:00:00Z", "2100-12-31T14:59:59+00:00",
                   "2026-01-01T00:00:00+18:00", "2026-01-01T00:00:00-18:00"):
            self.assertEqual(replay(dict(method="qimen", at=at)), qimen.cast(at))

    def test_legacy_js_rounding(self):
        limit = 2**53 - 1
        for numbers in ([6, limit, limit], [3, limit, 1], [4, 1, limit]):
            with self.assertRaisesRegex(ValueError, "旧版"):
                replay(dict(method="xiaoliuren", at=AT, numbers=numbers))
        numbers = [1, limit, limit]
        self.assertEqual(replay(dict(method="xiaoliuren", at=AT, numbers=numbers)), xiaoliuren.cast(AT, numbers=numbers))
