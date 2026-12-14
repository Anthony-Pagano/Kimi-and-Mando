// Bringing an older save up to date, so their story carries on when the code
// changes. Each version that was ever played for real gets one step here, and
// the result is then checked like any other save (store.ts, past-store.ts).
//
// Version 1 was the public site's first night. Back then his videos were only
// counted; now each one is written (docs/design/instagram.md). Version 5 was
// its first day with those; since then every video that went up is remembered,
// to compare new ones with. Version 6 was live until he could look things up
// (docs/design/interests.md): since then the world holds what he looked up, and
// the last game day has a place for it. Version 7 was live until interests could
// become hobbies (docs/design/hobbies.md). Nothing in it has to change for that,
// but older code can't read what's saved from then on. Versions 2 to 4 were only ever used while building,
// so those are still refused.

import { NO_INTERESTS } from "@kimi-mando/shared";

type Data = Record<string, unknown>;

const isObject = (value: unknown): value is Data => typeof value === "object" && value !== null && !Array.isArray(value);

/** A video posted before they had names needs one to be shown by. */
const OLD_VIDEO = "An old video";

/** An entry of the history: a posted video says which one it was now, and what was a flop is called dead. */
function entry(old: unknown): unknown {
  if (!isObject(old) || !isObject(old.event) || old.event.type !== "contentPosted") return old;
  const { type, at, outcome, ...rest } = old.event;
  return { ...old, event: { type, at, video: { filmedAt: at, title: OLD_VIDEO }, outcome: outcome === "flop" ? "dead" : outcome, ...rest } };
}

/**
 * The world, with his counted videos turned into real ones. He can only have
 * one waiting to be written, so however many he had, he keeps one.
 */
function world(old: Data): Data {
  if (!isObject(old.content) || !isObject(old.mando) || !isObject(old.apartment)) return old;
  const { unpostedVideos, followers, followersAtLastCheck } = old.content;
  const footage = Number(unpostedVideos) > 0 ? { filmedAt: old.time, mess: old.apartment.mess, kimisIdea: null } : null;
  return {
    ...old,
    mando: { ...old.mando, activity: activity(old.mando.activity) },
    content: { footage, drafts: [], posting: null, editing: null, live: null, posted: [], earnedThisWeek: 0, deadInARow: 0, followers, followersAtLastCheck },
  };
}

/** What he's in the middle of. He can't go on posting a video that doesn't exist; and only whether he was filming Kimi's idea was kept, not the idea. */
function activity(old: unknown): unknown {
  if (!isObject(old)) return old;
  if (old.action === "postContent") return null;
  if (!isObject(old.boosts)) return old;
  const { idea: _, ...boosts } = old.boosts;
  return { ...old, boosts };
}

/** How each of them remembered a filming. It went once the video was posted; now it's remembered by the video's name, so nothing would ever take this away. */
const OLD_FILMINGS: readonly unknown[] = ["finished filmContent", "Mando finished filmContent"];

/** What one of them knows and remembers, without those. */
function mind(old: unknown): unknown {
  if (!isObject(old) || !isObject(old.longTerm) || !Array.isArray(old.longTerm.events)) return old;
  const events = old.longTerm.events.filter((event) => !isObject(event) || !OLD_FILMINGS.includes(event.text));
  return { ...old, longTerm: { ...old.longTerm, events } };
}

/** A version 1 save of the game, as version 5. He hasn't written himself any notes about his videos yet. */
function game(old: Data): Data {
  if (!isObject(old.run) || !isObject(old.run.world) || !Array.isArray(old.history)) return old;
  const mando = mind(old.run.mando);
  if (!isObject(mando)) return old;
  const run = { ...old.run, world: world(old.run.world), mando: { ...mando, videoNotes: [] }, kimi: mind(old.run.kimi) };
  return { ...old, version: 5, run, history: old.history.map(entry) };
}

/** A version 1 file of the last game day, as version 5. */
function past(old: Data): Data {
  if (!Array.isArray(old.past)) return old;
  const moment = (one: unknown): unknown =>
    isObject(one) && isObject(one.state) && Array.isArray(one.log) ? { ...one, state: world(one.state), log: one.log.map(entry) } : one;
  return { ...old, version: 5, past: old.past.map(moment) };
}

/** A version 5 save of the game, as version 6. The videos that are up are remembered at its first step (run-both.ts). */
function withVideosMade(old: Data): Data {
  if (!isObject(old.run) || !isObject(old.run.mando)) return old;
  return { ...old, version: 6, run: { ...old.run, mando: { ...old.run.mando, videosMade: [] } } };
}

/** A version 6 save of the game, as version 7: he hasn't looked anything up yet. */
function withInterests(old: Data): Data {
  if (!isObject(old.run) || !isObject(old.run.world)) return old;
  return { ...old, version: 7, run: { ...old.run, world: { ...old.run.world, interests: NO_INTERESTS } } };
}

/** A version 5 file of the last game day, as version 6. */
function pastWithInterests(old: Data): Data {
  if (!Array.isArray(old.past)) return old;
  const moment = (one: unknown): unknown => (isObject(one) && isObject(one.state) ? { ...one, state: { ...one.state, interests: NO_INTERESTS } } : one);
  return { ...old, version: 6, past: old.past.map(moment) };
}

/** What was read from a save file or a last game day file, brought up to date if it's from a version this knows. Anything else comes back as it was, for the checks to refuse. */
export function upToDate(data: unknown): unknown {
  if (!isObject(data)) return data;
  let now = data;
  if ("past" in data) {
    if (now.version === 1) now = past(now);
    if (now.version === 5) now = pastWithInterests(now);
    return now.version === 6 ? { ...now, version: 7 } : now;
  }
  if (now.version === 1) now = game(now);
  if (now.version === 5) now = withVideosMade(now);
  if (now.version === 6) now = withInterests(now);
  return now.version === 7 ? { ...now, version: 8 } : now;
}
