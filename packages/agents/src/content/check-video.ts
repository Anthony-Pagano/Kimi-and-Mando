// The check every video goes through before it's posted, since nobody looks at
// them first (docs/design/instagram.md, "Running by itself"): fixed rules, then
// a separate AI call with a checklist. Only a clear yes lets a video through.

import { videoCheckSchema, type ShotList } from "@kimi-mando/shared";
import type { ChatClient } from "../ai/client";
import { BANNED_ENDINGS, BANNED_WORDS } from "../config/banned-words";
import type { PromptFile } from "../prompt/prompt-file";
import { parseWith } from "../response/parse-response";
import { ask } from "./ask";

export type VideoVerdict =
  | { readonly verdict: "fine" }
  | { readonly verdict: "refused"; readonly reason: string }
  /** The check couldn't run, so the video waits. */
  | { readonly verdict: "notChecked"; readonly reason: string };

const LINK = /https?:\/\/|\bwww\.|\b[\w-]+\.(com|net|org|io|co|tv|me|gg|ly|app|shop|au)\b/i;
const TAG = /@\w/;
const BANNED = new RegExp(`\\b(${BANNED_WORDS.join("|")})(${BANNED_ENDINGS.join("|")})?\\b`, "i");

/** Every word somebody watching would read or hear, under what it is. */
function words({ title, caption, shots }: ShotList): string {
  const spoken = shots.map(({ line, onScreen }, i) => `Shot ${i + 1}: says "${line}"${onScreen === "" ? "" : `, on screen "${onScreen}"`}`);
  return [`Title: "${title}"`, ...spoken, `Caption: "${caption}"`].join("\n");
}

/** Why the video can't go up, or null. Worded to follow "Instagram wouldn't take it:". */
export function againstTheRules(list: ShotList): string | null {
  const all = words(list);
  if (LINK.test(all)) return "it has a link in it";
  if (TAG.test(all)) return "it tags another account";
  if (BANNED.test(all)) return "it has a word in it they don't allow";
  return null;
}

export async function checkVideo(client: ChatClient, file: PromptFile, list: ShotList): Promise<VideoVerdict> {
  const rule = againstTheRules(list);
  if (rule !== null) return { verdict: "refused", reason: rule };
  const answer = await ask(client, file, { video: words(list) }, (text) => parseWith(videoCheckSchema, text));
  if (!answer.ok) return { verdict: "notChecked", reason: answer.reason };
  if (answer.response.ok) return { verdict: "fine" };
  return { verdict: "refused", reason: answer.response.reason || "it's against their rules" };
}
