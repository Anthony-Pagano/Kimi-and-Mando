# Tests for the 6-item test itself, with a made-up AI and a made-up item maker.

import unittest

from ask_ai import MOST_TOKENS
from item_prompt import build_messages, find_script
from item_test import TEST_ITEMS, TRIES, build_item, write_report

GOOD = {"ok": True, "glb": b"model", "picture": b"picture", "numbers": {"triangles": 10, "parts": 1, "materials": 1, "size": [1, 1, 1]}}
BAD = {"ok": False, "kind": "shape", "error": "it has 9000 triangles"}
BOARD = {"id": "board", "hobby": "surfing", "level": 3, "description": "a <nice> board"}


def made_up_ai(replies):
    """An AI that gives these replies in turn, at 1 cent each, and remembers what it was asked."""
    asked = []

    def ask(messages):
        asked.append([dict(message) for message in messages])
        return replies[len(asked) - 1], 0.01

    return ask, asked


class FindScript(unittest.TestCase):
    def test_inside_a_code_block(self):
        self.assertEqual(find_script("Here:\n```python\nimport bpy\n```\nEnjoy!"), "import bpy\n")

    def test_the_longest_of_several(self):
        self.assertEqual(find_script("```\nx\n```\n```py\nimport bpy\n```"), "import bpy\n")

    def test_without_a_code_block(self):
        self.assertEqual(find_script("import bpy"), "import bpy\n")

    def test_a_block_that_was_cut_off(self):
        self.assertEqual(find_script("```python\nimport bpy\nx = 1"), "import bpy\nx = 1\n")


class BuildMessages(unittest.TestCase):
    def test_the_guide_and_the_example_come_first(self):
        system, user = build_messages("surfing", 2, "a board", None)
        self.assertIn("House style", system["content"])
        self.assertIn("board_outline", system["content"])
        self.assertIn("a board", user["content"])
        self.assertNotIn("upgrade", user["content"])

    def test_an_upgrade_comes_with_the_item_before(self):
        _, user = build_messages("surfing", 3, "a board", "old = 1\n")
        self.assertIn("upgrade", user["content"])
        self.assertIn("old = 1", user["content"])


class BuildItem(unittest.TestCase):
    def test_right_the_first_time(self):
        ask, asked = made_up_ai(["import bpy"])
        record = build_item(BOARD, None, ask, lambda script: GOOD)
        self.assertEqual((len(asked), record["result"], record["script"], record["dollars"]), (1, GOOD, "import bpy\n", 0.01))

    def test_it_hears_what_went_wrong_and_tries_again(self):
        ask, asked = made_up_ai(["x = 1", "x = 2"])
        results = iter([BAD, GOOD])
        record = build_item(BOARD, None, ask, lambda script: next(results))
        self.assertIn("9000 triangles", asked[1][-1]["content"])
        self.assertEqual(asked[1][-2], {"role": "assistant", "content": "x = 1"})
        self.assertEqual((record["errors"], record["dollars"], record["script"]), (["shape: it has 9000 triangles"], 0.02, "x = 2\n"))

    def test_it_gives_up_in_the_end(self):
        ask, asked = made_up_ai(["x = 1"] * 10)
        record = build_item(BOARD, None, ask, lambda script: BAD)
        self.assertEqual((len(asked), record["result"], len(record["errors"])), (TRIES, None, TRIES))

    def test_a_bad_script_never_reaches_the_maker(self):
        ask, _ = made_up_ai(["import os"] * TRIES)
        record = build_item(BOARD, None, ask, lambda script: self.fail("it was sent to Modal"))
        self.assertIn("importing `os`", record["errors"][0])


class Report(unittest.TestCase):
    def test_it_shows_the_items_and_the_bar(self):
        records = [
            {"item": BOARD, "result": GOOD, "errors": [], "dollars": 0.004, "script": "x"},
            {"item": {**BOARD, "id": "other"}, "result": None, "errors": ["shape: <bad>"], "dollars": 0.02, "script": "x"},
        ]
        page = write_report(records)
        for text in ["1 of 2", "board.png", "a &lt;nice&gt; board", "shape: &lt;bad&gt;", "1.20 cents"]:
            self.assertIn(text, page)


class TheTest(unittest.TestCase):
    def test_six_items_two_of_them_upgrades(self):
        self.assertEqual(len(TEST_ITEMS), 6)
        self.assertEqual(sum("previous" in item for item in TEST_ITEMS), 2)
        self.assertLessEqual(MOST_TOKENS, 12_000)


if __name__ == "__main__":
    unittest.main()
