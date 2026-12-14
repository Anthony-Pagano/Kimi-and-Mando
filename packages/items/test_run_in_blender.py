# Tests for starting Blender and taking in what it made. A few lines of Python
# written here stand in for Blender, so this runs anywhere.

import json
import os
import pathlib
import sys
import tempfile
import time
import unittest
from unittest import mock

import run_in_blender
from limits import LIMITS
from test_check_files import make_glb, make_picture

NUMBERS = {"triangles": 2, "parts": 1, "materials": 1, "size": [1.0, 0.5, 0.2]}
MAKE_GOOD_FILES = f"""
import json, pathlib, sys
folder = pathlib.Path(sys.argv[1])
(folder / "item.glb").write_bytes({make_glb()!r})
(folder / "item.png").write_bytes({make_picture(LIMITS["picture_pixels"])!r})
(folder / "report.json").write_text(json.dumps({{"ok": True, "numbers": {NUMBERS!r}}}))
"""


class RunInBlender(unittest.TestCase):
    def run_with(self, stand_in: str, script: str = "import bpy", seconds: int = 20) -> dict:
        with tempfile.TemporaryDirectory() as folder:
            program = pathlib.Path(folder) / "stand_in.py"
            program.write_text(stand_in)
            # `user=None`: only the box has the spare user that Blender runs as there.
            with mock.patch.object(run_in_blender, "BLENDER", [sys.executable, str(program)]), \
                 mock.patch.object(run_in_blender, "SPARE_USER", None), \
                 mock.patch.dict(LIMITS, blender_seconds=seconds), \
                 mock.patch("builtins.print"):
                return run_in_blender.run_in_blender(script)

    def test_a_good_item(self):
        result = self.run_with(MAKE_GOOD_FILES)
        self.assertTrue(result["ok"])
        self.assertEqual(result["glb"], make_glb())
        self.assertEqual(result["numbers"], NUMBERS)

    def test_the_script_arrives_exactly_as_written(self):
        result = self.run_with(
            "import json, pathlib, sys\nf = pathlib.Path(sys.argv[1])\n"
            "(f / 'report.json').write_text(json.dumps({'ok': False, 'kind': 'script', 'error': ascii((f / 'script.py').read_bytes())}))",
            script="x = 'é'\r\ny = 1\n",
        )
        self.assertEqual(result["error"], ascii("x = 'é'\r\ny = 1\n".encode()))

    def test_a_mistake_in_the_script(self):
        report = {"ok": False, "kind": "script", "error": "line 3: NameError"}
        result = self.run_with(f"import sys, pathlib\n(pathlib.Path(sys.argv[1]) / 'report.json').write_text({json.dumps(report)!r})")
        self.assertEqual(result, report)

    def test_one_that_takes_too_long_is_stopped(self):
        started = time.monotonic()
        # It leaves a helper running too, which is the usual way to outlive being stopped.
        result = self.run_with("import subprocess, time\nsubprocess.Popen(['sleep', '30'])\ntime.sleep(30)", seconds=1)
        self.assertEqual(result["kind"], "time")
        self.assertLess(time.monotonic() - started, 10)

    def test_one_that_takes_too_much_memory_is_stopped(self):
        started = time.monotonic()
        with mock.patch.dict(LIMITS, blender_megabytes=200):
            result = self.run_with("import time\na = bytearray(b'x' * 400_000_000)\ntime.sleep(30)")
        self.assertEqual(result["kind"], "memory")
        self.assertLess(time.monotonic() - started, 10)

    def test_the_memory_of_helpers_counts_too(self):
        with mock.patch.dict(LIMITS, blender_megabytes=200):
            result = self.run_with("import os, time\nos.fork(); os.fork()\na = bytearray(b'x' * 80_000_000)\ntime.sleep(30)")
        self.assertEqual(result["kind"], "memory")

    def test_a_crash(self):
        self.assertEqual(self.run_with("import os\nos.abort()")["kind"], "crash")

    def test_none_of_our_environment_gets_through(self):
        with mock.patch.dict(os.environ, MY_SECRET="abc"):
            result = self.run_with(
                "import json, os, pathlib, sys\n"
                "(pathlib.Path(sys.argv[1]) / 'report.json').write_text(json.dumps({'ok': False, 'kind': 'script', 'error': ' '.join(sorted(os.environ))}))"
            )
        self.assertNotIn("MY_SECRET", result["error"])

    def test_lies_about_what_was_made(self):
        # A script that got past the safety check could write all of this itself.
        bad = {
            "no model": "(folder / 'item.glb').unlink()",
            "another file in place of the model": "(folder / 'item.glb').write_bytes(b'hello')",
            "a link to a file outside": "(folder / 'item.glb').unlink(); (folder / 'item.glb').symlink_to('/etc/passwd')",
            "a pipe that never ends": "import os; (folder / 'item.glb').unlink(); os.mkfifo(folder / 'item.glb')",
            "a folder": "(folder / 'item.glb').unlink(); (folder / 'item.glb').mkdir()",
            "a web page in place of the picture": "(folder / 'item.png').write_text('<script>')",
            "a report that isn't one": "(folder / 'report.json').write_text('[1, 2]')",
            "a broken report": "(folder / 'report.json').write_text('{')",
            "a report that goes very deep": "(folder / 'report.json').write_text('[' * 100000)",
            "numbers that aren't": "(folder / 'report.json').write_text(json.dumps({'ok': True, 'numbers': {'triangles': '<script>'}}))",
            "no numbers": "(folder / 'report.json').write_text(json.dumps({'ok': True}))",
            "a number that's endless": "(folder / 'report.json').write_text('{\"ok\": true, \"numbers\": {\"parts\": 1, \"materials\": 1, \"size\": [Infinity, 1, 1]}}')",
        }
        for name, lie in bad.items():
            with self.subTest(name):
                result = self.run_with(MAKE_GOOD_FILES + lie)
                self.assertFalse(result["ok"])
                self.assertEqual(result["kind"], "result")

    def test_the_triangles_are_counted_again(self):
        lie = MAKE_GOOD_FILES.replace("'triangles': 2", "'triangles': 999999").replace('"triangles": 2', '"triangles": 999999')
        self.assertEqual(self.run_with(lie)["numbers"]["triangles"], 2)

    def test_a_very_long_explanation_is_cut(self):
        result = self.run_with(
            "import json, pathlib, sys\n"
            "(pathlib.Path(sys.argv[1]) / 'report.json').write_text(json.dumps({'ok': False, 'kind': 'nonsense', 'error': 'a' * 50000}))"
        )
        self.assertEqual(len(result["error"]), LIMITS["error_characters"])
        self.assertEqual(result["kind"], "script")


if __name__ == "__main__":
    unittest.main()
