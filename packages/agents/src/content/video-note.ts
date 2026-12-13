// Mando thinks over how one of his videos did, and may write himself a note for
// next time (docs/design/instagram.md, "Learning to make content"). He can
// learn the wrong lesson, and that's fine. Only in a live game: dice have
// nothing to teach him. The note is private, like his thoughts.

import { videoNoteSchema, type PostedVideo } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import type { PromptFile } from "../prompt/prompt-file";
import { parseWith, type Parsed } from "../response/parse-response";
import { ask, type Answer } from "./ask";
import { readBack } from "./edit-video";
import { howItDid } from "./results-in-words";
import { memories, type Memories } from "./write-video";

/** The note on one line, if it's short enough. */
function checkNote(text: string): Parsed<string> {
  const parsed = parseWith(videoNoteSchema, text);
  if (!parsed.ok) return parsed;
  const note = parsed.response.note.replace(/\s+/g, " ").trim();
  const { noteMaxChars } = DIALS.video;
  return note.length <= noteMaxChars ? { ok: true, response: note } : { ok: false, reason: `Your note is ${note.length} characters long; it can be at most ${noteMaxChars}.` };
}

/** What he writes down about it, which can be nothing (""). Never throws. */
export function writeNote(client: ChatClient, file: PromptFile, video: PostedVideo, mind: Memories): Promise<Answer<string>> {
  return ask(client, file, { video: readBack(video.list), how_it_did: howItDid(video), ...memories(mind) }, checkNote);
}
