// Mando writes a video (docs/design/instagram.md, "Learning to make content"),
// in two AI calls: first the idea and which lessons to read, then the shot list
// with only those lessons in front of him. Both prompts hold only what Mando
// himself remembers, plus the idea Kimi gave him.
//
// A reply that can't be used is asked for again with the reason. If the next
// one can't be used either, there's no video. A failing AI call never throws.

import { shotListSchema, videoIdeaSchema, type ShotList, type VideoIdea } from "@kimi-mando/shared";
import { checkShotList, DIALS } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { longTermText, type LongTermMemory } from "../memory/long-term";
import type { ShortTermMemory } from "../memory/short-term";
import { memoryText } from "../perception/common";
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
}

export const loadVideoTools = (client: ChatClient): VideoTools => ({ client, prompts: loadVideoPrompts(), lessons: loadLessons() });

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
}

export type WrittenVideo =
  | { readonly ok: true; readonly idea: string; readonly lessons: readonly string[]; readonly list: ShotList }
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

export async function writeVideo(client: ChatClient, prompts: VideoPrompts, lessons: readonly Lesson[], situation: VideoSituation): Promise<WrittenVideo> {
  const { kimisIdea } = situation;
  const choice = await ask(
    client,
    prompts.idea,
    {
      ...memories(situation),
      kimis_idea: kimisIdea === null ? "" : `Kimi's idea for this one: "${kimisIdea}". Use it, change it or ignore it.`,
      most_lessons: String(DIALS.video.maxLessons),
      lessons: lessonList(lessons),
    },
    (text) => checkIdea(text, lessons),
  );
  if (!choice.ok) return choice;
  const { idea, lessons: picked } = choice.response;

  const script = await writeScript(client, prompts.script, idea, lessons.filter(({ id }) => picked.includes(id)), situation);
  return script.ok ? { ok: true, idea, lessons: picked, list: script.response } : script;
}

/** The placeholders that all his video prompts share. */
export const memories = ({ memory, longTerm, pastVideos }: Memories): { recent_memories: string; long_term_memories: string; past_videos: string } => ({
  recent_memories: memoryText(memory),
  long_term_memories: longTermText(longTerm),
  past_videos: pastVideos,
});
