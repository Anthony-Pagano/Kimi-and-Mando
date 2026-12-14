# Runs one item's script in Blender, checks the shape it made, and saves the
# model and a picture of it. Only ever started by run_in_blender.py, on Modal:
#   python blender_runner.py <folder>
#
# The folder holds script.py. This adds item.glb, item.png and report.json,
# which says how it went: the numbers, or an explanation the AI can act on.
#
# `bpy` is Blender itself, as a Python module: no window, no separate program.

import builtins
import json
import math
import pathlib
import random
import sys
import traceback

# `-I` keeps Python from looking in this folder, so it's added here.
sys.path.insert(0, str(pathlib.Path(__file__).parent))

import bpy
from allowed_names import BUILTINS, MODULES
from limits import LIMITS
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SCRIPT_NAME = "item script"  # what Python calls the script in its error messages


class ShapeProblem(Exception):
    """The script ran, but what it made can't go in the flat."""


def run_script(script: str) -> None:
    random.seed(1)  # so the same script makes the same item every time
    allowed = {name: getattr(builtins, name) for name in BUILTINS}
    allowed["__import__"] = import_allowed
    exec(compile(script, SCRIPT_NAME, "exec"), {"__builtins__": allowed, "__name__": "item"})


def import_allowed(name, globals=None, locals=None, fromlist=(), level=0):
    """The safety check has already looked at the imports. This is a second lock on the same door."""
    if level or name not in MODULES:
        raise ImportError(f"importing {name} isn't allowed")
    return builtins.__import__(name, globals, locals, fromlist, level)


def flatten() -> list[bpy.types.Object]:
    """Checks how the parts hang together, and turns them all into plain meshes with their modifiers applied."""
    bpy.context.view_layer.update()
    parts = list(bpy.context.scene.objects)
    root = bpy.context.scene.objects.get("Item")
    if root is None:
        raise ShapeProblem('there is no object named "Item" in the scene. Make an empty object named "Item", link it to the scene, and parent every part to it')
    if root.parent:
        raise ShapeProblem('"Item" has a parent, and it has to be the root itself')
    loose = [part.name for part in parts if part != root and root not in parents_of(part)]
    if loose:
        raise ShapeProblem(f'these parts aren\'t under "Item": {", ".join(loose[:10])}. Set their parent')
    wrong = [part.name for part in parts if part.type not in ("MESH", "CURVE", "EMPTY")]
    if wrong:
        raise ShapeProblem(f"only meshes, curves and empties are allowed, and these are something else: {', '.join(wrong[:10])}")

    solid = [part for part in parts if part.type != "EMPTY"]
    if not solid:
        raise ShapeProblem("the script made no meshes")
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for part in parts:
        part.hide_set(False)
        part.hide_viewport = part.hide_select = False
        part.select_set(part in solid)
    bpy.context.view_layer.objects.active = solid[0]
    bpy.ops.object.convert(target="MESH")  # applies the modifiers too
    bpy.context.view_layer.update()
    return solid


def parents_of(part: bpy.types.Object) -> list[bpy.types.Object]:
    found = []
    while part.parent:
        part = part.parent
        found.append(part)
    return found


def check_shape(parts: list[bpy.types.Object]) -> tuple[dict, Vector, Vector]:
    """Checks the item and puts it in the middle of the floor. Gives its numbers, and its lowest and highest corner."""
    triangles = 0
    for part in parts:
        part.data.calc_loop_triangles()
        triangles += len(part.data.loop_triangles)
    if triangles == 0:
        raise ShapeProblem("the script made meshes, but there are no faces in them")
    if triangles > LIMITS["triangles"]:
        biggest = max(parts, key=lambda part: len(part.data.loop_triangles))
        raise ShapeProblem(
            f"it has {triangles} triangles, and at most {LIMITS['triangles']} are allowed. "
            f'The most are in "{biggest.name}": {len(biggest.data.loop_triangles)}. Use fewer segments and lower subdivision levels'
        )

    corners = [part.matrix_world @ point.co for part in parts for point in part.data.vertices]
    low = Vector([min(corner[side] for corner in corners) for side in range(3)])
    high = Vector([max(corner[side] for corner in corners) for side in range(3)])
    size = high - low
    if not all(math.isfinite(number) for corner in corners for number in corner):
        raise ShapeProblem("some points are nowhere: a calculation gave infinity or something that isn't a number")
    measured = f"it's {size.x:.2f} m wide, {size.y:.2f} m deep and {size.z:.2f} m high"
    if not LIMITS["smallest"] <= max(size) <= LIMITS["biggest"]:
        raise ShapeProblem(f"{measured}. Its longest side has to be between {LIMITS['smallest']} and {LIMITS['biggest']} m")
    # Put on the floor, with its middle at X = 0, Y = 0. Only where it is was off, so it isn't worth asking the AI again.
    move = Vector((-(low.x + high.x) / 2, -(low.y + high.y) / 2, -low.z))
    bpy.context.scene.objects["Item"].matrix_world.translation += move
    bpy.context.view_layer.update()
    low, high = low + move, high + move
    check_nothing_floats(parts)

    materials = {material.name for part in parts for material in part.data.materials if material}
    if not materials:
        raise ShapeProblem("no part has a material. Give every part a colour")
    numbers = {"triangles": triangles, "parts": len(parts), "materials": len(materials), "size": [round(side, 3) for side in size]}
    return numbers, low, high


