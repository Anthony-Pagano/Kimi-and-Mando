// Mando writes a video (docs/design/instagram.md, "Learning to make content"),
// in two AI calls: first the idea and which lessons to read, then the shot list
// with only those lessons in front of him. Both prompts hold only what Mando
// himself remembers, plus the idea Kimi gave him.
//
// A video that's too much like another of his isn't kept at first: he's told
// which, and starts again from the idea. Only so often (a dial); after that he
// keeps it, with a warning, as what goes up is his to decide.
//
// A reply that can't be used is asked for again with the reason. If the next
// one can't be used either, there's no video. A failing AI call never throws.

import { shotListSchema, videoIdeaSchema, type ShotList, type VideoAbout, type VideoIdea, type VideoName } from "@kimi-mando/shared";
import { checkShotList, DIALS } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { longTermText, type LongTermMemory } from "../memory/long-term";
import type { ShortTermMemory } from "../memory/short-term";
import { memoryText } from "../perception/common";
import { aboutFrom, type ForVideos } from "../perception/interests-in-words";
import type { Originality, VideoInShort } from "../originality/alike";
import { loadPrompt } from "../prompt/load-prompt";
import { parsePromptFile, VIDEO_CHECK_PLACEHOLDERS, VIDEO_EDIT_PLACEHOLDERS, VIDEO_IDEA_PLACEHOLDERS, VIDEO_NOTE_PLACEHOLDERS, VIDEO_SCRIPT_PLACEHOLDERS, type PromptFile } from "../prompt/prompt-file";
import { parseWith, type Parsed } from "../response/parse-response";
import { ask, type Answer } from "./ask";
import { lessonList, loadLessons, type Lesson } from "./lessons";

export interface VideoPrompts {
  readonly idea: PromptFile;
  readonly script: PromptFile;
  /** Reopening a draft (edit-video.ts). */
  readonly edit: PromptFile;
  /** Thinking over how one did (video-note.ts). */
  readonly note: PromptFile;
  /** The check before posting (check-video.ts). */
  readonly check: PromptFile;
}

export function loadVideoPrompts(): VideoPrompts {
  return {
    idea: parsePromptFile(loadPrompt("video-idea"), VIDEO_IDEA_PLACEHOLDERS),
    script: parsePromptFile(loadPrompt("video-script"), VIDEO_SCRIPT_PLACEHOLDERS),
    edit: parsePromptFile(loadPrompt("video-edit"), VIDEO_EDIT_PLACEHOLDERS),
    note: parsePromptFile(loadPrompt("video-note"), VIDEO_NOTE_PLACEHOLDERS),
    check: parsePromptFile(loadPrompt("video-check"), VIDEO_CHECK_PLACEHOLDERS),
  };
}

/** Everything his videos need: the AI that writes and checks them, their prompts and his shelf of lessons. */
export interface VideoTools {
  readonly client: ChatClient;
  readonly prompts: VideoPrompts;
  readonly lessons: readonly Lesson[];
  /** For comparing a new one with his others. Without it, nothing is compared. */
  readonly originality?: Originality;
}

export const loadVideoTools = (client: ChatClient, originality?: Originality): VideoTools => (
  { client, prompts: loadVideoPrompts(), lessons: loadLessons(), ...(originality === undefined ? {} : { originality }) }
);

/** What he has to go on: what he remembers, and how his videos have done. */
export interface Memories {
  readonly memory: ShortTermMemory;
  readonly longTerm: LongTermMemory;
  /** In words (past-videos.ts). */
  readonly pastVideos: string;
}

/** What Mando has in mind when he sits down to write. */
export interface VideoSituation extends Memories {
  /** The content idea Kimi gave him for this video, or null. */
  readonly kimisIdea: string | null;
  /** His interests, and the facts he hasn't used in a video yet. */
  readonly interests?: ForVideos;
}

const NO_INTERESTS: ForVideos = { text: "", topics: [], facts: [] };

/** A video he has just written. */
interface NewVideo {
  readonly idea: string;
  readonly lessons: readonly string[];
  readonly list: ShotList;
  /** The thing he looked up that it's about, if any. */
  readonly about?: VideoAbout;
}

/** Finds the video of his that a new one is too much like: null if there's none, undefined if it can't be compared. */
export type Compare = (video: Pick<NewVideo, "idea" | "list">) => VideoInShort | null | undefined;

export type WrittenVideo =
  /** `tooMuchLike`: the one it's still too much like, or null. */
  | (NewVideo & { readonly ok: true; readonly tooMuchLike: VideoName | null })
  /** `unreachable`: the AI gave no reply at all, so it's worth trying again later. */
  | { readonly ok: false; readonly reason: string; readonly unreachable: boolean };

