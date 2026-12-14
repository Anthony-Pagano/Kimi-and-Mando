# Starts Blender for one script and takes in what it made. This runs on Modal,
# in the box (modal_items.py), as a separate program from Blender. It trusts
# nothing that comes back: the script could have written it.

import json
import math
import os
import pathlib
import pwd
import resource
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import time

from check_files import check_glb, check_picture
from limits import LIMITS

# `-I`: Python ignores its environment and the folder it's started in.
BLENDER = [sys.executable, "-I", str(pathlib.Path(__file__).with_name("blender_runner.py"))]
# Blender runs as "nobody", Linux's user that owns nothing. So a script can't
# read this program's memory or environment, or change any of our code.
SPARE_USER = "nobody"

KINDS = ["script", "shape"]  # the mistakes blender_runner.py can report
BIGGEST_REPORT = 100_000  # bytes


def run_in_blender(script: str) -> dict:
    """The finished item, or why there isn't one:
    {"ok": True, "glb": bytes, "picture": bytes, "numbers": {...}} or {"ok": False, "kind": ..., "error": ...}"""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as ours:
        os.chmod(ours, 0o755)  # Blender has to pass through our folder to reach its own, the only one it may write in
        folder = pathlib.Path(ours) / "work"
        folder.mkdir()
        (folder / "script.py").write_bytes(script.encode("utf-8"))
        if SPARE_USER:
            shutil.chown(folder, user=SPARE_USER)

        stopped = start_blender(folder)
        if stopped == "time":
            return failed("time", f"it took longer than {LIMITS['blender_seconds']} seconds. Use fewer, simpler shapes, and check that every loop ends")
        if stopped == "memory":
            return failed("memory", "it used too much memory. Use fewer, simpler shapes, and check that every loop ends")
        try:
            report = json.loads(read_made(folder / "report.json", BIGGEST_REPORT))
        except FileNotFoundError:
            return failed("crash", "Blender crashed while running the script. Use simpler steps and fewer, simpler shapes")
        except (ValueError, OSError, RecursionError):
            return failed("result", "the report on the item is broken")
        return take_in(folder, report)


def start_blender(folder: pathlib.Path) -> str | None:
    """Runs Blender to its end. Returns None, or why it had to be stopped: "time" or "memory"."""
    with open(folder.parent / "blender.log", "w+b") as log:
        blender = subprocess.Popen(
            [*BLENDER, str(folder)],
            cwd=folder,
            # Only this: none of the settings or passes Modal gives this program.
            env={"PATH": "/usr/bin:/bin", "HOME": str(folder), "TMPDIR": str(folder), "LANG": "C.UTF-8"},
            user=SPARE_USER,
            group=SPARE_USER and "nogroup",
            extra_groups=[] if SPARE_USER else None,
            stdin=subprocess.DEVNULL,
            stdout=log,
            stderr=log,
            start_new_session=True,  # its own group, so that what it starts can be found and stopped with it
            preexec_fn=limit_files,
        )
        stopped, most = watch(blender)
        for program in programs_of(blender):  # Blender, if it had to be stopped, and anything it left running
            stop(program)
        blender.wait()
        log.seek(max(0, os.fstat(log.fileno()).st_size - 2000))
        # For the author: `modal app logs mando-items` shows it.
        print(f"Blender ended with {blender.returncode} and took {most} MB. Its last words:\n{log.read().decode(errors='replace')}")
    return stopped


def watch(blender: subprocess.Popen) -> tuple[str | None, int]:
    """Waits until Blender ends, or goes over a limit. Also says the most memory it took, in MB."""
    # If the box itself ran out of memory, Modal would stop it and start again, eight times over.
    end = time.monotonic() + LIMITS["blender_seconds"]
    most = 0
    while blender.poll() is None:
        most = max(most, sum(megabytes(program) for program in programs_of(blender)))
        if most > LIMITS["blender_megabytes"]:
            return "memory", most
        if time.monotonic() > end:
            return "time", most
        time.sleep(0.1)
    return None, most


def programs_of(blender: subprocess.Popen) -> list[int]:
    """The numbers of every running program that's Blender or was started by it."""
    spare = pwd.getpwnam(SPARE_USER).pw_uid if SPARE_USER else None
    found = []
    for name in os.listdir("/proc"):  # Linux shows every running program as a folder here, named by its number
        if not name.isdigit():
            continue
        try:
            # In the box, nothing else runs as the spare user, so a program can't hide by leaving the group.
            if os.stat(f"/proc/{name}").st_uid == spare or os.getpgid(int(name)) == blender.pid:
                found.append(int(name))
        except OSError:
            pass  # it ended just now
    return found


def megabytes(program: int) -> int:
    try:
        # The second number in this file is the memory it has in use, counted in pages.
        pages = int(pathlib.Path(f"/proc/{program}/statm").read_text().split()[1])
    except (OSError, IndexError):
        return 0  # it ended just now
    return pages * resource.getpagesize() // 1_000_000


def stop(program: int) -> None:
    try:
        os.kill(program, signal.SIGKILL)
    except ProcessLookupError:
        pass


def limit_files() -> None:
    """No file bigger than 20 MB, so a script can't fill the disk with one. Runs just before Blender starts."""
    resource.setrlimit(resource.RLIMIT_FSIZE, (20_000_000, 20_000_000))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))


def take_in(folder: pathlib.Path, report: object) -> dict:
    if not isinstance(report, dict):
        return failed("result", "the report on the item is broken")
    if report.get("ok") is not True:
        kind = report.get("kind")
        return failed(kind if kind in KINDS else "script", str(report.get("error")))
    try:
        glb = read_made(folder / "item.glb", LIMITS["glb_bytes"])
        picture = read_made(folder / "item.png", LIMITS["picture_bytes"])
        triangles = check_glb(glb)
        check_picture(picture)
        numbers = report["numbers"]
        numbers = {
            "triangles": triangles,
            "parts": whole(numbers["parts"]),
            "materials": whole(numbers["materials"]),
            "size": [length(side) for side in numbers["size"]],
        }
        if len(numbers["size"]) != 3:
            raise ValueError("the item's size is broken")
    except OSError:
        return failed("result", "the model or its picture is missing")
    except ValueError as problem:
        return failed("result", str(problem))
    except (KeyError, TypeError):
        return failed("result", "the report on the item is broken")
    return {"ok": True, "glb": glb, "picture": picture, "numbers": numbers}


def read_made(path: pathlib.Path, most: int) -> bytes:
    """Reads a file Blender made: only a real file, not a link to another one, and not more than `most` bytes."""
    handle = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with open(handle, "rb") as file:
        if not stat.S_ISREG(os.fstat(handle).st_mode):
            raise ValueError(f"{path.name} isn't a normal file")
        content = file.read(most + 1)
    if len(content) > most:
        raise ValueError(f"{path.name} is too big: at most {most} bytes are allowed")
    return content


def whole(value: object) -> int:
    if type(value) is not int or not 0 <= value <= 10_000:
        raise ValueError("the item's numbers are broken")
    return value


def length(value: object) -> float:
    if type(value) not in (int, float) or not math.isfinite(value) or not 0 <= value <= LIMITS["biggest"] + 0.01:
        raise ValueError("the item's size is broken")
    return float(value)


def failed(kind: str, error: str) -> dict:
    return {"ok": False, "kind": kind, "error": error[: LIMITS["error_characters"]]}
