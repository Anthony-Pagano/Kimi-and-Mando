// Reading web pages for Mando (docs/design/interests.md, "From a web page to
// Mando"). A separate AI call reads them and fills in a form, and code checks
// the form. He only ever sees what's left of that.

import type { Fact, Findings } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import { z } from "zod";
import type { ChatClient } from "../ai/client";
import { ask, type Answer } from "../content/ask";
import type { PromptFile } from "../prompt/prompt-file";
import { parseWith } from "../response/parse-response";
import { pageList } from "./page-list";
import { usable } from "./plain-text";
import type { FoundPage } from "./search";

/** The form. Anything else the AI puts in is left out. */
const formSchema = z.object({
  summary: z.string(),
  facts: z.array(z.object({ text: z.string(), page: z.number() })),
});

/** What can be kept of the form, or null if that's nothing. */
function check({ summary: written, facts }: z.infer<typeof formSchema>, pages: readonly FoundPage[]): Findings | null {
  const { summaryMaxWords, facts: most, factMaxWords } = DIALS.interests.found;
  const left = written.trim() === "" ? "" : usable(written, summaryMaxWords);
  // Something is wrong with it, so the facts next to it can't be trusted either.
  if (left === null) return null;

  const kept: Fact[] = [];
  for (const { text, page } of facts) {
    const fact = usable(text, factMaxWords);
    const url = pages[page - 1]?.url;
    if (fact === null || url === undefined || kept.some((other) => other.text === fact)) continue;
    kept.push({ text: fact, page: url });
    if (kept.length === most) break;
  }
  return left === "" && kept.length === 0 ? null : { summary: left, facts: kept };
}

/** What the pages say about it, or null if there's nothing good in them. Never throws. */
export async function readPages(
  client: ChatClient,
  file: PromptFile,
  what: { readonly topic: string; readonly about: string | null },
  pages: readonly FoundPage[],
): Promise<Answer<Findings | null>> {
  if (pages.length === 0) return { ok: true, response: null };
  const about = what.about === null ? "" : `What exactly: ${what.about}`;
  const answer = await ask(client, file, { topic: what.topic, about, pages: pageList(pages) }, (text) => parseWith(formSchema, text));
  return answer.ok ? { ok: true, response: check(answer.response, pages) } : answer;
}
