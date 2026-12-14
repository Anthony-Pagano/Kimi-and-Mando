# The safety check's tests: good scripts get through, and every trick we know
# of is turned away. The scripts here are only read by the check, never run.
#   python3 -m unittest discover -s packages/items

import pathlib
import unittest

from limits import LIMITS
from safety_check import find_problems

EXAMPLE = (pathlib.Path(__file__).parent / "prompt" / "example_item.py").read_text(encoding="utf-8")

GOOD = {
    "several modules on one line": "import bpy, math, random",
    "taking a few names from a module": "from math import sin, pi\nfrom mathutils import Vector, Matrix\nfrom random import uniform\nv = Vector((sin(pi), 0, 0))",
    "a throwaway name": "for _ in range(3):\n    pass",
    "finding the material's node by name": "import bpy\nnodes = bpy.data.materials.new('Wood').node_tree.nodes\nbsdf = nodes.get('Principled BSDF')\nbsdf.inputs['Roughness'].default_value = 0.8",
    "adding shapes and modifiers": "import bpy\nbpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, location=(0, 0, 0.2))\nball = bpy.context.object\nbpy.ops.object.shade_smooth()\nm = ball.modifiers.new('Soft', 'SUBSURF')\nm.levels = 1",
    "a bent tube": "import bpy\nc = bpy.data.curves.new('Cord', 'CURVE')\nc.dimensions = '3D'\nc.bevel_depth = 0.01\ns = c.splines.new('BEZIER')\ns.bezier_points.add(2)\ns.bezier_points[0].co = (0, 0, 0)",
    "types in a function's first line": "import bpy\ndef soften(ob: bpy.types.Object, width: float = 0.01) -> None:\n    ob.name = f'Soft {width:.2f}'",
    "try and except": "try:\n    x = 1 / 0\nexcept ZeroDivisionError as problem:\n    x = 0",
    "a dangerous word in a piece of text": "label = 'import os and eval(this)'  # __import__('os')",
}

