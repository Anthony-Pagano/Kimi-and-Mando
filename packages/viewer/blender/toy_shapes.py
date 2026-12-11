# The building blocks both characters are made from in Blender: soft
# rounded pieces in the palette's colours, painted face pictures on thin
# shells, and the GLB export. build_mando.py and build_kimi.py import this.
#
# Positions are written the viewer's way: x to the character's left, y up,
# z forward (they face +z), in metres. `B()` turns them into Blender's (z up,
# facing -y); the exporter turns them back.

import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

# How finely round pieces are made: segments around, and rings from pole to
# pole. Enough that, smooth-shaded, they read as soft vinyl.
SPHERE_SEGMENTS, SPHERE_RINGS = 32, 16
# Segments in a rounded box's bevelled edges.
BEVEL_SEGMENTS = 4
# Matte, like the viewer's materials: light spreads evenly, no shiny highlights.
ROUGHNESS = 0.85


def B(x, y, z):
    """A viewer position (x left, y up, z forward) as a Blender one (z up, facing -y)."""
    return Vector((x, -z, y))


# Turns the viewer's axes into Blender's, for rotations: R_blender = C R C^T.
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))


def srgb(hex_color):
    """A palette colour as red, green and blue from 0 to 1, as written (sRGB)."""
    h = hex_color.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255 for i in (0, 2, 4))


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hex_color, alpha=1.0):
    """A palette colour as Blender's material colours want it: linear light."""
    return tuple(srgb_to_linear(c) for c in srgb(hex_color)) + (alpha,)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# The character's colours by name: set once by the build script with use_palette().
_palette = {}
_materials = {}


def use_palette(colors):
    """Sets the colours (name to hex) that pieces and pictures are painted in."""
    _palette.clear()
    _palette.update(colors)


def material(name):
    """A matte, soft-vinyl material in one of the palette's colours (made once)."""
    if name in _materials:
        return _materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = rgba(_palette[name])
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


# --- Painted faces ------------------------------------------------------------


class FacePicture:
    """A square picture painted in the character's front view: shapes are
    placed by the viewer's x (across) and y (up), in metres, over a square
    `span` wide centred on `centre`. Colours are sRGB (the palette's hex
    values as they are, which is how a PNG stores them) with straight alpha:
    a colour isn't darkened by its own transparency."""

    def __init__(self, centre, span, pixels):
        self.centre, self.span, self.pixels = centre, span, pixels
        step = span / pixels
        xs = centre[0] - span / 2 + (np.arange(pixels) + 0.5) * step
        ys = centre[1] - span / 2 + (np.arange(pixels) + 0.5) * step
        self.X, self.Y = np.meshgrid(xs, ys)
        # Rows bottom first, as Blender stores a picture.
        self.rgba = np.zeros((pixels, pixels, 4), dtype=np.float32)
        # Edges blur over a pixel and a half, so they're smooth.
        self.soft = 1.5 * step

    def put(self, coverage, color):
        """Paints `color` over what's there, `coverage` thick (1 inside a
        shape, fading to 0 across its soft edge): the usual "over" blend."""
        c = np.array(srgb(_palette[color]), dtype=np.float32)
        img = self.rgba
        a = np.clip(coverage, 0, 1)[..., None]
        below = img[..., 3:]
        out = a + below * (1 - a)
        mixed = c * a + img[..., :3] * below * (1 - a)
        img[..., :3] = np.divide(mixed, out, out=np.zeros_like(mixed), where=out > 0)
        img[..., 3:] = out

    def ellipse(self, cx, cy, rx, ry, color, angle=0.0, below=None):
        """A filled ellipse; with `below`, only the part under that height (a D shape)."""
        ca, sa = math.cos(angle), math.sin(angle)
        dx, dy = self.X - cx, self.Y - cy
        u, v = (dx * ca + dy * sa) / rx, (-dx * sa + dy * ca) / ry
        d = (np.sqrt(u * u + v * v) - 1) * min(rx, ry)
        if below is not None:
            d = np.maximum(d, self.Y - below)
        self.put(0.5 - d / self.soft, color)

    def stroke(self, x0, y0, x1, y1, r, color):
        """A rounded line from (x0, y0) to (x1, y1), `r` thick each side."""
        px, py = self.X - x0, self.Y - y0
        vx, vy = x1 - x0, y1 - y0
        t = np.clip((px * vx + py * vy) / (vx * vx + vy * vy), 0, 1)
        d = np.sqrt((px - t * vx) ** 2 + (py - t * vy) ** 2) - r
        self.put(0.5 - d / self.soft, color)

    def image(self, name):
        """The picture as a Blender image, packed so it goes inside the GLB."""
        image = bpy.data.images.new(name, self.pixels, self.pixels, alpha=True)
        image.pixels.foreach_set(self.rgba.ravel())
        image.file_format = "PNG"
        image.pack()
        return image


# How far a face shell floats over the head, so it never flickers into it.
SHELL_GAP = 0.003
# Squares across a face shell: enough to follow a round head smoothly.
SHELL_GRID = 64


def face_shell(name, picture, front_of, front_only):
    """A thin shell just over the front of a head, wearing `picture`,
    projected straight on from the front (so the picture's x, y are the
    character's). `front_of(x, y)` says how far forward the head reaches
    there (None off it); the shell covers only where that's beyond
    `front_only`, the part facing the viewer."""
    span, (cx, cy) = picture.span, picture.centre
    left, bottom = cx - span / 2, cy - span / 2
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    grid = {}
    for i in range(SHELL_GRID + 1):
        for j in range(SHELL_GRID + 1):
            x, y = left + span * i / SHELL_GRID, bottom + span * j / SHELL_GRID
            z = front_of(x, y)
            if z is not None and z > front_only:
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
    obj.name = name

    # See-through where nothing is painted, so only the face shows.
    mat = bpy.data.materials.new(picture_name(name))
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = ROUGHNESS
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = picture.image(picture_name(name))
    mat.node_tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    mat.node_tree.links.new(tex.outputs["Alpha"], shader.inputs["Alpha"])
    try:
        mat.surface_render_method = "BLENDED"
    except (AttributeError, TypeError):
        pass
    obj.data.materials.append(mat)
    return obj


def picture_name(shell_name):
    """The picture's (and its material's) name: "faceBored" → "face_bored"."""
    return "face_" + shell_name[len("face") :].lower() if shell_name != "face" else "face"


def front_of_ball(centre, radius):
    """`front_of` for a ball-shaped head: how far forward it reaches at (x, y)."""

    def front(x, y):
        inside = radius**2 - (x - centre[0]) ** 2 - (y - centre[1]) ** 2
        return centre[2] + math.sqrt(inside) if inside > 0 else None

    return front


def export_glb(path, animations):
    """Writes everything in the scene to a GLB file, y up as the viewer wants."""
    options = dict(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_image_format="AUTO",
        export_animations=animations,
    )
    if animations:
        options.update(
            export_animation_mode="ACTIONS",
            export_force_sampling=True,
            export_frame_range=False,
            export_def_bones=False,
        )
    bpy.ops.export_scene.gltf(**options)
    print("EXPORTED", path)
