# Builds Mando in Blender and exports him as a GLB for the viewer.
#
# Run it headless (no window), from anywhere:
#   blender --background --factory-startup --python build_mando.py -- <out.glb>
#
# Everything is made from scratch by this script: his rounded pieces, a
# skeleton with Mixamo's bone names, his eight animation clips, and a painted
# face for each of his four moods. So the model is changed by editing this
# file and running it again, never by hand in Blender.
#
# Sizes match the placeholder in packages/viewer/src/config/visuals.ts
# (MANDO_MODEL), so the viewer's seat and bed heights fit both. Positions
# below are written the viewer's way: x to his left, y up, z forward (he
# faces +z), in metres, feet at 0. `B()` turns them into Blender's (z up,
# facing -y); the exporter turns them back.

import math
import sys

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

OUT = sys.argv[sys.argv.index("--") + 1]

# --- Palette (art-style.md; the same as MANDO_COLORS in visuals.ts) --------
COLORS = {
    "fur": "#8A7766",
    "tuft": "#7A6757",
    "face": "#EADFCB",
    "eyePatches": "#4B3A2F",
    "nose": "#3A2C24",
    "shirt": "#F28C5B",
    "flower": "#FFE3D3",
    "flowerCentre": "#F2C14E",
    "leaf": "#4FA37A",
    "shorts": "#D9C7A0",
    "slides": "#3E8E9B",
    "claws": "#EADFCB",
    "eyeWhite": "#FFF8EE",
    "pupil": "#2A1E18",
    "mouth": "#5A2E2A",
    "tongue": "#E58C8C",
    "blush": "#EDB1A8",
    "sweat": "#9BD3F0",
    "gadget": "#4A4A5A",
}

MOODS = ["bored", "smug", "guilty", "excited"]

# How finely round pieces are made: segments around, and rings from pole to
# pole. Enough that, smooth-shaded, they read as soft vinyl.
SPHERE_SEGMENTS, SPHERE_RINGS = 32, 16
# Segments in a rounded box's bevelled edges.
BEVEL_SEGMENTS = 4
# Matte, like the viewer's materials: light spreads evenly, no shiny highlights.
ROUGHNESS = 0.85
# Face pictures: pixels across (square).
FACE_PIXELS = 512


def B(x, y, z):
    """A viewer position (x left, y up, z forward) as a Blender one (z up, facing -y)."""
    return Vector((x, -z, y))


# Turns the viewer's axes into Blender's, for rotations: R_blender = C R C^T.
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hex_color, alpha=1.0):
    h = hex_color.lstrip("#")
    return tuple(srgb_to_linear(int(h[i : i + 2], 16) / 255) for i in (0, 2, 4)) + (alpha,)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


_materials = {}


def material(name):
    """A matte, soft-vinyl material in one of the palette's colours (made once)."""
    if name in _materials:
        return _materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = rgba(COLORS[name])
    shader.inputs["Roughness"].default_value = ROUGHNESS
    _materials[name] = mat
    return mat


def finish(obj, color, smooth=True):
    obj.data.materials.append(material(color))
    for poly in obj.data.polygons:
        poly.use_smooth = smooth
    return obj


def sphere(name, radius, at, color, stretch=(1, 1, 1)):
    """A round piece: a sphere, stretched along the viewer's x, y, z."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=SPHERE_SEGMENTS, ring_count=SPHERE_RINGS, radius=radius, location=B(*at))
    obj = bpy.context.object
    obj.name = name
    obj.scale = (stretch[0], stretch[2], stretch[1])
    return finish(obj, color)


def capsule(name, radius, start, end, color):
    """A capsule (a tube with round ends) from `start` to `end`: one sphere,
    pulled apart at its middle, so it's a single smooth surface."""
    a, b = B(*start), B(*end)
    axis = b - a
    bpy.ops.mesh.primitive_uv_sphere_add(segments=SPHERE_SEGMENTS, ring_count=SPHERE_RINGS, radius=radius, location=(0, 0, 0))
    obj = bpy.context.object
    obj.name = name
    half = axis.length / 2
    for v in obj.data.vertices:
        if v.co.z > 1e-6:
            v.co.z += half
        elif v.co.z < -1e-6:
            v.co.z -= half
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(axis.normalized())
    obj.location = (a + b) / 2
    return finish(obj, color)


