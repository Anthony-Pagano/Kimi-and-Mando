// Scripted agents for `npm run server -- --scripted`: they go round a fixed
// list of replies instead of calling the AI, so the viewer can be tested end to
// end for free. Some choices will be refused by the world (a shift at the wrong
// moment, say); that's fine, and shows refusals too. Every reply also carries a
// reflection, used when it's asked for one at the rent deadline.

import { loadInterestTools, loadPromptSet, loadVideoTools, type ChatClient, type WebSearch } from "@kimi-mando/agents";
import type { Agents } from "./game";

const line = (reply: Record<string, unknown>) => JSON.stringify(reply);

export const MANDO_SCRIPT: readonly string[] = [
  line({ thought: "Five more minutes of this.", speech: "", action: "scrollPhone", minutes: 30, mood: "bored", reflection: "Same old week, honestly." }),
  line({ thought: "She's hovering again.", speech: "What's up, Kimi?", action: "talkToKimi", mood: "smug", reflection: "Kimi was on me all week." }),
  line({ thought: "Fine. One shift.", speech: "Alright, alright, I'm going.", action: "workShift", mood: "guilty", reflection: "Did a shift. Felt good, weirdly." }),
  line({ thought: "Content time.", speech: "", action: "filmContent", mood: "excited", reflection: "Filmed something decent for once." }),
  line({ thought: "That ending needs work.", speech: "", action: "editVideo", minutes: 30, mood: "smug", reflection: "Spent ages on one video. Worth it." }),
  line({ thought: "Let's see if it hits.", speech: "", action: "postContent", mood: "excited", reflection: "Posted. Nobody watched. Classic." }),
  line({ thought: "Sun's out. So am I.", speech: "Going to the beach. Back later.", action: "beachTrip", minutes: 90, mood: "excited", reflection: "There was a beach day. Worth it." }),
  line({ thought: "What do bees even do all day?", speech: "", action: "research", topic: "beekeeping", about: "what bees do all day", again: true, mood: "excited", reflection: "Got into bees. Didn't see that coming." }),
  line({ thought: "I need the gear.", speech: "", action: "requestItem", topic: "beekeeping", about: "a small wooden beehive with a crooked lid", mood: "smug", reflection: "Ordered a beehive. For indoors." }),
  line({ thought: "Queen bee energy.", speech: "", action: "practiseHobby", topic: "beekeeping", mood: "excited", reflection: "Beekeeping on a couch. It's a start." }),
  line({ thought: "Real bees this time.", speech: "Off to see some bees!", action: "hobbyTrip", topic: "beekeeping", mood: "excited", reflection: "Met actual bees. They were busy." }),
  line({ thought: "She'll love this.", speech: "Sit down, Kimi. Bees.", action: "teachKimi", topic: "beekeeping", mood: "smug", reflection: "Taught Kimi about bees. She took notes." }),
  line({ thought: "Couch.", speech: "", action: "watchTv", minutes: 60, mood: "bored", reflection: "Mostly the couch, if I'm honest." }),
  line({ thought: "Just looking. Probably.", speech: "Popping out to the shops.", action: "shoppingSpree", mood: "smug", reflection: "Went shopping. Lunch was good, at least." }),
  line({ thought: "Quick nap.", speech: "", action: "nap", minutes: 30, mood: "bored", reflection: "Slept a lot. No regrets." }),
  line({ thought: "One go on the claw machine.", speech: "Off to the arcade!", action: "arcadeTrip", minutes: 60, mood: "excited", reflection: "The arcade ate my coins again." }),
];

export const KIMI_SCRIPT: readonly string[] = [
  line({ thought: "Start gently.", speech: "Morning! Big day?", action: "talkToMando", mood: "calm", reflection: "He tried a little. I'll take it." }),
  line({ thought: "Let him be for a bit.", speech: "", action: "wait", mood: "calm", reflection: "Patience is all I have left." }),
  line({ thought: "He's out. Nobody has to know.", speech: "", action: "playHisGame", mood: "calm", reflection: "I had a little fun too, when he was out." }),
  line({ thought: "Praise the small stuff.", speech: "That was actually great.", action: "encourageOrPraise", cheer: "beekeeping", mood: "calm", reflection: "Praise works better than pushing." }),
  line({ thought: "He needs a plan.", speech: "Shift at two, film at six.", action: "makePlan", mood: "calm", reflection: "Plans help, when he reads them." }),
  line({ thought: "An empty living room. Music on.", speech: "", action: "danceAround", mood: "calm", reflection: "I danced. I needed that." }),
  line({ thought: "Just resting my eyes.", speech: "", action: "napOnHisBed", mood: "calm", reflection: "His bed is far too comfortable." }),
  line({ thought: "Ugh, again.", speech: "Rent, Mando. Rent.", action: "talkToMando", mood: "frustrated", reflection: "Sunday again, and here we are." }),
];

/** His videos. Each reply does for all five questions: the idea, the shot list, what to do with a draft, whether it may go up, and his note about how one did. */
export const VIDEO_SCRIPT: readonly string[] = [
  line({
    idea: "He reviews his empty fridge.", lessons: [], decision: "change", ok: true, reason: "", note: "Open with the fridge light. People like the light.",
    title: "Reviewing my empty fridge", caption: "Two stars. #fridge",
    shots: [
      { pose: "cooking", angle: "medium", line: "Welcome to my fridge. It's just the light.", move: "slowZoom" },
      { pose: "couchTalk", angle: "closeUp", face: "smug", line: "Two stars. The light was nice.", sound: "drumHit" },
    ],
  }),
];

/** Looking things up. One reply does for all of it: the headlines, what the pages say, his score, what he and Kimi say about it, and what he decides. */
export const INTEREST_SCRIPT: readonly string[] = [
  line({
    topics: ["a giant pumpkin", "a lost penguin"],
    summary: "Bees dance to tell each other where the flowers are.", facts: [{ text: "A bee visits thousands of flowers in a day.", page: 1 }],
    score: 8, reason: "They dance instead of having meetings. I get it.", from: null,
    want: true, words: "Kimi, I'm a bee guy now. They dance directions.", instead: null, speech: "Bees also work all day, Mando.", keep: true,
  }),
];

/** Finds the same made-up page every time, without asking anybody. */
const scriptedSearch: WebSearch = { available: () => true, search: async () => [{ url: "https://example.org/bees", title: "Bees", text: "Bees dance to tell each other where the flowers are." }] };

/** Both agents, scripted, with the real prompts (the prompts are built as usual, just never sent). */
export function scriptedAgents(): Agents {
  // Keeps no prompts (unlike the test helpers), so a long-running server doesn't grow.
  const round = (script: readonly string[]): ChatClient => {
    let call = 0;
    return { complete: async () => script[call++ % script.length] ?? "" };
  };
  return { ...loadPromptSet(), mandoClient: round(MANDO_SCRIPT), kimiClient: round(KIMI_SCRIPT), videos: loadVideoTools(round(VIDEO_SCRIPT)), interests: loadInterestTools(round(INTEREST_SCRIPT), scriptedSearch) };
}
