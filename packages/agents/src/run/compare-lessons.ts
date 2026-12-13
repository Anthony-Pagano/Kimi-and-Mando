// `npm run compare-lessons`: do the lessons in prompts/content/ help? For a few
// moments in a made-up week, Mando picks an idea and some lessons, then writes
// the same idea twice: with those lessons, and without. Nothing is filmed or
// posted. It calls the real AI (about 12 short calls) and saves what he wrote
// in logs/. The key comes from OPENROUTER_API_KEY, or the .env at the repo root.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ShotList } from "@kimi-mando/shared";
import { createOpenRouterClient } from "../ai/client";
import { MODEL_SETTINGS } from "../config/model";
import { loadLessons } from "../content/lessons";
import { loadVideoPrompts, writeScript, writeVideo, type VideoSituation } from "../content/write-video";
import { EMPTY_LONG_TERM, rememberBig } from "../memory/long-term";
import { EMPTY_MEMORY, rememberAction, rememberThought } from "../memory/short-term";

const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const ENV_FILE = join(REPO_ROOT, ".env");

/** A moment, with what he did and said, what he thought, and his big moments. */
function moment(at: string, did: readonly string[], thought: readonly string[], big: readonly string[] = [], kimisIdea: string | null = null): VideoSituation {
  const time = Date.parse(at);
  return {
    memory: thought.reduce((memory, text) => rememberThought(memory, { at: time, text }), did.reduce((memory, text) => rememberAction(memory, { at: time, text }), EMPTY_MEMORY)),
    longTerm: big.reduce((memory, text) => rememberBig(memory, { at: time, text }), EMPTY_LONG_TERM),
    kimisIdea,
    pastVideos: "",
  };
}

const MOMENTS: Readonly<Record<string, VideoSituation>> = {
  "The morning after an eviction": moment(
    "2026-12-14T11:00:00+11:00",
    ["finished moving out", 'Kimi said "The boxes won\'t unpack themselves, love."', 'said "They might if we leave them."'],
    ["New place, same couch. I was only 12 coins short.", "Kimi's being quiet, which is worse than talking."],
    ["evicted: rent was 100 coins and you had 88"],
  ),
  "He talked his way out of a shift": moment(
    "2026-12-16T15:00:00+11:00",
    ["scrolled your phone for 2 hours", 'Kimi said "You could be at work by four. Your shirt\'s by the door."', 'said "Nice try. It\'s a resting day."', "napped"],
    ["She ironed it and everything. I feel a bit bad.", "I'll go tomorrow. Probably."],
  ),
  "An empty fridge and noodles again": moment(
    "2026-12-18T19:00:00+11:00",
    ["ate instant noodles", "checked your follower stats", "ate instant noodles"],
    ["That's five nights of noodles. I'm basically a chef.", "The fridge light is the only thing in there doing its job."],
  ),
  "Kimi gives him an idea": moment(
    "2026-12-19T13:00:00+11:00",
    ["finished a shift at the pizza shop", "had a shower", 'Kimi said "I\'ve got something for your next video."'],
    ["My feet hurt but I've got 31 coins, which is loads."],
    [],
    "Show people how you get ready for work, as if it's an extreme sport",
  ),
};

/** A shot list as a person would read it. */
function asText({ title, shots, caption }: ShotList): string {
  const words = shots.flatMap(({ line }) => line.split(/\s+/).filter(Boolean)).length;
  const lines = shots.map(({ pose, angle, face, line, onScreen, move, sound, speed }, i) => {
    const extras = [move !== "still" && move, sound !== "none" && sound, speed !== "normal" && speed].filter(Boolean).join(", ");
    return `${i + 1}. *${pose}, ${angle}, ${face}${extras ? `, ${extras}` : ""}* ${line === "" ? "(says nothing)" : `"${line}"`}${onScreen ? ` [on screen: ${onScreen}]` : ""}`;
  });
  return `**${title}** (${words} words)\n\n${lines.join("\n")}\n\nCaption: ${caption}`;
}

async function main(): Promise<void> {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const apiKey = process.env[MODEL_SETTINGS.apiKeyEnv];
  if (!apiKey) throw new Error(`No API key. Copy .env.example to .env and set ${MODEL_SETTINGS.apiKeyEnv}, or set it in your shell.`);
  const client = createOpenRouterClient(apiKey);
  const prompts = loadVideoPrompts();
  const lessons = loadLessons();

  const parts = await Promise.all(
    Object.entries(MOMENTS).map(async ([name, situation]) => {
      const taught = await writeVideo(client, prompts, lessons, situation);
      if (!taught.ok) return `## ${name}\n\nNo video: ${taught.reason}`;
      const untaught = await writeScript(client, prompts.script, taught.idea, [], situation);
      return [
        `## ${name}`,
        `**His idea:** ${taught.idea}`,
        `**Lessons he picked:** ${taught.lessons.join(", ") || "none"}`,
        `### Without lessons\n\n${untaught.ok ? asText(untaught.response) : `No video: ${untaught.reason}`}`,
        `### With lessons\n\n${asText(taught.list)}`,
      ].join("\n\n");
    }),
  );

  const report = `# Do the lessons help?\n\nWritten by ${MODEL_SETTINGS.model}.\n\n${parts.join("\n\n")}\n`;
  const logs = join(REPO_ROOT, "logs");
  mkdirSync(logs, { recursive: true });
  const file = join(logs, `${new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-")}-lessons.md`);
  writeFileSync(file, report);
  console.log(`${report}\nSaved in ${file}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
