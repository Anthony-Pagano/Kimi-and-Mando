// Demo: one scripted day of Mando's actions, printed as a log. Run it with
// `npm run day`.
//
// The script stands in for the AI, which arrives in step 3: it's a fixed list
// of requests, each at a Sydney time. Nothing here is simulation logic; the
// simulation decides whether each request is possible and what it does. The
// video he'd write is a fixed one too, and nothing checks it.

import type { ActionRequest, ShotList, WorldEvent, WorldState } from "@kimi-mando/shared";
import { startAction } from "../actions/start-action";
import { toSydneyTime } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { makeDraft, publishVideo, toPost } from "../content/videos";
import { createWorld } from "../world/create-world";
import { tick } from "../world/tick";

/** Start: Wednesday 16 December 2026, 07:00 Sydney time. Run for one day. */
const DEMO_START = Date.parse("2026-12-15T20:00:00Z");
const DEMO_START_MINUTE_OF_DAY = 7 * 60;
const DEMO_MINUTES = 24 * 60;

/** Mando's day, as the AI might choose it. Times are Sydney time. */
const SCRIPT: readonly (ActionRequest & { readonly at: string })[] = [
  { at: "07:00", action: "scrollPhone", minutes: 30 },
  { at: "07:30", action: "shower" },
  { at: "07:45", action: "eatFromFridge" },
  { at: "08:00", action: "workShift" },
  { at: "12:00", action: "cookMeal" },
  { at: "12:30", action: "watchTv", minutes: 60 },
  { at: "13:30", action: "filmContent" },
  { at: "15:30", action: "postContent" },
  { at: "15:35", action: "gamingMarathon", minutes: 180 },
  { at: "18:40", action: "cookMeal" },
  { at: "19:10", action: "doDishes" },
  { at: "19:30", action: "groceryRun" },
  { at: "20:30", action: "eatFromFridge" },
  { at: "20:45", action: "watchTv", minutes: 60 },
  { at: "21:45", action: "checkFollowerStats" },
  { at: "23:00", action: "sleep", minutes: 480 },
];

/** The video he makes of what he films. */
const VIDEO: ShotList = {
  title: "Me and my fridge",
  shots: [{ pose: "cooking", angle: "closeUp", face: "bored", line: "We need to talk.", onScreen: "", move: "still", sound: "none", speed: "normal" }],
  caption: "",
};

/** "HH:MM" as minutes after the demo's start (times before 07:00 are the next morning). */
function minutesAfterStart(at: string): number {
  const [hours = 0, minutes = 0] = at.split(":").map(Number);
  return (hours * 60 + minutes - DEMO_START_MINUTE_OF_DAY + DEMO_MINUTES) % DEMO_MINUTES;
}

function describe(event: WorldEvent): string {
  switch (event.type) {
    case "actionStarted":
      return `starts ${event.action} (${event.minutes} min)`;
    case "actionFinished":
      return `finishes ${event.action}`;
    case "statsChecked":
      return `checks stats: ${event.followers} followers (+${event.gained} since last check)`;
    case "videoFilmed":
      return `"${event.video.title}" is ready to post`;
    case "filmingFailed":
      return "the footage was no good";
    case "videoRefused":
      return `"${event.video.title}" was refused: ${event.reason}`;
    case "uploadFailed":
      return `"${event.video.title}" didn't go up`;
    case "videoSent":
      return `"${event.video.title}" is on its way up`;
    case "videoUp":
      return `"${event.video.title}" is on Instagram`;
    case "videoEdited":
      return `"${event.was}" is now "${event.video.title}"`;
    case "videoLeftAlone":
      return `"${event.video.title}" stays as it was`;
    case "videoBinned":
      return `"${event.video.title}" is in the bin`;
    case "contentPosted":
      return `post: ${event.outcome}, +${event.coins} coins, +${event.followers} followers`;
    case "videoResult":
      return `"${event.video.title}" did: ${event.outcome}, +${event.coins} coins`;
    case "videosAllDied":
      return `his last ${event.count} videos all died`;
    case "kimiActionStarted":
      return `Kimi starts ${event.action}`;
    case "kimiActionFinished":
      return `Kimi finishes ${event.action}`;
    case "itemFound":
      return `finds the ${event.item}${event.caughtKimi ? " and works out Kimi hid it" : ""}`;
    case "newWeek":
      return `a new week: Kimi has ${event.points} points`;
    case "rentPaid":
      return `rent taken: ${event.rent} coins, ${event.coinsLeft} left`;
    case "luckWeekRolled":
      return `(this is a ${event.week} week)`;
    case "luckEvent":
      return `${event.name}: ${event.coins > 0 ? "+" : ""}${event.coins} coins`;
    case "topicRated":
      return `gives ${event.topic} ${event.score} out of 10: ${event.reason}`;
    case "researchFailed":
      return `found nothing about ${event.topic}`;
    case "interestKept":
      return `${event.topic} is an interest now${event.instead === undefined ? "" : `, instead of ${event.instead}`}`;
    case "interestPassed":
      return `leaves ${event.topic} after all`;
    case "interestFaded":
      return `is over ${event.topic}`;
    case "hobbyStarted":
      return `${event.topic} is a hobby now`;
    case "hobbyLevel":
      return `${event.up ? "gets better" : "gets worse"} at ${event.topic}: "${event.name}"`;
    case "itemAsked":
      return `asks for something for ${event.hobby}: ${event.words} (${event.price} coins)`;
    case "itemArrived":
      return `has something new in the flat: ${event.words}`;
    case "itemNotMade":
      return `won't get this after all: ${event.words}`;
    case "evicted":
      return `evicted: ${event.coinsTaken} coins taken, ${event.followersLost} followers lost`;
  }
}

function status(world: WorldState): string {
  const n = world.mando.needs;
  const r = Math.round;
  return (
    `hunger ${r(n.hunger)}, clean ${r(n.cleanliness)}, energy ${r(n.energy)}, boredom ${r(n.boredom)}` +
    ` | coins ${world.coins}, mess ${world.apartment.mess.toFixed(1)}, fridge ${world.apartment.fridge.meals}`
  );
}

function log(world: WorldState, text: string): void {
  console.log(`${toSydneyTime(world.time).label}  ${text.padEnd(48)} ${status(world)}`);
}

let world = createWorld(DEMO_START);
let next = 0;
log(world, "the day begins");

for (let elapsed = 0; elapsed <= DEMO_MINUTES; elapsed += DIALS.time.tickMinutes) {
  // When Mando is free and the script's next request is due, ask for it.
  const request = SCRIPT[next];
  if (request !== undefined && world.mando.activity === null && elapsed >= minutesAfterStart(request.at)) {
    next++;
    const result = startAction(world, request);
    if (result.ok) {
      world = result.world;
      log(world, describe(result.event));
    } else {
      log(world, `can't ${request.action}: ${result.reason}`);
    }
  }
  if (elapsed === DEMO_MINUTES) break;

  const step = tick(world);
  world = step.world;
  for (const event of step.events) log(world, describe(event));
  const video = world.content.footage !== null ? makeDraft(world, VIDEO) : toPost(world) !== null ? publishVideo(world, Math.random) : null;
  if (video === null) continue;
  world = video.world;
  for (const event of video.events) log(world, describe(event));
}

log(world, "the day ends");
