// World events as short past-tense lines: as Mando sees them (for his memory),
// as Kimi sees them (for hers), and in full for the run log.
// Mando never learns about her points or that she hid something; Kimi never
// learns whether he worked out she hid it, unless he says so.

import type { KimiActionName, LuckEventName, MandoActionName, WorldEvent, WorldState } from "@kimi-mando/shared";
import { findTopic, isAsleep } from "@kimi-mando/sim";
import { paidText, resultText, viewsText } from "../content/results-in-words";
import { plural } from "../perception/common";
import { scoreText } from "../perception/interests-in-words";

/** Kimi's finished actions that Mando notices when he's home and awake. */
const KIMI_SEEN_DONE: Partial<Record<KimiActionName, string>> = {
  tidyApartment: "Kimi tidied the apartment",
  prepMeal: "Kimi prepped a meal for you",
  setUpCamera: "Kimi set up the camera for you",
  layOutWorkStuff: "Kimi laid out your work clothes",
  makePlan: "Kimi made a plan for you",
  prepareContentIdea: "Kimi came up with a content idea for you",
  // Her own fun ends as he walks in, so this is the only way he ever knows.
  playHisGame: "you walked in on Kimi playing your game",
  danceAround: "you walked in on Kimi dancing around the living room",
  napOnHisBed: "you walked in on Kimi napping on your bed",
};

/**
 * What just happened to Mando, as he'd tell it ("you") and as Kimi sees it ("he").
 * Never the word "luck": to them it's just something that happened. `n` is the
 * number of coins, always positive.
 */
const HAPPENED: Readonly<Record<LuckEventName, { readonly you: (n: number) => string; readonly him: (n: number) => string }>> = {
  findsMoneyInCouch: { you: (n) => `found ${n} coins down the back of the couch`, him: (n) => `found ${n} coins down the back of the couch` },
  friendPaysBackDebt: { you: (n) => `a mate paid back the ${n} coins he owed you`, him: (n) => `got ${n} coins back from a mate who owed him` },
  sellsOldItemOnline: { you: (n) => `sold some old stuff online for ${n} coins`, him: (n) => `sold some old stuff online for ${n} coins` },
  scratchieWin: { you: (n) => `won ${n} coins on a scratchie`, him: (n) => `won ${n} coins on a scratchie` },
  giftMoneyFromFamily: { you: (n) => `family sent you ${n} coins out of the blue`, him: (n) => `got ${n} coins from his family out of the blue` },
  taxRefund: { you: (n) => `a tax refund of ${n} coins came through`, him: (n) => `got a tax refund of ${n} coins` },
  parkingFine: { you: (n) => `got a parking fine: ${n} coins gone`, him: (n) => `got a parking fine: ${n} coins gone` },
  crackedPhoneScreen: { you: (n) => `cracked your phone screen: ${n} coins to fix it`, him: (n) => `cracked his phone screen: ${n} coins to fix it` },
  surprisePhoneBill: { you: (n) => `a surprise phone bill took ${n} coins`, him: (n) => `got a surprise phone bill for ${n} coins` },
};

/** "+3", "-3". */
const signed = (n: number): string => (n < 0 ? String(n) : `+${n}`);

/** What an eviction took, in a live game without any followers: those are real people. */
const evictionCosts = (coinsTaken: number, followersLost: number, who: { readonly his: string; readonly he: string }): string =>
  `all ${coinsTaken} of ${who.his} coins went as back rent, ${followersLost === 0 ? "and the fridge is empty" : `the fridge is empty, and ${who.he} lost ${followersLost} followers`}`;

/** What he and Kimi said to each other about a new interest: `he` and `she` as the one remembering it calls them. */
const exchange = ({ words, kimi }: { readonly words: string; readonly kimi: string }, he: string, she: string): string =>
  `${he} said "${words}"${kimi === "" ? "" : `, ${she} said "${kimi}"`}`;

/** What he did for a hobby, once he's done. `kimi` is what the one remembering it calls her. */
function hobbyDone(action: MandoActionName, hobby: string, kimi: "you" | "Kimi"): string {
  if (action === "hobbyTrip") return `went out for a while to do some ${hobby}`;
  return action === "teachKimi" ? `taught ${kimi} a bit of ${hobby}` : `practised ${hobby}`;
}

