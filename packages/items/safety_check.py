# Reads an item's script before it's run, and says what isn't allowed in it.
#
# The script is written by an AI, so it could contain anything. Searching its
# text for bad words can be tricked: "ev" + "al", or odd letters that Python
# reads as normal ones. So this takes the script apart the way Python does (the
# `ast` module gives its structure as a tree) and looks at every piece. Only
# what's listed is let through. Nothing is run here.
#
# It's the first of two walls. The second is the box it runs in (modal_items.py),
# which has to hold even if something gets past this one.

import ast
import builtins

from allowed_names import ATTRIBUTES, BUILTINS, MODULES
from limits import LIMITS

# The kinds of pieces a simple script is made of. Left out on purpose: classes,
# `with`, `async`, and `match`, which can read attributes without a dot.
ALLOWED_PIECES = (
    ast.Module, ast.Expr, ast.Constant, ast.Name, ast.Attribute, ast.Subscript, ast.Slice, ast.Starred,
    ast.Import, ast.ImportFrom, ast.alias,
    ast.Assign, ast.AugAssign, ast.AnnAssign, ast.NamedExpr, ast.Delete, ast.Global, ast.Nonlocal,
    ast.FunctionDef, ast.Lambda, ast.arguments, ast.arg, ast.Return, ast.Call, ast.keyword,
    ast.If, ast.IfExp, ast.For, ast.While, ast.Break, ast.Continue, ast.Pass,
    ast.Try, ast.ExceptHandler, ast.Raise, ast.Assert,
    ast.List, ast.Tuple, ast.Dict, ast.Set, ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp, ast.comprehension,
    ast.BinOp, ast.UnaryOp, ast.BoolOp, ast.Compare, ast.JoinedStr, ast.FormattedValue,
    # + - * /, not, and, <, and whether a name is read or set
    ast.operator, ast.unaryop, ast.boolop, ast.cmpop, ast.expr_context,
)

# The names Python has built in. `help` and its kind are only added when Python
# starts normally, so they're written out.
ALL_BUILTINS = frozenset(dir(builtins)) | {"help", "exit", "quit", "copyright", "credits", "license"}

# Pieces inside pieces inside pieces. The example goes about 15 deep; thousands can crash Python itself.
DEEPEST = 60


def find_problems(script: object) -> list[str]:
    """What's wrong with the script, with line numbers. An empty list means it may run."""
    if not isinstance(script, str):
        return ["the script has to be text"]
    if len(script) > LIMITS["script_characters"]:
        return [f"the script is too long: {len(script)} characters, and at most {LIMITS['script_characters']} are allowed"]
    try:
        tree = ast.parse(script)
    except SyntaxError as error:
        where = f"line {error.lineno}: " if error.lineno else ""
        return [f"{where}this isn't valid Python: {error.msg}"]
    except (ValueError, RecursionError, MemoryError):
        return ["this isn't valid Python: it has characters Python can't read, or too many brackets"]
    if not tree.body:
        return ["the script is empty"]

    parents = find_parents(tree)
    if parents is None:
        return ["the script has too many things inside each other"]

    # Found in the order Python keeps them; sorted by line, for whoever has to mend them.
    found = {(getattr(piece, "lineno", 0), problem) for piece in ast.walk(tree) for problem in problems_with(piece, parents)}
    return [f"line {line}: {problem}" if line else problem for line, problem in sorted(found)][: LIMITS["problems_listed"]]


def find_parents(tree: ast.Module) -> dict[ast.AST, ast.AST] | None:
    """What each piece is part of. None if the script goes too deep."""
    parents: dict[ast.AST, ast.AST] = {}
    level: list[ast.AST] = [tree]
    for _ in range(DEEPEST):
        below = []
        for parent in level:
            for child in ast.iter_child_nodes(parent):
                parents[child] = parent
                below.append(child)
        if not below:
            return parents
        level = below
    return None


