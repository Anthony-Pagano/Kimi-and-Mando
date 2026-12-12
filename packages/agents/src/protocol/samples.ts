// A short scripted run (no AI) recorded as the messages a viewer receives. It
// fills docs/design/protocol-samples/hello.json and updates.jsonl, which the
// viewer can build against before the server exists. A test keeps them fresh.

import type { ServerMessage } from "@kimi-mando/shared";
import { createWorld, seededRandom } from "@kimi-mando/sim";
import { fakeVideoTools, scriptedClient, videoReply } from "../brain/fake-client";
import { runBoth } from "../brain/run-both";
import { loadPrompt } from "../prompt/load-prompt";
import { KIMI_PLACEHOLDERS, MANDO_PLACEHOLDERS, parsePromptFile, REFLECTION_PLACEHOLDERS } from "../prompt/prompt-file";
import { createFeed } from "./feed";

type Update = Extract<ServerMessage, { type: "update" }>;
type Hello = Extract<ServerMessage, { type: "hello" }>;

/** Sunday 20 Dec 2026, 21:00 Sydney: three hours before rent is due. */
const SAMPLE_START = Date.parse("2026-12-20T10:00:00Z");
const SAMPLE_HOURS = 3.5;
const SAMPLE_SEED = 7;
/** Enough to make rent, so the sample shows the usual Monday rather than an eviction. */
const SAMPLE_COINS = 130;

const say = (reply: Record<string, unknown>) => JSON.stringify(reply);

// Each list is used in order; the last reply repeats.
const MANDO_SCRIPT = [
  say({ thought: "She's going to bring up rent. I've got it this week, for once.", speech: "Yeah, yeah. It's covered.", action: "talkToKimi", mood: "smug" }),
  say({ thought: "Might as well post something while I'm on a roll.", speech: "", action: "postContent", mood: "excited" }),
  say({ thought: "Right, nothing filmed. Scroll it is.", speech: "", action: "scrollPhone", minutes: 30, mood: "bored" }),
  say({ thought: "One episode, then bed.", speech: "", action: "watchTv", minutes: 60 }),
  say({
    thought: "Done. Rent's in the jar.",
    speech: "Night, Kimi.",
    action: "sleep",
    minutes: 480,
    mood: "smug",
    // Read at the rent deadline, when he writes his weekly reflection.
    reflection: "Made rent without breaking a sweat, mostly. Kimi fussed all week, but she wasn't wrong.",
  }),
];
const KIMI_SCRIPT = [
  say({ thought: "Rent's at midnight. Does he actually have it?", speech: "Rent's due at midnight. You've got it?", action: "talkToMando", mood: "calm" }),
  say({ thought: "Tomorrow needs a plan, or it'll be Sunday night again.", speech: "Monday: one shift, then film something.", action: "makePlan", mood: "calm" }),
  say({
    thought: "Nothing more to do tonight.",
    speech: "",
    action: "wait",
    reflection: "He made it, but only because Sunday scared him. Next week the plan starts on Monday.",
  }),
];

const scripted = (script: readonly string[]) => scriptedClient((call) => script[Math.min(call, script.length - 1)] ?? "");

/** The messages a viewer connecting after a scripted Sunday night would have received. */
export async function sampleRun(): Promise<{ hello: Hello; updates: Update[] }> {
  const world = { ...createWorld(SAMPLE_START), coins: SAMPLE_COINS };
  const feed = createFeed("fastForward");
  const result = await runBoth(world, {
    minutes: SAMPLE_HOURS * 60,
    mandoClient: scripted(MANDO_SCRIPT),
    kimiClient: scripted(KIMI_SCRIPT),
    mandoPrompt: parsePromptFile(loadPrompt("mando"), MANDO_PLACEHOLDERS),
    kimiPrompt: parsePromptFile(loadPrompt("kimi"), KIMI_PLACEHOLDERS),
    mandoReflectionPrompt: parsePromptFile(loadPrompt("reflection-mando"), REFLECTION_PLACEHOLDERS),
    kimiReflectionPrompt: parsePromptFile(loadPrompt("reflection-kimi"), REFLECTION_PLACEHOLDERS),
    videos: fakeVideoTools(videoReply("Night five of noodles")),
    random: seededRandom(SAMPLE_SEED),
    onTick: feed.tick,
    onEvent: feed.event,
    onTurn: (who, record, w, spoken) => feed.turn(who, record, spoken, w),
    onReflection: (record) => feed.reflection(record),
  });
  const last = feed.flush();
  const updates = [...feed.take(), ...(last === null ? [] : [last])];
  return { hello: feed.hello(result.world), updates };
}
