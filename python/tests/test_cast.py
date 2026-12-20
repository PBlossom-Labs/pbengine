import unittest

from pblossom import calendar, liuren, meihua, xiaoliuren


AT = "2026-10-25T14:30:00+08:00"


class CastTest(unittest.TestCase):
    def test_calendar(self):
        self.assertEqual(calendar.get_calendar_info(AT),
                         calendar.get_calendar_info("2026-10-25T06:30:00Z"))
        with self.assertRaises(ValueError):
            liuren.cast("2026-10-25T14:30:00")

    def test_meihua(self):
        chart = meihua.cast([1, 2, 3], AT)
        self.assertEqual([c["name"] for c in chart["cards"]], ["天泽履", "乾为天", "风火家人"])
        self.assertEqual(chart["moving_line"], 3)
        self.assertTrue(meihua.cast([8, 8, 6], AT)["cards"][2]["fromBian"])

    def test_liuren(self):
        chart = liuren.cast(AT)
        self.assertEqual(set(chart), {"calendar", "question", "liuren", "reportText"})
        self.assertEqual(len(chart["liuren"]["fourLessons"]), 4)
        self.assertEqual([t["branch"] for t in chart["liuren"]["threeTransmissions"]], list("子申辰"))

    def test_xiaoliuren(self):
        self.assertEqual(xiaoliuren.cast(AT)["palace"]["name"], "大安")
        palace = xiaoliuren.cast(AT, numbers=[1, 2, 3])["palace"]
        self.assertEqual(set(palace), {"name", "element", "god", "index"})
        self.assertEqual(palace["name"], "赤口")
