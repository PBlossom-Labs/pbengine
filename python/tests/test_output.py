import json
from copy import deepcopy
import unittest
import re

from pbengine import bazi, calendar, liuren, liuyao, meihua, output, qimen, xiaoliuren, ziwei
from pbengine.output import for_ai

AT = "2026-01-01T12:00:55+08:00"
PRIVATE = "只留在原记录&<私记>"


def charts(at):
    return {
        "ziwei": ziwei.cast(at, gender="female"),
        "qimen": qimen.cast(at),
        "bazi": bazi.cast(at, gender="male"),
        "liuyao": liuyao.cast([9, 7, 9, 6, 7, 6], at),
        "meihua": meihua.cast([6, 1, 3], at, question=PRIVATE),
        "liuren": liuren.cast(at, longitude=120.86, question=PRIVATE),
        "xiaoliuren": xiaoliuren.cast(at, question=PRIVATE),
    }


def annotate(node):
    if isinstance(node, dict):
        for value in node.values():
            annotate(value)
        node["note"] = PRIVATE
    elif isinstance(node, list):
        for value in node:
            annotate(value)


class OutputTest(unittest.TestCase):
    def test_focus(self):
        z = ziwei.cast("1984-10-24T18:00:00+08:00", gender="female")
        z["palaces"].reverse()
        annotate(z)
        part = output.focus(z, "寅")
        self.assertEqual([p["name"] for p in [part["target"], part["opposite"], *part["trine"]]],
                         ["命宫", "迁移", "官禄", "财帛"])
        self.assertNotIn("田宅", json.dumps(part, ensure_ascii=False))
        self.assertEqual(output.focus(z, "巳")["target"]["majorStars"], ["武曲", "破军"])
        q = qimen.cast(AT)
        annotate(q)
        palace = output.focus(q, 8)
        self.assertEqual((palace["target"]["starGuest"], palace["doorDirection"]), ("天禽", "顺行"))
        del q["doorDirection"]
        self.assertEqual(output.focus(q, 8), palace)
        self.assertNotIn("doorDirection", q)
        for item in (part, palace):
            self.assertNotIn("time", item)
            self.assertNotIn("gender", item)
            self.assertNotIn(PRIVATE, json.dumps(item, ensure_ascii=False))
        for chart, key in [(q, True), (q, 0), (q, "8"), (z, "子丑"), (part, "寅"), (bazi.cast(AT), 1)]:
            with self.assertRaises(ValueError):
                output.focus(chart, key)
        z["palaces"][0] = z["palaces"][1]
        with self.assertRaises(ValueError):
            output.focus(z, "巳")

    def test_seven_outputs(self):
        for name, c in charts(AT).items():
            with self.subTest(method=name):
                original = deepcopy(c)
                data = for_ai(c)
                self.assertEqual(data["time"], AT)
                self.assertEqual(data["method"], name)
                self.assertEqual(data["schema"], "pbengine.chart.v1")
                self.assertEqual(data["rules"]["zone"], "UTC+8")
                self.assertEqual(data["rules"]["day"], "23:00")
                serialized = json.dumps(data, ensure_ascii=False, allow_nan=False)
                self.assertEqual(json.loads(serialized), data)
                self.assertNotRegex(serialized, "只留在原记录|question|reportText|longitude|trueSolarTime")
                page = output.html(c)
                self.assertNotRegex(page, "只留在原记录|<img|<svg|<canvas|href=")
                record = json.loads(re.search(r'id="chart">(.+?)</script>', page, re.S).group(1))
                self.assertEqual(record, {"data": data, "selected": None})
                self.assertIn("12:00:55", output.text(c))
                self.assertEqual(original, c)
                annotate(c)
                self.assertEqual(data, for_ai(c))
                self.assertEqual(page, output.html(c))
                self.assertEqual(serialized, json.dumps(data, ensure_ascii=False))
        with self.assertRaises(ValueError):
            for_ai({})

    def test_time_boundaries(self):
        self.assertEqual(calendar.at(0), calendar.at("1970-01-01T08:00:00+08:00"))
        self.assertEqual(calendar.at(-32400000), calendar.get_calendar_info(-3600000))
        self.assertNotEqual(calendar.at(-32400000)["gzDay"], calendar.get_calendar_info(-32400000)["gzDay"])
        self.assertEqual(charts(AT), charts("2026-01-01 12:00:55+0800"))
        self.assertEqual(charts(-32400000.5), charts(-32400000))
        for at in ("2024-02-29T24:00Z", "2024-02-10T00:00+08:99", "2024-02-10T00:00"):
            for f in (lambda t: ziwei.cast(t, gender="female"), qimen.cast, bazi.cast,
                      liuren.cast, xiaoliuren.cast, lambda t: meihua.cast([1, 2, 3], t),
                      lambda t: liuyao.cast([6, 7, 8, 9, 8, 9], t)):
                with self.assertRaises(ValueError):
                    f(at)
        west = liuren.cast("2026-01-01T03:04:59+08:00", longitude=-74.01)
        self.assertRegex(output.text(west), "真太阳时 2025-12-31 .*西经74.01°")
        self.assertEqual(for_ai(west)["rules"]["clock"], "真太阳时")
        self.assertEqual(for_ai(liuren.cast(AT))["rules"]["clock"], "北京时间")
        self.assertEqual(liuren.cast("2026-10-25T06:30:45.999Z", longitude=120.86),
                         liuren.cast("2026-10-25T06:30:45Z", longitude=120.86))

    def test_reading(self):
        z = ziwei.cast("2000-08-16T04:00:00+08:00", gender="female")
        self.assertIn("（不得地）", output.text(z))
        data = for_ai(z)
        data["palaces"][0]["minorAges"].pop()
        self.assertEqual(len(z["palaces"][0]["minorAges"]), 10)
        z["palaces"][0]["name"] = "</script><img src=x>"
        self.assertNotIn(z["palaces"][0]["name"], output.html(z))
        q = qimen.cast(AT)
        cell = for_ai(q)["palaces"][7]
        self.assertEqual([cell[k] for k in ("heavenOrigin", "star", "starGuest", "heavenGuest")], [2, "天芮", "天禽", "己"])
        m = meihua.cast([6, 1, 3], AT)
        self.assertIn("体互离用互兑", output.text(m))
        self.assertEqual(xiaoliuren.cast(AT)["solar"], "2026-01-01 12:00")
        for invalid in (["12", 3, 4], [2**53, 3, 4], [1.5, 1, 2], [True, 3, 4]):
            with self.assertRaises(ValueError):
                xiaoliuren.cast(AT, numbers=invalid)
