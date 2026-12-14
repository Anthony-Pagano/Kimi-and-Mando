// The check every video goes through before it's posted, since nobody looks at
// them first (docs/design/instagram.md, "Running by itself"): fixed rules, then
// a separate AI call with a checklist. Only a clear yes lets a video through.

import { videoCheckSchema, type ShotList } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import type { PromptFile } from "../prompt/prompt-file";
import { parseWith } from "../response/parse-response";
import { ask } from "./ask";
import { whyNotSay } from "./text-rules";

export type VideoVerdict =
  | { readonly verdict: "fine" }
  | { readonly verdict: "refused"; readonly reason: string }
  /** The AI can't be reached, so the video waits. */
  | { readonly verdict: "notChecked"; readonly reason: string };

/** Every word somebody watching would read or hear, under what it is. */
function words({ title, caption, shots }: ShotList): string {
  const spoken = shots.map(({ line, onScreen }, i) => `Shot ${i + 1}: says "${line}"${onScreen === "" ? "" : `, on screen "${onScreen}"`}`);
  return [`Title: "${title}"`, ...spoken, `Caption: "${caption}"`].join("\n");
}

/** Why the video can't go up, or null. Worded to follow "Instagram wouldn't take it:". */
export const againstTheRules = (list: ShotList): string | null => whyNotSay(words(list));

/** A reason is a few words. A checker that goes on is cut off. */
function cutShort(reason: string): string {
  const { refusalMaxChars } = DIALS.video;
  return reason.length <= refusalMaxChars ? reason : `${reason.slice(0, refusalMaxChars - 1).trimEnd()}…`;
}

export async function checkVideo(client: ChatClient, file: PromptFile, list: ShotList): Promise<VideoVerdict> {
  const rule = againstTheRules(list);
  if (rule !== null) return { verdict: "refused", reason: rule };
  const answer = await ask(client, file, { video: words(list) }, (text) => parseWith(videoCheckSchema, text));
  if (!answer.ok && answer.unreachable) return { verdict: "notChecked", reason: answer.reason };
  // It answered, twice, with nothing that's a clear yes. Asking for ever wouldn't help.
  if (!answer.ok) return { verdict: "refused", reason: "they couldn't make sense of it" };
  if (answer.response.ok) return { verdict: "fine" };
  return { verdict: "refused", reason: cutShort(answer.response.reason) || "it's against their rules" };
}
