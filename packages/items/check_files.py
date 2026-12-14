# Looks at the model and the picture that came out of Blender, without Blender.
#
# The item's script runs inside Blender, next to the code that measures it. So a
# script that got past the safety check could lie about its own size, or leave
# something else in place of the model. This reads the files themselves. The
# site shows them to everyone who watches, so it has to be sure what they are.

import json
import struct

from limits import LIMITS

TRIANGLES = 4  # how a GLB says "this is a list of triangles"


def check_glb(glb: bytes) -> int:
    """How many triangles the model has. Throws a ValueError if it isn't a plain, small model with one root called Item."""
    if len(glb) > LIMITS["glb_bytes"]:
        raise ValueError(f"the model is too big: {len(glb)} bytes, and at most {LIMITS['glb_bytes']} are allowed")
    # A GLB starts with its name, its version and its length; then comes a description in JSON, then the numbers.
    if len(glb) < 20:
        raise ValueError("the model isn't a GLB file")
    name, version, length, described, kind = struct.unpack("<4sIII4s", glb[:20])
    if name != b"glTF" or version != 2 or length != len(glb) or kind != b"JSON" or 20 + described > length:
        raise ValueError("the model isn't a GLB file")
    try:
        return check_description(json.loads(glb[20 : 20 + described]))
    except (KeyError, IndexError, TypeError, AttributeError, RecursionError, UnicodeDecodeError, json.JSONDecodeError):
        raise ValueError("the model's description is broken") from None


def check_description(model: dict) -> int:
    if model.get("images") or model.get("textures"):
        raise ValueError("the model has pictures in it, and only plain colours are allowed")
    if any("uri" in buffer for buffer in model["buffers"]):
        raise ValueError("the model asks for another file")
    if model.get("extensionsRequired"):
        raise ValueError("the model needs something the site's viewer may not have")

    nodes = model["nodes"]
    roots = [nodes[index].get("name") for index in model["scenes"][model.get("scene", 0)]["nodes"]]
    if roots != ["Item"]:
        raise ValueError("the model needs one root, called Item")

    triangles = sum(count_triangles(model, part) for node in nodes if "mesh" in node for part in model["meshes"][node["mesh"]]["primitives"])
    if not 0 < triangles <= LIMITS["triangles"]:
        raise ValueError(f"the model has {triangles} triangles, and it has to be 1 to {LIMITS['triangles']}")
    return triangles


def count_triangles(model: dict, part: dict) -> int:
    if part.get("mode", TRIANGLES) != TRIANGLES:
        raise ValueError("the model has lines or loose points in it, and only surfaces are allowed")
    # Three corners make a triangle. Without a list of corners, the points themselves are the corners.
    corners = model["accessors"][part["indices"] if "indices" in part else part["attributes"]["POSITION"]]["count"]
    if type(corners) is not int or corners < 0:
        raise ValueError("the model's description is broken")
    return corners // 3


def check_picture(picture: bytes) -> None:
    """Throws a ValueError if this isn't a PNG of the size we asked for."""
    if len(picture) > LIMITS["picture_bytes"]:
        raise ValueError("the picture is too big")
    side = LIMITS["picture_pixels"]
    # A PNG starts with these 8 bytes, then says how big it is.
    if picture[:8] != b"\x89PNG\r\n\x1a\n" or picture[12:24] != struct.pack(">4sII", b"IHDR", side, side):
        raise ValueError("the picture isn't a PNG of the right size")
