# The 6-item test, without its start button (run_item_test.py): the items, how
# one gets made, and the report. Nothing here calls the AI or Modal by itself.

import html
import json
from collections.abc import Callable

from item_prompt import build_messages, find_script
from safety_check import find_problems

TRIES = 3
TEST_ITEMS = [
    {"id": "surf_l3", "hobby": "surfing", "level": 3, "previous": "example",
     "description": "a secondhand longboard, cream with a teal stripe along each rail, a little scuffed"},
    {"id": "guitar_l2", "hobby": "guitar", "level": 2,
     "description": "a beat-up cheap acoustic guitar leaning on a small floor stand"},
    {"id": "guitar_l3", "hobby": "guitar", "level": 3, "previous": "guitar_l2",
     "description": "a nicer acoustic guitar with a two-tone sunburst body, on a proper floor stand"},
    {"id": "bonsai_l2", "hobby": "bonsai", "level": 2,
     "description": "a small bonsai tree in a shallow glazed ceramic pot"},
    {"id": "drums_l2", "hobby": "drumming", "level": 2,
     "description": "a drum practice pad on a short stand, with two drumsticks resting on the pad"},
    {"id": "skate_l2", "hobby": "skateboarding", "level": 2,
     "description": "a skateboard with worn grip tape and chunky wheels, lying flat on the floor"},
]


def build_item(item: dict, previous: str | None, ask: Callable, make: Callable) -> dict:
    """Asks the AI for a script and has it made. On a mistake the AI hears what it was and tries again."""
    messages = build_messages(item["hobby"], item["level"], item["description"], previous)
    record = {"item": item, "result": None, "errors": [], "dollars": 0.0, "script": ""}
    for _ in range(TRIES):
        reply, dollars = ask(messages)
        record["dollars"] += dollars
        record["script"] = find_script(reply)
        problems = find_problems(record["script"])
        result = {"ok": False, "kind": "safety", "error": "\n".join(problems)} if problems else make(record["script"])
        if result["ok"]:
            record["result"] = result
            break
        record["errors"].append(f"{result['kind']}: {result['error']}")
        messages += [
            {"role": "assistant", "content": reply},
            {"role": "user", "content": f"That script didn't work. {record['errors'][-1]}\nFix it and reply with the whole corrected script."},
        ]
    return record


def write_report(records: list[dict]) -> str:
    made = sum(record["result"] is not None for record in records)
    cents = 100 * sum(record["dollars"] for record in records) / len(records)
    items = ""
    for record in records:
        item, result = record["item"], record["result"]
        picture = f'<img src="{item["id"]}.png" alt="">' if result else "<p>It couldn't be made.</p>"
        errors = "".join(f"<li>{html.escape(error)}</li>" for error in record["errors"])
        items += f"""<section>{picture}<div>
            <h2>{html.escape(item["hobby"])}, level {item["level"]}{", an upgrade" if "previous" in item else ""}</h2>
            <p>{html.escape(item["description"])}</p>
            <p>{100 * record["dollars"]:.2f} cents. {html.escape(json.dumps(result["numbers"])) if result else ""}</p>
            <ul>{errors}</ul><p>Would you put it in the flat?</p></div></section>"""
    return f"""<!doctype html><meta charset="utf-8"><title>Item test</title>
        <style>body {{ font-family: sans-serif; max-width: 900px; margin: 2em auto; }} section {{ display: flex; gap: 1.5em; margin: 2em 0; }} img {{ width: 320px; height: 320px; }}</style>
        <h1>{made} of {len(records)} made, {cents:.2f} cents each for the AI</h1>{items}"""