/** The events about Mando himself, worded without a subject ("started workShift"). */
function mandoOwn(event: WorldEvent, whose: "your" | "his" = "his"): string | null {
  switch (event.type) {
    case "actionStarted":
      return `started ${event.action}${event.hobby === undefined ? "" : `: ${event.hobby}`} (${event.minutes} min)`;
    case "actionFinished":
      return event.hobby === undefined ? `finished ${event.action}` : hobbyDone(event.action, event.hobby, "Kimi");
    case "hobbyStarted":
      return `stuck with ${event.topic} for so long that it's a hobby now`;
    case "hobbyLevel":
      return event.up ? `got better at ${event.topic}: "${event.name}" now` : `let ${event.topic} slide: back to "${event.name}"`;
    case "itemAsked":
      return `asked for something to go with ${event.hobby}: ${event.words} (${event.price} coins)`;
    case "videoFilmed":
      return `filmed a video: "${event.video.title}"`;
    case "videoRefused":
      return `filmed "${event.video.title}", but Instagram wouldn't take it: ${event.reason}`;
    case "uploadFailed":
      return `tried to post "${event.video.title}", but the upload failed`;
    case "videoSent":
      return `posted "${event.video.title}": it's on its way up`;
    case "videoUp":
      return `posted "${event.video.title}": it's up on Instagram`;
    case "videoEdited":
      return event.was === event.video.title ? `edited "${event.was}"` : `edited "${event.was}": it's called "${event.video.title}" now`;
    case "videoLeftAlone":
      return `went through "${event.video.title}" and left it as it was`;
    case "videoBinned":
      return `filmed "${event.video.title}", then binned it`;
    case "contentPosted":
      return `posted "${event.video.title}": ${event.outcome}, ${paidText(event.coins, event.capped, whose)}, +${event.followers} followers`;
    case "statsChecked":
      return `checked stats: ${event.followers} followers, ${signed(event.gained)} since the last check`;
    case "itemFound":
      return `found the ${event.item}`;
    case "topicRated":
      return `looked up ${event.topic}${event.about === undefined ? "" : ` (${event.about})`}: ${scoreText(event.score)} out of 10, "${event.reason}"`;
    case "researchFailed":
      return event.why === "noInternet" ? `tried to look up ${event.topic}, but the internet was down` : `looked up ${event.topic} and found nothing good`;
    case "interestFaded":
      return `lost interest in ${event.topic}`;
    default:
      return null;
  }
}

/** The event as Mando experiences it, or null if he doesn't notice it. `world` is the world after it. */
export function eventForMando(event: WorldEvent, world: WorldState): string | null {
  switch (event.type) {
    case "rentPaid":
      return `rent came out: ${event.rent} coins, you have ${event.coinsLeft} left`;
    case "evicted":
      return `you couldn't pay the rent and got evicted: ${evictionCosts(event.coinsTaken, event.followersLost, { his: "your", he: "you" })}`;
    case "luckEvent":
      return HAPPENED[event.name].you(Math.abs(event.coins));
    case "luckWeekRolled":
      return null;
    case "filmingFailed":
      return "the footage was no good, so there's no video";
    case "videoResult":
      return `your video "${event.video.title}": ${resultText(event, "your")}`;
    case "videosAllDied":
      return `your last ${event.count} videos all died`;
    case "statsChecked": {
      const videos = (event.videos ?? []).map(({ video, views, likes }) => `; "${video.title}" has ${viewsText(views)}${likes === null ? "" : `, ${plural(likes, "like")}`}`);
      return `${mandoOwn(event) ?? ""}${videos.join("")}`;
    }
    case "topicRated": {
      const read = findTopic(world, event.topic)?.summary ?? "";
      return `${mandoOwn(event) ?? ""}${read === "" ? "" : `. What you read: ${read}`}`;
    }
    case "interestKept":
      return `took up ${event.topic}${event.instead === undefined ? "" : ` and gave up ${event.instead} for it`}: ${exchange(event, "you", "Kimi")}`;
    case "itemArrived":
      return `what you asked for turned up, for ${event.hobby}: ${event.words}`;
    case "itemNotMade":
      return `got your ${event.price} coins back: what you asked for, for ${event.hobby}, couldn't be made: ${event.words}`;
    case "interestPassed":
      return `nearly took up ${event.topic}, but left it: ${exchange(event, "you", "Kimi")}`;
  }
  if (event.type === "itemFound") return event.caughtKimi ? `found the ${event.item}, and worked out Kimi hid it` : `found the ${event.item}`;
  if (event.type === "kimiActionFinished") {
    const seen = world.mando.location !== "away" && !isAsleep(world);
    return seen ? (KIMI_SEEN_DONE[event.action] ?? null) : null;
  }
  return mandoOwn(event, "your");
}

