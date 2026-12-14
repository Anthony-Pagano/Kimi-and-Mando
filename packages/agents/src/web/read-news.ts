// The day's headlines for Mando (docs/design/interests.md, "The news"): one
// search, and the same kind of separate AI call as read-pages.ts, which picks
// the light ones and writes each as a plain topic he could look up.

import { DIALS } from "@kimi-mando/sim";
import { z } from "zod";
import type { ChatClient } from "../ai/client";
import { WEB_SETTINGS, type NewsSubject } from "../config/web";
import { ask, type Answer } from "../content/ask";
import type { PromptFile } from "../prompt/prompt-file";
import { parseWith } from "../response/parse-response";
import { pageList } from "./page-list";
import { usable } from "./plain-text";
import type { FoundPage, WebSearch } from "./search";

const formSchema = z.object({ topics: z.array(z.string()) });

const DAY_MS = 86_400_000;

/** Another subject each day, and always the same one for the same date. */
function subjectOn(date: string): NewsSubject {
  const { newsSubjects } = WEB_SETTINGS;
  const day = Math.floor(Date.parse(date) / DAY_MS);
  return newsSubjects[day % newsSubjects.length] ?? newsSubjects[0]!;
}

/** The topics he may see: they keep to the rules, and he could ask for them. */
function check(topics: readonly string[]): string[] {
  const { news, topicMaxChars } = DIALS.interests;
  const kept = new Map<string, string>();
  for (const written of topics) {
    const topic = usable(written, news.maxWords);
    if (topic === null || topic.length > topicMaxChars || kept.has(topic.toLowerCase())) continue;
    kept.set(topic.toLowerCase(), topic);
  }
  return [...kept.values()].slice(0, news.most);
}

/** The headlines for a Sydney date ("2026-12-16"); an empty list if there's nothing for him. Never throws. */
export async function readNews(client: ChatClient, file: PromptFile, search: WebSearch, date: string): Promise<Answer<readonly string[]>> {
  const { query, sites } = subjectOn(date);
  let pages: readonly FoundPage[];
  try {
    pages = await search.search(query, { news: true, sites });
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error), unreachable: true };
  }
  if (pages.length === 0) return { ok: true, response: [] };
  const answer = await ask(client, file, { pages: pageList(pages) }, (text) => parseWith(formSchema, text));
  return answer.ok ? { ok: true, response: check(answer.response.topics) } : answer;
}
