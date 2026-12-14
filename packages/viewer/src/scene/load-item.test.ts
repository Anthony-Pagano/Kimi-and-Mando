import type { HobbyItem } from "@kimi-mando/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import { createItemLoader, fetchBytes, itemAddress } from "./load-item";
import { glbOf, sheetFile } from "./test-glb";

const item = (askedAt: number): HobbyItem => ({ askedAt, hobby: "chess", level: 2, words: "a board", price: 10, state: "here", place: 0 });
const answer = (body: BodyInit | null, status = 200) => vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(body, { status }));
const LIMITS = { mostBytes: 10, waitSeconds: 1 };

afterEach(() => void vi.restoreAllMocks());

describe("getting the model of a thing", () => {
  it("asks the server the live world comes from", () => {
    expect(itemAddress("ws://localhost:8787/live", 123)).toBe("http://localhost:8787/items/123.glb");
    expect(itemAddress("wss://their.home/live?x=1", 123)).toBe("https://their.home/items/123.glb");
    expect(() => itemAddress("wss://their.home", "../secret" as never)).toThrow();
  });

  it("reads the file it gets, and goes to no other address for it", async () => {
    const fetched = answer(glbOf(sheetFile()));
    const { size } = await createItemLoader("ws://localhost:8787", VISUALS)(item(5));
    expect(size.toArray()).toEqual([1, 2, 0]);
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(fetched.mock.calls[0]).toMatchObject(["http://localhost:8787/items/5.glb", { redirect: "error", credentials: "omit" }]);
  });

  it("stops as soon as a file is too big, however long it goes on", async () => {
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(stream) {
        sent += 4;
        stream.enqueue(new Uint8Array(4));
      },
    });
    answer(endless);
    await expect(fetchBytes("http://x/items/1.glb", LIMITS)).rejects.toThrow(/over 10 bytes/);
    expect(sent).toBeLessThan(40);
    answer(new Uint8Array(10));
    expect((await fetchBytes("http://x/items/1.glb", LIMITS)).byteLength).toBe(10);
  });

  it("fails if the server hasn't got it, or sends something else", async () => {
    answer("not found", 404);
    await expect(createItemLoader("ws://x", VISUALS)(item(1))).rejects.toThrow(/404/);
    answer("<html>hello, this is a page and no model at all</html>");
    await expect(createItemLoader("ws://x", VISUALS)(item(1))).rejects.toThrow(/GLB/);
  });

  it("builds the made-up day's own, with no server", async () => {
    const fetched = answer("");
    const { surfboard } = VISUALS.items.samples;
    const { size } = await createItemLoader(null, VISUALS)(item(Date.parse(surfboard.askedAt)));
    expect(size.y).toBeGreaterThan(size.x);
    await expect(createItemLoader(null, VISUALS)(item(1))).rejects.toThrow();
    expect(fetched).not.toHaveBeenCalled();
  });
});