def rounded_box(name, size, at, color, bevel):
    """A box with rounded edges; `size` is the viewer's x, y, z."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=B(*at))
    obj = bpy.context.object
    obj.name = name
    obj.scale = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(scale=True)
    mod = obj.modifiers.new("round", "BEVEL")
    mod.width = bevel
    mod.segments = BEVEL_SEGMENTS
    return finish(obj, color)


# --- The skeleton -------------------------------------------------------------
# Mixamo's bone names and chain, in a T-pose (arms straight out), which is
# Mixamo's rest pose. Each bone: (name, parent, head, tail), viewer positions.
SHOULDER_Y = 0.92
HIP_Y = 0.45
BONES = [
    ("Hips", None, (0, HIP_Y, 0), (0, 0.6, 0)),
    ("Spine", "Hips", (0, 0.6, 0), (0, 0.72, 0)),
    ("Spine1", "Spine", (0, 0.72, 0), (0, 0.84, 0)),
    ("Spine2", "Spine1", (0, 0.84, 0), (0, 0.95, 0)),
    ("Neck", "Spine2", (0, 0.95, 0), (0, 1.0, 0)),
    ("Head", "Neck", (0, 1.0, 0), (0, 1.5, 0)),
]
for side, s in (("Left", 1), ("Right", -1)):
    BONES += [
        (f"{side}Shoulder", "Spine2", (s * 0.05, SHOULDER_Y, 0), (s * 0.27, SHOULDER_Y, 0)),
        (f"{side}Arm", f"{side}Shoulder", (s * 0.27, SHOULDER_Y, 0), (s * 0.49, SHOULDER_Y, 0)),
        (f"{side}ForeArm", f"{side}Arm", (s * 0.49, SHOULDER_Y, 0), (s * 0.69, SHOULDER_Y, 0)),
        (f"{side}Hand", f"{side}ForeArm", (s * 0.69, SHOULDER_Y, 0), (s * 0.79, SHOULDER_Y, 0)),
        (f"{side}UpLeg", "Hips", (s * 0.11, HIP_Y, 0), (s * 0.11, 0.26, 0)),
        (f"{side}Leg", f"{side}UpLeg", (s * 0.11, 0.26, 0), (s * 0.11, 0.06, 0)),
        (f"{side}Foot", f"{side}Leg", (s * 0.11, 0.06, 0), (s * 0.11, 0.02, 0.09)),
        (f"{side}ToeBase", f"{side}Foot", (s * 0.11, 0.02, 0.09), (s * 0.11, 0.02, 0.16)),
    ]
PREFIX = "mixamorig:"


def build_skeleton():
    data = bpy.data.armatures.new("Armature")
    arm = bpy.data.objects.new("Armature", data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, head, tail in BONES:
        bone = data.edit_bones.new(PREFIX + name)
        bone.head, bone.tail = B(*head), B(*tail)
        # Every bone's "up" points forward (the spine, neck, head and legs) or
        # up (the arms), so the rest frames are tidy.
        upright = name in ("Hips", "Spine", "Spine1", "Spine2", "Neck", "Head") or "Leg" in name
        bone.align_roll(B(0, 0, 1) if upright else B(0, 1, 0))
        if parent:
            bone.parent = data.edit_bones[PREFIX + parent]
            bone.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def pin(obj, arm, bone):
    """Pins a piece whole to a bone, keeping where it is: it moves exactly as the bone does."""
    world = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = "BONE"
    obj.parent_bone = PREFIX + bone
    bpy.context.view_layer.update()
    obj.matrix_world = world


# --- The body -----------------------------------------------------------------
# The shorts' legs: how thick they are decides how low they reach when he sits.
SHORTS_LEG_RADIUS = 0.11

def hibiscus(at, leaf_side):
    x, y, z = at
    return [
        sphere("flower", 0.05, at, "flower", (1, 1, 0.35)),
        sphere("flowerCentre", 0.018, (x, y, z + 0.015), "flowerCentre"),
        sphere("leaf", 0.04, (x + leaf_side * 0.06, y - 0.06, z - 0.01), "leaf", (1.4, 0.6, 0.3)),
    ]


def build_body(arm):
    pieces = {}
    # Hips: his shorts.
    pieces["Hips"] = [sphere("shorts", 0.22, (0, 0.5, 0), "shorts", (1, 0.55, 0.85))]
    # Body: the shirt, with two hibiscus flowers.
    pieces["Spine1"] = [
        sphere("shirt", 0.26, (0, 0.72, 0), "shirt", (1, 1.15, 0.85)),
        *hibiscus((0.1, 0.8, 0.2), 1),
        *hibiscus((-0.12, 0.6, 0.18), 1),
    ]
    # Head: fur, cream mask, nose and tuft. The eyes, patches and mouth are painted on his face (below).
    pieces["Head"] = [
        sphere("head", 0.25, (0, 1.24, 0), "fur"),
        sphere("mask", 0.19, (0, 1.21, 0.15), "face", (1.05, 0.85, 0.5)),
        sphere("nose", 0.04, (0, 1.17, 0.27), "nose", (1.3, 0.9, 0.8)),
        # The top tuft's top is the top of him: 1.55 m, his height in visuals.ts.
        sphere("tuft", 0.06, (0, 1.49, 0), "tuft"),
        sphere("tuft", 0.05, (-0.06, 1.465, 0.03), "tuft"),
        sphere("tuft", 0.05, (0.06, 1.465, 0.03), "tuft"),
    ]
    for side, s in (("Left", 1), ("Right", -1)):
        y = SHOULDER_Y
        pieces[f"{side}Arm"] = [
            capsule("sleeve", 0.085, (s * 0.29, y, 0), (s * 0.36, y, 0), "shirt"),
            capsule("upperArm", 0.066, (s * 0.33, y, 0), (s * 0.49, y, 0), "fur"),
        ]
        pieces[f"{side}ForeArm"] = [capsule("foreArm", 0.062, (s * 0.49, y, 0), (s * 0.68, y, 0), "fur")]
        pieces[f"{side}Hand"] = [
            sphere("paw", 0.062, (s * 0.71, y, 0), "fur", (1.1, 0.8, 1)),
            *[
                capsule("claw", 0.014, (s * 0.75, y - 0.01, dz), (s * 0.81, y - 0.02, dz), "claws")
                for dz in (-0.025, 0, 0.025)
            ],
        ]
        pieces[f"{side}UpLeg"] = [
            capsule("shortsLeg", SHORTS_LEG_RADIUS, (s * 0.11, 0.42, 0), (s * 0.11, 0.33, 0), "shorts"),
            capsule("thigh", 0.085, (s * 0.11, 0.33, 0), (s * 0.11, 0.26, 0), "fur"),
        ]
        pieces[f"{side}Leg"] = [capsule("shin", 0.082, (s * 0.11, 0.26, 0), (s * 0.11, 0.09, 0), "fur")]
        pieces[f"{side}Foot"] = [rounded_box("slide", (0.15, 0.05, 0.26), (s * 0.11, 0.025, 0.03), "slides", 0.02)]
    # His phone, in his right claws.
    phone = rounded_box("Phone", (0.13, 0.014, 0.07), (-0.76, SHOULDER_Y - 0.07, 0.0), "gadget", 0.006)
    pieces["RightHand"].append(phone)

    for bone, objs in pieces.items():
        for obj in objs:
            obj.name = f"{bone}_{obj.name}" if obj.name != "Phone" else "Phone"
            pin(obj, arm, bone)
    return pieces


# --- Faces ----------------------------------------------------------------------
# Each mood's face is painted into a picture and shown on a thin decal that
# hugs the front of his cream mask. The painting is done in the viewer's
# front view: x across, y up, in metres, over the square below.
FACE_CENTRE = (0.0, 1.21)
FACE_SPAN = 0.42


def paint_face(mood):
    """The picture for a mood, as rows of RGBA, bottom row first. Colours are
    sRGB (the palette's hex values as they are, which is how a PNG stores
    them) with straight alpha: a colour isn't darkened by its own transparency."""
    n = FACE_PIXELS
    step = FACE_SPAN / n
    xs = FACE_CENTRE[0] - FACE_SPAN / 2 + (np.arange(n) + 0.5) * step
    ys = FACE_CENTRE[1] - FACE_SPAN / 2 + (np.arange(n) + 0.5) * step
    X, Y = np.meshgrid(xs, ys)
    img = np.zeros((n, n, 4), dtype=np.float32)
    soft = 1.5 * step  # edges blur over a pixel and a half, so they're smooth

    def put(coverage, color):
        h = COLORS[color].lstrip("#")
        c = np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)
        # Paints `color` over what's there, `coverage` thick (1 inside a
        # shape, fading to 0 across its soft edge): the usual "over" blend.
        a = np.clip(coverage, 0, 1)[..., None]
        below = img[..., 3:]
        out = a + below * (1 - a)
        mixed = c * a + img[..., :3] * below * (1 - a)
        img[..., :3] = np.divide(mixed, out, out=np.zeros_like(mixed), where=out > 0)
        img[..., 3:] = out

    def ellipse(cx, cy, rx, ry, color, angle=0.0, below=None):
        """A filled ellipse; with `below`, only the part under that height (a D shape)."""
        ca, sa = math.cos(angle), math.sin(angle)
        dx, dy = X - cx, Y - cy
        u, v = (dx * ca + dy * sa) / rx, (-dx * sa + dy * ca) / ry
        d = (np.sqrt(u * u + v * v) - 1) * min(rx, ry)
        if below is not None:
            d = np.maximum(d, Y - below)
        put(0.5 - d / soft, color)

    def stroke(x0, y0, x1, y1, r, color):
        """A rounded line from (x0, y0) to (x1, y1), `r` thick each side."""
        px, py = X - x0, Y - y0
        vx, vy = x1 - x0, y1 - y0
        t = np.clip((px * vx + py * vy) / (vx * vx + vy * vy), 0, 1)
        d = np.sqrt((px - t * vx) ** 2 + (py - t * vy) ** 2) - r
        put(0.5 - d / soft, color)

    def mouth_line(cx, cy, length, angle_deg, r):
        a = math.radians(angle_deg)
        hx, hy = math.cos(a) * length / 2, math.sin(a) * length / 2
        stroke(cx - hx, cy - hy, cx + hx, cy + hy, r, "mouth")

    # Dark droopy eye patches and the blush: on every face.
    for s in (1, -1):
        ellipse(s * 0.075, 1.24, 0.0845, 0.052, "eyePatches", angle=s * math.radians(-12))
        ellipse(s * 0.115, 1.165, 0.039, 0.018, "blush")

    def eyes(white_r, white_squash, y, pupil_r, dx, dy):
        for s in (1, -1):
            ellipse(s * 0.075, y, white_r, white_r * white_squash, "eyeWhite")
            ellipse(s * 0.075 + dx, y + dy, pupil_r, pupil_r, "pupil")

    if mood == "bored":
        eyes(0.026, 0.35, 1.236, 0.009, 0, -0.002)
        # Sleepy lids: patch colour over the top of each eye.
        for s in (1, -1):
            ellipse(s * 0.075, 1.252, 0.03, 0.012, "eyePatches")
        mouth_line(0.008, 1.118, 0.045, 10, 0.007)
    elif mood == "smug":
        eyes(0.026, 0.3, 1.238, 0.008, 0.012, 0)
        for s in (1, -1):
            ellipse(s * 0.075, 1.254, 0.03, 0.012, "eyePatches", angle=math.radians(8))
        # A smirk: up to one side.
        mouth_line(0.018, 1.122, 0.06, 28, 0.008)
    elif mood == "guilty":
        eyes(0.026, 0.8, 1.242, 0.011, -0.013, 0.002)
        # A small wobbly mouth.
        stroke(-0.016, 1.114, -0.005, 1.118, 0.006, "mouth")
        stroke(-0.005, 1.118, 0.006, 1.113, 0.006, "mouth")
        stroke(0.006, 1.113, 0.017, 1.117, 0.006, "mouth")
    elif mood == "excited":
        eyes(0.032, 1.05, 1.244, 0.017, 0, -0.002)
        for s in (1, -1):
            ellipse(s * 0.075 + 0.007, 1.253, 0.006, 0.006, "eyeWhite")
            ellipse(s * 0.075 - 0.006, 1.236, 0.003, 0.003, "eyeWhite")
        # A wide open smile with a tongue.
        ellipse(0, 1.124, 0.046, 0.034, "mouth", below=1.124)
        ellipse(0, 1.098, 0.022, 0.01, "tongue", below=1.124)
    return img