def problems_with(piece: ast.AST, parents: dict[ast.AST, ast.AST]) -> list[str]:
    if not isinstance(piece, ALLOWED_PIECES):
        return [f"`{type(piece).__name__}` isn't allowed: use only simple Python"]
    if isinstance(piece, ast.Import):
        return [problem for one in piece.names for problem in import_problems(one)]
    if isinstance(piece, ast.ImportFrom):
        return import_from_problems(piece)
    if isinstance(piece, ast.alias):
        return []  # looked at as part of its import, just above
    if isinstance(piece, ast.Attribute):
        return attribute_problems(piece, parents)
    if isinstance(piece, ast.Name) and piece.id in MODULES:
        return module_problems(piece, parents)
    if isinstance(piece, ast.FunctionDef) and piece.decorator_list:
        return ["decorators (the lines with @) aren't allowed"]
    return [problem for name in names_in(piece) for problem in name_problems(name, is_label=isinstance(piece, ast.keyword))]


def import_problems(one: ast.alias) -> list[str]:
    if one.name not in MODULES:
        return [f"importing `{one.name}` isn't allowed, only {', '.join(MODULES)}"]
    return [f"import `{one.name}` under its own name, without `as`"] if one.asname else []


def import_from_problems(piece: ast.ImportFrom) -> list[str]:
    names = MODULES.get(piece.module or "")
    # Only modules that are one flat list: `from bpy import ops` would hide where `ops` came from.
    if piece.level or not isinstance(names, frozenset):
        return [f"`from {piece.module or '.'} import ...` isn't allowed, only from math, mathutils and random"]
    return [
        f"`from {piece.module} import {one.name}` isn't allowed"
        for one in piece.names
        if one.name not in names or one.asname
    ]


def names_in(piece: ast.AST) -> list[str]:
    """Every name this piece holds: a variable, a function's name, an argument... Text in quotes isn't a name."""
    if isinstance(piece, ast.Constant):
        return []
    names: list[str] = []
    for _, value in ast.iter_fields(piece):
        names += [one for one in (value if isinstance(value, list) else [value]) if isinstance(one, str)]
    return names


def name_problems(name: str, is_label: bool) -> list[str]:
    if name.startswith("_") and name != "_":
        return [f"`{name}` isn't allowed: no names that start with an underscore"]
    if is_label:
        return []  # the `size` in `f(size=1)` only says which argument is meant
    if name in MODULES:
        return [f"`{name}` is a module's name, so nothing else can be called that"]
    if name in ALL_BUILTINS and name not in BUILTINS:
        return [f"`{name}` isn't allowed, not even as a name of your own"]
    return []


def module_problems(name: ast.Name, parents: dict[ast.AST, ast.AST]) -> list[str]:
    """Follows a module's name along its dots (bpy -> ops -> mesh -> bevel) until it reaches a name on the list."""
    allowed = MODULES[name.id]
    path, piece = name.id, name
    while allowed is not None:
        parent = parents[piece]
        if not isinstance(parent, ast.Attribute):
            return [f"`{path}` can't be used by itself: write the whole path each time, like `bpy.data.objects`"]
        path, piece = f"{path}.{parent.attr}", parent
        if parent.attr not in allowed:
            return [f"`{full_path(parent, parents)}` isn't allowed"]
        # A dict goes on to the next dot; a flat list ends here.
        allowed = allowed[parent.attr] if isinstance(allowed, dict) else None
    if not isinstance(piece.ctx, ast.Load):
        return [f"`{path}` can't be changed"]
    return []


def full_path(piece: ast.Attribute, parents: dict[ast.AST, ast.AST]) -> str:
    """The path as it's written in the script, to its last dot."""
    while isinstance(parents[piece], ast.Attribute):
        piece = parents[piece]
    return ast.unparse(piece)


def attribute_problems(piece: ast.Attribute, parents: dict[ast.AST, ast.AST]) -> list[str]:
    if is_module_path(piece):
        return []  # module_problems looks at these, starting from the module's name
    if piece.attr in ATTRIBUTES:
        return []
    return [f"`.{piece.attr}` isn't allowed"]


def is_module_path(piece: ast.Attribute) -> bool:
    """Whether this dot is still part of a module's path: the `.data` in `bpy.data.objects`, but not the `.new` after it."""
    dots = []
    inside: ast.AST = piece
    while isinstance(inside, ast.Attribute):
        dots.append(inside.attr)
        inside = inside.value
    if not isinstance(inside, ast.Name) or inside.id not in MODULES:
        return False
    allowed = MODULES[inside.id]
    for dot in reversed(dots[1:]):  # every dot before this one
        if not isinstance(allowed, dict):
            return False
        if dot not in allowed:
            return True  # already wrong further up, and said so there
        allowed = allowed[dot]
    return allowed is not None
