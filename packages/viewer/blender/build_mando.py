# Builds Mando in Blender and exports him as a GLB for the viewer.
#
# Run it headless (no window), from anywhere:
#   blender --background --factory-startup --python build_mando.py -- <out.glb>
#
# Everything is made from scratch by this script: his rounded pieces, a
# skeleton with Mixamo's bone names, his animation clips, and a painted
# face for each of his four moods and one for when he sleeps. So the model is changed by editing this
# file and running it again, never by hand in Blender.
#
# Sizes match the placeholder in packages/viewer/src/config/visuals.ts
# (MANDO_MODEL), so the viewer's seat and bed heights fit both. Positions
# below are written the viewer's way: x to his left, y up, z forward (he
# faces +z), in metres, feet at 0. `B()` turns them into Blender's (z up,
# facing -y); the exporter turns them back.

import math
import os
import sys

import bpy
from mathutils import Euler

# The shared building blocks sit next to this script.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from toy_shapes import (  # noqa: E402
    B,
    C,
    FacePicture,
    capsule,
    clear_scene,
    export_glb,
    face_shell,
    rounded_box,
    sphere,
    use_palette,
)

import gag_clips_busy  # noqa: E402
import gag_clips_couch  # noqa: E402
import gag_clips_kitchen  # noqa: E402
import gag_clips_more_bed  # noqa: E402
import gag_clips_more_busy  # noqa: E402
import gag_clips_more_couch  # noqa: E402
import gag_clips_more_kitchen  # noqa: E402
import gag_clips_more_shopping  # noqa: E402
import gag_clips_more_talk  # noqa: E402
import gag_clips_out_arcade  # noqa: E402
import gag_clips_out_beach  # noqa: E402
import gag_clips_out_shop  # noqa: E402
import gag_clips_pizza  # noqa: E402

# Where the clips of his gags at home are written, a file for each group.
GAG_FILES = (gag_clips_couch, gag_clips_kitchen, gag_clips_busy, gag_clips_more_couch, gag_clips_more_kitchen, gag_clips_more_bed, gag_clips_more_talk, gag_clips_more_busy, gag_clips_pizza, gag_clips_more_shopping, gag_clips_out_shop, gag_clips_out_arcade, gag_clips_out_beach)
import gag_clips_shopping  # noqa: E402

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
}

# His faces: one for each mood, one for when he's asleep, and one for a
# sleeper who opens an eye to see who's looking.
FACES = ["bored", "smug", "guilty", "excited", "asleep", "oneEye"]

# Face pictures: pixels across (square).
FACE_PIXELS = 512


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
        sphere("wornFlower", 0.05, at, "flower", (1, 1, 0.35)),
        sphere("wornFlowerCentre", 0.018, (x, y, z + 0.015), "flowerCentre"),
        sphere("wornLeaf", 0.04, (x + leaf_side * 0.06, y - 0.06, z - 0.01), "leaf", (1.4, 0.6, 0.3)),
    ]


def build_body(arm):
    # What he wears is named "worn...", and the fur under it "bare...": the
    # viewer shows one or the other (src/characters/mando-clothes.ts). The
    # rest of him shows either way.
    pieces = {}
    # Hips: his shorts.
    pieces["Hips"] = [
        sphere("wornShorts", 0.22, (0, 0.5, 0), "shorts", (1, 0.55, 0.85)),
        # Hardly past his belly, or it looks like a pair of pants.
        sphere("bareHips", 0.19, (0, 0.53, 0), "fur", (1, 0.75, 0.9)),
    ]
    # Body: the shirt, with two hibiscus flowers. Under it, the same round belly.
    pieces["Spine1"] = [
        sphere("wornShirt", 0.26, (0, 0.72, 0), "shirt", (1, 1.15, 0.85)),
        sphere("bareBelly", 0.255, (0, 0.72, 0), "fur", (1, 1.15, 0.85)),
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
            capsule("wornSleeve", 0.085, (s * 0.29, y, 0), (s * 0.36, y, 0), "shirt"),
            # Up to his body, where the sleeve was.
            capsule("bareShoulder", 0.074, (s * 0.2, y, 0), (s * 0.33, y, 0), "fur"),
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
            capsule("wornShortsLeg", SHORTS_LEG_RADIUS, (s * 0.11, 0.42, 0), (s * 0.11, 0.33, 0), "shorts"),
            capsule("bareThigh", 0.092, (s * 0.11, 0.43, 0), (s * 0.11, 0.33, 0), "fur"),
            capsule("thigh", 0.085, (s * 0.11, 0.33, 0), (s * 0.11, 0.26, 0), "fur"),
        ]
        pieces[f"{side}Leg"] = [capsule("shin", 0.082, (s * 0.11, 0.26, 0), (s * 0.11, 0.09, 0), "fur")]
        pieces[f"{side}Foot"] = [
            rounded_box("wornSlide", (0.15, 0.05, 0.26), (s * 0.11, 0.025, 0.03), "slides", 0.02),
            sphere("bareFoot", 0.08, (s * 0.11, 0.045, 0.035), "fur", (0.95, 0.55, 1.4)),
            *[
                capsule("bareToeClaw", 0.012, (s * 0.11 + dx, 0.03, 0.12), (s * 0.11 + dx, 0.018, 0.155), "claws")
                for dx in (-0.032, 0, 0.032)
            ],
        ]
    for bone, objs in pieces.items():
        for obj in objs:
            obj.name = f"{bone}_{obj.name}"
            pin(obj, arm, bone)
    add_grips(arm)
    return pieces


# Where the viewer hangs what he holds: in each hand's claws, and in front of
# his belly at hand height (a box, the controller). His phone is one of those
# things, so it isn't part of this model. Each is an empty lined up
# with his body at rest (x to his left, y up, z forward), so a prop made
# upright and facing forward is held that way. The placeholder has the same
# three, by the same names. Only where they are matters: the viewer keeps what
# he holds upright and facing the way he faces, however his hand is turned.
GRIPS = {
    "gripRight": ("RightHand", (-0.78, SHOULDER_Y - 0.04, 0.03)),
    "gripLeft": ("LeftHand", (0.78, SHOULDER_Y - 0.04, 0.03)),
    "gripFront": ("Spine", (0.0, 0.78, 0.32)),
}


def add_grips(arm):
    for name, (bone, at) in GRIPS.items():
        grip = bpy.data.objects.new(name, None)
        bpy.context.collection.objects.link(grip)
        grip.location = B(*at)
        # Blender only works out where a new object is when told to; without
        # this, pin() would read every grip as being at the floor's middle.
        bpy.context.view_layer.update()
        pin(grip, arm, bone)


# --- Faces ----------------------------------------------------------------------
# Each face is painted into a picture and shown on a thin decal that
# hugs the front of his cream mask. The painting is done in the viewer's
# front view: x across, y up, in metres, over the square below.
FACE_CENTRE = (0.0, 1.21)
FACE_SPAN = 0.42


def paint_face(face):
    """The picture for one of his faces (see FacePicture for how it's painted)."""
    picture = FacePicture(FACE_CENTRE, FACE_SPAN, FACE_PIXELS)
    ellipse, stroke = picture.ellipse, picture.stroke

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

    if face == "bored":
        eyes(0.026, 0.35, 1.236, 0.009, 0, -0.002)
        # Sleepy lids: patch colour over the top of each eye.
        for s in (1, -1):
            ellipse(s * 0.075, 1.252, 0.03, 0.012, "eyePatches")
        mouth_line(0.008, 1.118, 0.045, 10, 0.007)
    elif face == "smug":
        eyes(0.026, 0.3, 1.238, 0.008, 0.012, 0)
        for s in (1, -1):
            ellipse(s * 0.075, 1.254, 0.03, 0.012, "eyePatches", angle=math.radians(8))
        # A smirk: up to one side.
        mouth_line(0.018, 1.122, 0.06, 28, 0.008)
    elif face == "guilty":
        eyes(0.026, 0.8, 1.242, 0.011, -0.013, 0.002)
        # A small wobbly mouth.
        stroke(-0.016, 1.114, -0.005, 1.118, 0.006, "mouth")
        stroke(-0.005, 1.118, 0.006, 1.113, 0.006, "mouth")
        stroke(0.006, 1.113, 0.017, 1.117, 0.006, "mouth")
    elif face == "excited":
        eyes(0.032, 1.05, 1.244, 0.017, 0, -0.002)
        for s in (1, -1):
            ellipse(s * 0.075 + 0.007, 1.253, 0.006, 0.006, "eyeWhite")
            ellipse(s * 0.075 - 0.006, 1.236, 0.003, 0.003, "eyeWhite")
        # A wide open smile with a tongue.
        ellipse(0, 1.124, 0.046, 0.034, "mouth", below=1.124)
        ellipse(0, 1.098, 0.022, 0.01, "tongue", below=1.124)
    elif face in ("asleep", "oneEye"):
        # Closed eyes: each a curve hanging down in the middle, in the cream
        # of his face, because a dark line wouldn't show on the dark patches.
        wide, sag, pieces = 0.052, 0.012, 8
        for s in (1, -1) if face == "asleep" else (-1,):
            # From -1 (one end of the eye) to 1 (the other), joined by short lines.
            along = [2 * i / pieces - 1 for i in range(pieces + 1)]
            curve = [(s * 0.075 + u * wide / 2, 1.236 - sag * (1 - u * u)) for u in along]
            for (x0, y0), (x1, y1) in zip(curve, curve[1:]):
                stroke(x0, y0, x1, y1, 0.005, "face")
        if face == "oneEye":
            # The other one, his left, wide open: big, as it's all there is to see.
            ellipse(0.075, 1.244, 0.035, 0.034, "eyeWhite")
            ellipse(0.078, 1.242, 0.015, 0.015, "pupil")
            ellipse(0.084, 1.249, 0.005, 0.005, "eyeWhite")
        # A small mouth, a little open.
        ellipse(0.01, 1.115, 0.016, 0.012, "mouth")
    return picture