def face_image(mood):
    pixels = paint_face(mood)
    image = bpy.data.images.new(f"face_{mood}", FACE_PIXELS, FACE_PIXELS, alpha=True)
    image.pixels.foreach_set(pixels.ravel())
    image.file_format = "PNG"
    image.pack()
    return image


HEAD_CENTRE, HEAD_RADIUS = (0.0, 1.24, 0.0), 0.25
MASK_CENTRE, MASK_RADII = (0.0, 1.21, 0.15), (0.19 * 1.05, 0.19 * 0.85, 0.19 * 0.5)
# How far the face shell floats over his head, so it never flickers into it.
SHELL_GAP = 0.003
# Squares across the face shell: enough to follow his round head smoothly.
SHELL_GRID = 64
# The shell covers only the front of his head: where it reaches more than
# this far forward of the head's middle (it faces the viewer there).
FRONT_ONLY = 0.1


def front_of_head(x, y):
    """How far forward his head reaches at (x, y): the fur ball or the mask,
    whichever sticks out more. None off his head."""
    best = None
    hx, hy, hz = HEAD_CENTRE
    inside = HEAD_RADIUS**2 - (x - hx) ** 2 - (y - hy) ** 2
    if inside > 0:
        best = hz + math.sqrt(inside)
    mx, my, mz = MASK_CENTRE
    rx, ry, rz = MASK_RADII
    inside = 1 - ((x - mx) / rx) ** 2 - ((y - my) / ry) ** 2
    if inside > 0:
        z = mz + rz * math.sqrt(inside)
        best = z if best is None else max(best, z)
    return best