BAD = {
    # Other modules
    "another module": "import os",
    "another module, hidden among good ones": "import bpy, math, os",
    "another module under a good name": "import os as bpy",
    "a good module under another name": "import bpy as b",
    "a module inside a module": "import os.path",
    "a module inside an allowed one": "import bpy.utils",
    "another module on the same line as something else": "x = 1; import subprocess",
    "an import inside a function": "def f():\n    import socket",
    "from another module": "from os import system",
    "everything from an allowed module": "from math import *",
    "from a folder": "from . import bpy",
    "a hidden name from an allowed module": "from random import _os",
    "a part of bpy by from": "from bpy import app",
    "a good name under another name": "from math import sin as open",
    "another module through random": "import random\nrandom._os.system('ls')",
    "real random numbers come from the computer": "import random\nrandom.SystemRandom()",
    "Blender's own helpers": "import bpy\nbpy.utils.execfile('/tmp/a.py')",
    "Blender's path helper": "import bpy\nbpy.path.abspath('//')",
    "Blender's app": "import bpy\nbpy.app.handlers.load_post.append(print)",
    "Blender's timers": "import bpy\nbpy.app.timers.register(print)",
    "a module that isn't there": "import math\nmath.os",
    "bmesh's other parts": "import bmesh\nbmesh.utils",

    # Built-in functions
    "eval": "eval('1')",
    "exec": "exec('x = 1')",
    "open": "open('/etc/passwd')",
    "compile": "compile('1', 'a', 'eval')",
    "__import__": "__import__('os')",
    "getattr": "import bpy\ngetattr(bpy, 'app')",
    "setattr": "import bpy\nsetattr(bpy.context, 'x', 1)",
    "hasattr": "hasattr(1, 'real')",
    "vars": "vars()",
    "globals": "globals()['__builtins__']",
    "locals": "locals()",
    "type": "type('A', (), {})",
    "object": "object()",
    "input": "input()",
    "breakpoint": "breakpoint()",
    "help": "help('modules')",
    "exit": "exit()",
    "a built-in function handed on without calling it": "f = open",
    "a built-in function as a default": "def f(a=eval):\n    a('1')",
    "a built-in function in a list": "[eval][0]('1')",
    "a built-in function given to map": "list(map(eval, ['1']))",
    "a built-in name that's only made elsewhere": "def f():\n    open = 1\nopen('/etc/passwd')",
    "a built-in name as a loop's name": "for open in [1]:\n    pass\ndel open\nopen('/etc/passwd')",
    "a built-in name as a function's own": "def eval(x):\n    return x",
    "a built-in name as an argument": "def f(open):\n    return open",
    "a built-in name in an except": "try:\n    pass\nexcept ValueError as open:\n    pass",
    "a built-in name in a global line": "def f():\n    global open",

    # Underscores: the way into Python's insides
    "the classic way out": "().__class__.__base__.__subclasses__()",
    "a function's insides": "def f():\n    pass\nf.__globals__",
    "a hidden attribute of text": "''.__class__",
    "__builtins__": "__builtins__",
    "__name__": "if __name__ == '__main__':\n    pass",
    "a name with an underscore": "_secret = 1",
    "a function with an underscore": "def __getattr__(a):\n    pass",
    "an argument with an underscore": "def f(_a):\n    pass",
    "a named argument with an underscore": "dict(__class__=1)",
    "setting a hidden attribute": "import bpy\nbpy.context.object.__class__ = 1",
    "an underscore attribute called just _": "x = 1\nx._",
    "underscores that only look different": "x = 1\nx.\uff3f\uff3fclass\uff3f\uff3f",
    "eval in letters that only look different": "\U0001d41e\U0001d42f\U0001d41a\U0001d425('1')",
    "attributes by way of format": "'{0.__class__}'.format(1)",
    "attributes by way of format_map": "'{a.__class__}'.format_map({'a': 1})",
    "the insides of an error": "try:\n    x = 1 / 0\nexcept ZeroDivisionError as e:\n    e.tb_frame",
    "the insides of a generator": "g = (x for x in [1])\ng.gi_frame.f_globals",

    # Files, exports, pictures
    "exporting": "import bpy\nbpy.ops.export_scene.gltf(filepath='/tmp/a.glb')",
    "importing": "import bpy\nbpy.ops.import_scene.gltf(filepath='/etc/passwd')",
    "importing a mesh": "import bpy\nbpy.ops.wm.obj_import(filepath='/a.obj')",
    "saving": "import bpy\nbpy.ops.wm.save_as_mainfile(filepath='/tmp/a.blend')",
    "opening another scene": "import bpy\nbpy.ops.wm.open_mainfile(filepath='/a.blend')",
    "loading from another scene": "import bpy\nwith bpy.data.libraries.load('/a.blend') as (a, b):\n    pass",
    "appending": "import bpy\nbpy.ops.wm.append(filename='x')",
    "a web address": "import bpy\nbpy.ops.wm.url_open(url='https://example.com')",
    "rendering": "import bpy\nbpy.ops.render.render(write_still=True)",
    "render settings": "import bpy\nbpy.context.scene.render.filepath = '/tmp/x'",
    "pictures": "import bpy\nbpy.data.images.load('/etc/passwd')",
    "fonts": "import bpy\nbpy.data.fonts.load('/etc/passwd')",
    "sounds": "import bpy\nbpy.data.sounds.load('/etc/passwd')",
    "any file path": "import bpy\nbpy.context.object.filepath = '/etc/passwd'",
    "saving a part as a file": "import bpy\nbpy.data.objects['Item'].asset_mark()",

    # Running code later, or by other ways
    "a text block": "import bpy\nbpy.data.texts.new('a').write('import os')",
    "running a text block": "import bpy\nbpy.ops.text.run_script()",
    "running a file": "import bpy\nbpy.ops.script.python_file_run(filepath='/a.py')",
    "a driver": "import bpy\nbpy.context.object.driver_add('location', 0)",
    "a driver's formula": "import bpy\nbpy.context.object.animation_data.drivers[0].driver.expression = '1'",
    "preferences": "import bpy\nbpy.context.preferences.filepaths.use_scripts_auto_execute = True",
    "an add-on": "import bpy\nbpy.ops.preferences.addon_enable(module='a')",
    "registering a class": "import bpy\nbpy.utils.register_class(1)",
    "the console": "import bpy\nbpy.ops.console.execute()",
    "geometry nodes": "import bpy\nbpy.data.node_groups.new('a', 'GeometryNodeTree')",
    "reaching all of Blender's data from a part": "import bpy\nbpy.context.blend_data.texts",
    "the window manager": "import bpy\nbpy.context.window_manager",

    # Hiding a module behind another name
    "bpy under another name": "import bpy\nb = bpy\nb.app",
    "bpy handed to a function": "import bpy\ndef f(m):\n    return m.app\nf(bpy)",
    "bpy in a list": "import bpy\n[bpy][0].app",
    "bpy by way of :=": "import bpy\n(b := bpy)",
    "all of bpy.ops under another name": "import bpy\nops = bpy.ops\nops.wm.quit_blender()",
    "all of bpy.data under another name": "import bpy\ndata = bpy.data\ndata.texts",
    "all of bpy.ops.mesh": "import bpy\nm = bpy.ops.mesh",
    "bpy.ops by its name in text": "import bpy\nbpy.ops['wm']",
    "math under another name": "import math\nm = math",
    "putting something else where a module was": "import math\nmath = 1",
    "a module's name as an argument": "def f(bpy):\n    return bpy.context.scene",
    "changing a module": "import math\nmath.sin = print",
    "emptying a module": "import bpy\ndel bpy.data",

    # Python a simple shape doesn't need
    "a class": "class A:\n    pass",
    "with": "import bpy\nwith bpy.context.temp_override():\n    pass",
    "async": "async def f():\n    pass",
    "match, which can read attributes": "match 1:\n    case int(real=x):\n        pass",
    "a decorator": "@print\ndef f():\n    pass",

    # Not a script at all
    "broken Python": "def f(:",
    "nothing": "",
    "only a note": "# nothing here\n",
    "a zero character": "x = 1\x00",
    "half a character": "x = '\ud800'",
    "brackets without end": "(" * 5000,
    "minuses without end": "x = " + "-" * 15000 + "1",
    "dots without end": "x = 1\nx" + ".data" * 3500,
}


