#!/usr/bin/env python3
"""Build browser-specific extension ZIP files."""

import argparse
import copy
import json
import os
from pathlib import Path
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parent.parent
FILES = ("background.js", "content.js", "content.css", "item-name.js")


def build(output):
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    output.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(dir=output) as temp:
        for browser in ("chrome", "firefox"):
            browser_manifest = copy.deepcopy(manifest)
            if browser == "chrome":
                browser_manifest.pop("browser_specific_settings")
                browser_manifest["background"].pop("scripts")
            else:
                browser_manifest.pop("minimum_chrome_version")
                browser_manifest["background"].pop("service_worker")

            name = f"lodestone-translator-{browser}.zip"
            archive = Path(temp) / name
            with ZipFile(archive, "w", compression=ZIP_DEFLATED) as package:
                package.writestr(
                    "manifest.json",
                    json.dumps(browser_manifest, indent=2, ensure_ascii=False) + "\n",
                )
                for filename in FILES:
                    package.write(ROOT / filename, filename)
            os.replace(archive, output / name)
            print(output / name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    build(parser.parse_args().output.resolve())
