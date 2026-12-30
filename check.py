"""Local maintenance checks. No publishing, repository edits or browser required."""
import argparse
from importlib.metadata import distributions
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import tomllib
import unittest

ROOT = Path(__file__).resolve().parent


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def check_versions():
    root = read_json(ROOT / "package.json")
    js = read_json(ROOT / "javascript/package.json")
    py = tomllib.loads((ROOT / "python/pyproject.toml").read_text(encoding="utf-8"))["project"]
    if root["name"] != "@pblossom/engine" or py["name"] != "pbengine" or js.get("private") is not True:
        raise ValueError("Check package names and private JS entry")
    legacy = read_json(ROOT / "python/src/pblossom/data/algorithm-version.json")["version"]
    if root["algorithmVersion"] != js["algorithmVersion"] or js["algorithmVersion"] != legacy:
        raise ValueError("Legacy algorithmVersion mismatch")
    version = root["version"]
    n = r"(?:0|[1-9]\d*)"
    if not re.fullmatch(rf"{n}\.{n}\.{n}(?:-(?:dev|rc)\.{n})?", version):
        raise ValueError(f"Unsupported version pair: {version}")
    expected = version.replace("-dev.", ".dev").replace("-rc.", "rc")
    if js["version"] != version or py["version"] != expected:
        raise ValueError(f"Package versions differ: {version}, {js['version']}, {py['version']}")
    if py.get("dependencies") or any(m.get(key) for m in (root, js)
                                     for key in ("dependencies", "peerDependencies", "optionalDependencies")):
        raise ValueError("Unexpected runtime dependencies")
    return version, expected


def run(*args, cwd=ROOT):
    env = os.environ.copy()
    for key in ("NODE_PATH", "PYTHONPATH"):
        env.pop(key, None)
    subprocess.run(args, cwd=cwd, env=env, check=True)


def check_types(consumer=None):
    compiler = ROOT / "node_modules/typescript/bin/tsc"
    if not compiler.is_file():
        raise RuntimeError("TypeScript is required for development checks. Run npm ci --ignore-scripts first.")
    tests = ROOT / "test-types"
    flags = ["node", compiler, "--strict", "--exactOptionalPropertyTypes",
             "--noUncheckedIndexedAccess", "--noUncheckedSideEffectImports"]
    files = ["regression.mts", "common.cts", "library.mts"]
    if consumer:
        tests = shutil.copytree(tests, consumer / "test-types")
        run("node", "samples.cjs", cwd=tests)
        files.extend(["samples.mts", "--declaration"])
    else:
        files.append("--noEmit")
    run(*flags, "--module", "nodenext", "--lib", "es2022", *files, cwd=tests)
    run(*flags, "--module", "esnext", "--moduleResolution", "bundler", "--noEmit",
        "browser.mts", cwd=tests)
    if consumer:
        run(*flags, "--module", "nodenext", "--lib", "es2022", "--noEmit", "library.d.mts", cwd=tests)
        run("node", "regression.mjs", cwd=tests)
        run("node", "common.cjs", cwd=tests)
    print("TypeScript: Node ESM, CommonJS and bundler passed", flush=True)


def check_type_files(directory):
    # A missing ESM declaration may still type-check via the CommonJS fallback.
    def check_targets(conditions):
        for name, target in conditions.items():
            if isinstance(target, dict):
                check_targets(target)
            elif name == "types" and not (directory / target).is_file():
                raise ValueError(f"Missing declared types: {target}")

    meta = read_json(directory / "package.json")
    check_targets({"types": meta["types"], "exports": meta["exports"]})


def check_packages(versions):
    # Run a fresh copy of the same checker with only the installed packages.
    # Do not import the checkout or use an existing node_modules or site-packages.
    npm = shutil.which("npm")
    if not npm:
        raise RuntimeError("npm is required for --packages")
    with TemporaryDirectory(prefix="pbengine-") as temp:
        dest = Path(temp).resolve()
        run(npm, "pack", "--offline", "--ignore-scripts", "--silent", "--pack-destination", dest)
        run("uv", "build", "--offline", "python", "--out-dir", dest)
        archive, = dest.glob("*.tgz")
        wheel, = dest.glob("*.whl")
        run(npm, "install", "--prefix", dest, "--offline", "--ignore-scripts", "--no-audit",
            "--no-fund", archive, cwd=dest)
        target = dest / "python/src"
        run("uv", "pip", "install", "--offline", "--no-index", "--python", sys.executable,
            "--target", target, wheel, cwd=dest)
        package = dest / "node_modules/@pblossom/engine"
        check_type_files(package)
        check_type_files(package / "javascript")
        js = read_json(package / "package.json")
        py, = distributions(path=[str(target)])
        if (js["version"], py.version) != versions or py.name != "pbengine":
            raise ValueError("Installed package metadata differs from the checkout")
        check_types(dest)
        shutil.copyfile(ROOT / "check_parity.py", dest / "check_parity.py")
        run(sys.executable, "-I", "-S", "check_parity.py", cwd=dest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--packages", action="store_true", help="also build and install both local archives offline")
    args = parser.parse_args()
    versions = check_versions()
    print("PBEngine", *versions, flush=True)
    check_types()
    tests = sorted((ROOT / "javascript/test").rglob("*.test.cjs"))
    if not tests:
        raise ValueError("No JavaScript tests")
    run("node", "--test", *tests)
    sys.path.insert(0, str(ROOT / "python/src"))
    suite = unittest.defaultTestLoader.discover(str(ROOT / "python/tests"))
    if not suite.countTestCases() or not unittest.TextTestRunner().run(suite).wasSuccessful():
        raise SystemExit(1)
    run(sys.executable, "-I", "-S", "check_parity.py")
    if args.packages:
        check_packages(versions)
    print("Passed:", "source and installed packages" if args.packages else "source only")


if __name__ == "__main__":
    main()
