# Makes the little pictures for the display at the top of the window (coins,
# hunger, and so on) and writes each as a PNG with a see-through background.
#
# Run it headless (no window), from anywhere:
#   blender --background --factory-startup --python build_icons.py -- <out folder>
#
# Each picture is a photo of one small toy, built here from the same rounded
# shapes and matte colours as Mando and Kimi. The camera and the lights are
# set below and are the same for every toy, so the pictures look like one
# set, and running this again gives the same ones.
#
# They're shown tiny (28 to 40 pixels), so every toy is a few big, plain
# shapes in strong colours: small details would only turn to mush.
#
# Positions are written the viewer's way: x to the right of the picture, y up,
# z towards us. Each toy is about 1 across; the camera fits itself to it, so
# only the sizes within one toy matter.

import math
import os
import sys

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

# The shared building blocks sit next to this script.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from toy_shapes import B, capsule, clear_scene, finish, rgba, rounded_box, sphere, use_palette  # noqa: E402

OUT = sys.argv[sys.argv.index("--") + 1]

# --- Colours ------------------------------------------------------------------
# Close to the flat's and the characters' own (visuals.ts, art-style.md), but
# mostly stronger, to show up tiny on both light beige and dark blue-grey.
COLORS = {
    # The coin: its rim, its darker sunk face, and the paw print on it.
    "gold": "#F7B52C",
    "goldFace": "#C9701A",
    "goldMark": "#FFE07A",
    # The drumstick.
    "meat": "#CE6630",
    "bone": "#FFF6E8",
    # The soap and its bubbles.
    "soap": "#F48FB1",
    "bubble": "#D3F0FF",
    # The lightning bolt, and the orange edge round it.
    "bolt": "#FFD02E",
    "boltEdge": "#E8761E",
    # The game controller: its body, thumb stick and two buttons.
    "gadget": "#3B3F5C",
    "stick": "#8F97C4",
    "buttonRed": "#FF6B45",
    "buttonYellow": "#FFD45C",
    # The follower.
    "shirt": "#3FA0AE",
    "skin": "#FFD9BF",
    "hair": "#6B4632",
    # The little house the rent is for.
    "wall": "#FFE9C9",
    "roof": "#D9573A",
    "door": "#3FA0AE",
    "doorKnob": "#FFD45C",
}

# --- The picture ----------------------------------------------------------------
# Pixels across (square), and how much of that the toy fills, at its longest.
PIXELS = 256
FILL = 0.88
# Light rays followed for each pixel: more is smoother and slower.
RAYS = 128

# --- The camera -----------------------------------------------------------------
# Where we look from, in degrees: round to the toy's right, and up.
CAMERA_SIDE, CAMERA_UP = 25, 22
# How far away it stands. Any distance clear of the toy does: it has no perspective.
CAMERA_FAR = 10

# --- The lights -----------------------------------------------------------------
# Each shines from far off: how far round to the right and how far up it is
# (degrees), how strong, its colour, and how wide (degrees: wider means
# softer shadows).
LIGHTS = [
    # The main one: warm, from the upper left.
    dict(side=-40, up=50, strength=3.0, color="#FFF0DC", wide=40),
    # A weak cool one from the right, so the shaded side isn't dull.
    dict(side=80, up=10, strength=0.7, color="#CFD8FF", wide=60),
]
# Soft light from everywhere, so no side is black.
GLOW_COLOR, GLOW_STRENGTH = "#FFF4EA", 0.55

# How finely a moulded piece is made: the size of the little cubes it's built from.
GRAIN = 0.018


# --- Extra shapes -----------------------------------------------------------------


