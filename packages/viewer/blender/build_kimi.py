# Builds Kimi in Blender and exports her as a GLB for the viewer.
#
# Run it headless (no window), from anywhere:
#   blender --background --factory-startup --python build_kimi.py -- <out.glb>
#
# She has no skeleton and no clips: the viewer moves her in code (bobbing,
# flapping, squashing and stretching, turning her head). So she's made of
# separate pieces the code can turn, each an empty "joint" at the point it
# turns about, holding its rounded parts:
#   body (at her feet) → head, wingLeft, wingRight, tail
# Her face (big shiny eyes and pink cheeks) is a painted picture on a thin
# shell over the front of her head, a piece of its own ("face").
#
# Sizes, pivots and colours match the placeholder in
# packages/viewer/src/config/visuals.ts (KIMI_MODEL), so her hovering spots,
# bubbles and snout particles fit both. Positions are the viewer's (x to her
# left, y up, z forward), in metres, each relative to its joint.

import math
import os
import sys

import bpy
from mathutils import Euler

# The shared building blocks sit next to this script.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from toy_shapes import (  # noqa: E402
    C,
    FacePicture,
    B,
    capsule,
    clear_scene,
    export_glb,
    face_shell,
    front_of_ball,
    sphere,
    use_palette,
)

OUT = sys.argv[sys.argv.index("--") + 1]

# --- Palette (art-style.md; the same as KIMI_COLORS in visuals.ts) ----------
COLORS = {
    "body": "#5C7FE8",
    "belly": "#C9B8F5",
    "snout": "#7E9BF0",
    "wings": "#8B6BDA",
    "wingsInner": "#B29CEB",
    "horns": "#7B5CCB",
    "cheeks": "#F4A6C6",
    "eyes": "#2A2440",
    # The shine in her eyes.
    "eyeShine": "#FFFFFF",
}

# Her face picture: pixels across (square).
FACE_PIXELS = 256


def joint(name, parent, pivot, turn=(0, 0, 0)):
    """An empty at `pivot` (in its parent's frame), turned by `turn` degrees
    about x, then y, then z, as three.js turns a group. The viewer moves it."""
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    attach(empty, parent)
    empty.location = B(*pivot)
    # three.js's default order: the matrix is Rx · Ry · Rz.
    turn_matrix = Euler([math.radians(a) for a in turn], "ZYX").to_matrix()
    empty.rotation_mode = "QUATERNION"
    empty.rotation_quaternion = (C @ turn_matrix @ C.transposed()).to_quaternion()
    return empty


def attach(obj, parent):
    """Makes `obj` a child of `parent`, its position read in the parent's frame."""
    if parent is None:
        return obj
    obj.parent = parent
    obj.matrix_parent_inverse.identity()
    return obj


def part_capsule(name, radius, length, at, turn, color):
    """A capsule as the placeholder writes one: `length` between its round
    ends, centred on `at`, lying along y and then turned by `turn` degrees."""
    # Along y, turned (three.js order), in viewer axes.
    rx, ry, rz = (math.radians(a) for a in turn)
    direction = _turn_viewer((0.0, 1.0, 0.0), rx, ry, rz)
    half = [d * length / 2 for d in direction]
    start = tuple(a - h for a, h in zip(at, half))
    end = tuple(a + h for a, h in zip(at, half))
    return capsule(name, radius, start, end, color)


def _turn_viewer(v, rx, ry, rz):
    """Turns a viewer-axes vector as three.js's Euler (x, y, z) does: Rx · Ry · Rz · v."""
    x, y, z = v
    # About z first (it's applied first: the rightmost), then y, then x.
    x, y = x * math.cos(rz) - y * math.sin(rz), x * math.sin(rz) + y * math.cos(rz)
    x, z = x * math.cos(ry) + z * math.sin(ry), -x * math.sin(ry) + z * math.cos(ry)
    y, z = y * math.cos(rx) - z * math.sin(rx), y * math.sin(rx) + z * math.cos(rx)
    return (x, y, z)


# --- Her head and face ----------------------------------------------------------
# In the head joint's frame (the joint sits where her neck is).
HEAD_BALL = ((0.0, 0.08, 0.0), 0.085)
FACE_CENTRE, FACE_SPAN = (0.0, 0.08), 0.2
# The face shell covers only the front of her head: where it reaches more
# than this far forward of the head's middle.
FRONT_ONLY = 0.03


