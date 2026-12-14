# What the AI is asked when an item has to be made, for the 6-item test. The
# site builds the same from the same two files in prompt/.

import pathlib
import re

PROMPT = pathlib.Path(__file__).parent / "prompt"


def build_messages(hobby: str, level: int, description: str, previous: str | None) -> list[dict]:
    """The guide and the example, then the item. `previous` is the script of the item this one replaces."""
    guide = (PROMPT / "style_guide.md").read_text(encoding="utf-8")
    example = (PROMPT / "example_item.py").read_text(encoding="utf-8")
    item = f"Hobby: {hobby}. Mastery level: {level}.\nBuild: {description}."
    if previous:
        item += (
            "\nThis is an upgrade. Keep it recognisable as the next version of this previous item, "
            f"in the same style and roughly the same size:\n```python\n{previous}```"
        )
    return [
        # The same for every item and first, so the AI's host can remember it, which makes it cheaper.
        {"role": "system", "content": f"{guide}\nExample of a good script in the house style:\n```python\n{example}```"},
        {"role": "user", "content": item},
    ]


def find_script(reply: str) -> str:
    """The script in the AI's reply: the longest code block, or the whole reply if there's none."""
    # `\Z` is the end of the reply: one that was cut off never closes its block.
    blocks = re.findall(r"```(?:python|py)?[ \t]*\n(.*?)(?:```|\Z)", reply, flags=re.DOTALL)
    return max(blocks or [reply], key=len).strip() + "\n"
