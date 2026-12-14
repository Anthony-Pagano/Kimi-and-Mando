// A made-up map of his interests, for the demo and for working on the map
// without a server: four weeks of looking things up, as the made-up day
// (mock-script.ts) opens. Written by hand; nothing is simulated.

import type { EpochMs, InterestMap, MapTopic } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { clockMinutes, MINUTE_MS } from "./mock-script";

/** A moment in Sydney: "12-08 20:37" is the 8th of December 2026. */
const at = (moment: string): EpochMs => Date.parse(`2026-${moment.replace(" ", "T")}:00+11:00`);

/** A time he looked it up. */
const rated = (moment: string, score: number, reason: string, about?: string): MapTopic["ratings"][number] => ({ at: at(moment), score, reason, ...(about === undefined ? {} : { about }) });

/** A topic with nothing to it but these. */
function topic(name: string, ratings: MapTopic["ratings"], more: Partial<MapTopic> = {}): MapTopic {
  return { name, from: null, status: "meh", score: ratings.at(-1)?.score ?? 0, hobby: null, ratings, milestones: [], facts: [], videos: [], items: [], ...more };
}

/** Oldest first. The scores go by the world's rules: one he gives an interest again counts for half, and one he leaves alone fades. */
const TOPICS: readonly MapTopic[] = [
  topic("skateboarding", [rated("11-11 15:10", 7, "It's walking, but you get to stand still."), rated("11-13 19:20", 7, "The falling part is a lot of the hobby, it turns out.", "how to fall")], {
    status: "faded",
    score: 5,
    milestones: [
      { at: at("11-11 15:10"), type: "kept", words: "I'm a skater now. I can feel it in my knees.", kimi: "Those are the knees we have. Please keep them." },
      { at: at("11-21 19:25"), type: "faded" },
    ],
    facts: ["Skateboards were first sold as a way to surf when the sea was flat."],
  }),
  topic("why cats knock things over", [rated("11-12 21:00", 5, "They do it for the attention. Respect. But that's all there is to it.")]),
  topic("lock picking", [
    rated("11-14 20:15", 8, "You sit down, you go click, and a door gives up. That's my kind of door."),
    rated("11-15 19:40", 8, "Every lock is a tiny argument and I'm winning.", "the simplest lock there is"),
    rated("11-17 20:05", 9, "I opened the bathroom. From the inside, but still."),
    rated("11-19 18:30", 8, "Spool pins are rude.", "pins that trick you"),
    rated("11-21 20:40", 9, "There are competitions. With CHAIRS."),
    rated("11-25 19:10", 9, "I could be the calm one in a heist film."),
    rated("11-28 21:00", 7, "Safes take four hours. Nobody has four hours.", "safes"),
    rated("12-02 20:20", 9, "Back to padlocks. Padlocks get me."),
    rated("12-06 19:30", 9, "My hands know things now. I don't, but they do.", "locks with a dial"),
  ], {
    status: "interest",
    score: 8.7,
    hobby: { since: at("11-21 20:40"), level: 3, levelName: "Into it", points: 265, nextAt: 400 },
    milestones: [
      { at: at("11-14 20:15"), type: "kept", words: "Kimi, I'm going to open things. Professionally.", kimi: "Start with the curtains." },
      { at: at("11-21 20:40"), type: "hobby" },
      { at: at("11-24 17:00"), type: "levelUp", level: 2 },
      { at: at("12-03 16:30"), type: "levelUp", level: 3 },
    ],
    facts: ["The oldest lock found so far is about 4,000 years old and made of wood.", "A lock picking contest is won in seconds, not minutes.", "Most padlocks have only four or five pins."],
    items: [
      { level: 2, words: "a see-through padlock on a little wooden stand", placedAt: at("11-27 18:00") },
      { level: 3, words: "a board with six locks in a row, the last one still shut", placedAt: at("12-05 18:00") },
    ],
    videos: [
      { title: "I locked myself out on purpose", upAt: at("11-24 17:00"), likes: 31, result: "decent" },
      { title: "Six locks, one nap", upAt: at("12-04 18:10"), likes: 9, result: "eh" },
      { title: "The lock is winning", upAt: at("12-08 18:00"), likes: null, result: null },
    ],
  }),
  topic("how vending machines work", [rated("11-16 14:20", 6, "I thought there was a person in there. It's better now that I know, and also worse.")], { from: "lock picking" }),
  topic("surfing", [rated("11-18 16:00", 3, "Up at five. In the cold. On purpose. No.", "when the waves are best")]),
  topic("sourdough", [rated("11-20 11:30", 8, "You leave it alone and it does the work. Finally."), rated("11-24 10:15", 6, "It needs feeding. Every day. So do I, and look how that goes.", "keeping a starter alive"), rated("12-02 10:10", 8, "I made a bread. It's flat, like me. I'm proud of both of us.")], {
    status: "dropped",
    score: 5.3,
    milestones: [
      { at: at("11-20 11:30"), type: "kept", words: "We have a starter now. His name is Doug.", kimi: "That's one more mouth in this flat." },
      { at: at("12-08 20:37"), type: "dropped", words: "I'm a stargazer now, Kimi. You do it lying down. LYING DOWN.", kimi: "It's outside, though. You did see that part?", other: "stargazing" },
    ],
    facts: ["Some bakeries use a starter that's over a hundred years old."],
    videos: [{ title: "My bread has a name", upAt: at("11-23 18:00"), likes: 4, result: "dead" }],
  }),
  topic("pickles", [rated("11-23 13:00", 7, "It's just waiting, with vinegar. I'm good at half of that.")], {
    from: "sourdough",
    milestones: [{ at: at("11-23 13:00"), type: "passed", words: "I could be a pickle guy.", kimi: "The fridge has one shelf left, and it's mine." }],
  }),
  topic("old keys", [rated("11-26 20:50", 8, "Each one opened a door that isn't there any more. That's a song."), rated("12-01 21:10", 8, "Castle keys are as long as my arm. Imagine the pockets.", "keys of castles")], {
    from: "lock picking",
    status: "interest",
    score: 6.3,
    milestones: [{ at: at("11-26 20:50"), type: "kept", words: "Old keys. Don't laugh. They've SEEN things.", kimi: "I'm not laughing. It's the first cheap one." }],
    facts: ["Some castle keys weigh more than a kilo."],
  }),
  topic("bonsai", [
    rated("11-27 12:00", 8, "A tree that stays in. Like me."),
    rated("11-29 12:30", 8, "You cut a bit, then you wait a year. Perfect pace."),
    rated("11-30 11:00", 9, "Somebody's tree is 800 years old and has never had a job."),
    rated("12-03 12:15", 8, "Wire. They wear wire. Very punk."),
    rated("12-05 13:40", 9, "Mine is called Doug as well.", "trees for beginners"),
  ], {
    status: "interest",
    score: 8.6,
    hobby: { since: at("12-05 13:40"), level: 1, levelName: "Curious", points: 25, nextAt: 60 },
    milestones: [
      { at: at("11-27 12:00"), type: "kept", words: "A tree, Kimi. A tiny one. It's basically furniture.", kimi: "Furniture doesn't die if you forget it." },
      { at: at("12-05 13:40"), type: "hobby" },
    ],
    facts: ["A bonsai can live longer than the same tree in a forest."],
  }),
  topic("crossword puzzles", [rated("11-28 10:20", 4, "It's homework with boxes.")]),
  topic("shipwrecks", [rated("12-01 21:40", 8, "Everything down there is just resting. Forever."), rated("12-04 20:10", 9, "There's one with a piano. Who plays it NOW?", "what's still on board")], {
    from: "old keys",
    status: "interest",
    score: 8.3,
    milestones: [{ at: at("12-01 21:40"), type: "kept", words: "I'm going to find a ship. From the couch.", kimi: "From the couch I can allow." }],
    facts: ["There may be three million shipwrecks at the bottom of the sea.", "A lost ship's clock once still showed the minute it went down."],
  }),
  topic("fish that glow in the dark", [rated("12-05 21:20", 6, "Great look. Terrible neighbourhood.")], { from: "shipwrecks" }),
  topic("deep-sea divers", [rated("12-07 20:30", 5, "A helmet like a fishbowl, and then you have to do things in it.")], { from: "shipwrecks" }),
  topic("stargazing", [rated("12-08 20:37", 8, "You lie on your back in the dark and it counts as a hobby.", "what you can see from a city")], {
    status: "interest",
    milestones: [{ at: at("12-08 20:37"), type: "kept", words: "I'm a stargazer now, Kimi. You do it lying down. LYING DOWN.", kimi: "It's outside, though. You did see that part?", other: "sourdough" }],
    facts: ["From a city you can still see four planets without a telescope."],
  }),
];

/** The map as it is when the made-up day opens. */
export function mockInterests({ mock }: Visuals): InterestMap {
  return { at: Date.parse(mock.firstMidnight) + clockMinutes(mock.opens.at) * MINUTE_MS, topics: TOPICS };
}