def face_decal(mood, arm):
    """A thin shell just over the front of his head, wearing the mood's picture,
    projected straight on from the front (so the picture's x, y are his)."""
    import bmesh

    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    left, bottom = FACE_CENTRE[0] - FACE_SPAN / 2, FACE_CENTRE[1] - FACE_SPAN / 2
    grid = {}
    for i in range(SHELL_GRID + 1):
        for j in range(SHELL_GRID + 1):
            x, y = left + FACE_SPAN * i / SHELL_GRID, bottom + FACE_SPAN * j / SHELL_GRID
            z = front_of_head(x, y)
            # Only the front of his head: where it faces the viewer.
            if z is not None and z > HEAD_CENTRE[2] + FRONT_ONLY:
                grid[i, j] = bm.verts.new(B(x, y, z + SHELL_GAP))
    for i in range(SHELL_GRID):
        for j in range(SHELL_GRID):
            corners = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(c in grid for c in corners):
                face = bm.faces.new([grid[c] for c in corners])
                for loop, (ci, cj) in zip(face.loops, corners):
                    loop[uv].uv = (ci / SHELL_GRID, cj / SHELL_GRID)
    bm.normal_update()
    mesh = bpy.data.meshes.new("face")
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new("face", mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.name = "face" + mood.capitalize()

    mat = bpy.data.materials.new(f"face_{mood}")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = ROUGHNESS
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = face_image(mood)
    mat.node_tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    mat.node_tree.links.new(tex.outputs["Alpha"], shader.inputs["Alpha"])
    try:
        mat.surface_render_method = "BLENDED"
    except (AttributeError, TypeError):
        pass
    obj.data.materials.append(mat)
    pin(obj, arm, "Head")
    return obj


def sweat_drop():
    """The guilty face's sweat drop, by his temple: part of that face."""
    return sphere("sweat", 0.022, (0.2, 1.33, 0.12), "sweat", (0.75, 1.15, 0.75))


# --- Clips ----------------------------------------------------------------------
# Each clip: seconds per loop, and for each bone a list of (seconds, x, y, z)
# turns in degrees, in the viewer's axes as they are in the T-pose, carried
# along by the bone's parent. Applied z first, then y, then x. Signs: a
# positive x tips a bone's far end forward if it points up (a nod) and back
# if it points down (so legs and hanging arms swing forward with negative x). The last key matches the first, so the
# loop is seamless. Bones a clip leaves out stay in the T-pose, so every clip
# sets both arms.
HANG = 75  # from straight out (T-pose) to hanging at his sides, splayed a little


def hold(seconds, x, y, z):
    return [(0, x, y, z), (seconds, x, y, z)]


def arms_down(seconds, forward=0, splay=0):
    """Both arms hanging, swung `forward` (negative = forward) and splayed out."""
    return {
        "LeftArm": hold(seconds, forward, 0, -HANG + splay),
        "RightArm": hold(seconds, forward, 0, HANG - splay),
    }


def sitting(seconds):
    """Thighs forward, shins hanging over the seat."""
    return {
        "LeftUpLeg": hold(seconds, -90, 0, 0),
        "RightUpLeg": hold(seconds, -90, 0, 0),
        "LeftLeg": hold(seconds, 85, 0, 0),
        "RightLeg": hold(seconds, 85, 0, 0),
    }


CLIPS = {
    "idle": (4, {
        **arms_down(4),
        "LeftArm": [(0, 0, 0, -HANG), (2, 0, 0, -HANG + 3), (4, 0, 0, -HANG)],
        "RightArm": [(0, 0, 0, HANG), (2, 0, 0, HANG - 3), (4, 0, 0, HANG)],
        "Head": [(0, 0, 0, 0), (2, 4, 3, 0), (4, 0, 0, 0)],
        "Spine2": [(0, 0, 0, 0), (2, 2, 0, 0), (4, 0, 0, 0)],
    }),
    "walk": (1.2, {
        "LeftUpLeg": [(0, 25, 0, 0), (0.6, -25, 0, 0), (1.2, 25, 0, 0)],
        "RightUpLeg": [(0, -25, 0, 0), (0.6, 25, 0, 0), (1.2, -25, 0, 0)],
        # Knees bend as each foot swings through.
        "LeftLeg": [(0, 5, 0, 0), (0.3, 30, 0, 0), (0.6, 5, 0, 0), (0.9, 8, 0, 0), (1.2, 5, 0, 0)],
        "RightLeg": [(0, 5, 0, 0), (0.3, 8, 0, 0), (0.6, 5, 0, 0), (0.9, 30, 0, 0), (1.2, 5, 0, 0)],
        "LeftArm": [(0, -20, 0, -HANG), (0.6, 20, 0, -HANG), (1.2, -20, 0, -HANG)],
        "RightArm": [(0, 20, 0, HANG), (0.6, -20, 0, HANG), (1.2, 20, 0, HANG)],
        "LeftForeArm": hold(1.2, 0, -15, 0),
        "RightForeArm": hold(1.2, 0, 15, 0),
        "Head": [(0, 0, -3, 0), (0.6, 0, 3, 0), (1.2, 0, -3, 0)],
        "Hips": [(0, 0, 4, 0), (0.6, 0, -4, 0), (1.2, 0, 4, 0)],
    }),
    "sit": (4, {
        **sitting(4),
        **arms_down(4, forward=-30, splay=-5),
        "LeftForeArm": hold(4, 0, -20, 0),
        "RightForeArm": hold(4, 0, 20, 0),
        "Head": [(0, 0, 0, 0), (2, 3, -4, 0), (4, 0, 0, 0)],
    }),
    "sitPhone": (2, {
        **sitting(2),
        "LeftArm": hold(2, -30, 0, -HANG + 5),
        "LeftForeArm": hold(2, 0, -20, 0),
        # Phone up in his right claws, elbow bent, thumb-scrolling.
        "RightArm": [(0, -40, 0, HANG - 15), (1, -44, 0, HANG - 15), (2, -40, 0, HANG - 15)],
        "RightForeArm": hold(2, 0, 95, 0),
        "RightHand": [(0, 0, 0, 0), (1, 0, 0, 8), (2, 0, 0, 0)],
        "Head": hold(2, 18, 0, 0),
    }),
    "sitGaming": (0.8, {
        **sitting(0.8),
        # Both claws out front on a controller, jiggling.
        "LeftArm": [(0, -35, 0, -HANG + 15), (0.4, -38, 0, -HANG + 15), (0.8, -35, 0, -HANG + 15)],
        "RightArm": [(0, -35, 0, HANG - 15), (0.4, -32, 0, HANG - 15), (0.8, -35, 0, HANG - 15)],
        "LeftForeArm": hold(0.8, 0, -70, 0),
        "RightForeArm": hold(0.8, 0, 70, 0),
        "Head": hold(0.8, 8, 0, 0),
    }),
    "lieDown": (5, {
        # Tipped onto his back about his feet (like the placeholder), arms flopped out.
        "Hips": hold(5, -90, 0, 0),
        "LeftArm": hold(5, 0, 0, -40),
        "RightArm": hold(5, 0, 0, 40),
        # Chin tucked a little, as on a pillow: his round head is deeper than
        # his body, so this keeps the back of it on the bed, not in it.
        "Head": [(0, 10, 0, 0), (2.5, 10, 6, 0), (5, 10, 0, 0)],
    }),
    "eat": (2, {
        **sitting(2),
        "LeftArm": hold(2, -40, 0, -HANG + 10),
        "LeftForeArm": hold(2, 0, -30, 0),
        # Right claws up to his mouth and back.
        "RightArm": [(0, -30, 0, HANG - 10), (0.8, -60, 0, HANG - 25), (1.3, -60, 0, HANG - 25), (2, -30, 0, HANG - 10)],
        "RightForeArm": [(0, 0, 30, 0), (0.8, 0, 125, 0), (1.3, 0, 125, 0), (2, 0, 30, 0)],
        "Head": [(0, 0, 0, 0), (0.9, -6, 0, 0), (1.4, 4, 0, 0), (2, 0, 0, 0)],
    }),
    "talk": (1.6, {
        "LeftArm": hold(1.6, 0, 0, -HANG),
        # Nodding along and waving a claw about.
        "RightArm": [(0, -20, 0, HANG - 15), (0.5, -35, 0, HANG - 25), (1.1, -25, 0, HANG - 15), (1.6, -20, 0, HANG - 15)],
        "RightForeArm": [(0, 0, 40, 0), (0.5, 0, 70, 0), (1.1, 0, 50, 0), (1.6, 0, 40, 0)],
        "Head": [(0, 0, 0, 0), (0.4, -5, 4, 0), (0.8, 3, -2, 0), (1.2, -4, 0, 0), (1.6, 0, 0, 0)],
    }),
}

# Heights the viewer lifts him by (visuals.ts: characters.mando).
# sitBottom: the seat of his shorts, standing. Sitting, his thighs come
# forward at hip height and the shorts' legs reach lower than that, so the
# sitting clips raise his hips until their underside is at sitBottom: then
# it rests exactly on the seat.
SIT_BOTTOM = 0.38
SIT_RAISE = SIT_BOTTOM - (HIP_Y - SHORTS_LEG_RADIUS)
# Lying tips him onto his back about his feet, like the placeholder. The hips
# bone turns about its own head (HIP_Y up), so the hips also move by R·h − h
# to match: R turns his up to his back, so h = (0, HIP_Y, 0) goes to (0, 0, −HIP_Y).
HIPS_MOVES = {
    "lieDown": (0, -HIP_Y, -HIP_Y),
    "sit": (0, SIT_RAISE, 0),
    "sitPhone": (0, SIT_RAISE, 0),
    "sitGaming": (0, SIT_RAISE, 0),
    "eat": (0, SIT_RAISE, 0),
}

FPS = 30


def build_clips(arm):
    scene = bpy.context.scene
    scene.render.fps = FPS
    arm.animation_data_create()
    bones = arm.pose.bones
    for pb in bones:
        pb.rotation_mode = "QUATERNION"
    actions = []
    for clip, (seconds, keys) in CLIPS.items():
        action = bpy.data.actions.new(clip)
        action.use_fake_user = True
        arm.animation_data.action = action
        # Back to the T-pose, then key every bone the clip turns.
        for pb in bones:
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)
        for bone_name, frames in keys.items():
            pb = bones[PREFIX + bone_name]
            rest = pb.bone.matrix_local.to_3x3().normalized()
            for t, x, y, z in frames:
                # Turned about z first, then y, then x: so an arm first hangs
                # down from the T-pose (z), then swings forward or back (x).
                turn = Euler((math.radians(x), math.radians(y), math.radians(z)), "ZYX").to_matrix()
                in_blender = C @ turn @ C.transposed()
                local = rest.inverted() @ in_blender @ rest
                pb.rotation_quaternion = local.to_quaternion()
                pb.keyframe_insert("rotation_quaternion", frame=t * FPS)
        if clip in HIPS_MOVES:
            # Moved for the whole loop (a bone's location is in its own rest frame).
            hips = bones[PREFIX + "Hips"]
            hips.location = hips.bone.matrix_local.to_3x3().normalized().inverted() @ B(*HIPS_MOVES[clip])
            for t in (0, seconds):
                hips.keyframe_insert("location", frame=t * FPS)
        # Smooth in and out of each key.
        for curve in action_curves(action):
            for point in curve.keyframe_points:
                point.interpolation = "BEZIER"
        actions.append(action)
    arm.animation_data.action = None
    return actions


def action_curves(action):
    """All of an action's animation curves (Blender 4.4+ keeps them in layers and slots)."""
    if hasattr(action, "fcurves") and len(getattr(action, "fcurves", [])) > 0:
        return list(action.fcurves)
    curves = []
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in getattr(strip, "channelbags", []):
                curves.extend(bag.fcurves)
    return curves


def main():
    clear_scene()
    arm = build_skeleton()
    build_body(arm)
    faces = [face_decal(mood, arm) for mood in MOODS]
    drop = sweat_drop()
    # The sweat drop belongs to the guilty face: it shows and hides with it.
    drop.parent = None
    world = drop.matrix_world.copy()
    drop.parent = faces[MOODS.index("guilty")]
    bpy.context.view_layer.update()
    drop.matrix_world = world
    build_clips(arm)
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_range=False,
        export_def_bones=False,
        export_image_format="AUTO",
    )
    print("EXPORTED", OUT)


main()
