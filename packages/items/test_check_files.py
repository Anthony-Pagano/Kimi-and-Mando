# Tests for the check on what came out of Blender. The files here are made by
# hand, so no Blender is needed.

import json
import struct
import unittest

from check_files import check_glb, check_picture
from limits import LIMITS


def make_glb(**changes) -> bytes:
    """A model with one part of 2 triangles under a root called Item. `changes` replace pieces of it."""
    model = {
        "asset": {"version": "2.0"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": "Item", "children": [1]}, {"name": "Board", "mesh": 0}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0}, "indices": 1}]}],
        "accessors": [{"count": 4}, {"count": 6}],
        "buffers": [{"byteLength": 4}],
        **changes,
    }
    text = json.dumps(model).encode()
    text += b" " * (-len(text) % 4)
    chunks = struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", 4, b"BIN\0") + b"\0" * 4
    return struct.pack("<4sII", b"glTF", 2, 12 + len(chunks)) + chunks


def make_picture(side: int) -> bytes:
    return b"\x89PNG\r\n\x1a\n" + struct.pack(">I4sII", 13, b"IHDR", side, side) + b"\0" * 20


class CheckGlb(unittest.TestCase):
    def test_a_good_one(self):
        self.assertEqual(check_glb(make_glb()), 2)

    def test_a_part_without_a_list_of_corners_counts_its_points(self):
        self.assertEqual(check_glb(make_glb(meshes=[{"primitives": [{"attributes": {"POSITION": 1}}]}])), 2)

    def test_a_shape_used_twice_counts_twice(self):
        nodes = [{"name": "Item", "children": [1, 2]}, {"mesh": 0}, {"mesh": 0}]
        self.assertEqual(check_glb(make_glb(nodes=nodes)), 4)

    def test_what_is_refused(self):
        bad = {
            "nothing": b"",
            "some other file": b"#!/bin/sh\nrm -rf /" + b" " * 50,
            "cut off": make_glb()[:-4],
            "with something stuck on the end": make_glb() + b"more",
            "too big": make_glb() + b"\0" * LIMITS["glb_bytes"],
            "no parts": make_glb(nodes=[{"name": "Item"}]),
            "another root": make_glb(nodes=[{"name": "Board", "children": [1]}, {"mesh": 0}]),
            "two roots": make_glb(scenes=[{"nodes": [0, 1]}]),
            "too many triangles": make_glb(accessors=[{"count": 4}, {"count": 3 * LIMITS["triangles"] + 3}]),
            "a count that isn't one": make_glb(accessors=[{"count": 4}, {"count": -6}]),
            "a file from somewhere else": make_glb(buffers=[{"uri": "https://example.com/a.bin"}]),
            "a picture": make_glb(images=[{"uri": "https://example.com/a.png"}]),
            "an extra the viewer has to have": make_glb(extensionsRequired=["KHR_draco_mesh_compression"]),
            "nonsense in the right places": make_glb(nodes=5),
        }
        for name, glb in bad.items():
            with self.subTest(name), self.assertRaises(ValueError):
                check_glb(glb)


class CheckPicture(unittest.TestCase):
    def test_a_good_one(self):
        check_picture(make_picture(LIMITS["picture_pixels"]))

    def test_what_is_refused(self):
        for name, picture in {
            "nothing": b"",
            "a web page": b"<script>alert(1)</script>" * 5,
            "the wrong size": make_picture(60_000),
            "too big": make_picture(LIMITS["picture_pixels"]) + b"\0" * LIMITS["picture_bytes"],
        }.items():
            with self.subTest(name), self.assertRaises(ValueError):
                check_picture(picture)


if __name__ == "__main__":
    unittest.main()
