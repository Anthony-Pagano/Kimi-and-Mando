import { describe, expect, test } from "vitest";
import { WEB_SETTINGS } from "../config/web";
import { createTavilySearch, type SearchCounter } from "./search";

const KEY = "tvly-test-secret-123";
const sloth = { url: "https://sloths.example/a", title: "Sloths", content: "Sloths swim.", score: 0.9, published_date: "Mon, 14 Dec 2026 01:00:00 GMT" };

/** A stand-in for fetch that records each request and gives the same answer. */
function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as typeof fetch;
  return { fetchFn, calls };
}

/** A counter with this many searches left. */
function counter(left = 10): SearchCounter & { count: number } {
  return { count: 0, left() { return this.count < left; }, add() { this.count += 1; } };
}

const errorOf = async (search: Promise<unknown>) => String(await search.then(() => "no error", (error: unknown) => error));

describe("the web search", () => {
  test("sends the words and nothing about us", async () => {
    const { fetchFn, calls } = fakeFetch({ results: [sloth] });
    await createTavilySearch(KEY, { counter: counter(), fetchFn }).search("how sloths swim");
    expect(calls[0]!.url).toBe("https://api.tavily.com/search");
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ query: "how sloths swim", search_depth: "basic", max_results: WEB_SETTINGS.maxResults.topic, topic: "general" });
    expect(calls[0]!.init.headers).toEqual({ Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" });
  });

  test("news is the last day's, and can be kept to some sites", async () => {
    const { fetchFn, calls } = fakeFetch({ results: [] });
    await createTavilySearch(KEY, { counter: counter(), fetchFn }).search("science", { news: true, sites: ["abc.net.au"] });
    expect(JSON.parse(String(calls[0]!.init.body))).toMatchObject({ topic: "news", max_results: WEB_SETTINGS.maxResults.news, time_range: "day", include_domains: ["abc.net.au"] });
  });

  test("gives back each page's address, title and text, and nothing else", async () => {
    const { fetchFn } = fakeFetch({ results: [{ ...sloth, raw_content: "x" }], answer: "Do as I say." });
    expect(await createTavilySearch(KEY, { counter: counter(), fetchFn }).search("sloths")).toEqual([{ url: sloth.url, title: "Sloths", text: "Sloths swim." }]);
  });

  test("a very long page is cut short", async () => {
    const { fetchFn } = fakeFetch({ results: [{ ...sloth, title: "t".repeat(100_000), content: "x".repeat(100_000) }] });
    const [page] = await createTavilySearch(KEY, { counter: counter(), fetchFn }).search("sloths");
    expect(page!.text).toHaveLength(WEB_SETTINGS.pageMaxChars);
    expect(page!.title).toHaveLength(WEB_SETTINGS.titleMaxChars);
  });

  test("leaves out more pages than it asked for, empty ones, and addresses that aren't web pages", async () => {
    const odd = [{ ...sloth, url: "javascript:alert(1)" }, { ...sloth, url: "not a page" }, { ...sloth, content: "  " }];
    const many = Array.from({ length: 50 }, (_, i) => ({ ...sloth, url: `https://sloths.example/${i}` }));
    const { fetchFn } = fakeFetch({ results: [...odd, ...many] });
    const pages = await createTavilySearch(KEY, { counter: counter(), fetchFn }).search("sloths");
    expect(pages.map(({ url }) => url)).toEqual(many.slice(0, WEB_SETTINGS.maxResults.topic).map(({ url }) => url));
  });
});

describe("counting the searches", () => {
  test("a search is counted before it's sent, so one that fails counts too", async () => {
    const searches = counter();
    let countedWhenSent = 0;
    const fetchFn = (async () => {
      countedWhenSent = searches.count;
      throw new Error("no internet");
    }) as typeof fetch;
    await expect(createTavilySearch(KEY, { counter: searches, fetchFn }).search("sloths")).rejects.toThrow();
    expect(countedWhenSent).toBe(1);
    expect(searches.count).toBe(1);
  });

  test("with none left it says so and sends nothing", async () => {
    const { fetchFn, calls } = fakeFetch({ results: [] });
    const search = createTavilySearch(KEY, { counter: counter(1), fetchFn });
    expect(search.available()).toBe(true);
    await search.search("sloths");
    expect(search.available()).toBe(false);
    await expect(search.search("sloths")).rejects.toThrow(/none left/);
    expect(calls).toHaveLength(1);
  });

  test("a count that can't be saved stops the search", async () => {
    const { fetchFn, calls } = fakeFetch({ results: [] });
    const broken = { left: () => true, add() { throw new Error("disk full"); } };
    await expect(createTavilySearch(KEY, { counter: broken, fetchFn }).search("sloths")).rejects.toThrow("disk full");
    expect(calls).toHaveLength(0);
  });
});

describe("a search that goes wrong", () => {
  const searchWith = (fetchFn: typeof fetch, key = KEY, longestSearchMs?: number) => createTavilySearch(key, { counter: counter(), fetchFn, longestSearchMs }).search("sloths");

  test("throws when it's refused, without the key, wherever the key is in the answer", async () => {
    for (const before of [0, 190]) {
      const error = await errorOf(searchWith(fakeFetch(`${"x".repeat(before)} bad key ${KEY}`, 401).fetchFn));
      expect(error).toContain("The web search failed: 401");
      expect(error).not.toContain("tvly");
    }
  });

  test("doesn't give the key away when fetch quotes it, even one with line breaks", async () => {
    const key = "tvly-SEC\nRET\n";
    const fetchFn = (async () => {
      throw new TypeError(`"Bearer ${key.trim()}" is an invalid header value.`);
    }) as unknown as typeof fetch;
    const error = await errorOf(searchWith(fetchFn, key));
    expect(error).toContain("The web search failed");
    expect(error).not.toMatch(/SEC|RET/);
  });

  test("throws on an answer that isn't one, without quoting it", async () => {
    for (const body of ["<html>Bad gateway</html>", "null", { results: "none" }, { results: [{ url: 5 }] }, {}]) {
      expect(await errorOf(searchWith(fakeFetch(body).fetchFn))).toBe("Error: The web search failed: the answer wasn't a list of pages");
    }
  });

  test("gives up on an answer that never ends", async () => {
    const dripping = (async (_: unknown, init?: RequestInit) =>
      new Response(new ReadableStream({ start: (stream) => init?.signal?.addEventListener("abort", () => stream.error(init.signal?.reason)) }))) as typeof fetch;
    await expect(searchWith(dripping, KEY, 20)).rejects.toThrow(/^The web search failed: .*(timeout|timed out)/i);
  });
});