def check_nothing_floats(parts: list[bpy.types.Object]) -> None:
    """Every part has to stand on the floor, or touch one that does, or one that touches that one, and so on."""
    waiting = []
    reached = []
    for part in parts:
        corners = [part.matrix_world @ point.co for point in part.data.vertices]
        faces = [tuple(face.vertices) for face in part.data.polygons]
        if not faces:
            continue  # nothing to see of it
        # A BVH tree is the part's surface, sorted so that what's near a point is found quickly.
        shape = (part.name, corners, BVHTree.FromPolygons(corners, faces))
        stands = min(corner.z for corner in corners) <= LIMITS["gap"]
        (reached if stands else waiting).append(shape)

    # Goes on from the ones on the floor. `reached` grows while we go through it.
    for shape in reached:
        touching = [other for other in waiting if distance(shape, other) <= LIMITS["gap"]]
        waiting = [other for other in waiting if other not in touching]
        reached.extend(touching)
    if waiting:
        floating = [describe_gap(shape, reached) for shape in waiting[:10]]
        raise ShapeProblem(
            f"these parts float in the air, as nothing joins them to the rest: {'; '.join(floating)}. "
            "Check that each is as big as you planned, work out where the part it belongs to really ends, and move it there so that it sinks in a little"
        )


def distance(one: tuple, other: tuple) -> float:
    """How far apart two parts are, in metres. 0 if they go through each other, or one is inside the other."""
    (_, corners, tree), (_, other_corners, other_tree) = one, other
    if tree.overlap(other_tree):
        return 0.0
    return min(nearest(corners, other_tree), nearest(other_corners, tree))


def nearest(corners: list[Vector], tree: BVHTree) -> float:
    """From the closest of these corners to the part's surface, for two parts that don't go through each other."""
    found = [(corner, *tree.find_nearest(corner)) for corner in corners]
    # All of them behind the surface: then they're inside the part.
    if all((corner - place).dot(outwards) < 0 for corner, place, outwards, _, _ in found):
        return 0.0
    return min(away for *_, away in found)


def describe_gap(shape: tuple, others: list[tuple]) -> str:
    name, corners, _ = shape
    closest = min(others, key=lambda other: distance(shape, other))
    size = [max(corner[side] for corner in corners) - min(corner[side] for corner in corners) for side in range(3)]
    return f'"{name}" ({distance(shape, closest):.2f} m away from "{closest[0]}", and really {size[0]:.2f} by {size[1]:.2f} by {size[2]:.2f} m big)'


def save_model(path: pathlib.Path) -> None:
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_image_format="NONE",  # plain colours only
        export_animations=False,
    )


def take_picture(path: pathlib.Path, low: Vector, high: Vector) -> None:
    """A picture from the front right, a little from above: always the same side, with the item filling it."""
    scene = bpy.context.scene
    middle = (low + high) / 2

    bpy.ops.mesh.primitive_plane_add(size=1000, location=(0, 0, low.z - 0.001))
    floor = bpy.context.object
    floor.data.materials.append(plain_material("Floor", (0.86, 0.79, 0.69)))

    world = bpy.data.worlds.new("Light all around")
    world.use_nodes = True
    sky = world.node_tree.nodes["Background"]
    sky.inputs["Color"].default_value = (1, 0.96, 0.9, 1)
    sky.inputs["Strength"].default_value = 0.5
    scene.world = world

    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", type="SUN"))
    sun.data.energy = 1.7
    sun.data.angle = math.radians(12)  # a wide sun gives soft shadows
    sun.rotation_euler = (math.radians(45), 0, math.radians(20))
    scene.collection.objects.link(sun)

    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    camera.data.lens = 50
    direction = Vector((1.0, -1.6, 0.8)).normalized()
    camera.location = middle + direction * (high - low).length * 1.75
    camera.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera

    scene.render.engine = "CYCLES"  # it draws without a graphics card
    scene.cycles.device = "CPU"
    scene.cycles.samples = LIMITS["picture_samples"]
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"  # the colours as they are in the model
    scene.render.resolution_x = scene.render.resolution_y = LIMITS["picture_pixels"]
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def plain_material(name: str, colour: tuple[float, float, float]) -> bpy.types.Material:
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*colour, 1)
    shader.inputs["Roughness"].default_value = 0.9
    return material


def explain(error: BaseException, script: str) -> str:
    """The error with the line of the script it happened on, as the AI only knows its own script."""
    lines = [step.lineno for step in traceback.extract_tb(error.__traceback__) if step.filename == SCRIPT_NAME]
    message = f"{type(error).__name__}: {error}".strip()
    if not lines:
        return message
    return f"line {lines[-1]}: `{script.splitlines()[lines[-1] - 1].strip()}` gave {message}"


def make_item(folder: pathlib.Path) -> dict:
    script = (folder / "script.py").read_bytes().decode("utf-8")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        run_script(script)
    except (Exception, SystemExit) as error:
        return {"ok": False, "kind": "script", "error": explain(error, script)}
    try:
        numbers, low, high = check_shape(flatten())
    except ShapeProblem as problem:
        return {"ok": False, "kind": "shape", "error": str(problem)}
    save_model(folder / "item.glb")
    take_picture(folder / "item.png", low, high)
    return {"ok": True, "numbers": numbers}


if __name__ == "__main__":
    folder = pathlib.Path(sys.argv[1])
    report = make_item(folder)
    (folder / "report.json").write_text(json.dumps(report), encoding="utf-8")