HEAD_CENTRE, HEAD_RADIUS = (0.0, 1.24, 0.0), 0.25
MASK_CENTRE, MASK_RADII = (0.0, 1.21, 0.15), (0.19 * 1.05, 0.19 * 0.85, 0.19 * 0.5)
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


def face_decal(face, arm):
    """One of his faces: its picture on a thin shell over the front of his head, pinned to his head bone."""
    obj = face_shell("face" + face[0].upper() + face[1:], paint_face(face), front_of_head, HEAD_CENTRE[2] + FRONT_ONLY)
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
# The numbers for arms that must reach something (a pan, a box, his mouth) were
# worked out from where the claws should be, so move them a few degrees at most
# and run the tests: mando-glb.test.ts checks they still reach.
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


# --- Walking ----------------------------------------------------------------------
# These clips are worked out, not posed by hand: for each moment, where each
# foot should be, then the hip and knee turns that put it there. So the foot
# on the floor goes back exactly as fast as he goes forward, and stands still
# in the room. The viewer plays the clip faster or slower to match his speed
# (`walking.clipSpeed` in visuals.ts is STRIDE / (ON_FLOOR * WALK_SECONDS)).
WALK_SECONDS = 0.8  # one step with each foot
STRIDE = 0.42  # how far a foot goes back while it's on the floor, in metres
ON_FLOOR = 0.56  # the share of the loop each foot is on the floor
THIGH, SHIN = 0.19, 0.2  # hip to knee, knee to ankle (see BONES)
ANKLE_Y = 0.06
# His shoe's round edges, which it rolls over: how far behind and in front of
# the ankle their middles are, and how high (see "wornSlide" in build_body).
HEEL_BACK, TOE_FRONT, EDGE_UP = 0.08, 0.14, 0.02
TOES_UP, HEEL_UP = 14, 28  # degrees: landing on his heel, leaving off his toes
LANDING, LEAVING = 0.12, 0.22  # the shares of its time on the floor those take


def smooth(share):
    """0 to 1, easing in and out."""
    return share * share * (3 - 2 * share)


def rolled(foot_z, pitch):
    """Where the ankle is (forward, up) with the shoe at foot_z, tipped by `pitch` over its toes (over its heel if negative)."""
    edge = TOE_FRONT if pitch > 0 else -HEEL_BACK
    a = math.radians(pitch)
    up, forward = ANKLE_Y - EDGE_UP, -edge
    return (
        foot_z + edge + up * math.sin(a) + forward * math.cos(a),
        EDGE_UP + up * math.cos(a) - forward * math.sin(a),
    )


def ankle_at(phase, stride, lift):
    """Where a foot's ankle is (forward, up) and how far the foot is tipped, `phase` (0 to 1) through its step from landing."""
    toes, heel = (TOES_UP, HEEL_UP) if stride else (0, 0)
    if phase < ON_FLOOR:
        share = phase / ON_FLOOR
        landing = max(0, 1 - share / LANDING)
        leaving = max(0, (share - 1 + LEAVING) / LEAVING)
        pitch = heel * leaving**2 - toes * landing
        return (*rolled(stride * (0.5 - share), pitch), pitch)
    # Through the air, from how it left the floor to how it will land.
    share = (phase - ON_FLOOR) / (1 - ON_FLOOR)
    (z0, y0), (z1, y1) = rolled(-stride / 2, heel), rolled(stride / 2, -toes)
    along = smooth(share)
    return (
        z0 + (z1 - z0) * along,
        y0 + (y1 - y0) * along + lift * math.sin(math.pi * share),
        heel * (1 - share) ** 2 - toes * share**2,
    )


def stepping(seconds, stride, lift, drop, bob, sway, upper):
    """
    A clip of him stepping, and where his hips go in it. `drop` is how much
    lower than standing his hips are, `bob` and `sway` how far they go up and
    down and from side to side, and upper(turn) gives the turns of everything
    above them, `turn` going once round (0 to 2 pi) as he steps with each
    foot, the left one landing at 0.
    """
    count = round(seconds * FPS)  # a key for every frame
    keys, hips = {}, []
    for index in range(count + 1):
        t, turn = index / FPS, 2 * math.pi * index / count
        # Lowest as one foot lands and the other leaves, and over the foot he stands on.
        down = drop + bob * math.cos(2 * turn - 2 * math.pi * ON_FLOOR)
        hips.append((t, sway * math.sin(turn + math.pi * (0.5 - ON_FLOOR)), -down, 0))
        for side, ahead in (("Left", 0), ("Right", 0.5)):
            z, y, pitch = ankle_at((index / count + ahead) % 1, stride, lift)
            below = HIP_Y - down - y
            # His thigh, his shin and the line from hip to ankle make a triangle.
            reach = min(math.hypot(z, below), THIGH + SHIN - 0.0005)
            at_hip = math.acos((THIGH**2 + reach**2 - SHIN**2) / (2 * THIGH * reach))
            at_knee = math.acos((THIGH**2 + SHIN**2 - reach**2) / (2 * THIGH * SHIN))
            thigh = -math.degrees(math.atan2(z, below) + at_hip)
            shin = math.degrees(math.pi - at_knee)
            # The foot turns back by as much as the leg has turned, so the sole is flat.
            for part, x in (("UpLeg", thigh), ("Leg", shin), ("Foot", pitch - thigh - shin)):
                keys.setdefault(side + part, []).append((t, x, 0, 0))
        for bone, angles in upper(turn).items():
            keys.setdefault(bone, []).append((t, *angles))
    return (seconds, keys), hips


def swinging(lean, roll, twist, swing):
    """His body over his steps: leaning forward, rolling over the foot he stands on, his arms and shoulders going against his legs. His head undoes most of it."""

    def upper(turn):
        tip, across = roll * math.sin(turn), math.cos(turn)
        return {
            "Spine": (lean, twist * across, -tip),
            "Head": (-lean * 0.6, -twist * 0.8 * across, tip * 0.7),
            "LeftArm": (swing * across, 0, -HANG),
            "RightArm": (-swing * across, 0, HANG),
            # An elbow bends more as its arm comes forward.
            "LeftForeArm": (0, -18 + 10 * across, 0),
            "RightForeArm": (0, 18 + 10 * across, 0),
        }

    return upper


def with_box(turn):
    """The same box as in `carry`, on the move: leaning back from it, with a waddle to each side."""
    tip = 5 * math.sin(turn)
    return {
        "Spine": (-8, 0, -tip),
        "Head": (6, 0, tip * 0.8),
        "RightArm": (-23, 53, 68),
        "RightForeArm": (0, 39, 0),
        "LeftArm": (-23, -53, -68),
        "LeftForeArm": (0, -39, -1),
    }


FPS = 30
# Name: the clip, and where his hips go in it.
STEPPING = {
    "walk": stepping(WALK_SECONDS, STRIDE, 0.055, 0.052, 0.012, 0.022, swinging(4, 4, 6, 24)),
    "walkCarry": stepping(WALK_SECONDS, STRIDE, 0.055, 0.052, 0.012, 0.022, with_box),
    # Turning where he stands: his feet only go up and down.
    "turnStep": stepping(0.5, 0, 0.05, 0.02, 0.008, 0.02, swinging(2, 3, 0, 5)),
}

