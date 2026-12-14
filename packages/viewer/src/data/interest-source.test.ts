import { describe, expect, it, vi } from "vitest";
import { fetchInterests, interestsAddress } from "./interest-source";

const TOPIC = { name: "chess", from: null, status: "meh", score: 4, hobby: null, ratings: [], milestones: [], facts: [], videos: [], items: [] };
const MAP = { at: 5, topics: [TOPIC] };

/** A server that gives this answer, and remembers what it was asked. */
function server(body: unknown, status = 200) {
  return vi.fn(async (_address: string, _options?: RequestInit) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));
}
const from = (ask: ReturnType<typeof server>) => fetchInterests("ws://127.0.0.1:8787/", 15, ask);

describe("where the map is fetched", () => {
  it("is on the world's own server, as secure as its connection", () => {
    expect(interestsAddress("ws://127.0.0.1:8787/")).toBe("http://127.0.0.1:8787/interests.json");
    expect(interestsAddress("wss://kimi.example/")).toBe("https://kimi.example/interests.json");
  });
});

describe("fetching the map", () => {
  it("gives what the server sent", async () => {
    const ask = server(MAP);
    expect(await from(ask)).toEqual(MAP);
    expect(ask.mock.calls.map(([address]) => address)).toEqual(["http://127.0.0.1:8787/interests.json"]);
  });

  it("fails if the server says no, or sends something that isn't a map", async () => {
    await expect(from(server("There's nothing here.", 404))).rejects.toThrow("404");
    for (const wrong of ["<html>", "null", {}, { at: 5, topics: "none" }, { at: 5, topics: [{ name: "chess" }] }, { at: 5, topics: [null] }]) {
      await expect(from(server(wrong)), JSON.stringify(wrong)).rejects.toThrow();
    }
  });

  it("gives up when the server never answers", async () => {
    const never = (_address: string, options?: RequestInit) =>
      new Promise<Response>((_, fail) => options!.signal!.addEventListener("abort", () => fail(new Error("gave up"))));
    await expect(fetchInterests("ws://127.0.0.1:8787/", 0.01, never)).rejects.toThrow("gave up");
  });

  it("fails, and doesn't throw at once, when the world's address makes no sense", async () => {
    await expect(fetchInterests("nonsense", 15, server(MAP))).rejects.toThrow();
  });
});
