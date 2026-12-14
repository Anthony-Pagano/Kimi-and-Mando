# The test to pass before Mando gets items: can the AI that plays him write
# scripts for 6 items, and how good and how expensive are they? The AI is asked
# from this computer; its scripts only ever run on Modal.
#
# Put modal_items.py on Modal first (`modal deploy packages/items/modal_items.py`).
# Then, from the repo's folder:
#   modal run packages/items/run_item_test.py --pretend           free: the example stands in for the AI's replies
#   (set -a; . ./.env; modal run packages/items/run_item_test.py)  the real one: costs about 2 to 6 cents, and 30 if everything goes wrong
#
# The brackets keep the key from .env out of the rest of your terminal session.
# Open data/item-test/report.html afterwards. It passes when at least 5 of 6 are
# made within 3 tries, you'd put at least 5 in the flat, and they cost under 1
# cent each.

import pathlib

import modal

from ask_ai import ask_ai
from item_prompt import PROMPT
from item_test import TEST_ITEMS, build_item, write_report

app = modal.App("mando-items-test")


@app.local_entrypoint()
def run_test(pretend: bool = False, out: str = "data/item-test") -> None:
    example = (PROMPT / "example_item.py").read_text(encoding="utf-8")
    ask = (lambda messages: (f"```python\n{example}```", 0.0)) if pretend else ask_ai
    make = modal.Function.from_name("mando-items", "make_item").remote
    folder = pathlib.Path(out)
    folder.mkdir(parents=True, exist_ok=True)

    scripts, records = {"example": example}, []
    for item in TEST_ITEMS:
        print(f"{item['id']}: {item['description']}")
        record = build_item(item, scripts.get(item.get("previous")), ask, make)
        records.append(record)
        (folder / f"{item['id']}.py").write_text(record["script"], encoding="utf-8")
        if record["result"]:
            scripts[item["id"]] = record["script"]
            (folder / f"{item['id']}.glb").write_bytes(record["result"]["glb"])
            (folder / f"{item['id']}.png").write_bytes(record["result"]["picture"])
        print(f"  {'made' if record['result'] else 'NOT made'}, {len(record['errors'])} mistakes, {100 * record['dollars']:.2f} cents")
        # After every item, so a test that stops halfway still has a report.
        (folder / "report.html").write_text(write_report(records), encoding="utf-8")
    print(f"Open {folder / 'report.html'}")
