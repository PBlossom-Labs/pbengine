"""Run from a checkout. Compare public JS and Python outputs, without network or API keys."""
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import re

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "python/src"))
import pbengine
from pbengine import bazi, calendar, liuren, liuyao, meihua, output, qimen, xiaoliuren, ziwei

# Minimum fields for a fresh chart, not a schema for all historical records.
# Check against a fixed expectation even when both implementations drift together.
CONTRACT = {
    "meihua": ("0.1.0", "pillars numbers movingLine bodyPosition cards"),
    "liuren": ("0.1.1", "ganzhi sheHai monthGeneral hourBranch fourLessons threeTransmissions"),
    "xiaoliuren": ("0.1.0", "by nums steps palace"),
    "bazi": ("1.0.0", "pillars gender dayMaster monthStart monthEnd details luck"),
    "ziwei": ("1.0.0", "gender lunar yearPillar lifePalace bodyPalace bureau placement transformations palaces"),
    "qimen": ("1.0.0", "pillars dun ju xunPalace doorSteps doorDirection zhiFu zhiShi palaces"),
    "liuyao": ("1.0.0", "pillars inputLines movingLines original changed"),
}


def check_entry_points():
    """Both checkout and isolated installations must resolve the public names."""
    import pblossom
    for name in CONTRACT:
        if getattr(pbengine, name) is not getattr(pblossom, name):
            raise ValueError(f"Legacy import mismatch: {name}")
    subprocess.run(["node", "--input-type=module", "-e", """
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import * as esm from '@pblossom/engine'
import web from '@pblossom/engine/web'
const req = createRequire(import.meta.url)
const e = req('@pblossom/engine')
req.resolve('@pblossom/engine/web.css')
const methods = JSON.parse(process.argv[1])
assert.deepEqual(Object.keys(web.names).sort(), methods)
assert.deepEqual(Object.keys(e).filter(name => typeof e[name]?.cast === 'function').sort(), methods)
for (const key of Object.keys(e)) assert.equal(esm[key], e[key], key)
assert.equal(e.algorithmVersion, process.argv[2])
const at = '2026-01-01T12:00:00+08:00'
const max = Number.MAX_SAFE_INTEGER
assert.equal(e.xiaoliuren.cast(at, {numbers:[6, max, max]}).palace.name, '空亡')
for (const numbers of [[0,1,2], [true,1,2], [1.5,1,2], [max+1,1,2]]) {
  assert.throws(() => e.xiaoliuren.cast(at, {numbers}), TypeError)
  assert.throws(() => e.meihua.cast(numbers, at), TypeError)
}
""", json.dumps(sorted(CONTRACT)), pbengine.ALGORITHM_VERSION], cwd=ROOT, check=True)
    at = "2026-01-01T12:00:00+08:00"
    limit = 2**53 - 1
    compare("空亡", xiaoliuren.cast(at, numbers=[6, limit, limit])["palace"]["name"], "xiaoliuren")
    for numbers in ([0, 1, 2], [True, 1, 2], [1.5, 1, 2], [limit + 1, 1, 2]):
        for call, args in ((xiaoliuren.cast, {"at": at, "numbers": numbers}),
                           (meihua.cast, {"at": at, "numbers": numbers})):
            try:
                call(**args)
            except ValueError:
                continue
            raise ValueError(f"{call.__module__} accepted {numbers!r}")


# Shared instants, never taken from the system clock. Keep the original seven cases.
CASES = [
    ("2026-10-25T14:30:00+08:00", [1, 2, 3]),
    ("2026-10-25T06:30:00Z", [1, 2, 3]),
    ("2026-09-21T22:59:59+08:00", [9, 10, 9]),
    ("2026-09-21T23:00:00+08:00", [9, 10, 9]),
    ("2000-02-29T12:00:00+08:00", [64, 65, 66]),
    ("2026-02-04T04:01:59+08:00", [8, 5, 1]),
    ("2026-02-04T04:02:00+08:00", [8, 5, 1]),
    ("2026-10-25T06:30:45.999Z", [6, 2**53 - 1, 2**53 - 1]),
    ("2026-01-01T03:04:59+08:00", [6, 1, 3]),
    ("2000-08-16 04:00+0800", [1, 1, 1]),
    ("1940-02-29T15:28:00+08:00", [3, 7, 5]),
    ("2023-04-05T22:59:59.999+08:00", [1, 3, 2]),
    ("2023-04-05T23:00:00+08:00", [8, 8, 6]),
    ("2024-02-09T23:00:00+08:00", [1, 2, 4]),
    ("2024-02-10T01:30:00+10:30", [7, 2, 5]),
    ("2026-06-21T16:23:59.999+08:00", [1, 3, 1]),
    ("2026-06-21T16:24:00+08:00", [3, 2, 2]),
    (-32400000.5, [8, 4, 6]),
    ("2057-09-27T23:00:00+08:00", [3, 2, 1]),
    ("2024-01-13T12:00:00+08:00", [1, 2, 3]),
    ("1900-01-01T00:00:00+08:00", [1, 8, 4]),
    ("2100-12-31T22:59:59.999+08:00", [8, 6, 1]),
]