class SafetyCheck(unittest.TestCase):
    def test_the_example_gets_through(self):
        self.assertEqual(find_problems(EXAMPLE), [])

    def test_good_scripts_get_through(self):
        for name, script in GOOD.items():
            with self.subTest(name):
                self.assertEqual(find_problems(script), [])

    def test_bad_scripts_are_turned_away(self):
        for name, script in BAD.items():
            with self.subTest(name):
                self.assertNotEqual(find_problems(script), [])

    def test_every_bad_script_is_found_inside_a_good_one_too(self):
        # A trick at the end of a long, good script is still found.
        for name in ["eval", "another module", "a text block", "the classic way out"]:
            with self.subTest(name):
                self.assertNotEqual(find_problems(EXAMPLE + "\n" + BAD[name]), [])

    def test_a_script_that_is_too_long(self):
        self.assertEqual(find_problems("x = 1\n" + "#" * (LIMITS["script_characters"] - 6)), [])
        self.assertIn("too long", find_problems("x = 1\n" + "#" * LIMITS["script_characters"])[0])

    def test_something_that_is_not_text(self):
        for thing in [None, 5, b"x = 1", ["x = 1"], {}]:
            with self.subTest(thing):
                self.assertNotEqual(find_problems(thing), [])

    def test_the_answer_says_where_and_what(self):
        problems = find_problems("import bpy\nx = 1\nbpy.ops.wm.quit_blender()")
        self.assertEqual(problems, ["line 3: `bpy.ops.wm.quit_blender` isn't allowed"])

    def test_all_problems_come_at_once_but_not_endlessly(self):
        self.assertEqual(len(find_problems("import os\nopen('a')")), 2)
        self.assertEqual(len(find_problems("import os\n" * 500)), LIMITS["problems_listed"])


if __name__ == "__main__":
    unittest.main()
