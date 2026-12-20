"""PBlossom Core 的历法和排盘。"""

import json
from importlib.resources import files


ALGORITHM_VERSION = json.loads(
    files(__package__).joinpath("data", "algorithm-version.json").read_text(encoding="utf-8")
)["version"]
