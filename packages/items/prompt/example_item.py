# Example item: a cheap foam surfboard (surfing, level 2).
# House style: soft, chunky shapes, bevelled edges, flat matte pastel colours, no textures.
import bpy
import bmesh
import math


def material(name, rgb, rough=0.8):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = rough
    return mat


def soften(obj, width=0.01, segments=3):
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = width
    bev.segments = segments
    bev.limit_method = "ANGLE"
    obj.modifiers.new("Smooth", "WEIGHTED_NORMAL")


def board_outline(length, width, steps=20):
    # Points around a surfboard outline: round tail, pointed-ish nose.
    pts = []
    for i in range(steps + 1):
        t = i / steps
        y = -length / 2 + t * length
        w = width / 2 * math.sin(math.pi * (0.08 + 0.84 * t)) ** 0.6
        pts.append((w, y))
    return pts + [(-x, y) for x, y in reversed(pts)]


root = bpy.data.objects.new("Item", None)
bpy.context.scene.collection.objects.link(root)

foam = material("Foam", (0.47, 0.71, 0.86))
stripe_mat = material("Stripe", (0.97, 0.96, 0.92))
fin_mat = material("Fin", (0.95, 0.76, 0.31))

# Board: an extruded outline lying flat, then bevelled so it looks soft.
length, width, thickness = 1.8, 0.55, 0.07
mesh = bpy.data.meshes.new("Board")
bm = bmesh.new()
verts = [bm.verts.new((x, y, 0)) for x, y in board_outline(length, width)]
face = bm.faces.new(verts)
ext = bmesh.ops.extrude_face_region(bm, geom=[face])
bmesh.ops.translate(bm, vec=(0, 0, thickness),
                    verts=[v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)])
bm.to_mesh(mesh)
bm.free()
board = bpy.data.objects.new("Board", mesh)
board.data.materials.append(foam)
bpy.context.scene.collection.objects.link(board)
board.parent = root
soften(board, width=0.02, segments=4)

# Stripe down the middle.
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, thickness + 0.002))
stripe = bpy.context.active_object
stripe.name = "Stripe"
stripe.scale = (0.05, length * 0.82, 0.004)
stripe.data.materials.append(stripe_mat)
stripe.parent = root

# Fin under the tail.
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -length * 0.4, -0.06))
fin = bpy.context.active_object
fin.name = "Fin"
fin.scale = (0.012, 0.12, 0.12)
fin.data.materials.append(fin_mat)
fin.parent = root
soften(fin, width=0.006)

# Stand it up against a wall: rotate the whole item and sit it on the floor.
root.rotation_euler = (math.radians(78), 0, 0)
root.location = (0, 0, length / 2 * math.sin(math.radians(78)) + 0.02)
