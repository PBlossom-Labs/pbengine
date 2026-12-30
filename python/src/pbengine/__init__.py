"""PBEngine 的公开入口，与旧导入路径共用同一份模块和历表。"""

import sys

from pblossom import ALGORITHM_VERSION, bazi, calendar, liuren, liuyao, meihua, output, qimen, xiaoliuren, ziwei

from ._replay import replay

__all__ = ["ALGORITHM_VERSION", "bazi", "calendar", "liuren", "liuyao", "meihua", "output", "qimen", "replay", "xiaoliuren", "ziwei"]

for _module in (bazi, calendar, liuren, liuyao, meihua, output, qimen, xiaoliuren, ziwei):
    sys.modules[f"{__name__}.{_module.__name__.split('.')[-1]}"] = _module
