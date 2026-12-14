# Mando's item maker on Modal, which rents out a computer for only as long as
# one item takes. A Blender script goes in; a 3D model (GLB), a picture of it
# and its numbers come out, or an explanation of what's wrong.
#
# The script is written by an AI, so it's treated as if a stranger sent it: it's
# checked first (safety_check.py), and then run in a box with nothing in it.
#
# From the repo's folder:
#   modal deploy packages/items/modal_items.py    puts it on Modal, and prints its address
#   modal run packages/items/modal_items.py       makes the example there, and saves it here

import base64
import json
import pathlib
import time

import modal

from limits import LIMITS
from safety_check import find_problems

HERE = pathlib.Path(__file__).parent
THERE = "/items"
CODE = ["limits.py", "allowed_names.py", "safety_check.py", "check_files.py", "run_in_blender.py", "blender_runner.py"]


def with_our_code(image: modal.Image) -> modal.Image:
    """Adds these files, and only these: a key or a saved game can't slip in."""
    for name in CODE:
        image = image.add_local_file(HERE / name, f"{THERE}/{name}", copy=True)
    return image.env({"PYTHONPATH": THERE})


# Blender as a Python module (`bpy`), version 4.5, which gets fixes until mid
# 2027. It only works with Python 3.11. The apt packages are the parts of a
# desktop it looks for when it starts, though nothing is ever shown.
blender_image = with_our_code(
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("libgl1", "libegl1", "libxrender1", "libxi6", "libxkbcommon0", "libxfixes3", "libxxf86vm1", "libsm6", "libice6", "libgomp1")
    .pip_install("bpy==4.5.9")
)
web_image = with_our_code(modal.Image.debian_slim(python_version="3.11").pip_install("fastapi[standard]"))

app = modal.App("mando-items")

# The box a script runs in. If a script gets past the safety check, this is
# what stops it from doing harm.
BOX = {
    "image": blender_image,
    "block_network": True,  # no internet at all
    "restrict_modal_access": True,  # and no way to ask Modal itself for anything
    "single_use_containers": True,  # a new box for every script, so one can't leave something behind for the next
    "allow_pickle": False,  # only plain text, numbers and bytes come out: pickle, Python's usual way, can run code where it's opened
    "max_containers": 1,  # one at a time
    "cpu": (2.0, 2.0),  # whole cores: what it gets, and the most it can use
    "memory": (2048, 4096),  # MB, the same way; Blender is stopped well before the most
    "timeout": LIMITS["blender_seconds"] + 45,  # seconds; Blender is stopped well before this
    "retries": 0,
}
# No `secrets` and no `volumes` on purpose: there are no keys in it, and nothing that stays.


@app.function(**BOX)
def make_item(script: str) -> dict:
    """The item, or why there isn't one: see run_in_blender.py for what comes back."""
    # Imported here, as it only works on Linux, and the web address doesn't need it.
    from run_in_blender import run_in_blender

    problems = find_problems(script)
    if problems:
        return refused(problems)
    return run_in_blender(script)


def refused(problems: list[str]) -> dict:
    return {"ok": False, "kind": "safety", "error": "the script uses things that aren't allowed:\n" + "\n".join(problems)}


def answer(script: object) -> dict:
    """Checks the script, has the item made, and turns the files into text (base64), as JSON can't hold files."""
    problems = find_problems(script)
    if problems:
        return refused(problems)
    try:
        result = make_item.remote(script)
    except Exception as error:  # the box itself broke, or ran out of memory or time
        print(f"The box broke: {type(error).__name__}: {error}")
        return {"ok": False, "kind": "box", "error": "the item maker broke while making it"}
    if result["ok"]:
        for name in ["glb", "picture"]:
            result[name] = base64.b64encode(result[name]).decode("ascii")
    return result


# requires_proxy_auth: Modal itself turns away anyone without the key, before
# anything starts. So a stranger who finds the address can't use up the free $30.
@app.function(image=web_image, max_containers=1, timeout=10 * 60)
@modal.fastapi_endpoint(method="POST", requires_proxy_auth=True)
def make(request: dict) -> dict:
    """The address the site calls, with {"script": "..."}. It answers when the item is done."""
    return answer(request.get("script"))


@app.local_entrypoint()
def try_out(script: str = str(HERE / "prompt" / "example_item.py"), out: str = "data/items") -> None:
    """Makes one item there and saves it on this computer. The site has no part in it."""
    text = pathlib.Path(script).read_text(encoding="utf-8")
    problems = find_problems(text)
    if problems:
        raise SystemExit("\n".join(problems))
    started = time.monotonic()
    result = make_item.remote(text)
    print(f"It took {time.monotonic() - started:.0f} seconds.")
    if not result["ok"]:
        raise SystemExit(f"{result['kind']}: {result['error']}")
    folder = pathlib.Path(out)
    folder.mkdir(parents=True, exist_ok=True)
    name = pathlib.Path(script).stem
    (folder / f"{name}.glb").write_bytes(result["glb"])
    (folder / f"{name}.png").write_bytes(result["picture"])
    print(f"Saved {name}.glb and {name}.png in {folder}: {json.dumps(result['numbers'])}")
