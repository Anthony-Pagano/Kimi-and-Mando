// Mando reopens one of his drafts (docs/design/instagram.md, "Making a video").
// He can't watch it, so he gets it read back shot by shot, and answers with a
// changed shot list, or leaves it as it is, or bins it. One AI call, and like
// the writing it holds only what he remembers himself.

import { videoDecisionSchema, type ShotList, type VideoEdit } from "@kimi-mando/shared";
import { DIALS, guessShotSeconds } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import type { PromptFile } from "../prompt/prompt-file";
import { parseWith, type Parsed } from "../response/parse-response";
import { ask, type Answer } from "./ask";
import { checkScript, memories, type Memories } from "./write-video";

/** The whole draft as text, with every choice he made and about when each shot starts. */
export function readBack({ title, shots, caption }: ShotList): string {
  let seconds = 0;
  const parts = shots.map((shot, i) => {
    const { pose, angle, face, line, onScreen, move, sound, speed } = shot;
    const from = Math.round(seconds);
    seconds += guessShotSeconds(shot);
    return [
      `Shot ${i + 1}, from ${from} s: pose ${pose}, angle ${angle}, face ${face}, move ${move}, sound ${sound}, speed ${speed}`,
      line === "" ? "  You say nothing" : `  You say: "${line}"`,
      ...(onScreen === "" ? [] : [`  On screen: "${onScreen}"`]),
    ].join("\n");
  });
  const { min, max } = DIALS.video.seconds;
  const problem = seconds > max ? ` That's too long: the most is ${max}.` : seconds < min ? ` That's too short: the least is ${min}.` : "";
  return [`Title: "${title}"`, ...parts, `Caption: "${caption}"`, `About ${Math.round(seconds)} seconds in all.${problem}`].join("\n");
}

function checkEdit(text: string): Parsed<VideoEdit> {
  const decided = parseWith(videoDecisionSchema, text);
  if (!decided.ok) return decided;
  const { decision } = decided.response;
  if (decision !== "change") return { ok: true, response: { decision } };
  const script = checkScript(text);
  const { idea } = decided.response;
  return script.ok ? { ok: true, response: { decision, list: script.response, ...(idea === "" ? {} : { idea }) } } : script;
}

/** The draft he has open. */
export interface OpenDraft {
  readonly list: ShotList;
  /** Why Instagram wouldn't take it, or null. */
  readonly refused: string | null;
  /** The title of the video of his it's too much like, or null. */
  readonly tooMuchLike: string | null;
}

/** What he does with the draft. Never throws. */
export function editVideo(client: ChatClient, file: PromptFile, draft: OpenDraft, mind: Memories): Promise<Answer<VideoEdit>> {
  const refused = draft.refused === null ? "" : `You tried to post it, but Instagram wouldn't take it: ${draft.refused}. They won't take it until that's changed.`;
  const alike = draft.tooMuchLike === null ? "" : `It's a lot like "${draft.tooMuchLike}", which you already have.`;
  return ask(client, file, { video: readBack(draft.list), refused, too_alike: alike, ...memories(mind) }, checkEdit);
}
