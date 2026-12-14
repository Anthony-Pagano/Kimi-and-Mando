// What Mando makes of something he has read (docs/design/interests.md): he
// rates it, and after a 7 or more he may want it on his list. Then he tells
// Kimi, she answers, and he decides. Up to four AI calls, one after the other.
//
// Nothing is settled until they've all answered: if the AI can't be reached
// halfway, the world stays as it was and all of it comes again later. Kimi's
// answer is the exception, as he can make up his mind without it.
//
// Privacy: her call gets the topic, what he said out loud and her own memories,
// never his score, his reason or what exactly he typed in.

import { keepSchema, nudgeSchema, ratingSchema, wantSchema, type Findings, type Reading, type Topic, type WantResponse, type WorldState } from "@kimi-mando/shared";
import { currentScore, DIALS, findTopic, interestsOf, keepInterest, mandoCanHear, passOnInterest, rateTopic, whyNotKeep, type StepResult } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { ask, type Answer } from "../content/ask";
import { longTermText, type LongTermMemory } from "../memory/long-term";
import type { ShortTermMemory } from "../memory/short-term";
import { memoryText, whenValues } from "../perception/common";
import { interestLinesForKimi, interestList, scoreText } from "../perception/interests-in-words";
import { parseWith, type Parsed } from "../response/parse-response";
import type { InterestPrompts } from "./interest-prompts";

/** What one of them remembers. */
export interface Mind {
  readonly memory: ShortTermMemory;
  readonly longTerm: LongTermMemory;
}

const memories = ({ memory, longTerm }: Mind) => ({ recent_memories: memoryText(memory), long_term_memories: longTermText(longTerm) });
const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();
const tooLong = (text: string, most: number): boolean => oneLine(text).split(" ").length > most;

/** What he read, as he sees it. */
const read = ({ summary, facts }: Findings): string => [summary, ...facts.map(({ text }) => `- ${text}`)].filter((line) => line !== "").join("\n");

/** What he thought of it the last time, or nothing. */
function earlier(topic: Topic | undefined, world: WorldState): string {
  const last = topic?.ratings.at(-1);
  if (topic === undefined || last === undefined) return "";
  if (topic.status === "interest") return `It's one of your interests, and you give it ${scoreText(currentScore(topic, world.time))} by now. Score what you read this time.`;
  return `You've looked it up before, and gave it ${scoreText(last.score)}: "${last.reason}"`;
}

/** Rates what he has just read, and settles whether it's one of his interests. Never throws. */
export async function makeUpHisMind(client: ChatClient, prompts: InterestPrompts, world: WorldState, { topic: name, about }: Reading, findings: Findings, mando: Mind, kimi: Mind): Promise<Answer<StepResult>> {
  const { reasonMaxWords, saidMaxWords, most, score: { keepFrom } } = DIALS.interests;
  const what = { topic: about === null ? name : `${name}: ${about}`, findings: read(findings) };
  const known = findTopic(world, name);
  const rating = await ask(client, prompts.rate, { ...what, earlier: earlier(known, world), interests: interestList(world), ...memories(mando) }, (text) => {
    const parsed = parseWith(ratingSchema, text);
    return parsed.ok && tooLong(parsed.response.reason, reasonMaxWords) ? { ok: false, reason: `Your reason is too long: at most ${reasonMaxWords} words.` } : parsed;
  });
  if (!rating.ok) return rating;
  const verdict = { ...rating.response, reason: oneLine(rating.response.reason) };
  const rated = rateTopic(world, verdict);
  const settled: Answer<StepResult> = { ok: true, response: rated };
  if (known?.status === "interest" || verdict.score < keepFrom) return settled;

  // With a full list there has to be one he likes less, or there's nothing to ask.
  const list = interestsOf(rated.world);
  const full = list.length >= most;
  const canGo = full ? list.filter((other) => whyNotKeep(rated.world, name, other.name) === null) : [];
  if (full && canGo.length === 0) return settled;
  const room = full
    ? `You have ${most}, the most you can. To take this one up you have to give one up: ${canGo.map((other) => other.name).join(", ")}.`
    : `You have room for ${most - list.length} more.`;

  const asked = { ...what, score: String(verdict.score), reason: verdict.reason, interests: interestList(rated.world), ...memories(mando) };
  const checkWant = (text: string): Parsed<WantResponse> => {
    const parsed = parseWith(wantSchema, text);
    if (!parsed.ok || !parsed.response.want) return parsed;
    const { words, instead } = parsed.response;
    if (words === "") return { ok: false, reason: "Say something to Kimi about it, in \"words\"." };
    if (tooLong(words, saidMaxWords)) return { ok: false, reason: `What you say is too long: at most ${saidMaxWords} words.` };
    const problem = whyNotKeep(rated.world, name, full ? instead : null);
    return problem === null ? parsed : { ok: false, reason: problem };
  };
  const want = await ask(client, prompts.want, { ...asked, room }, checkWant);
  if (!want.ok) return want.unreachable ? want : settled;
  if (!want.response.want) return settled;
  const words = oneLine(want.response.words);
  const instead = full ? want.response.instead : null;

  const nudge = mandoCanHear(world) ? await askKimi(client, prompts, rated.world, name, words, kimi) : "";
  // If she says nothing, there's nothing to think over.
  const keep = nudge === "" ? null : await ask(client, prompts.decide, { ...asked, room: instead === null ? "" : `You'd give up ${instead} for it.`, words, kimi: nudge }, (text) => parseWith(keepSchema, text));
  if (keep !== null && !keep.ok && keep.unreachable) return keep;
  const kept = keep === null || !keep.ok || keep.response.keep;
  const last = kept ? keepInterest(rated.world, name, { words, kimi: nudge }, instead) : passOnInterest(rated.world, name, { words, kimi: nudge });
  return { ok: true, response: { world: last.world, events: [...rated.events, ...last.events] } };
}

/** What Kimi says about it: "" if she has nothing to add, or no answer came. The world she gets this from has the topic among the ones he looked up, which she may know. */
async function askKimi(client: ChatClient, prompts: InterestPrompts, world: WorldState, topic: string, words: string, kimi: Mind): Promise<string> {
  const { saidMaxWords } = DIALS.interests;
  const answer = await ask(client, prompts.kimi, { ...whenValues(world), money: String(world.coins), topic, interests: interestLinesForKimi(world).join("\n"), words, ...memories(kimi) }, (text) => {
    const parsed = parseWith(nudgeSchema, text);
    return parsed.ok && tooLong(parsed.response.speech, saidMaxWords) ? { ok: false, reason: `That's too long: at most ${saidMaxWords} words.` } : parsed;
  });
  return answer.ok ? oneLine(answer.response.speech) : "";
}
