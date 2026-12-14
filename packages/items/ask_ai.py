# The one place in this folder that talks to the AI, and only for the 6-item
# test (run_item_test.py). Every call costs money.

import json
import os
import pathlib
import subprocess
import urllib.error
import urllib.request

REPO = pathlib.Path(__file__).parents[2]
# The longest reply we pay for. A script is about 2,000 to 4,000 tokens.
MOST_TOKENS = 10_000


def read_settings() -> dict:
    """The model and who may run it, from the one place the whole project keeps them."""
    show = 'import { MODEL_SETTINGS } from "./packages/agents/src/config/model"; console.log(JSON.stringify(MODEL_SETTINGS));'
    return json.loads(subprocess.run(["npx", "tsx", "-e", show], cwd=REPO, capture_output=True, text=True, check=True).stdout)


def ask_ai(messages: list[dict]) -> tuple[str, float]:
    """The AI's reply, and what it cost in dollars. Unlike Mando's turns it answers in plain text, not JSON: it's writing code."""
    settings = read_settings()
    key = os.environ.get(settings["apiKeyEnv"], "").strip()
    if not key:
        raise SystemExit(f"{settings['apiKeyEnv']} isn't set. See the top of run_item_test.py.")
    request = urllib.request.Request(
        f"{settings['baseUrl']}/chat/completions",
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        data=json.dumps({
            "model": settings["model"],
            "messages": messages,
            "max_tokens": MOST_TOKENS,
            "reasoning": {"enabled": False},  # thinking about a guitar took all 10,000 tokens, and no script came
            "provider": settings["provider"],
        }).encode(),
    )
    try:
        with urllib.request.urlopen(request, timeout=settings["longestReplyMs"] / 1000) as response:
            body = json.load(response)
    except urllib.error.HTTPError as error:
        raise SystemExit(f"The AI refused: {error.code} {error.read().decode(errors='replace')[:300]}") from None
    if "choices" not in body:
        raise SystemExit(f"The AI sent no reply: {str(body.get('error'))[:300]}")
    return body["choices"][0]["message"].get("content") or "", float(body.get("usage", {}).get("cost") or 0)
