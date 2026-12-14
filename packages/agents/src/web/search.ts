// Searching the web, through Tavily. All it's told is what to search for.
// What comes back is written by strangers: only read-pages.ts and read-news.ts
// may use it, and Mando never sees it.

import { z } from "zod";
import { WEB_SETTINGS } from "../config/web";

export interface FoundPage {
  readonly url: string;
  readonly title: string;
  readonly text: string;
}

export interface SearchOptions {
  /** Only news, from the last day. */
  readonly news?: boolean;
  /** Only these sites, like "abc.net.au". None, or left out, means any. */
  readonly sites?: readonly string[];
}

export interface WebSearch {
  /** Whether there are searches left this month. */
  available(): boolean;
  /** Throws when it can't be reached, or refuses. */
  search(query: string, options?: SearchOptions): Promise<readonly FoundPage[]>;
}

/** Keeps count of the month's searches (packages/server/src/searches.ts). */
export interface SearchCounter {
  left(): boolean;
  add(): void;
}

export interface TavilyOptions {
  readonly counter: SearchCounter;
  readonly fetchFn?: typeof fetch;
  readonly longestSearchMs?: number;
}

/** The parts of the answer we read. */
const answerSchema = z.object({
  results: z.array(z.object({ url: z.string(), title: z.string(), content: z.string() })),
});

const isWebPage = (url: string) => URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);

export function createTavilySearch(apiKey: string, { counter, fetchFn = fetch, longestSearchMs = WEB_SETTINGS.longestSearchMs }: TavilyOptions): WebSearch {
  const key = apiKey.trim();
  /** Every failure goes through here: the key is taken out first, and only then is it cut short, so half a key can't be left. */
  const failure = (detail: string) => new Error(`The web search failed: ${detail.split(key).join("[key]").slice(0, 200)}`);

  return {
    available: () => counter.left(),

    async search(query, { news = false, sites = [] } = {}) {
      if (!counter.left()) throw failure("there are none left this month");
      const { maxResults, pageMaxChars, titleMaxChars } = WEB_SETTINGS;
      const most = news ? maxResults.news : maxResults.topic;
      // Before it's sent, so that a crash can't make it free.
      counter.add();

      let response: Response;
      let text: string;
      try {
        response = await fetchFn("https://api.tavily.com/search", {
          method: "POST",
          signal: AbortSignal.timeout(longestSearchMs), // covers reading the answer too
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            query,
            search_depth: "basic",
            max_results: most,
            ...(news ? { topic: "news", time_range: "day" } : { topic: "general" }),
            ...(sites.length === 0 ? {} : { include_domains: sites }),
          }),
        });
        text = await response.text();
      } catch (error) {
        throw failure(error instanceof Error ? error.message : String(error));
      }
      if (!response.ok) throw failure(`${response.status} ${text}`);

      let results: z.infer<typeof answerSchema>["results"];
      try {
        results = answerSchema.parse(JSON.parse(text)).results;
      } catch {
        throw failure("the answer wasn't a list of pages");
      }
      return results
        .filter(({ url, content }) => isWebPage(url) && content.trim() !== "")
        .slice(0, most)
        .map(({ url, title, content }) => ({ url, title: title.slice(0, titleMaxChars), text: content.slice(0, pageMaxChars) }));
    },
  };
}
