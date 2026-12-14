# Do the checks on an item's shape let through what they should, and nothing
# else? It needs Blender, so it runs on Modal, in the same box as the real ones.
#
#   modal run packages/items/try_the_shapes.py                      about a minute, and less than a cent
#   modal run packages/items/try_the_shapes.py --folder data/items  every script in a folder as well
#
# Nothing of it stays on Modal: it only exists while it runs.

import pathlib

from modal_items import app, make_item
from safety_check import find_problems

# `ball` and `post` put one part somewhere: its middle, and how big it is.
HELPERS = """
import bpy
root = bpy.data.objects.new("Item", None)
bpy.context.scene.collection.objects.link(root)
colour = bpy.data.materials.new("Colour")
def keep(name):
    part = bpy.context.active_object
    part.name = name
    part.data.materials.append(colour)
    part.parent = root
def ball(name, place, radius):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=place, segments=16, ring_count=8)
    keep(name)
def post(name, place, radius, depth):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, location=place, vertices=16)
    keep(name)
"""

# Each with the parts that should be refused.
SHAPES = {
    "three balls on the floor, apart": ('[ball(f"Ball {i}", (i * 0.2 - 0.2, 0, 0.05), 0.05) for i in range(3)]', []),
    "a tower where each stands on the one before": ('post("Top", (0, 0, 0.5), 0.1, 0.2)\npost("Middle", (0, 0, 0.3), 0.05, 0.2)\npost("Foot", (0, 0, 0.1), 0.1, 0.2)', []),
    "a gap nobody can see": ('post("Foot", (0, 0, 0.1), 0.1, 0.2)\npost("Top", (0, 0, 0.305), 0.1, 0.2)', []),
    "a part inside another": ('post("Pot", (0, 0, 0.2), 0.2, 0.4)\nball("Seed", (0, 0, 0.2), 0.05)', []),
    "below the floor and to the side": ('post("Post", (1, 2, -0.5), 0.1, 0.2)', []),
    "a shade above its lamp": ('post("Lamp", (0, 0, 0.2), 0.05, 0.4)\nball("Shade", (0, 0, 0.6), 0.1)', ["Shade"]),
    "two that only touch each other": ('post("Foot", (0, 0, 0.1), 0.1, 0.2)\nball("Left", (0, 0, 0.5), 0.1)\nball("Right", (0.15, 0, 0.5), 0.1)', ["Left", "Right"]),
    "beside a sharp edge": ('post("Foot", (0, 0, 0.1), 0.1, 0.2)\nball("Pea", (0.16, 0, 0.23), 0.02)', ["Pea"]),
}


@app.local_entrypoint()
def try_shapes(folder: str = "") -> None:
    wrong = 0
    for name, (script, floating) in SHAPES.items():
        result = make_item.remote(f"{HELPERS}\n{script}")
        said = "made" if result["ok"] else result["error"]
        right = result["ok"] if not floating else "float" in said and all(f'"{part}" (' in said for part in floating)
        wrong += not right
        print(f"{'as it should' if right else 'WRONG'} | {name}: {said}")
    for path in sorted(pathlib.Path(folder).rglob("*.py")) if folder else []:
        script = path.read_text(encoding="utf-8")
        if find_problems(script):
            continue
        result = make_item.remote(script)
        print(f"{path}: {'made' if result['ok'] else result['error']}")
    if wrong:
        raise SystemExit(f"{wrong} went wrong.")