CLIPS = {
    **{name: clip for name, (clip, hips) in STEPPING.items()},
    "idle": (8.4, {
        # Laid back: his weight drifts from one foot to the other (his hips move
        # too: see HIPS_MOVES), with a slow scratch of his belly on the way.
        "Spine": [(0, 0, 0, 0), (1.6, 0, 0, 3), (4.6, 0, 0, 3), (6.2, 0, 0, -3), (7.4, 0, 0, -3), (8.4, 0, 0, 0)],
        "Spine2": [(0, 0, 0, 0), (2.2, 3, 0, 0), (4.3, 3, 0, 0), (5.4, -3, 0, 0), (8.4, 0, 0, 0)],
        "Head": [(0, 0, 0, 0), (1.6, 2, 6, 5), (2.4, 8, 8, 6), (4.2, 8, 8, 6), (5, -3, 0, 0), (6.2, 0, -14, -5), (7.4, 2, -14, -5), (8.4, 0, 0, 0)],
        "RightArm": [(0, 51, 33, 31), (1.6, 43, 27, 35), (6.2, 58, 38, 27), (8.4, 51, 33, 31)],
        "RightForeArm": [(0, 0, 58, 0), (1.6, 0, 64, -2), (6.2, 0, 51, 4), (8.4, 0, 58, 0)],
        "LeftArm": [(0, 51, -33, -31), (1.6, 46, -37, -34), (2.4, -7, -54, -54), (2.75, -35, -63, -88), (3.1, -14, -44, -59), (3.45, -35, -60, -88), (3.8, -14, -44, -60), (4.15, -28, -60, -79), (5, 38, -28, -41), (8.4, 51, -33, -31)],
        "LeftForeArm": [(0, 0, -58, 0), (1.6, 0, -51, 1), (2.4, 0, -82, 8), (2.75, 0, -49, 1), (3.1, 0, -83, -2), (3.45, 0, -49, -2), (3.8, 0, -83, -2), (4.15, 0, -57, -1), (5, 0, -52, -8), (8.4, 0, -58, 0)],
        "LeftUpLeg": [(0, 0, 0, -0), (1.6, 0, 0, -5.9), (4.6, 0, 0, -5.9), (6.2, 0, 0, 5.9), (7.4, 0, 0, 5.9), (8.4, 0, 0, -0)],
        "RightUpLeg": [(0, 0, 0, -0), (1.6, 0, 0, -5.9), (4.6, 0, 0, -5.9), (6.2, 0, 0, 5.9), (7.4, 0, 0, 5.9), (8.4, 0, 0, -0)],
        "LeftFoot": [(0, 0, 0, 0), (1.6, 0, 0, 5.9), (4.6, 0, 0, 5.9), (6.2, 0, 0, -5.9), (7.4, 0, 0, -5.9), (8.4, 0, 0, 0)],
        "RightFoot": [(0, 0, 0, 0), (1.6, 0, 0, 5.9), (4.6, 0, 0, 5.9), (6.2, 0, 0, -5.9), (7.4, 0, 0, -5.9), (8.4, 0, 0, 0)],
    }),
    "sit": (4, {
        **sitting(4),
        **arms_down(4, forward=-30, splay=-5),
        "LeftForeArm": hold(4, 0, -20, 0),
        "RightForeArm": hold(4, 0, 20, 0),
        "Head": [(0, 0, 0, 0), (2, 3, -4, 0), (4, 0, 0, 0)],
    }),
    "sitPhone": (2, {
        # Slumped, his phone low in his right claws, scrolling with two flicks
        # of it; the other arm flopped, one shin swinging now and then.
        **sitting(2),
        "Spine": hold(2, 7, -14, 0),
        "Head": [(0, 8, -12, 0), (0.3, 11, -12, 0), (1, 8, -12, 4), (1.3, 11, -12, 4), (2, 8, -12, 0)],
        "RightArm": [(0, -34, 38, 63), (0.3, -40, 36, 66), (0.6, -35, 37, 64), (1, -34, 38, 63), (1.3, -40, 36, 66), (1.6, -35, 37, 64), (2, -34, 38, 63)],
        "RightForeArm": [(0, 0, 92, 0), (0.3, 0, 94, -1), (0.6, 0, 92, 1), (1, 0, 92, 0), (1.3, 0, 94, -1), (1.6, 0, 92, 1), (2, 0, 92, 0)],
        "LeftArm": hold(2, 48, 7, -59),
        "LeftForeArm": hold(2, 0, -85, 0),
        "LeftLeg": [(0, 85, 0, 0), (1, 55, 0, 0), (2, 85, 0, 0)],
    }),
    "sitGaming": (1.6, {
        # Both claws on the controller, pushed up and down in turn, his body
        # swinging from side to side with the game.
        **sitting(1.6),
        "Spine": [(0, 8, 0, 0), (0.4, 8, -7, 5), (0.8, 8, 0, 0), (1.2, 8, 7, -5), (1.6, 8, 0, 0)],
        "Head": [(0, -2, 0, 0), (0.4, -2, 4, 6), (0.8, 0, 0, 0), (1.2, -2, -4, -6), (1.6, -2, 0, 0)],
        "RightArm": [(0, -37, 47, 66), (0.2, -39, 46, 66), (0.4, -35, 47, 66), (0.6, -38, 46, 66), (0.8, -35, 47, 66), (1, -38, 46, 66), (1.2, -35, 47, 66), (1.4, -38, 46, 66), (1.6, -37, 47, 66)],
        "RightForeArm": [(0, 0, 71, 0), (0.2, 0, 72, 0), (0.4, 0, 70, 0), (0.6, 0, 72, 0), (0.8, 0, 70, 0), (1, 0, 72, 0), (1.2, 0, 70, 0), (1.4, 0, 72, 0), (1.6, 0, 71, 0)],
        "LeftArm": [(0, -37, -47, -66), (0.2, -35, -47, -66), (0.4, -38, -46, -66), (0.6, -35, -47, -66), (0.8, -38, -46, -66), (1, -35, -47, -66), (1.2, -39, -46, -66), (1.4, -35, -47, -66), (1.6, -37, -47, -66)],
        "LeftForeArm": [(0, 0, -71, 0), (0.2, 0, -70, 0), (0.4, 0, -72, 0), (0.6, 0, -70, 0), (0.8, 0, -72, 0), (1, 0, -70, 0), (1.2, 0, -72, 0), (1.4, 0, -70, 0), (1.6, 0, -71, 0)],
    }),
    "lieDown": (5, {
        # Tipped onto his back about his feet (like the placeholder), one arm
        # flopped out, the other hand on his belly, riding up and down with his
        # breathing, that elbow in against his side: the couch's back is right there.
        # Chin tucked a little, as on a pillow: his round head is deeper than
        # his body, so this keeps the back of it on the bed, not in it. Turned
        # to his left, the audience's side, so his nose hides neither eye.
        "Hips": hold(5, -90, 0, 0),
        "Head": [(0, 14, 26, 0), (2.5, 14, 30, 0), (5, 14, 26, 0)],
        "RightArm": [(0, -1, 54, 63), (2.5, -20, 56, 74), (5, -1, 54, 63)],
        "RightForeArm": [(0, 0, 69, 0), (2.5, 0, 54, -2), (5, 0, 69, 0)],
        "LeftArm": hold(5, 0, 0, -56),
    }),
    "eat": (2.4, {
        # The food stays level in his left claws. The right ones (a fork or
        # chopsticks) dip to it, lift to his mouth, and wait while he chews.
        **sitting(2.4),
        "Spine": [(0, 9, 0, 0), (0.2, 9, 0, 0), (0.8, -2, 0, 0), (1.5, -2, 0, 0), (2.4, 9, 0, 0)],
        "Head": [(0, 8, 6, 0), (0.2, 9, 6, 0), (0.8, -4, -4, 0), (1, 4, -4, 0), (1.2, -4, -4, 0), (1.4, 4, -2, 0), (1.6, -2, 0, 0), (2.4, 8, 6, 0)],
        "RightArm": [(0, -90, 71, 102), (0.2, -81, 74, 96), (0.8, -61, 42, 56), (1.1, -57, 44, 54), (1.4, -55, 47, 54), (2.4, -90, 71, 102)],
        "RightForeArm": [(0, 0, 41, 0), (0.2, 0, 47, 0), (0.8, 0, 83, 1), (1.1, 0, 83, 1), (1.4, 0, 81, 1), (2.4, 0, 41, 0)],
        "LeftArm": [(0, -8, -43, -49), (0.2, -8, -43, -49), (0.8, -7, -44, -51), (1.4, -7, -44, -51), (2.4, -8, -43, -49)],
        "LeftForeArm": [(0, 0, -95, 0), (0.2, 0, -95, 0), (0.8, 0, -92, 0), (1.4, 0, -92, 0), (2.4, 0, -95, 0)],
    }),
    "talk": (3.6, {
        # Telling Kimi something: an arm swept out, both claws up in front ("this
        # big"), then one thrown up for the big idea, each held a moment. His
        # left claws never reach out to the side: Kimi hovers there.
        "Hips": [(0, 0, 0, 0), (0.9, 0, -5, 0), (1.9, 0, 3, 0), (2.9, 0, -3, 0), (3.6, 0, 0, 0)],
        "Spine2": [(0, 0, 0, 0), (0.4, 0, -9, -3), (0.9, 0, -9, -3), (1.4, 0, 3, 0), (1.9, 0, 3, 0), (2.4, -6, -4, 3), (2.9, -6, -4, 3), (3.6, 0, 0, 0)],
        "Head": [(0, 0, 0, 0), (0.4, -2, -8, 7), (0.9, -2, -8, 7), (1.4, -5, 4, -6), (1.65, 1, 4, -6), (1.9, -5, 4, -6), (2.4, -9, -4, 6), (2.9, -9, -4, 6), (3.6, 0, 0, 0)],
        "RightArm": [(0, 12, -14, 39), (0.4, -60, -28, 40), (0.9, -67, -31, 43), (1.4, -54, 26, 50), (1.9, -45, 25, 41), (2.4, -85, 54, 21), (2.9, -90, 56, 28), (3.6, 12, -14, 39)],
        "RightForeArm": [(0, 0, 123, 0), (0.4, 0, 79, -10), (0.9, 0, 76, -2), (1.4, 0, 66, 7), (1.9, 0, 73, 2), (2.4, 0, 15, -9), (2.9, 0, 10, -10), (3.6, 0, 123, 0)],
        "LeftArm": [(0, 13, 14, -39), (0.9, 32, 34, -48), (1.4, -52, -40, -52), (1.9, -61, -42, -62), (2.4, 58, -10, -28), (2.9, 71, -13, -29), (3.6, 13, 14, -39)],
        "LeftForeArm": [(0, 0, -123, 0), (0.9, 0, -130, 8), (1.4, 0, -60, 3), (1.9, 0, -51, 2), (2.4, 0, -112, -13), (2.9, 0, -111, -4), (3.6, 0, -123, 0)],
    }),
    "stir": (2.8, {
        # Cooking: his right claws go round over the pan twice, about 19 cm
        # across (any less looks like standing still from the audience), the
        # left ones rest on the counter. He looks at the pan, then up.
        "Spine": hold(2.8, 4, 0, 0),
        "Spine2": [(0, 5, -5, 0), (0.7, 2, 4, 2), (1.4, 5, -5, 0), (2.1, 2, 4, 2), (2.8, 5, -5, 0)],
        "Head": [(0, 8, -14, 0), (1.1, 10, -14, 5), (1.6, -5, 6, -3), (2.2, -5, 6, -3), (2.8, 8, -14, 0)],
        "RightArm": [(0, -77, 28, 86), (0.35, -60, 36, 80), (0.7, -30, 15, 55), (1.05, -44, 12, 59), (1.4, -77, 27, 86), (1.75, -60, 36, 80), (2.1, -30, 15, 55), (2.45, -44, 12, 59), (2.8, -77, 28, 86)],
        "RightForeArm": [(0, 0, 40, 0), (0.35, 0, 73, 2), (0.7, 0, 114, 1), (1.05, 0, 85, -1), (1.4, 0, 40, 1), (1.75, 0, 73, 2), (2.1, 0, 114, 1), (2.45, 0, 85, -1), (2.8, 0, 40, 0)],
        "LeftArm": hold(2.8, 9, 4, -39),
        "LeftForeArm": hold(2.8, 0, -113, 0),
    }),
    "scrub": (1.6, {
        # Washing up: a plate in his left claws, the right ones rubbing round on
        # it, quicker than stirring and both hands together.
        "Spine": hold(1.6, 5, 0, 0),
        "Spine2": [(0, 4, 5, 0), (0.4, 4, -5, 0), (0.8, 4, 5, 0), (1.2, 4, -5, 0), (1.6, 4, 5, 0)],
        "Head": [(0, 6, 6, 5), (0.8, 6, 6, -5), (1.6, 6, 6, 5)],
        "RightArm": [(0, -60, 43, 67), (0.2, -88, 49, 97), (0.4, -115, 20, 133), (0.6, -102, 39, 111), (0.8, -62, 38, 70), (1, -87, 48, 97), (1.2, -115, 20, 132), (1.4, -102, 39, 110), (1.6, -60, 43, 67)],
        "RightForeArm": [(0, 0, 77, 0), (0.2, 0, 67, 2), (0.4, 0, 8, 0), (0.6, 0, 29, 2), (0.8, 0, 76, 5), (1, 0, 67, 3), (1.2, 0, 8, 0), (1.4, 0, 28, 2), (1.6, 0, 77, 0)],
        "LeftArm": [(0, -38, -31, -66), (0.4, -30, -19, -58), (0.8, -38, -31, -66), (1.2, -30, -19, -58), (1.6, -38, -31, -66)],
        "LeftForeArm": [(0, 0, -86, 0), (0.4, 0, -101, 1), (0.8, 0, -86, -1), (1.2, 0, -101, 1), (1.6, 0, -86, 0)],
    }),
    "wash": (3.2, {
        # In the shower: he lathers his head with both claws, elbows high, then
        # rubs his belly with the right ones.
        "Spine2": [(0, 0, 0, 4), (0.4, 0, 0, -4), (0.8, 0, 0, 4), (1.2, 0, 0, -4), (2.2, 3, 0, 0), (3.2, 0, 0, 4)],
        "Head": [(0, -4, 0, 8), (0.4, -4, 0, -8), (0.8, -4, 0, 8), (1.2, -4, 0, -8), (2.2, 5, 0, 5), (2.7, 5, 0, -3), (3.2, -4, 0, 8)],
        "RightArm": [(0, -61, 32, -19), (0.4, -79, 50, -5), (0.8, -65, 33, -17), (1.2, -81, 50, -3), (1.6, -41, 19, 15), (1.9, -31, 62, 46), (2.2, -7, 107, 32), (2.5, 12, 70, 25), (2.8, 4, 41, 13), (3.2, -61, 32, -19)],
        "RightForeArm": [(0, 0, 93, 0), (0.4, 0, 60, -7), (0.8, 0, 93, 3), (1.2, 0, 60, -6), (1.6, 0, 91, 3), (1.9, 0, 93, 1), (2.2, 0, 55, -14), (2.5, 0, 73, 6), (2.8, 0, 106, 0), (3.2, 0, 93, 0)],
        "LeftArm": [(0, -94, -50, -8), (0.4, -69, -34, 14), (0.8, -84, -50, 1), (1.2, -66, -34, 16), (1.6, -76, -67, 10), (2.1, -68, -25, 15), (2.6, -82, -56, 5), (3.2, -94, -50, -8)],
        "LeftForeArm": [(0, 0, -60, -1), (0.4, 0, -93, -7), (0.8, 0, -60, 5), (1.2, 0, -93, -4), (1.6, 0, -45, 6), (2.1, 0, -99, -2), (2.6, 0, -55, 6), (3.2, 0, -60, -1)],
    }),
    "mop": (2.4, {
        # Both claws on a long handle. Only his spine turns, carrying his arms and
        # the mop together, so its head sweeps the floor and stays on it.
        "Spine": [(0, 6, -27, 0), (1.2, 6, 27, 0), (2.4, 6, -27, 0)],
        "Head": [(0, 2, 17, 0), (1.2, 2, -10, 0), (2.4, 2, 17, 0)],
        "RightArm": hold(2.4, -61, 53, 73),
        "RightForeArm": hold(2.4, 0, 82, 0),
        "LeftArm": hold(2.4, -78, -52, -114),
        "LeftForeArm": hold(2.4, 0, -25, 0),
        "LeftUpLeg": hold(2.4, -8, 0, 6),
        "RightUpLeg": hold(2.4, 10, 0, -6),
    }),
    "carry": (3, {
        # A heavy box in his arms: he leans back, sways, then bends his knees and
        # hitches it up. Only Hips and Spine turn: the box hangs from Spine and
        # his arms from Spine2, so turning any bone between would part them.
        "Spine": [(0, -6, 0, -3), (0.9, -6, 0, 3), (1.3, -2, 0, 3), (1.6, -13, 0, 0), (2, -7, 0, -3), (3, -6, 0, -3)],
        "Head": [(0, 5, 0, 4), (0.9, 5, 0, -4), (1.3, 3, 0, -3), (1.6, 9, 0, 0), (3, 5, 0, 4)],
        "RightArm": hold(3, -23, 53, 68),
        "RightForeArm": hold(3, 0, 39, 0),
        "LeftArm": hold(3, -23, -53, -68),
        "LeftForeArm": hold(3, 0, -39, -1),
        "LeftUpLeg": [(0, 0, 0, 0), (1, 0, 0, 0), (1.3, -26, 0, 0), (1.6, 0, 0, 0), (3, 0, 0, 0)],
        "RightUpLeg": [(0, 0, 0, 0), (1, 0, 0, 0), (1.3, -26, 0, 0), (1.6, 0, 0, 0), (3, 0, 0, 0)],
        "LeftLeg": [(0, 0, 0, 0), (1, 0, 0, 0), (1.3, 52, 0, 0), (1.6, 0, 0, 0), (3, 0, 0, 0)],
        "RightLeg": [(0, 0, 0, 0), (1, 0, 0, 0), (1.3, 52, 0, 0), (1.6, 0, 0, 0), (3, 0, 0, 0)],
    }),
    "sitTalk": (3.6, {
        # Telling a story from his seat: a sweep of one arm, both up for the big
        # idea, a point at who he's talking to, then rest. Each is held a moment,
        # or it's a blur from across the room.
        **sitting(3.6),
        "Spine2": [(0, 0, 0, 0), (0.4, 0, -8, 0), (0.8, 0, -8, 0), (1.3, -5, 0, 0), (1.9, -5, 0, 0), (2.3, 8, 5, 0), (2.9, 8, 5, 0), (3.6, 0, 0, 0)],
        "Head": [(0, 0, 0, 0), (0.4, -3, -10, 6), (0.8, -3, -10, 6), (1.3, -9, 4, -6), (1.9, -9, 4, -6), (2.3, 5, 0, 0), (2.6, 0, 0, 0), (2.9, 5, 0, 0), (3.6, 0, 0, 0)],
        "RightArm": [(0, -6, 7, 59), (0.4, -57, -15, 38), (0.8, -62, -19, 37), (1.3, -63, 5, 34), (1.9, -62, 6, 34), (2.3, -81, 33, 82), (2.9, -81, 35, 82), (3.6, -6, 7, 59)],
        "RightForeArm": [(0, 0, 98, 0), (0.4, 0, 90, -8), (0.8, 0, 90, -2), (1.3, 0, 83, 2), (1.9, 0, 83, 0), (2.3, 0, 50, 3), (2.9, 0, 51, 1), (3.6, 0, 98, 0)],
        "LeftArm": [(0, -6, -7, -59), (0.8, 3, 6, -58), (1.05, -72, 70, 19), (1.3, -94, -10, 18), (1.9, -100, -12, 17), (2.1, -64, 63, 5), (2.35, -21, -4, -61), (3.6, -6, -7, -59)],
        "LeftForeArm": [(0, 0, -98, 0), (0.8, 0, -108, 1), (1.05, 0, -127, 12), (1.3, 0, -100, 8), (1.9, 0, -100, 2), (2.1, 0, -127, 6), (2.35, 0, -95, -10), (3.6, 0, -98, 0)],
    }),
    "vlog": (3.2, {
        # Filming himself: his phone held out still in his right claws, face and
        # chest turned to it; his left waves, then talks.
        "Hips": [(0, 0, 0, 0), (0.8, 0, 5, 0), (1.7, 0, -4, 0), (3.2, 0, 0, 0)],
        "Spine2": hold(3.2, -4, -8, 0),
        "Head": [(0, -4, -12, 5), (0.5, -6, -12, 10), (0.8, -6, -12, 2), (1.1, -6, -12, 10), (1.7, -2, -10, -5), (2.4, -6, -12, 0), (3.2, -4, -12, 5)],
        "RightArm": [(0, -94, 45, 57), (0.8, -83, 41, 41), (1.7, -90, 74, 56), (3.2, -94, 45, 57)],
        "RightForeArm": [(0, 0, 18, 0), (0.8, 0, 31, 5), (1.7, 0, 1, -9), (3.2, 0, 18, 0)],
        "LeftArm": [(0, 22, 4, -24), (0.5, -45, 30, -23), (0.8, -41, -5, -29), (1.1, -54, 34, -18), (1.4, -42, 6, -19), (1.8, 4, 16, -24), (2.3, -29, -30, -35), (2.7, -30, -32, -37), (3.2, 22, 4, -24)],
        "LeftForeArm": [(0, 0, -112, 0), (0.5, 0, -99, 12), (0.8, 0, -97, -1), (1.1, 0, -99, 5), (1.4, 0, -105, -2), (1.8, 0, -111, -6), (2.3, 0, -94, 0), (2.7, 0, -92, 0), (3.2, 0, -112, 0)],
    }),
    "type": (1.2, {
        # One claw down on the keys as the other is up, his head going with them.
        **sitting(1.2),
        "Spine": hold(1.2, 7, 0, 0),
        "Spine2": [(0, 5, 0, 2), (0.3, 5, 0, -2), (0.6, 5, 0, 2), (0.9, 5, 0, -2), (1.2, 5, 0, 2)],
        "Head": [(0, 2, 7, 0), (0.6, 5, -7, 0), (1.2, 2, 7, 0)],
        "RightArm": [(0, -40, 63, 70), (0.3, -46, 51, 71), (0.6, -67, 59, 97), (0.9, -48, 47, 73), (1.2, -40, 63, 70)],
        "RightForeArm": [(0, 0, 49, 0), (0.3, 0, 72, -2), (0.6, 0, 36, 3), (0.9, 0, 72, 1), (1.2, 0, 49, 0)],
        "LeftArm": [(0, -47, -48, -72), (0.3, -67, -58, -97), (0.6, -48, -47, -73), (0.9, -43, -59, -72), (1.2, -47, -48, -72)],
        "LeftForeArm": [(0, 0, -72, 0), (0.3, 0, -36, -3), (0.6, 0, -72, -1), (0.9, 0, -49, -3), (1.2, 0, -72, 0)],
    }),
    "search": (5.6, {
        # Bent over, rummaging with each claw in turn, his face kept up so it
        # shows; then upright, claws on his hips, for a slow look each way.
        "Hips": [(0, 18, 0, 0), (1.8, 18, 0, 0), (2.3, 0, 0, 0), (5.1, 0, 0, 0), (5.6, 18, 0, 0)],
        "Spine": [(0, 14, 0, 0), (1.8, 14, 0, 0), (2.3, -3, 0, 0), (5.1, -3, 0, 0), (5.6, 14, 0, 0)],
        "Spine2": [(0, 10, 0, 0), (1.8, 10, 0, 0), (2.5, 0, -14, 0), (3.3, 0, -14, 0), (4.1, 0, 14, 0), (4.9, 0, 14, 0), (5.6, 10, 0, 0)],
        "Head": [(0, -18, 14, 0), (0.9, -18, -14, 0), (1.8, -18, 14, 0), (2.5, 0, -38, 5), (3.3, 0, -38, 5), (4.1, 0, 38, -5), (4.9, 0, 38, -5), (5.6, -18, 14, 0)],
        "RightArm": [(0, -100, 44, 101), (0.45, -67, 20, 55), (0.9, -97, 31, 99), (1.35, -67, 19, 55), (1.8, -97, 31, 99), (2.5, -25, 5, 26), (3.3, -24, 5, 26), (4.1, 1, -33, 15), (4.9, 2, -33, 15), (5.6, -100, 44, 101)],
        "RightForeArm": [(0, 0, 0, -5), (0.45, 0, 69, 1), (0.9, 0, 0, -4), (1.35, 0, 69, 2), (1.8, 0, 0, -4), (2.5, 0, 17, 104), (3.3, 0, 15, 104), (4.1, 0, 13, 111), (4.9, 0, 12, 111), (5.6, 0, 0, -5)],
        "LeftArm": [(0, -65, -21, -54), (0.45, -98, -34, -99), (0.9, -67, -19, -55), (1.35, -98, -33, -99), (1.8, -67, -19, -55), (2.5, 63, 2, -36), (3.3, 73, -5, -36), (4.1, 58, -26, 1), (4.9, 58, -26, 1), (5.6, -65, -21, -54)],
        "LeftForeArm": [(0, 0, -69, 0), (0.45, 0, 0, 4), (0.9, 0, -69, -2), (1.35, 0, 0, 4), (1.8, 0, -69, -2), (2.5, 0, -116, -14), (3.3, 0, -115, -4), (4.1, 0, -108, -1), (4.9, 0, -108, 0), (5.6, 0, -69, 0)],
        "LeftUpLeg": [(0, -30, 0, 0), (1.8, -30, 0, 0), (2.3, 0, 0, 0), (5.1, 0, 0, 0), (5.6, -30, 0, 0)],
        "RightUpLeg": [(0, -30, 0, 0), (1.8, -30, 0, 0), (2.3, 0, 0, 0), (5.1, 0, 0, 0), (5.6, -30, 0, 0)],
        "LeftLeg": [(0, 14, 0, 0), (1.8, 14, 0, 0), (2.3, 0, 0, 0), (5.1, 0, 0, 0), (5.6, 14, 0, 0)],
        "RightLeg": [(0, 14, 0, 0), (1.8, 14, 0, 0), (2.3, 0, 0, 0), (5.1, 0, 0, 0), (5.6, 14, 0, 0)],
    }),
    "phoneUp": (4.8, {
        # Posting a video, his phone low in his right claws, its screen up. One
        # big swipe up over it with the left ones, and the video is off (the
        # card on the screen goes with it: `SENDS` in visuals.ts). Then he holds
        # the phone out in both claws, leans in and waits, tapping a foot.
        **sitting(4.8),
        "Spine": [(0, 5, -16, 0), (1.6, 9, -16, 0), (2.5, -2, -10, 0), (3, 12, -10, 0), (4.1, 14, -10, 0), (4.8, 5, -16, 0)],
        "Head": [(0, 4, -14, 5), (0.8, 4, -18, -4), (1.6, 7, -14, 0), (2.5, -3, -6, -5), (3, 3, -16, 0), (3.6, 5, -16, 6), (4.1, 5, -16, -4), (4.8, 4, -14, 5)],
        "RightArm": [(0, -90, 48, 113), (1.6, -91, 47, 111), (2.5, -83, 57, 108), (3, -100, 46, 114), (4.1, -102, 45, 114), (4.8, -90, 48, 113)],
        "RightForeArm": [(0, 0, 0, -6), (1.6, 0, 2, -6), (2.5, 0, 0, -7), (3, 0, 0, -7), (4.1, 0, 0, -7), (4.8, 0, 0, -6)],
        "LeftArm": [(0, -45, -45, -53), (1.2, -48, -46, -51), (1.6, -31, -124, -33), (1.8, -30, -124, -34), (2.15, -27, -85, -46), (2.5, -47, -52, -57), (2.65, -62, -46, -64), (3, -54, -49, -59), (4.1, -54, -50, -58), (4.8, -45, -45, -53)],
        "LeftForeArm": [(0, 0, -102, 0), (1.2, 0, -105, 0), (1.6, 0, -12, 13), (1.8, 0, -11, 13), (2.15, 0, -64, 18), (2.5, 0, -89, 10), (2.65, 0, -89, 4), (3, 0, -77, -1), (4.1, 0, -80, 0), (4.8, 0, -102, 0)],
        "RightLeg": [(0, 85, 0, 0), (2.9, 85, 0, 0), (3.1, 77, 0, 0), (3.3, 85, 0, 0), (3.5, 77, 0, 0), (3.7, 85, 0, 0), (3.9, 77, 0, 0), (4.1, 85, 0, 0), (4.8, 85, 0, 0)],
        "RightFoot": [(0, 0, 0, 0), (2.9, 0, 0, 0), (3.1, -22, 0, 0), (3.3, 0, 0, 0), (3.5, -22, 0, 0), (3.7, 0, 0, 0), (3.9, -22, 0, 0), (4.1, 0, 0, 0), (4.8, 0, 0, 0)],
    }),
    "phoneClose": (3.2, {
        # His phone held low in his right claws, its screen up. He leans in over
        # it and counts along the bars with the left ones, his nose following,
        # then draws back for a look at the whole chart.
        **sitting(3.2),
        "Spine": [(0, 9, -18, 0), (1.6, 14, -18, 0), (2.4, 14, -18, 0), (3.2, 9, -18, 0)],
        "Head": [(0, 2, -18, 0), (0.5, 6, -12, 4), (1.2, 6, -18, 4), (1.9, 7, -24, 4), (2.6, 0, -18, -3), (3.2, 2, -18, 0)],
        "RightArm": [(0, -88, 29, 115), (0.8, -88, 30, 112), (1.6, -88, 36, 109), (2.4, -89, 40, 110), (3.2, -88, 29, 115)],
        "RightForeArm": [(0, 0, 3, -1), (0.8, 0, 8, 1), (1.6, 0, 16, 3), (2.4, 0, 17, 2), (3.2, 0, 3, -1)],
        "LeftArm": [(0, -83, -59, -101), (0.3, -81, -62, -108), (0.6, -74, -59, -90), (0.8, -58, -60, -81), (1.1, -77, -59, -87), (1.3, -61, -58, -79), (1.6, -60, -52, -65), (1.8, -46, -50, -59), (2.3, -61, -49, -56), (2.8, -64, -54, -69), (3.2, -83, -59, -101)],
        "LeftForeArm": [(0, 0, -69, 0), (0.3, 0, -59, -1), (0.6, 0, -69, 0), (0.8, 0, -74, -1), (1.1, 0, -62, 0), (1.3, 0, -67, -1), (1.6, 0, -75, -1), (1.8, 0, -79, -2), (2.3, 0, -80, 1), (2.8, 0, -86, 1), (3.2, 0, -69, 0)],
    }),
    "phoneCall": (3.6, {
        # Ordering: his phone flat against his right ear, the audience's side,
        # his head tipped into it. He reads from the menu in his left claws,
        # nodding, then looks up to say it.
        **sitting(3.6),
        "Spine": [(0, 4, -4, 0), (1.8, 6, -4, 0), (3.6, 4, -4, 0)],
        "Head": [(0, 9, 0, 14), (0.4, 14, 0, 14), (0.8, 9, 0, 14), (1.2, 14, 0, 14), (1.6, 9, 0, 14), (2, -3, 6, 14), (2.3, 3, 6, 14), (2.6, -3, 6, 14), (3.1, 9, 0, 14), (3.6, 9, 0, 14)],
        "RightArm": [(0, -58, -10, 39), (0.4, -53, -9, 38), (0.8, -57, -9, 38), (1.2, -53, -9, 37), (1.6, -57, -9, 37), (2, -66, -3, 37), (2.3, -63, -5, 36), (2.6, -67, -4, 37), (3.1, -58, -10, 38), (3.6, -58, -10, 39)],
        "RightForeArm": [(0, 0, 125, -5), (0.4, 0, 126, -7), (0.8, 0, 125, -6), (1.2, 0, 126, -7), (1.6, 0, 125, -6), (2, 0, 119, -1), (2.3, 0, 121, 0), (2.6, 0, 119, 0), (3.1, 0, 125, -5), (3.6, 0, 125, -5)],
        "LeftArm": [(0, -39, -45, -73), (1.6, -38, -44, -72), (2, -40, -44, -69), (2.6, -40, -45, -69), (3.1, -39, -45, -73), (3.6, -39, -45, -73)],
        "LeftForeArm": [(0, 0, -57, 0), (1.6, 0, -61, 0), (2, 0, -67, 0), (2.6, 0, -65, 0), (3.1, 0, -57, 0), (3.6, 0, -57, 0)],
    }),
    "cheer": (1.6, {
        # His post did well: a duck, then three punches up with his phone, his other
        # fist pumping below (Kimi hovers on that side) and his feet kicking.
        **sitting(1.6),
        "Spine": [(0, 4, -14, 0), (0.2, 12, -14, 0), (0.42, -6, -30, 0), (0.68, -1, -30, 0), (0.9, -6, -30, 3), (1.14, -1, -30, 0), (1.34, -6, -30, 0), (1.6, 4, -14, 0)],
        "Head": [(0, 6, -10, 0), (0.2, 12, -10, 0), (0.42, -8, -4, -8), (0.68, -2, -4, -2), (0.9, -8, -4, -10), (1.14, -2, -4, -2), (1.34, -8, -4, -8), (1.6, 6, -10, 0)],
        "RightArm": [(0, -30, 33, 59), (0.2, -12, 23, 46), (0.42, -62, 62, 5), (0.68, -63, 14, 39), (0.9, -96, 62, 35), (1.14, -67, 11, 41), (1.34, -101, 54, 39), (1.6, -30, 33, 59)],
        "RightForeArm": [(0, 0, 91, 0), (0.2, 0, 103, 1), (0.42, 0, 0, -11), (0.68, 0, 66, -7), (0.9, 0, 0, -9), (1.14, 0, 66, -3), (1.34, 0, 0, -9), (1.6, 0, 91, 0)],
        "LeftArm": [(0, 10, 12, -47), (0.2, 15, 10, -49), (0.42, -23, 47, -16), (0.68, 36, 30, -60), (0.9, -11, 49, -29), (1.14, 36, 29, -60), (1.34, -22, 47, -17), (1.6, 10, 12, -47)],
        "LeftForeArm": [(0, 0, -121, 0), (0.2, 0, -128, 7), (0.42, 0, -127, 9), (0.68, 0, -126, 6), (0.9, 0, -125, 11), (1.14, 0, -126, 6), (1.34, 0, -127, 9), (1.6, 0, -121, 0)],
        "LeftLeg": [(0, 85, 0, 0), (0.2, 85, 0, 0), (0.42, 45, 0, 0), (0.9, 85, 0, 0), (1.34, 45, 0, 0), (1.6, 85, 0, 0)],
        "RightLeg": [(0, 85, 0, 0), (0.42, 85, 0, 0), (0.9, 45, 0, 0), (1.34, 85, 0, 0), (1.6, 85, 0, 0)],
    }),
    "slump": (3, {
        # Nobody liked it: he sits up for a look at his phone, then sinks, arms in his
        # lap and head down, and slowly shakes his head.
        **sitting(3),
        "Spine": [(0, 2, -14, 0), (0.3, -3, -14, 0), (0.85, 15, -18, 3), (2.5, 15, -18, 3), (3, 2, -14, 0)],
        "Spine2": [(0, 0, 0, 0), (0.85, 8, 0, 0), (2.5, 8, 0, 0), (3, 0, 0, 0)],
        "Head": [(0, 6, -10, 0), (0.3, 0, -10, 0), (0.85, 6, -16, 10), (1.25, 6, -30, 10), (1.65, 6, -2, 10), (2.05, 6, -26, 10), (2.5, 6, -16, 10), (3, 6, -10, 0)],
        "RightArm": [(0, -30, 34, 59), (0.3, -40, 35, 65), (0.85, -32, 55, 57), (2.5, -29, 58, 54), (3, -30, 34, 59)],
        "RightForeArm": [(0, 0, 87, 0), (0.3, 0, 80, -1), (0.85, 0, 53, 4), (2.5, 0, 53, 2), (3, 0, 87, 0)],
        "LeftArm": [(0, 10, 10, -47), (0.3, 8, 6, -47), (0.85, 32, 14, -62), (2.5, 32, 14, -62), (3, 10, 10, -47)],
        "LeftForeArm": [(0, 0, -118, 0), (0.3, 0, -111, 0), (0.85, 0, -87, -1), (2.5, 0, -87, 0), (3, 0, -118, 0)],
    }),
    "found": (3, {
        # Found it: up it goes in his right claws, with a look up at it and a small
        # bounce. Held there, his other fist on his hip, then down again.
        "Spine": [(0, 6, 0, 0), (0.35, -6, -34, 0), (2.5, -6, -34, 0), (3, 6, 0, 0)],
        "Head": [(0, 8, -6, 0), (0.35, -8, -6, -8), (2.5, -8, -6, -8), (3, 8, -6, 0)],
        "RightArm": [(0, 23, 15, 33), (0.35, -35, 60, -23), (0.6, -32, 59, -13), (0.85, -47, 62, -12), (2.5, -56, 63, -5), (3, 23, 15, 33)],
        "RightForeArm": [(0, 0, 82, 0), (0.35, 0, 0, -10), (0.6, 0, 2, -15), (0.85, 0, 0, -10), (2.5, 0, 0, -10), (3, 0, 82, 0)],
        "LeftArm": [(0, 45, -5, -29), (0.35, 87, -5, -59), (2.5, 89, -7, -59), (3, 45, -5, -29)],
        "LeftForeArm": [(0, 0, -88, 0), (0.35, 0, -108, -3), (2.5, 0, -108, -1), (3, 0, -88, 0)],
    }),
    "watch": (8, {
        # Slumped in front of the TV: a foot tapping, his head tipping from one
        # side to the other, and a scratch of his belly now and then.
        **sitting(8),
        "Spine": [(0, -6, 0, 0), (4, -4, 0, 2), (8, -6, 0, 0)],
        "Head": [(0, 2, 0, -5), (2.4, 2, 0, -5), (3.2, -2, -4, 8), (5.6, -2, -4, 8), (6.4, 4, 0, -5), (8, 2, 0, -5)],
        "RightArm": [(0, 25, 23, 47), (2.9, 26, 21, 46), (3.4, -12, 51, 52), (3.75, -14, 87, 62), (4.1, -11, 53, 51), (4.45, -12, 88, 59), (4.8, -10, 53, 51), (5.5, 26, 21, 46), (8, 25, 23, 47)],
        "RightForeArm": [(0, 0, 74, 0), (2.9, 0, 79, 0), (3.4, 0, 82, -2), (3.75, 0, 49, -15), (4.1, 0, 82, -4), (4.45, 0, 49, -15), (4.8, 0, 82, -4), (5.5, 0, 78, 0), (8, 0, 74, 0)],
        "LeftArm": hold(8, 25, -23, -47),
        "LeftForeArm": hold(8, 0, -74, 0),
        "RightLeg": [(0, 85, 0, 0), (0.4, 85, 0, 0), (0.7, 77, 0, 0), (0.9, 85, 0, 0), (1.4, 85, 0, 0), (1.7, 77, 0, 0), (1.9, 85, 0, 0), (2.4, 85, 0, 0), (2.7, 77, 0, 0), (2.9, 85, 0, 0), (5.4, 85, 0, 0), (5.7, 77, 0, 0), (5.9, 85, 0, 0), (6.4, 85, 0, 0), (6.7, 77, 0, 0), (6.9, 85, 0, 0), (8, 85, 0, 0)],
        "RightFoot": [(0, 0, 0, 0), (0.4, 0, 0, 0), (0.7, -24, 0, 0), (0.9, 0, 0, 0), (1.4, 0, 0, 0), (1.7, -24, 0, 0), (1.9, 0, 0, 0), (2.4, 0, 0, 0), (2.7, -24, 0, 0), (2.9, 0, 0, 0), (5.4, 0, 0, 0), (5.7, -24, 0, 0), (5.9, 0, 0, 0), (6.4, 0, 0, 0), (6.7, -24, 0, 0), (6.9, 0, 0, 0), (8, 0, 0, 0)],
    }),
    "tossDough": (3.4, {
        # At work, in the cloud (its dough, pizza and box move in time with these
        # four clips: `CLOUD_SCENES` in visuals.ts). Slumped over the counter, chin
        # in his left claws, he tosses the dough with the right ones, looking
        # anywhere but at it, and sighs.
        "Spine": [(0, 20, 0, -7), (0.35, 22, 0, -6), (0.6, 18, 0, -8), (1.35, 20, 0, -7), (1.5, 22, 0, -6), (1.8, 20, 0, -7), (2.4, 15, 0, -7), (3, 23, 0, -7), (3.4, 20, 0, -7)],
        "Spine2": [(0, 5, 0, -3), (3.4, 5, 0, -3)],
        "Head": [(0, -14, 6, -15), (0.6, -14, 0, -15), (0.95, -20, -8, -14), (1.4, -12, -4, -15), (2, -12, 10, -15), (2.4, -10, 10, -13), (3, -9, 8, -18), (3.4, -14, 6, -15)],
        "RightArm": [(0, -40, -30, 34), (0.35, -24, -29, 43), (0.55, -61, -19, 24), (0.8, -50, -28, 30), (1.3, -47, -30, 30), (1.5, -25, -29, 42), (1.85, -38, -29, 35), (3.4, -40, -30, 34)],
        "RightForeArm": [(0, 0, 108, 0), (0.35, 0, 106, 3), (0.55, 0, 99, -5), (0.8, 0, 104, 1), (1.3, 0, 107, 0), (1.5, 0, 106, 4), (1.85, 0, 107, -2), (3.4, 0, 108, 0)],
        "LeftArm": [(0, -78, -28, -80), (2.4, -78, -28, -80), (3.4, -78, -28, -80)],
        "LeftForeArm": [(0, 0, -107, 0), (2.4, 0, -103, 0), (3.4, 0, -107, 0)],
    }),
    "spinDough": (8, {
        # The dough spins on one claw, held high. He turns to us, smug, his other
        # fist on his hip, and keeps that up far too long. It lands on his head. He
        # stays just as he was, then his arm sinks, and he takes it off.
        "Spine": [(0, 20, 0, -7), (0.5, 14, 0, 0), (0.95, -5, -6, -4), (2.3, -6, -6, -5), (2.7, -6, 0, -7), (4.5, -6, 0, -7), (4.65, 6, 0, -3), (4.85, 1, 0, -4), (6, 1, 0, -4), (6.6, 14, 0, -2), (7.1, 10, 0, -2), (8, 20, 0, -7)],
        "Spine2": [(0, 5, 0, -3), (0.95, 0, -4, 0), (6, 0, -4, 0), (8, 5, 0, -3)],
        "Head": [(0, -14, 6, -15), (0.5, -4, -10, 0), (0.95, -12, -32, 8), (2.2, -12, -32, 8), (2.65, 2, 10, -9), (4.5, 0, 10, -9), (4.65, 14, 8, -2), (4.85, 6, 8, -3), (6, 6, 8, -3), (6.6, 10, 0, 0), (7.1, -4, 0, 4), (8, -14, 6, -15)],
        "RightArm": [(0, -40, -30, 34), (0.5, -26, -6, 39), (0.95, -76, 51, 22), (1.6, -90, 48, 33), (2.3, -98, 40, 39), (4.5, -102, 32, 35), (5, -113, 26, 33), (6, -68, -3, 30), (6.5, -94, 68, 27), (6.8, -97, 65, 29), (7.2, -51, 7, 38), (8, -40, -30, 34)],
        "RightForeArm": [(0, 0, 108, 0), (0.5, 0, 95, 4), (0.95, 0, 0, -11), (1.6, 0, 0, -10), (2.3, 0, 0, -10), (4.5, 0, 1, -9), (5, 0, 13, -6), (6, 0, 67, 3), (6.5, 0, 30, -5), (6.8, 0, 31, -3), (7.2, 0, 76, 0), (8, 0, 108, 0)],
        "LeftArm": [(0, -78, -28, -80), (0.5, -11, 19, -30), (1, 43, 12, -43), (6.2, 49, 0, -42), (7.2, -1, 5, -28), (8, -78, -28, -80)],
        "LeftForeArm": [(0, 0, -107, 0), (0.5, 0, -118, -3), (1, 0, -124, -9), (6.2, 0, -125, 2), (7.2, 0, -114, 8), (8, 0, -107, 0)],
    }),
    "throwDough": (8.4, {
        # A deep crouch and a huge throw, right out of the picture. He waits for it,
        # claws ready, a step to one side, a step to the other. He looks at us. He
        # looks up once more, shrugs, and takes the next one from under the counter.
        "Spine": [(0, 20, 0, -7), (0.45, 6, 0, 0), (0.85, 26, 0, 0), (1.05, -8, 0, 0), (1.9, -8, 0, 5), (2.5, -8, 0, -5), (2.9, -6, 0, 0), (3.4, 2, 0, 0), (4.6, 2, 0, 0), (5, -5, 0, 0), (5.5, -5, 0, 0), (5.8, -3, 0, 0), (6.7, -3, 0, 0), (7.15, 24, 0, 0), (7.6, 12, 0, -2), (8.4, 20, 0, -7)],
        "Spine2": [(0, 5, 0, -3), (0.5, 0, 0, 0), (7.6, 0, 0, 0), (8.4, 5, 0, -3)],
        "Head": [(0, -14, 6, -15), (0.45, 0, 0, 0), (0.85, 2, 0, 0), (1.05, -30, 0, 0), (1.9, -32, 0, 6), (2.5, -32, 0, -6), (2.9, -30, 0, 0), (3.4, 0, 4, 0), (4.6, 0, 4, 0), (4.95, -32, 0, 4), (5.45, -32, 0, 4), (5.8, 2, 4, 13), (6.7, 2, 4, 13), (7.15, 4, 0, 0), (7.6, -6, 4, -4), (8.4, -14, 6, -15)],
        "RightArm": [(0, -40, -30, 34), (0.45, -41, 27, 69), (0.85, -25, 25, 68), (1.05, -85, 87, 39), (1.9, -80, 64, 50), (2.5, -74, 41, 51), (2.9, -80, 47, 50), (3.5, -55, 24, 44), (4.6, -54, 24, 43), (5, -69, 41, 43), (5.45, -65, 39, 41), (5.8, -79, -11, 32), (6.7, -81, -18, 32), (7.15, -7, 3, 44), (7.6, -37, -6, 32), (8.4, -40, -30, 34)],
        "RightForeArm": [(0, 0, 108, 0), (0.45, 0, 78, 6), (0.85, 0, 97, 2), (1.05, 0, 0, -10), (1.9, 0, 33, -7), (2.5, 0, 47, -3), (2.9, 0, 46, 0), (3.5, 0, 82, 1), (4.6, 0, 82, 0), (5, 0, 56, -1), (5.45, 0, 61, 1), (5.8, 0, 60, -6), (6.7, 0, 63, -2), (7.15, 0, 83, 9), (7.6, 0, 97, -3), (8.4, 0, 108, 0)],
        "LeftArm": [(0, -78, -28, -80), (0.45, -40, -30, -68), (0.85, -24, -26, -68), (1.05, -86, -87, -40), (1.9, -71, -44, -49), (2.5, -88, -59, -57), (2.9, -81, -46, -50), (3.5, -55, -23, -44), (4.6, -54, -24, -43), (5, -69, -41, -43), (5.45, -65, -39, -41), (5.8, -79, 11, -32), (6.7, -81, 18, -32), (7.15, -11, 8, -39), (7.6, -14, -1, -37), (8.4, -78, -28, -80)],
        "LeftForeArm": [(0, 0, -107, 0), (0.45, 0, -78, -3), (0.85, 0, -97, -1), (1.05, 0, 0, 10), (1.9, 0, -47, 5), (2.5, 0, -33, 3), (2.9, 0, -46, 0), (3.5, 0, -82, -1), (4.6, 0, -82, 0), (5, 0, -56, 1), (5.45, 0, -61, -1), (5.8, 0, -60, 6), (6.7, 0, -63, 1), (7.15, 0, -112, -9), (7.6, 0, -105, -2), (8.4, 0, -107, 0)],
    }),
    "stealSlice": (10.8, {
        # One slice into the box, with a nod. The next one stops half way: a look to
        # the left, a look to the right, and it's in his mouth. He chews, looking
        # away, sees us, and stops dead. Then one very slow chew, and he swallows.
        "Spine": [(0, 20, 0, -7), (0.5, 24, 0, 0), (1, 10, 0, 0), (1.4, 16, -8, 0), (2.1, 14, 12, 0), (2.6, 14, 12, 0), (3.1, 16, -8, 0), (3.6, 6, 0, 0), (5.3, 6, 0, 0), (5.55, -2, 0, 0), (6, 4, 0, 0), (8.8, 4, 0, 0), (9.4, 2, 0, 0), (10, 24, 0, 0), (10.8, 20, 0, -7)],
        "Spine2": [(0, 5, 0, -3), (0.5, 0, 0, 0), (10, 0, 0, 0), (10.8, 5, 0, -3)],
        "Head": [(0, -14, 6, -15), (0.5, -4, 0, 0), (1, -2, 0, 0), (1.4, 4, -14, 0), (2.1, 4, 18, 0), (2.35, 12, 18, 0), (2.6, 2, 18, 0), (3.1, 4, -14, 0), (3.6, 2, 2, 0), (3.95, 0, 2, 0), (4.15, 0, 46, 0), (4.6, 0, 46, 0), (4.85, 0, -46, 0), (5.25, 0, -46, 0), (5.5, -14, 0, 0), (5.8, 4, -22, 6), (6.1, -4, -22, -4), (6.45, 5, -22, 6), (6.8, -4, -22, -4), (7.2, 0, -22, 2), (7.6, 0, 4, 0), (8.6, 0, 4, 0), (8.9, 8, 4, 0), (9.2, -4, 4, 0), (9.45, 6, 4, 0), (10, 0, 4, 0), (10.8, -14, 6, -15)],
        "RightArm": [(0, -40, -30, 34), (0.5, -11, 8, 48), (1, -19, 13, 39), (1.4, -33, 29, 42), (1.65, -46, 20, 26), (2.1, -32, 128, 9), (2.35, -9, 129, 5), (2.6, -5, 118, -9), (3.1, -17, 40, 32), (3.35, -41, 31, 30), (3.75, -18, 108, 16), (5.25, -8, 108, 7), (5.5, -13, 100, -6), (5.65, -9, 100, -10), (6, 3, 25, 34), (9.4, -4, 23, 38), (10, -5, 14, 46), (10.8, -40, -30, 34)],
        "RightForeArm": [(0, 0, 108, 0), (0.5, 0, 73, 6), (1, 0, 80, 1), (1.4, 0, 67, 0), (1.65, 0, 87, -2), (2.1, 0, 0, -11), (2.35, 0, 0, -10), (2.6, 0, 12, -17), (3.1, 0, 67, -15), (3.35, 0, 78, -6), (3.75, 0, 19, -24), (5.25, 0, 19, -23), (5.5, 0, 23, -16), (5.65, 0, 23, -15), (6, 0, 77, -9), (9.4, 0, 74, -2), (10, 0, 74, -2), (10.8, 0, 108, 0)],
        "LeftArm": [(0, -78, -28, -80), (0.5, -10, -7, -47), (1, -18, -4, -37), (1.5, -7, 22, -26), (5.4, -9, -6, -31), (6, -7, -18, -39), (9.4, -6, -21, -39), (10, -7, -10, -45), (10.8, -78, -28, -80)],
        "LeftForeArm": [(0, 0, -107, 0), (0.5, 0, -72, -5), (1, 0, -79, 0), (1.5, 0, -97, 1), (5.4, 0, -70, -1), (6, 0, -77, -1), (9.4, 0, -73, 0), (10, 0, -70, 1), (10.8, 0, -107, 0)],
    }),
}

