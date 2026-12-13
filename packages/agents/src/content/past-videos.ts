// What Mando is shown about the videos he has already put up when he writes or
// edits one (docs/design/instagram.md, "Real numbers in his world"), so he can
// learn from them: how each began, how it did, and what he wrote down about it.

import { CONTENT_OUTCOMES, type EpochMs, type WorldState } from "@kimi-mando/shared";
import { DIALS, guessSeconds } from "@kimi-mando/sim";
import { howItDid } from "./results-in-words";

/** What he wrote down for himself about how a video did. Only he ever reads it. */
export interface VideoNote {
  /** Which video: when he posted it, which is what tells it from the others. */
  readonly postedAt: EpochMs;
  readonly text: string;
}

/** What each result takes, so the words mean something to him. */
const SCALE = CONTENT_OUTCOMES.map((outcome, i) => {
  const from = DIALS.contentPayouts[outcome].viewsFrom.toLocaleString("en-AU");
  return i === 0 ? outcome : `${outcome} from ${from}${i === 1 ? " views" : ""}`;
}).join(", ");

/** The value for {{past_videos}}; nothing before the first one is up. */
export function pastVideos({ content: { posted } }: WorldState, notes: readonly VideoNote[]): string {
  if (posted.length === 0) return "";
  const lines = posted.slice(-DIALS.video.postedKept).map((video) => {
    const { postedAt, list } = video;
    const first = list.shots.find(({ line }) => line !== "")?.line;
    const note = notes.find((n) => n.postedAt === postedAt)?.text;
    const about = `about ${Math.round(guessSeconds(list))} seconds${first === undefined ? "" : `, starting "${first}"`}`;
    return `- "${list.title}" (${about}): ${howItDid(video)}.${note === undefined ? "" : ` Your note: "${note}"`}`;
  });
  return [`## How your last videos did`, "", `Oldest first. The results are ${SCALE}.`, "", ...lines].join("\n");
}
