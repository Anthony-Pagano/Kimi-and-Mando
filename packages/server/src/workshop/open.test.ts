// Everything together, as main.ts starts it, with a made-up AI and item maker:
// from what he asks for to the model that the page loads.

import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fakeClient } from "@kimi-mando/agents";
import type { HobbyItem, ServerMessage } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SERVER_SETTINGS } from "../settings";
import { startViewerServer, type ViewerServer } from "../viewers";
import { checkModel } from "./check-files";
import type { MakeItem } from "./item-maker";
import { openItems, type ItemsSide } from "./open";
import { scriptedItems } from "./scripted";
import { smallModel, smallPicture } from "./small-files";

const PASSWORD = "correct horse battery";
const KEYS = { ITEM_MAKER_URL: "https://items.example.org/make", ITEM_MAKER_KEY: "wk-abc.ws-secret", AUTHOR_PASSWORD: PASSWORD };
const ITEM: HobbyItem = { askedAt: 1_765_000_000_000, hobby: "surfing", level: 2, words: "a foam board", price: 10, state: "asked", place: 0 };
const MODEL = `/items/${ITEM.askedAt}.glb`;

let data: string;
let said: string[];
let items: ItemsSide | null;
let server: ViewerServer | null;

beforeEach(() => {
  data = mkdtempSync(join(tmpdir(), "open-items-"));
  said = [];
  items = null;
  server = null;
});
afterEach(async () => {
  await items?.stop();
  await server?.close();
});

async function start(env: Record<string, string>, full = false): Promise<string> {
  const make: MakeItem = async () => ({ ok: true, model: smallModel(), picture: smallPicture(), size: [0.3, 0.3, 0.3] });
  items = openItems({ env, client: fakeClient("```python\nimport bpy\n```"), data, settings: SERVER_SETTINGS.items, hasMoney: () => true, now: Date.now, say: (line) => said.push(line), make, prompts: { guide: "", example: "" } });
  return serve(items, full);
}
async function serve({ model, handle, start: begin }: ItemsSide, full = false): Promise<string> {
  const none = { bytes: 0, leastPerDay: 0, finishBytes: 0, saveMs: 60_000 };
  server = await startViewerServer({ port: 0, hello: () => ({ type: "hello" }) as unknown as ServerMessage, others: handle, itemModel: model, ...(full ? { dataPerMonth: { limit: none, path: join(data, "sent.json"), now: Date.now } } : {}) });
  begin();
  return `http://127.0.0.1:${server.port}`;
}

describe("things for his flat, all together", () => {
  it("are asked for, made, shown to the author, and only then given out", async () => {
    const site = await start(KEYS);
    expect(items?.maker.working()).toBe(true);
    items?.maker.want(ITEM, null);
    await vi.waitFor(() => expect(said.join("\n")).toContain("yes or no, at /author: "));
    expect((await fetch(site + MODEL)).status).toBe(404);

    const login = await fetch(`${site}/author/in`, { method: "POST", body: new URLSearchParams({ password: PASSWORD }), redirect: "manual" });
    const cookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect(await (await fetch(`${site}/author`, { headers: { cookie } })).text()).toContain("a foam board");
    await fetch(`${site}/author/answer`, { method: "POST", headers: { cookie }, body: new URLSearchParams({ item: String(ITEM.askedAt), answer: "yes" }), redirect: "manual" });

    expect(items?.maker.outcome(ITEM)).toBe("ready");
    const model = await fetch(site + MODEL);
    expect([model.status, model.headers.get("content-type"), model.headers.get("cache-control")]).toEqual([200, "model/gltf-binary", "public, max-age=31536000, immutable"]);
    expect(model.headers.get("access-control-allow-origin")).toBe("*"); // for the page while it's being built
    expect(Buffer.from(await model.arrayBuffer())).toEqual(smallModel());
    for (const secret of [PASSWORD, "wk-abc", "ws-secret"]) expect(said.join("\n")).not.toContain(secret);
  });

  it("give out nothing else from the data folder", async () => {
    const site = await start(KEYS);
    writeFileSync(join(data, "game.json"), "SECRET");
    items?.maker.want(ITEM, null);
    await vi.waitFor(() => expect(said.join("\n")).toContain("yes or no, at /author: "));
    for (const path of ["/items", "/items/", `/items/${ITEM.askedAt}`, `/items/${ITEM.askedAt}.png`, `/items/${ITEM.askedAt}/item.json`, `/items/${ITEM.askedAt}/item.glb`, "/items/..%2f..%2fgame.json", "/items/game.json", "/data/items/item.json", `/items/${ITEM.askedAt}.glb.glb`, "/items/-1.glb", "/items/1e3.glb"]) {
      expect([path, (await fetch(site + path)).status]).toEqual([path, 404]);
    }
  });

  it("keep to the month's data, like the rest of the page", async () => {
    server = null;
    const site = await serve(scriptedItems(), true);
    expect((await fetch(site + MODEL)).status).toBe(503);
  });

  it("can't be asked for unless everything is set up, and without a password there's nothing at /author", async () => {
    for (const missing of Object.keys(KEYS)) {
      const site = await start({ ...KEYS, [missing]: "" });
      expect([missing, items?.maker.working()]).toEqual([missing, false]);
      const page = await fetch(`${site}/author`);
      expect([missing, page.status]).toEqual([missing, missing === "AUTHOR_PASSWORD" ? 404 : 200]);
      if (missing === "AUTHOR_PASSWORD") expect(await page.text()).toBe(await (await fetch(`${site}/anything`)).text());
      await server?.close();
    }
    expect(said.join("\n")).toContain("AUTHOR_PASSWORD");
  });
});

describe("things in a scripted run", () => {
  it("are there at once: a small box that passes the same check as a real one", async () => {
    const scripted = scriptedItems();
    expect(scripted.maker.working()).toBe(true);
    scripted.maker.want(ITEM, null);
    expect(scripted.maker.outcome(ITEM)).toBe("ready");
    const model = await fetch((await serve(scripted)) + MODEL);
    expect(checkModel(Buffer.from(await model.arrayBuffer()), SERVER_SETTINGS.items.files).triangles).toBe(12);
  });
});