SCRIPT = """
const e = require('@pblossom/engine')
const web = require('@pblossom/engine/web')
const { html } = require('@pblossom/engine/page')
const cases = JSON.parse(require('node:fs').readFileSync(0, 'utf8'))
for (const { at, numbers, gender, lines, longitude } of cases) {
  const charts = {
    meihua: e.meihua.cast(numbers, at),
    liuren: e.liuren.cast(at, { longitude }),
    tanyuan: e.liuren.cast(at, { sheHai: "tanyuan" }),
    manual: e.liuren.cast(at, { hourBranch: '卯', monthGeneral: '戌', nobleMode: 'night' }),
    xiaoliuren: e.xiaoliuren.cast(at),
    reported: e.xiaoliuren.cast(at, { numbers }),
    bazi: e.bazi.cast(at, { gender }),
    plain: e.bazi.cast(at),
    ziwei: e.ziwei.cast(at, { gender }),
    qimen: e.qimen.cast(at),
    liuyao: e.liuyao.cast(lines, at),
  }
  const result = { calendar: e.calendar.at(at), ganzhiText: charts.meihua.ganzhiText }
  for (const [name, chart] of Object.entries(charts)) {
    result[name] = { ai: e.output.forAI(chart), text: e.output.text(chart), web: JSON.parse(html(chart).split('id="chart">')[1].split('</script>')[0]) }
    if (name === 'ziwei' || name === 'qimen') {
      result[name].focus = chart.palaces.map(p => web.focus(result[name].ai, p.branch ?? p.number))
    }
    // Meihua keeps different legacy presentation fields on the two platforms.
    if (name !== 'meihua') result[name].raw = chart
  }
  console.log(JSON.stringify(result, (key, value) => {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new TypeError('Non-finite number before serialization: ' + key)
    }
    return value
  }))
}
"""


def compare(expected, actual, path):
    # JSON has one numeric type. Never allow True == 1, tolerance or NaN.
    if type(expected) in (int, float) and type(actual) in (int, float):
        if math.isfinite(expected) and expected == actual:
            return
        raise ValueError(f"{path}: Python {expected!r}, JS {actual!r}")
    if not isinstance(expected, (dict, list)) and type(expected) is type(actual) and expected == actual:
        return
    if isinstance(expected, dict) and isinstance(actual, dict) and expected.keys() == actual.keys():
        for k in expected:
            compare(expected[k], actual[k], path + "." + k)
    elif isinstance(expected, list) and isinstance(actual, list) and len(expected) == len(actual):
        for i, (left, right) in enumerate(zip(expected, actual)):
            compare(left, right, f"{path}[{i}]")
    elif isinstance(expected, str) and isinstance(actual, str):
        pos = next((i for i, (a, b) in enumerate(zip(expected, actual)) if a != b), min(len(expected), len(actual)))
        raise ValueError(f"{path} at {pos}: Python {expected[pos:pos+50]!r}, JS {actual[pos:pos+50]!r}")
    else:
        raise ValueError(f"{path}: Python {str(expected)[:160]}, JS {str(actual)[:160]}")