def soften(obj, rounds):
    """Rebuilds a piece as one skin of small, even squares, then evens that
    out `rounds` times, like sanding wood: corners go round, joins go smooth."""
    remesh = obj.modifiers.new("one skin", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = GRAIN
    remesh.use_smooth_shade = True
    sand = obj.modifiers.new("sand", "SMOOTH")
    sand.factor = 0.5
    sand.iterations = rounds
    return obj


def fatten(obj, by):
    """Pushes a piece's whole skin outwards, `by` far."""
    push = obj.modifiers.new("fatten", "DISPLACE")
    push.strength = by
    push.mid_level = 0


def melt(pieces, rounds):
    """Joins several pieces (in one colour) into one smooth lump."""
    bpy.ops.object.select_all(action="DESELECT")
    for piece in pieces:
        piece.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]
    bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return soften(pieces[0], rounds)


def cookie(name, outline, thick, z, color, rounds):
    """A flat shape cut out like a cookie: `outline` is its edge as (x, y)
    points, `thick` how deep it is, its middle at `z`; then sanded round."""
    bm = bmesh.new()
    front = bm.faces.new([bm.verts.new(B(x, y, z + thick / 2)) for x, y in outline])
    pushed = bmesh.ops.extrude_face_region(bm, geom=[front], use_keep_orig=True)
    new_points = [g for g in pushed["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=new_points, vec=B(0, 0, -thick))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return soften(finish(obj, color), rounds)


def drum(name, bottom, top, height, at, color, edge):
    """A round drum standing up, `bottom` and `top` its radii, its edges rounded by `edge`."""
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=bottom, radius2=top, depth=height, location=B(*at))
    obj = bpy.context.object
    obj.name = name
    mod = obj.modifiers.new("round", "BEVEL")
    mod.width = edge
    mod.segments = 6
    return finish(obj, color)


def ring(name, radius, tube, at, color):
    """A ring lying flat, like a doughnut: `radius` to the middle of its tube, `tube` the tube's own radius."""
    bpy.ops.mesh.primitive_torus_add(
        major_radius=radius, minor_radius=tube, major_segments=64, minor_segments=20, location=B(*at)
    )
    obj = bpy.context.object
    obj.name = name
    return finish(obj, color)


def stand_up(obj):
    """Tips a flat-lying drum or ring up on its edge, so its top faces us."""
    obj.rotation_euler = (math.radians(90), 0, 0)
    return obj


# --- The toys ---------------------------------------------------------------------


def coin():
    """A fat gold coin with a raised rim and a sloth's paw print: a pad and three toes."""
    stand_up(drum("body", 0.5, 0.5, 0.2, (0, 0, 0), "gold", 0.05))
    # A hair thicker than the body, so it shows as a darker face inside the rim.
    stand_up(drum("face", 0.4, 0.4, 0.21, (0, 0, 0), "goldFace", 0.01))
    stand_up(ring("rim", 0.43, 0.07, (0, 0, 0.09), "gold"))
    sphere("pad", 0.17, (0, -0.1, 0.1), "goldMark", (1.15, 0.85, 0.5))
    for x, y in ((-0.2, 0.09), (0, 0.19), (0.2, 0.09)):
        sphere("toe", 0.085, (x, y, 0.1), "goldMark", (0.9, 1.25, 0.9))


# How many balls the drumstick's meat is melted from.
MEAT_BALLS = 7


def drumstick():
    """A drumstick, its bone pointing down to the right."""
    # The meat: balls in a row, each smaller than the last, melted into a pear.
    meat = []
    for i in range(MEAT_BALLS):
        # 0 at the fat end, 1 at the thin end.
        along = i / (MEAT_BALLS - 1)
        down = 0.16 - 0.28 * along
        meat.append(sphere("meat", 0.37 - 0.22 * along, (-down, down, 0), "meat"))
    melt(meat, 20)
    capsule("bone", 0.095, (0.1, -0.1, 0), (0.42, -0.42, 0), "bone")
    # The two knobs at the bone's end.
    sphere("knob", 0.13, (0.53, -0.39, 0), "bone")
    sphere("knob", 0.13, (0.39, -0.53, 0), "bone")


def soap():
    """A bar of soap with three bubbles on it."""
    rounded_box("soap", (1.0, 0.36, 0.62), (0, 0, 0), "soap", 0.17)
    sphere("bubble", 0.24, (-0.2, 0.38, 0.0), "bubble")
    sphere("bubble", 0.16, (0.18, 0.31, 0.06), "bubble")
    sphere("bubble", 0.11, (0.14, 0.64, 0.0), "bubble")


# The lightning bolt's edge, as (x, y) points, from the top going anticlockwise.
BOLT = [(0.0, 0.52), (-0.36, -0.1), (-0.08, -0.1), (-0.2, -0.54), (0.38, 0.14), (0.1, 0.14), (0.34, 0.52)]


def bolt():
    """A chunky lightning bolt."""
    cookie("front", BOLT, 0.2, 0.12, "bolt", 6)
    # The same shape behind it, fattened all round: an orange edge, so it stands out on beige.
    fatten(cookie("edge", BOLT, 0.14, 0, "boltEdge", 4), 0.075)


def controller():
    """Mando's game controller: a body with two handles, a thumb stick and two buttons."""
    melt(
        [
            rounded_box("body", (0.8, 0.42, 0.2), (0, 0.06, 0), "gadget", 0.09),
            sphere("handle", 0.2, (-0.38, -0.14, 0), "gadget", (1, 1.5, 0.8)),
            sphere("handle", 0.2, (0.38, -0.14, 0), "gadget", (1, 1.5, 0.8)),
        ],
        10,
    )
    sphere("stick", 0.12, (-0.26, 0.06, 0.13), "stick", (1, 1, 0.7))
    sphere("button", 0.085, (0.2, 0.0, 0.11), "buttonYellow", (1, 1, 0.8))
    sphere("button", 0.085, (0.34, 0.14, 0.11), "buttonRed", (1, 1, 0.8))


def follower():
    """A person's head and shoulders, like a wooden peg doll."""
    drum("shoulders", 0.54, 0.44, 0.56, (0, -0.28, 0), "shirt", 0.22)
    sphere("head", 0.3, (0, 0.2, 0), "skin")
    # A cap of hair: a ball a little bigger than the head, set up and back so the face shows.
    sphere("hair", 0.31, (0, 0.27, -0.05), "hair", (1.03, 0.9, 1))


# The front of the house, and its roof (an upside-down V), as (x, y) points.
GABLE = [(-0.36, -0.46), (0.36, -0.46), (0.36, 0.08), (0.0, 0.38), (-0.36, 0.08)]
ROOF = [(-0.56, -0.02), (-0.46, -0.13), (0.0, 0.26), (0.46, -0.13), (0.56, -0.02), (0.0, 0.5)]


def house():
    """A little house with a big red roof and a door: the home the rent is for."""
    cookie("walls", GABLE, 0.5, 0, "wall", 4)
    # Deeper than the walls, so it juts out over the front.
    fatten(cookie("roof", ROOF, 0.66, 0, "roof", 4), 0.03)
    rounded_box("door", (0.25, 0.4, 0.08), (0, -0.26, 0.25), "door", 0.035)
    sphere("knob", 0.035, (0.07, -0.26, 0.3), "doorKnob")


# Every picture: its file name, what builds the toy, and how far the whole toy
# is turned (degrees about x, then y, then z) to show its best side.
ICONS = {
    "coin": (coin, (0, 0, 0)),
    "hunger": (drumstick, (0, -15, 0)),
    "cleanliness": (soap, (10, 0, 0)),
    "energy": (bolt, (0, 0, 0)),
    "fun": (controller, (-10, -15, 0)),
    "followers": (follower, (0, -10, 0)),
    "rent": (house, (0, 0, 0)),
}


# --- Taking the photos ---------------------------------------------------------------


def direction(side, up):
    """The way from the toy to something `side` degrees round to the right and `up` degrees high."""
    side, up = math.radians(side), math.radians(up)
    return B(math.sin(side) * math.cos(up), math.sin(up), math.cos(side) * math.cos(up))


def face_the_toy(obj, way):
    """Cameras and lights look along their own -z: turns one at `way` to look back at the toy."""
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = (-way).to_track_quat("-Z", "Y")


def set_up_studio():
    """The lights, the camera and the way the photo is taken: the same for every toy."""
    scene = bpy.context.scene
    for light in LIGHTS:
        data = bpy.data.lights.new("light", "SUN")
        data.energy = light["strength"]
        data.color = rgba(light["color"])[:3]
        data.angle = math.radians(light["wide"])
        obj = bpy.data.objects.new("light", data)
        scene.collection.objects.link(obj)
        face_the_toy(obj, direction(light["side"], light["up"]))

    world = bpy.data.worlds.new("glow")
    world.use_nodes = True
    background = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    background.inputs["Color"].default_value = rgba(GLOW_COLOR)
    background.inputs["Strength"].default_value = GLOW_STRENGTH
    scene.world = world

    # "ORTHO": no perspective, so things don't shrink with distance.
    data = bpy.data.cameras.new("camera")
    data.type = "ORTHO"
    camera = bpy.data.objects.new("camera", data)
    scene.collection.objects.link(camera)
    face_the_toy(camera, direction(CAMERA_SIDE, CAMERA_UP))
    scene.camera = camera

    # Cycles follows real light rays, so shadows and corners are soft. On the
    # processor with a fixed seed, so every run gives the same picture.
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = RAYS
    scene.cycles.seed = 0
    # Smooths out the last specks; on the processor too, for the same reason.
    scene.cycles.use_denoising = True
    scene.cycles.denoising_use_gpu = False
    scene.render.resolution_x = scene.render.resolution_y = PIXELS
    # See-through where there's no toy.
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.compression = 100
    # "Standard" keeps the colours as they're written above, not filmic ones.
    scene.view_settings.view_transform = "Standard"


def toy_pieces():
    """Everything built for the toy (all that's not a light or the camera)."""
    return [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]


def turn_toy(degrees):
    """Turns the whole toy about the viewer's x, then y, then z."""
    x, y, z = (
        Matrix.Rotation(math.radians(angle), 4, axis)
        for angle, axis in zip(degrees, (B(1, 0, 0), B(0, 1, 0), B(0, 0, 1)))
    )
    bpy.context.view_layer.update()
    for obj in toy_pieces():
        obj.matrix_world = z @ y @ x @ obj.matrix_world


def fit_camera():
    """Centres the toy in the picture and makes its longest side fill FILL of it."""
    scene = bpy.context.scene
    camera = scene.camera
    camera.location = direction(CAMERA_SIDE, CAMERA_UP) * CAMERA_FAR
    camera.data.ortho_scale = 1
    bpy.context.view_layer.update()
    ready = bpy.context.evaluated_depsgraph_get()
    across, up = [], []
    for obj in toy_pieces():
        # The shape with its rounding done, not the plain one underneath.
        shaped = obj.evaluated_get(ready)
        mesh = shaped.to_mesh()
        for corner in mesh.vertices:
            spot = world_to_camera_view(scene, camera, shaped.matrix_world @ corner.co)
            across.append(spot.x)
            up.append(spot.y)
        shaped.to_mesh_clear()
    # With a picture 1 wide, these are measured in the toy's own units; 0.5 is the middle.
    middle = Vector(((min(across) + max(across)) / 2 - 0.5, (min(up) + max(up)) / 2 - 0.5, 0))
    camera.location += camera.rotation_quaternion @ middle
    camera.data.ortho_scale = max(max(across) - min(across), max(up) - min(up)) / FILL


def main():
    clear_scene()
    use_palette(COLORS)
    set_up_studio()
    for name, (build, turn) in ICONS.items():
        build()
        turn_toy(turn)
        fit_camera()
        bpy.context.scene.render.filepath = os.path.join(OUT, name + ".png")
        bpy.ops.render.render(write_still=True)
        print("MADE", name)
        # Clear the table for the next toy.
        for obj in toy_pieces():
            bpy.data.objects.remove(obj)


main()