function checkIdea(text: string, lessons: readonly Lesson[]): Parsed<VideoIdea> {
  const parsed = parseWith(videoIdeaSchema, text);
  if (!parsed.ok) return parsed;
  const picked = parsed.response.lessons;
  const { maxLessons } = DIALS.video;
  if (picked.length > maxLessons) return { ok: false, reason: `You picked ${picked.length} lessons; the most is ${maxLessons}.` };
  const missing = picked.find((id) => !lessons.some((lesson) => lesson.id === id));
  if (missing !== undefined) return { ok: false, reason: `There's no lesson called "${missing}".` };
  return parsed;
}

/** A shot list he wrote, if it keeps to the menu and the limits. */
export function checkScript(text: string): Parsed<ShotList> {
  const parsed = parseWith(shotListSchema, text);
  const problem = parsed.ok ? checkShotList(parsed.response) : null;
  return problem === null ? parsed : { ok: false, reason: problem };
}

/** Writes the shot list for an idea he already has, with the given lessons in front of him. */
export function writeScript(client: ChatClient, file: PromptFile, idea: string, lessons: readonly Lesson[], situation: VideoSituation): Promise<Answer<ShotList>> {
  const read = lessons.map(({ title, text }) => `### ${title}\n\n${text}`).join("\n\n");
  const values = { idea, ...memories(situation), lessons: read === "" ? "" : `## What you just read about making videos\n\n${read}` };
  return ask(client, file, values, checkScript);
}

/** Why he has to think of something else. */
const tryAnother = ({ title }: ShotList, { title: other, idea }: VideoInShort): string =>
  `You just wrote "${title}", but it's a lot like "${other}", which you already have${idea === undefined ? "" : ` (${idea})`}. Leave that one, and come up with something else: another situation and another joke, not the same one told differently.`;

/** Writes a video, and another instead while `compare` finds it too much like one he has, as often as the dial says. */
export async function writeVideo(client: ChatClient, prompts: VideoPrompts, lessons: readonly Lesson[], situation: VideoSituation, compare: Compare = () => null): Promise<WrittenVideo> {
  let written = await writeOne(client, prompts, lessons, situation, "");
  for (let redos = 0; written.ok; redos++) {
    const other = compare(written);
    if (!other) return { ...written, tooMuchLike: null };
    const withWarning = { ...written, tooMuchLike: { filmedAt: other.filmedAt, title: other.title } };
    if (redos === DIALS.video.originality.redos) return withWarning;
    written = await writeOne(client, prompts, lessons, situation, tryAnother(written.list, other));
    // That came to nothing: he still has the one before.
    if (!written.ok) return withWarning;
  }
  return written;
}

/** One go at it: the idea, then the shot list. `tooAlike` says why his last one won't do, or is empty. */
async function writeOne(client: ChatClient, prompts: VideoPrompts, lessons: readonly Lesson[], situation: VideoSituation, tooAlike: string): Promise<(NewVideo & { readonly ok: true }) | Extract<WrittenVideo, { ok: false }>> {
  const { kimisIdea, interests = NO_INTERESTS } = situation;
  const choice = await ask(
    client,
    prompts.idea,
    {
      ...memories(situation),
      kimis_idea: kimisIdea === null ? "" : `Kimi's idea for this one: "${kimisIdea}". Use it, change it or ignore it.`,
      interests: interests.text,
      too_alike: tooAlike,
      most_lessons: String(DIALS.video.maxLessons),
      lessons: lessonList(lessons),
    },
    (text) => checkIdea(text, lessons),
  );
  if (!choice.ok) return choice;
  const { idea, lessons: picked, interest, fact } = choice.response;
  const about = aboutFrom(interests, interest, fact);
  // The fact goes along word for word, so it isn't told wrong from memory.
  const whole = about === null || about.fact === null ? idea : `${idea}\n\nSomething true you read, which it uses: ${about.fact}`;

  const script = await writeScript(client, prompts.script, whole, lessons.filter(({ id }) => picked.includes(id)), situation);
  return script.ok ? { ok: true, idea, lessons: picked, list: script.response, ...(about === null ? {} : { about }) } : script;
}

/** The placeholders that all his video prompts share. */
export const memories = ({ memory, longTerm, pastVideos }: Memories): { recent_memories: string; long_term_memories: string; past_videos: string } => ({
  recent_memories: memoryText(memory),
  long_term_memories: longTermText(longTerm),
  past_videos: pastVideos,
});
