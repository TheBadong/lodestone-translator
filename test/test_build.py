import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parent.parent


class BuildTest(unittest.TestCase):
    def test_builds_browser_specific_packages(self):
        with tempfile.TemporaryDirectory() as output:
            subprocess.run(
                [sys.executable, str(ROOT / "scripts/build.py"), "--output", output],
                check=True,
                capture_output=True,
                text=True,
            )
            for browser in ("chrome", "firefox"):
                archive = Path(output) / f"lodestone-translator-{browser}.zip"
                with ZipFile(archive) as package:
                    self.assertIsNone(package.testzip())
                    self.assertEqual(
                        set(package.namelist()),
                        {"manifest.json", "background.js", "content.js", "content.css", "item-name.js"},
                    )
                    manifest = json.loads(package.read("manifest.json"))
                    self.assertEqual(manifest["manifest_version"], 3)
                    self.assertIn("clipboardWrite", manifest["permissions"])
                    if browser == "chrome":
                        self.assertEqual(manifest["background"], {"service_worker": "background.js"})
                        self.assertNotIn("browser_specific_settings", manifest)
                    else:
                        self.assertEqual(manifest["background"], {"scripts": ["background.js"]})
                        self.assertIn("browser_specific_settings", manifest)
                    self.assertEqual(manifest["content_scripts"][0]["js"], ["item-name.js", "content.js"])
                    self.assertEqual(
                        set(manifest["host_permissions"]),
                        {
                            "https://eu.finalfantasyxiv.com/*",
                            "https://na.finalfantasyxiv.com/*",
                            "https://fr.finalfantasyxiv.com/*",
                        },
                    )


if __name__ == "__main__":
    unittest.main()
