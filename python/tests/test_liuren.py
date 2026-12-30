from datetime import datetime, timedelta, timezone
from hashlib import sha256
import unittest

from pbengine import calendar, liuren


class LiurenTest(unittest.TestCase):
    def check(self, date, day, month, hour, uppers, branches, kinds):
        at = date + "T12:00:00+08:00"
        with self.subTest(day=day, month=month, hour=hour):
            self.assertEqual(calendar.at(at)["gzDay"], day)
            result = liuren.cast(at, month_general=month, hour_branch=hour)
            chart = result["liuren"]
            self.assertEqual("".join(x["upper"] for x in chart["fourLessons"]), uppers)
            self.assertEqual("".join(x["branch"] for x in chart["threeTransmissions"]), branches)
            self.assertEqual(chart["courseTypes"], kinds)
            self.assertIn("课体：" + "、".join(kinds) + "\n", result["reportText"])

    def test_duplicate_uppers(self):
        # 《大六壬探原》卷上推演篇，影印本第 60、73 页。按干上神查表。
        self.check("2024-01-01", "甲子", "戌", "子", "子戌戌申", "戌申午", ["元首课"])
        self.check("2024-01-01", "甲子", "寅", "子", "辰午寅辰", "辰午申", ["重审课"])
        self.check("2024-01-03", "丙寅", "酉", "子", "寅亥亥申", "亥申巳", ["遥克课", "蒿矢"])
        self.check("2024-02-20", "甲寅", "亥", "子", "丑子丑子", "子亥戌", ["重审课", "比用"])
        self.check("2024-02-20", "甲寅", "午", "子", "申寅申寅", "寅申寅", ["返吟课"])

    def test_liuren_daquan_volume_seven(self):
        self.check("2024-01-04", "丁卯", "亥", "丑", "巳卯丑亥", "亥酉未", ["重审课", "涉害"])
        self.check("2024-02-06", "庚子", "申", "戌", "午辰戌申", "午辰寅", ["元首课", "涉害"])
        self.check("2024-01-31", "甲午", "午", "辰", "辰午申戌", "辰午申", ["重审课", "涉害"])
        self.check("2024-02-22", "丙辰", "辰", "卯", "午未巳午", "亥午午", ["别责课"])
        self.check("2024-02-25", "己未", "酉", "未", "酉亥酉亥", "酉酉酉", ["八专课"])
        self.check("2024-01-29", "壬辰", "酉", "酉", "亥亥辰辰", "亥辰戌", ["伏吟课"])
        self.check("2024-02-07", "辛丑", "亥", "巳", "辰戌未丑", "亥未辰", ["返吟课", "井栏射"])

    def test_she_hai_methods(self):
        for at, pb, tanyuan in [
            ("2024-01-04T18:00:00+08:00", "未亥卯", "亥卯未"),  # 丁卯日，亥临未，下贼上
            ("2024-01-13T12:00:00+08:00", "寅酉辰", "子未寅"),  # 丙子日，子临巳，上克下
        ]:
            original = liuren.cast(at)
            other = liuren.cast(at, she_hai="tanyuan")
            self.assertEqual(liuren.cast(at, she_hai="pb"), original)
            self.assertEqual(original["liuren"]["fourLessons"], other["liuren"]["fourLessons"])
            for result, method, branches, name in [
                (original, "pb", pb, "PB"), (other, "tanyuan", tanyuan, "《大六壬探原》"),
            ]:
                self.assertEqual(result["liuren"]["sheHai"], method)
                self.assertEqual("".join(t["branch"] for t in result["liuren"]["threeTransmissions"]), branches)
                self.assertIn("涉害取法：" + name, result["reportText"])
        for invalid in [None, "", "other", 1]:
            with self.assertRaises(ValueError):
                liuren.cast("2024-01-01T12:00:00+08:00", she_hai=invalid)

    def test_tanyuan_all_days(self):
        # 影印本 NLC416-12jh005312-44906 第 60–76 页，按日、干上神顺序手录，UTF-8 连写。
        # 初传照录。三传摘要仅按天地盘订正两处，丁酉干上亥的亥卯午作亥卯未，甲辰干上巳的申辰寅作申亥寅。
        first = datetime(2024, 1, 1, 4, tzinfo=timezone.utc)  # 甲子日起，北京时间正午
        initials, triples = sha256(), sha256()
        for i in range(60):
            at = first + timedelta(days=i)
            hour = "寅辰巳未巳未申戌亥丑"[i % 10]  # 月将加日干寄宫，干上即所查之神
            for month in "子辰申丑巳酉寅午戌卯未亥":
                chart = liuren.cast(at, month_general=month, hour_branch=hour, she_hai="tanyuan")["liuren"]
                self.assertEqual(chart["fourLessons"][0]["upper"], month)
                branches = "".join(t["branch"] for t in chart["threeTransmissions"])
                initials.update(branches[0].encode())
                triples.update(branches.encode())
        self.assertEqual(initials.hexdigest(), "492cbcd2e5d967698b4e0b5ad7ade6c374b36ab89a2fa8de503d4cb0fe627fc9")
        self.assertEqual(triples.hexdigest(), "c8d8dba189483de7d485bcc8b4fcb556a62fdb3a376641eb989cd7b54a720ad4")