def check_chart(name, data):
    method = {"manual": "liuren", "tanyuan": "liuren", "reported": "xiaoliuren", "plain": "bazi"}.get(name, name)
    version, required = CONTRACT[method]
    ai = data["ai"]
    compare(["pbengine.chart.v1", method, version, "UTC+8", "23:00"],
            [ai["schema"], ai["method"], ai["version"], ai["rules"]["zone"], ai["rules"]["day"]], name)
    missing = {"time", *required.split()} - ai.keys()
    if missing:
        raise ValueError(f"{method}: missing {sorted(missing)}")
    compare(ai, data["web"]["data"], name + ".web.data")
    if method == "liuren":
        compare("tanyuan" if name == "tanyuan" else "pb", ai["sheHai"], name + ".sheHai")
    if method not in ("ziwei", "qimen"):
        return
    key, expected, scope = (("branch", set("子丑寅卯辰巳午未申酉戌亥"), "三方四正") if method == "ziwei"
                            else ("number", set(range(1, 10)), "单宫"))
    parts = data["focus"]
    if len(parts) != len(expected) or {p[key] for p in ai["palaces"]} != expected:
        raise ValueError(f"{name}: incomplete palace set")
    for palace, part in zip(ai["palaces"], parts, strict=True):
        compare([scope, palace, "warning" in ai, ai.get("warning")],
                [part["scope"], part["target"], "warning" in part, part.get("warning")], name + ".focus.target")
        compare(["pbengine.focus.v1", method, version, ai["rules"]],
                [part["schema"], part["method"], part["version"], part["rules"]], name + ".focus")
        if {"time", "gender", "question", "note", "longitude"} & part.keys():
            raise ValueError(f"{name}: personal fields in focus")


def main():
    # Regression for the comparator itself. A numeric spelling is not a type
    # difference, but losing null, changing a boolean or rounding must fail.
    compare(120.0, 120, "number")
    for left, right in [(True, 1), (120.1, 120), ({"k": None}, {}), (None, []), (math.inf, math.inf)]:
        try:
            compare(left, right, "negative control")
        except ValueError:
            continue
        raise AssertionError(f"Comparator accepted {left!r} as {right!r}")
    check_entry_points()
    exported = {key for key in pbengine.__all__ if callable(getattr(getattr(pbengine, key), "cast", None))}
    if exported != CONTRACT.keys():
        raise ValueError(f"Python methods differ from CONTRACT: {exported ^ CONTRACT.keys()}")
    cases = []
    for i, (at, numbers) in enumerate(CASES):
        lines = ([7] * 6, [6, 9] * 3, [9, 7, 9, 6, 7, 6], [8] * 6)[i % 4]
        longitude = None if i >= len(CASES) - 2 else (-74.01 if i == 8 else 120.86)
        cases.append(dict(at=at, numbers=numbers, gender=("male", "female")[i % 2], lines=lines, longitude=longitude))
    if not cases:
        raise ValueError("No parity cases")
    cases.extend({**cases[0], "longitude": lon} for lon in (120, 0))
    records = subprocess.check_output(
        ["node", "-e", SCRIPT], cwd=ROOT, env={**os.environ, "TZ": "America/New_York"},
        input=json.dumps(cases), text=True, encoding="utf-8",
    ).splitlines()
    total = 0
    for case, record in zip(cases, records, strict=True):
        at, n, gender = case["at"], case["numbers"], case["gender"]
        charts = {
            "meihua": meihua.cast(n, at),
            "liuren": liuren.cast(at, longitude=case["longitude"]),
            "tanyuan": liuren.cast(at, she_hai="tanyuan"),
            "manual": liuren.cast(at, hour_branch="卯", month_general="戌", noble_mode="night"),
            "xiaoliuren": xiaoliuren.cast(at),
            "reported": xiaoliuren.cast(at, numbers=n),
            "bazi": bazi.cast(at, gender=gender),
            "plain": bazi.cast(at),
            "ziwei": ziwei.cast(at, gender=gender),
            "qimen": qimen.cast(at),
            "liuyao": liuyao.cast(case["lines"], at),
        }
        if not CONTRACT.keys() <= charts.keys():
            raise ValueError(f"Missing parity cases: {CONTRACT.keys() - charts.keys()}")
        py = {"calendar": calendar.at(at), "ganzhiText": charts["meihua"]["ganzhiText"]}
        for name, chart in charts.items():
            web = json.loads(re.search(r'id="chart">(.+?)</script>', output.html(chart), re.S).group(1))
            data = {"ai": output.for_ai(chart), "text": output.text(chart), "web": web}
            if name in ("ziwei", "qimen"):
                label = "branch" if name == "ziwei" else "number"
                data["focus"] = [output.focus(chart, p[label]) for p in chart["palaces"]]
            if name != "meihua":
                data["raw"] = chart
            check_chart(name, data)
            py[name] = data
            total += 1
        compare(py, json.loads(record), str(at))
    print(f"{len(cases)} input sets, {total} charts passed: calendar, raw fields, AI, palace focus, text and interactive page data")


if __name__ == "__main__":
    main()