def paint_face():
    """Big shiny dark eyes with white highlights, and pink cheeks."""
    picture = FacePicture(FACE_CENTRE, FACE_SPAN, FACE_PIXELS)
    for s in (1, -1):
        picture.ellipse(s * 0.04, 0.1, 0.017, 0.019, "eyes")
        # Two highlights, up and to the same side in both eyes: the light's from one place.
        picture.ellipse(s * 0.04 + 0.006, 0.107, 0.0055, 0.0055, "eyeShine")
        picture.ellipse(s * 0.04 - 0.005, 0.094, 0.0025, 0.0025, "eyeShine")
        # Cheeks beside her snout, kept near the front so they don't stretch round the sides.
        picture.ellipse(s * 0.056, 0.07, 0.015, 0.01, "cheeks")
    return picture


def build_head(body):
    head = joint("head", body, (0, 0.22, 0))
    centre, radius = HEAD_BALL
    for obj in (
        sphere("headBall", radius, centre, "body"),
        sphere("snout", 0.05, (0, 0.055, 0.075), "snout", (1.1, 0.8, 0.9)),
        part_capsule("horn", 0.014, 0.04, (-0.035, 0.165, -0.02), (-20, 0, 15), "horns"),
        part_capsule("horn", 0.014, 0.04, (0.035, 0.165, -0.02), (-20, 0, -15), "horns"),
        # Two round spines down the back of her head.
        sphere("spine", 0.017, (0, 0.165, -0.045), "wings"),
        sphere("spine", 0.014, (0, 0.135, -0.075), "wings"),
        face_shell("face", paint_face(), front_of_ball(centre, radius), centre[2] + FRONT_ONLY),
    ):
        attach(obj, head)
    return head


# --- Wings and tail -------------------------------------------------------------


def build_wing(name, body, side):
    """Her left wing (+x, side 1) or right (side -1): puffy, purple, with a lighter inside."""
    wing = joint(name, body, (side * 0.06, 0.2, -0.06), (0, side * -30, side * 20))
    attach(sphere("wing", 0.09, (side * 0.08, 0.03, 0), "wings", (1, 0.6, 0.15)), wing)
    attach(sphere("wingInner", 0.065, (side * 0.075, 0.03, 0.01), "wingsInner", (1, 0.55, 0.15)), wing)
    return wing


# The tail's middle line, from her bottom back and curling up (in the tail joint's frame),
# with how thick it is at each point: it tapers.
TAIL_CURL = [
    ((0, 0.0, -0.01), 0.026),
    ((0, -0.02, -0.06), 0.024),
    ((0, -0.02, -0.11), 0.021),
    ((0, 0.01, -0.15), 0.018),
    ((0, 0.05, -0.155), 0.016),
]


def build_tail(body):
    tail = joint("tail", body, (0, 0.07, -0.08))
    for (start, r0), (end, r1) in zip(TAIL_CURL, TAIL_CURL[1:]):
        attach(capsule("tailPart", (r0 + r1) / 2, start, end, "body"), tail)
    # The round purple tip, at the end of the curl.
    tip = TAIL_CURL[-1][0]
    attach(sphere("tailTip", 0.028, (tip[0], tip[1] + 0.02, tip[2] + 0.01), "wings"), tail)
    return tail


# --- Body -----------------------------------------------------------------------


def build_body():
    body = joint("body", None, (0, 0, 0))
    for obj in (
        sphere("bodyBall", 0.1, (0, 0.13, 0), "body", (1, 1.15, 0.95)),
        sphere("belly", 0.075, (0, 0.12, 0.06), "belly", (0.9, 1.1, 0.5)),
        # Little arms and feet.
        sphere("arm", 0.025, (-0.09, 0.14, 0.05), "body"),
        sphere("arm", 0.025, (0.09, 0.14, 0.05), "body"),
        sphere("foot", 0.03, (-0.05, 0.021, 0.03), "body", (1, 0.7, 1.2)),
        sphere("foot", 0.03, (0.05, 0.021, 0.03), "body", (1, 0.7, 1.2)),
    ):
        attach(obj, body)
    build_head(body)
    build_wing("wingLeft", body, 1)
    build_wing("wingRight", body, -1)
    build_tail(body)
    return body


def main():
    clear_scene()
    use_palette(COLORS)
    build_body()
    export_glb(OUT, animations=False)


main()
