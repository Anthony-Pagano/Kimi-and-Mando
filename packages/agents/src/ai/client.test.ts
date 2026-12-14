import { describe, expect, it } from "vitest";
import { MODEL_SETTINGS } from "../config/model";
import { createOpenRouterClient } from "./client";

const KEY = "sk-test-secret-123";
const PROMPT = { system: "You are Mando.", user: "## Now" };

/** A stand-in for fetch that records the request and returns a canned response. */
function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  return { fn: fn as typeof fetch, calls };
}

const reply = (content: string) => ({ choices: [{ message: { content } }] });

describe("OpenRouter client", () => {
  it("sends the model, both messages, JSON mode, reasoning effort and privacy routing", async () => {
    const { fn, calls } = fakeFetch(200, reply("{}"));
    await createOpenRouterClient(KEY, fn).complete(PROMPT);
    const call = calls[0];
    expect(call?.url).toBe(`${MODEL_SETTINGS.baseUrl}/chat/completions`);
    const body = JSON.parse(String(call?.init.body));
    expect(body.model).toBe(MODEL_SETTINGS.model);
    expect(body.messages).toEqual([
      { role: "system", content: PROMPT.system },
      { role: "user", content: PROMPT.user },
    ]);
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.reasoning).toEqual({ effort: MODEL_SETTINGS.reasoningEffort });
    expect(body.provider.zdr).toBe(true);
    expect(body.provider.require_parameters).toBe(true);
    expect(new Headers(call?.init.headers).get("Authorization")).toBe(`Bearer ${KEY}`);
  });

  it("asks for plain text of a limited length when the prompt says so", async () => {
    const { fn, calls } = fakeFetch(200, reply("import bpy"));
    expect(await createOpenRouterClient(KEY, fn).complete({ ...PROMPT, plainText: { maxTokens: 500 } })).toBe("import bpy");
    const body = JSON.parse(String(calls[0]?.init.body));
    expect(body.response_format).toBeUndefined();
    expect(body.max_tokens).toBe(500);
    expect(body.reasoning).toEqual({ enabled: false });
  });

  it("returns the reply text", async () => {
    const { fn } = fakeFetch(200, reply('{"thought":"hi"}'));
    expect(await createOpenRouterClient(KEY, fn).complete(PROMPT)).toBe('{"thought":"hi"}');
  });

  it("tells what each reply cost, or null if it came without a price", async () => {
    const prices: (number | null)[] = [];
    const ask = (body: unknown, status = 200) => createOpenRouterClient(KEY, fakeFetch(status, body).fn, (dollars) => prices.push(dollars)).complete(PROMPT).catch(() => {});
    await ask({ ...reply("{}"), usage: { cost: 0.0012 } });
    await ask(reply("{}"));
    await ask({ ...reply("{}"), usage: { cost: "free" } });
    await ask({ ...reply("{}"), usage: { cost: -1 } });
    expect(prices).toEqual([0.0012, null, null, null]);
  });

  it("tells the price of a reply that can't be used too, as it's charged all the same; a refused request costs nothing", async () => {
    const prices: (number | null)[] = [];
    const ask = (body: unknown, status = 200) => createOpenRouterClient(KEY, fakeFetch(status, body).fn, (dollars) => prices.push(dollars)).complete(PROMPT).catch(() => {});
    await ask({ choices: [], usage: { cost: 0.002 } }); // no text in it
    expect(prices).toEqual([0.002]);
    await ask({ error: { message: "no provider available" } });
    await ask({ error: "overloaded" }, 500);
    expect(prices).toEqual([0.002]);
  });

  it("throws on an error status, without leaking the key", async () => {
    const { fn } = fakeFetch(500, { error: "overloaded" });
    const error = await createOpenRouterClient(KEY, fn).complete(PROMPT).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain("500");
    expect(String(error)).not.toContain(KEY);
  });

  it("gives up on a reply that never ends, so one call can't stop the world", async () => {
    const dripping = (async (_: unknown, init?: RequestInit) =>
      new Response(new ReadableStream({ start: (stream) => init?.signal?.addEventListener("abort", () => stream.error(init.signal?.reason)) }), { status: 200 })) as typeof fetch;
    await expect(createOpenRouterClient(KEY, dripping, () => {}, 20).complete(PROMPT)).rejects.toThrow(/^AI request failed: .*(timeout|timed out)/i);
  });

  it("throws when there's no reply text", async () => {
    const { fn } = fakeFetch(200, { choices: [] });
    await expect(createOpenRouterClient(KEY, fn).complete(PROMPT)).rejects.toThrow("AI request failed");
  });

  it("never leaks the key when fetch itself fails (e.g. a key pasted with a newline)", async () => {
    const badKey = "sk-or-SEC\nRET";
    const fn = (async () => {
      throw new TypeError(`Headers.append: "Bearer ${badKey}" is an invalid header value.`);
    }) as unknown as typeof fetch;
    const error = await createOpenRouterClient(badKey, fn).complete(PROMPT).catch((e: unknown) => e);
    expect(String(error)).toContain("AI request failed");
    expect(String(error)).not.toContain(badKey);
  });

  it("fails clearly when the reply text isn't text", async () => {
    const { fn } = fakeFetch(200, { choices: [{ message: { content: [{ type: "text", text: "{}" }] } }] });
    await expect(createOpenRouterClient(KEY, fn).complete(PROMPT)).rejects.toThrow("AI request failed");
  });

  it("fails clearly when the body isn't JSON", async () => {
    const { fn } = fakeFetch(200, "<html>Bad gateway</html>");
    await expect(createOpenRouterClient(KEY, fn).complete(PROMPT)).rejects.toThrow("AI request failed");
  });

  it("passes on the provider's error message", async () => {
    const { fn } = fakeFetch(200, { error: { message: "No endpoints found" } });
    await expect(createOpenRouterClient(KEY, fn).complete(PROMPT)).rejects.toThrow("No endpoints found");
  });
});
