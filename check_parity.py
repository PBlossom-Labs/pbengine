"""Compare public chart fields in both implementations, including time boundaries."""
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "python/src"))
from pblossom import calendar, liuren, meihua, xiaoliuren

cases = [
    ("2026-10-25T14:30:00+08:00", [1, 2, 3]),
    ("2026-10-25T06:30:00Z", [1, 2, 3]),
    ("2026-09-21T22:59:59+08:00", [9, 10, 9]),
    ("2026-09-21T23:00:00+08:00", [9, 10, 9]),
    ("2000-02-29T12:00:00+08:00", [64, 65, 66]),
    ("2026-02-04T04:01:59+08:00", [8, 5, 1]),
    ("2026-02-04T04:02:00+08:00", [8, 5, 1]),
]
script = """
const c = require('./javascript')
const cases = JSON.parse(require('node:fs').readFileSync(0, 'utf8'))
console.log(JSON.stringify(cases.map(([t,n]) => {
  const m = c.meihua.cast(n,t)
  return [c.calendar.at(t).gzDay, m.ganzhiText, m.cards.map(x=>x.name), m.moving_line,
    c.liuren.cast(t,{longitude:120.86}).liuren.threeTransmissions,
    c.xiaoliuren.cast(t).palace.name, c.xiaoliuren.cast(t,{numbers:n}).palace.name]
})))
"""
actual = json.loads(subprocess.check_output(
    ["node", "-e", script], cwd=ROOT, input=json.dumps(cases), text=True))
for (at, numbers), js in zip(cases, actual, strict=True):
    m = meihua.cast(numbers, at)
    py = [calendar.get_calendar_info(at)["gzDay"], m["ganzhiText"], [x["name"] for x in m["cards"]],
          m["moving_line"], liuren.cast(at, longitude=120.86)["liuren"]["threeTransmissions"],
          xiaoliuren.cast(at)["palace"]["name"], xiaoliuren.cast(at, numbers=numbers)["palace"]["name"]]
    if py != js:
        raise ValueError((at, py, js))
print(f"{len(cases)} cases passed")