/** The event as Kimi experiences it, or null if it isn't worth remembering. */
export function eventForKimi(event: WorldEvent): string | null {
  switch (event.type) {
    case "actionFinished":
      return `Mando ${event.hobby === undefined ? `finished ${event.action}` : hobbyDone(event.action, event.hobby, "you")}`;
    case "kimiActionStarted":
      return `you started ${event.action}`;
    case "kimiActionFinished":
      return `you finished ${event.action}`;
    case "newWeek":
      return `a new week began: you have ${event.points} points`;
    case "rentPaid":
      return `rent came out: Mando has ${event.coinsLeft} coins left`;
    case "evicted":
      return `Mando couldn't pay the rent and was evicted: ${evictionCosts(event.coinsTaken, event.followersLost, { his: "his", he: "he" })}`;
    case "luckEvent":
      return `Mando ${HAPPENED[event.name].him(Math.abs(event.coins))}`;
    case "luckWeekRolled":
      return null;
    // What it's called and what's in it are his until it's up.
    case "videoFilmed":
      return "Mando filmed a video";
    case "videoRefused":
      return "Mando tried to post a video, but Instagram wouldn't take it";
    case "uploadFailed":
      return "Mando tried to post a video, but the upload failed";
    case "videoSent":
      return "Mando posted a video: it's on its way up";
    case "videoBinned":
      return "Mando filmed a video, then binned it";
    // She sees him at his desk, but not what he changed.
    case "videoEdited":
    case "videoLeftAlone":
      return null;
    case "filmingFailed":
      return "Mando's footage was no good, so there's no video";
    case "itemFound":
      return `Mando found the ${event.item}`;
    case "videoResult":
      return `Mando's video "${event.video.title}": ${resultText(event, "his")}`;
    case "videosAllDied":
      return `Mando's last ${event.count} videos all died`;
    // What he thought of it is his, until he says it.
    case "topicRated":
      return `Mando looked up ${event.topic} on his computer`;
    case "interestKept":
      return `Mando took up ${event.topic}${event.instead === undefined ? "" : ` and gave up ${event.instead} for it`}: ${exchange(event, "he", "you")}`;
    case "interestPassed":
      return `Mando nearly took up ${event.topic}, but left it: ${exchange(event, "he", "you")}`;
    case "itemArrived":
      return `something new turned up in the flat for Mando's ${event.hobby}: ${event.words}`;
    case "itemNotMade":
      return `Mando got his ${event.price} coins back: what he asked for, for ${event.hobby}, couldn't be made: ${event.words}`;
    case "statsChecked":
      return `Mando checked his stats: ${event.followers} followers, ${signed(event.gained)} since the last check`;
    default: {
      const own = mandoOwn(event);
      return own === null ? null : `Mando ${own}`;
    }
  }
}

/** The event in full, for the person reading the log. */
export function eventForLog(event: WorldEvent): string {
  switch (event.type) {
    case "kimiActionStarted":
      return `Kimi started ${event.action}`;
    case "kimiActionFinished":
      return `Kimi finished ${event.action}`;
    case "newWeek":
      return `a new week began: Kimi has ${event.points} points`;
    case "rentPaid":
      return `rent paid: ${event.rent} coins taken, ${event.coinsLeft} left`;
    case "evicted":
      return `EVICTED: ${event.coinsTaken} coins taken as back rent${event.followersLost === 0 ? "" : `, ${event.followersLost} followers lost`}`;
    case "videoResult":
    case "videosAllDied":
    case "itemArrived":
    case "itemNotMade":
      return eventForKimi(event) ?? event.type;
    case "interestKept":
    case "interestPassed":
      return `Mando ${event.type === "interestKept" ? `took up ${event.topic}${event.instead === undefined ? "" : ` instead of ${event.instead}`}` : `left ${event.topic} after all`}: ${exchange(event, "he", "Kimi")}`;
    case "filmingFailed":
      return "Mando's footage was no good";
    case "luckWeekRolled":
      return `(luck) this is a ${event.week} week`;
    case "luckEvent":
      return `(luck) ${event.name}: ${event.coins > 0 ? "+" : ""}${event.coins} coins`;
    case "itemFound":
      return `Mando found the ${event.item} (${event.searching ? "searching" : "by chance"})${event.caughtKimi ? ", and worked out Kimi hid it" : ""}`;
    default:
      return `Mando ${mandoOwn(event) ?? event.type}`;
  }
}