# His gags at home: a file for each part of it. They get this file's clips and
# helpers, to start from the pose of the action each is a moment of.
for gags in GAG_FILES:
    CLIPS.update(gags.gag_clips(sys.modules[__name__]))
# And what he does in the cloud while he's out shopping.
CLIPS.update(gag_clips_shopping.gag_clips(sys.modules[__name__]))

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
# Each is one place for the whole clip, or a list of (seconds, x, y, z).
HIPS_MOVES = {
    **{name: hips for name, (clip, hips) in STEPPING.items()},
    "lieDown": (0, -HIP_Y, -HIP_Y),
    # From side to side, his legs tilting to keep his feet where they are.
    "idle": [(0, 0, 0, 0), (1.6, 0.04, 0, 0), (4.6, 0.04, 0, 0), (6.2, -0.04, 0, 0), (7.4, -0.04, 0, 0), (8.4, 0, 0, 0)],
    "sit": (0, SIT_RAISE, 0),
    "sitPhone": (0, SIT_RAISE, 0),
    "sitGaming": (0, SIT_RAISE, 0),
    "eat": (0, SIT_RAISE, 0),
    "sitTalk": (0, SIT_RAISE, 0),
    "type": (0, SIT_RAISE, 0),
    "phoneUp": (0, SIT_RAISE, 0),
    "phoneClose": (0, SIT_RAISE, 0),
    "phoneCall": (0, SIT_RAISE, 0),
    # Up off his seat a little with each punch.
    "cheer": [(0, 0, SIT_RAISE, 0), (0.2, 0, SIT_RAISE, 0), (0.42, 0, SIT_RAISE + 0.05, 0), (0.68, 0, SIT_RAISE, 0), (0.9, 0, SIT_RAISE + 0.05, 0), (1.14, 0, SIT_RAISE, 0), (1.34, 0, SIT_RAISE + 0.05, 0), (1.6, 0, SIT_RAISE, 0)],
    "slump": (0, SIT_RAISE, 0),
    "watch": (0, SIT_RAISE, 0),
    # Down as his knees bend, so his feet stay on the floor.
    "carry": [(0, 0, 0, 0), (1, 0, 0, 0), (1.3, 0, -0.04, 0), (1.6, 0, 0, 0), (3, 0, 0, 0)],
    **gag_clips_shopping.hips_moves(sys.modules[__name__]),
}

