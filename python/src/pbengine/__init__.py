"""PBEngine 的公开入口，与旧导入路径共用同一份模块和历表。"""

import sys

from pblossom import ALGORITHM_VERSION, calendar, liuren, meihua, xiaoliuren

__all__ = ["ALGORITHM_VERSION", "calendar", "liuren", "meihua", "xiaoliuren"]

for _module in (calendar, liuren, meihua, xiaoliuren):
    sys.modules[f"{__name__}.{_module.__name__.split('.')[-1]}"] = _module
