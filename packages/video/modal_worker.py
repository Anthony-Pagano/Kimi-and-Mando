# Mando's video worker on Modal (docs/hosting.md, "The video worker"). Modal
# rents out a big computer for only as long as a video takes to make.
#
# The site asks for start() when there's a video. That starts make_video() on a
# big computer, which fetches the video from the site, makes it, brings it
# back, and ends.
#
# It's Python because that's what Modal takes; everything it runs is the same
# Node.js program as on any other computer. From the repo's folder:
#   modal deploy packages/video/modal_worker.py    puts it on Modal
#   modal run packages/video/modal_worker.py       makes one example video there, and saves it here

import pathlib
import subprocess

import modal

SITE = "https://kimi-and-mando.fly.dev"
FOLDER = "/app"

# What's on the big computer: Node.js, the code, the browser that draws with
# what it needs (fonts too), and the voice. All fetched once, when this is put
# on Modal, so no video has to wait for it. Only what's listed here goes to
# Modal, so a key or a saved game can't slip in.
image = modal.Image.from_registry("node:22-slim", add_python="3.12").workdir(FOLDER)
for name in ["package.json", "package-lock.json", "tsconfig.json", "tsconfig.base.json"]:
    image = image.add_local_file(name, f"{FOLDER}/{name}", copy=True)
# The sample day: the film page is built with it.
SAMPLES = "docs/design/protocol-samples"
image = image.add_local_dir(SAMPLES, f"{FOLDER}/{SAMPLES}", copy=True)
image = image.add_local_dir("packages", f"{FOLDER}/packages", copy=True, ignore=["**/node_modules", "**/dist", "**/__pycache__", "**/.env", "**/.env.*"]).run_commands(
    "npm ci --include-workspace-root -w @kimi-mando/video -w @kimi-mando/viewer",
    "npx playwright-core install --with-deps chromium-headless-shell",
    """npx tsx -e 'import { kokoroVoice } from "./packages/video/src/voice/kokoro"; void kokoroVoice("am_puck");'""",
)

app = modal.App("mando-videos", image=image)

# What every video gets. `cpu` is in whole cores and `memory` in MB: asking for
# more costs more. One at a time, and never longer than `timeout` (in seconds),
# so a video that hangs can't use up the month's free $30.
BIG_COMPUTER = {"cpu": (4.0, 4.0), "memory": 4096, "timeout": 60 * 60, "max_containers": 1}


@app.function(**BIG_COMPUTER, secrets=[modal.Secret.from_name("mando-video-worker", required_keys=["VIDEO_WORKER_KEY"])])
def make_video() -> None:
    """Makes the video the site wants made. If there's none, it ends at once."""
    subprocess.run(["npm", "run", "-s", "video-worker", "--", "--site", SITE], cwd=FOLDER, check=True)


# requires_proxy_auth: Modal itself turns away anyone without the key, before
# anything starts. So a stranger who finds the address can't use up the free $30.
@app.function(image=modal.Image.debian_slim().pip_install("fastapi[standard]"), max_containers=1)
@modal.fastapi_endpoint(method="POST", requires_proxy_auth=True)
def start() -> str:
    """The address the site calls (VIDEO_WORKER_WAKE_URL). It answers right away; the video is made after that."""
    make_video.spawn()
    return "Started."


@app.function(**BIG_COMPUTER)
def make_example(shot_list: str) -> bytes:
    pathlib.Path("/tmp/list.json").write_text(shot_list)
    subprocess.run(["npm", "run", "-s", "video", "--", "/tmp/list.json", "--out", "/tmp/example.mp4"], cwd=FOLDER, check=True)
    return pathlib.Path("/tmp/example.mp4").read_bytes()


@app.local_entrypoint()
def try_out(shot_list: str = "packages/video/examples/fridge.json", out: str = "data/videos/from-modal.mp4") -> None:
    """Makes one example video there and saves it on this computer. The site has no part in it."""
    video = make_example.remote(pathlib.Path(shot_list).read_text())
    pathlib.Path(out).parent.mkdir(parents=True, exist_ok=True)
    pathlib.Path(out).write_bytes(video)
    print(f"Saved at {out}")