# Breathing: how much his belly swells with a full breath (sideways, along his
# body, forwards), as a share of its size. Far more than life: he's small on the
# screen, and this is 7 cm. (The viewer lifts his blanket in step: `breath` in
# visuals.ts.)
FULL_BREATH = (0.1, 0, 0.32)
# How full of air he is, as (seconds, share of a full breath). Other clips leave his chest alone.
BREATH = {"lieDown": [(0, 0), (2.5, 1), (5, 0)]}

# Where his hips go and how he breathes in his gags at home: a file that needs
# it has a `hips_moves(base)` or a `breaths(base)`, written as the two above
# are. Every clip he sits in needs its hips at (0, base.SIT_RAISE, 0).
for gags in GAG_FILES:
    for table, name in ((HIPS_MOVES, "hips_moves"), (BREATH, "breaths")):
        if hasattr(gags, name):
            table.update(getattr(gags, name)(sys.modules[__name__]))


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
            pb.scale = (1, 1, 1)
        for bone_name, frames in keys.items():
            pb = bones[PREFIX + bone_name]
            rest = pb.bone.matrix_local.to_3x3().normalized()
            before = None
            for t, x, y, z in frames:
                # Turned about z first, then y, then x: so an arm first hangs
                # down from the T-pose (z), then swings forward or back (x).
                turn = Euler((math.radians(x), math.radians(y), math.radians(z)), "ZYX").to_matrix()
                in_blender = C @ turn @ C.transposed()
                local = rest.inverted() @ in_blender @ rest
                turned = local.to_quaternion()
                # A turn can be written two ways (as itself or with every sign
                # flipped). Keep to the one nearest the key before, or the bone
                # whips round the long way between them.
                if before:
                    turned.make_compatible(before)
                before = turned
                pb.rotation_quaternion = turned
                pb.keyframe_insert("rotation_quaternion", frame=t * FPS)
        if clip in HIPS_MOVES:
            # A bone's location is in its own rest frame.
            hips = bones[PREFIX + "Hips"]
            to_hips = hips.bone.matrix_local.to_3x3().normalized().inverted()
            moves = HIPS_MOVES[clip]
            for t, *to in moves if isinstance(moves, list) else hold(seconds, *moves):
                hips.location = to_hips @ B(*to)
                hips.keyframe_insert("location", frame=t * FPS)
        if clip in BREATH:
            # Spine2, which his head and arms hang from, shrinks by as much as
            # the belly below it swells, so they stay the size they are. (At
            # rest both bones' sides are his: sideways, along, forwards.)
            for t, air in BREATH[clip]:
                swollen = [1 + share * air for share in FULL_BREATH]
                for bone_name, size in (("Spine1", swollen), ("Spine2", [1 / each for each in swollen])):
                    bones[PREFIX + bone_name].scale = size
                    bones[PREFIX + bone_name].keyframe_insert("scale", frame=t * FPS)
        # Smooth in and out of each key; but straight from one to the next in
        # the worked-out clips, or his feet would stop and start at each.
        for curve in action_curves(action):
            for point in curve.keyframe_points:
                point.interpolation = "LINEAR" if clip in STEPPING else "BEZIER"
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
    use_palette(COLORS)
    arm = build_skeleton()
    build_body(arm)
    faces = [face_decal(face, arm) for face in FACES]
    drop = sweat_drop()
    # The sweat drop belongs to the guilty face: it shows and hides with it.
    drop.parent = None
    world = drop.matrix_world.copy()
    drop.parent = faces[FACES.index("guilty")]
    bpy.context.view_layer.update()
    drop.matrix_world = world
    build_clips(arm)
    export_glb(OUT, animations=True)


main()
