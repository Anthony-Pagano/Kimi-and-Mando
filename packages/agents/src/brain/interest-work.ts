// What's left to do once Mando has looked something up: the search, the safe
// reading of what it found, and making up his mind about it
// (docs/design/interests.md). And once a day, the headlines.
//
// The world holds what he's looking up until this has an answer, so while the
// search or the AI can't be reached it's tried again, at each tick where he has
// nothing else on. After a couple of hours he hears that the internet was down,
// and that's that. What a search found is kept until it's read, as every search
// counts.

import type { Reading, WorldState } from "@kimi-mando/shared";
import { DIALS, foundOut, gotNowhere, setNews, setOnline, sydneyDate, toRate, toSydneyTime, type StepResult } from "@kimi-mando/sim";
import { readNews } from "../web/read-news";
import { readPages } from "../web/read-pages";
import type { InterestTools } from "../interests/interest-prompts";
import { makeUpHisMind, type Mind } from "../interests/make-up-his-mind";

export interface InterestTrouble {
  readonly reason: string;
  /** There was no answer at all, so the same thing comes again soon. */
  readonly unreachable: boolean;
}

export interface InterestWork extends StepResult {
  /** What went wrong just now, for the log. */
  readonly troubles: readonly InterestTrouble[];
}

const LONGEST_WAIT_MS = DIALS.interests.waitsHours * 3_600_000;

/** What's typed into the search: his own words. For a topic by itself that would only bring up its encyclopedia page, so it asks for the odd side of it. */
const searchFor = ({ topic, about }: Reading): string => (about === null ? `strange and funny facts about ${topic}` : `${topic} ${about}`);

/** Without `tools` there's no internet, and the rest of his life goes on as it always did. Never throws. */
export async function interestWork(world: WorldState, mando: Mind, kimi: Mind, tools: InterestTools | undefined): Promise<InterestWork> {
  const online = tools?.search.available() ?? false;
  let now = setOnline(world, online);
  const troubles: InterestTrouble[] = [];

  // One try a day: without headlines he just has his own ideas.
  const today = sydneyDate(now.time);
  if (tools !== undefined && online && now.interests.news?.date !== today && toSydneyTime(now.time).hour >= DIALS.interests.news.fromHour) {
    const news = await readNews(tools.client, tools.web.news, tools.search, today);
    if (!news.ok) troubles.push({ reason: `Couldn't read the news: ${news.reason}`, unreachable: false });
    now = setNews(now, news.ok ? news.response : []);
  }

  const reading = toRate(now);
  if (reading === null) return { world: now, events: [], troubles };
  const giveUp = now.time - reading.startedAt >= LONGEST_WAIT_MS;
  /** This try came to nothing. */
  const stuck = (reason: string, unreachable: boolean): InterestWork => {
    const step = giveUp ? gotNowhere(now, "noInternet") : { world: now, events: [] };
    return { ...step, troubles: [...troubles, { reason, unreachable: unreachable && !giveUp }] };
  };
  if (tools === undefined) return stuck("There's no search any more.", false);

  let { findings } = reading;
  if (findings === null) {
    const { lastSearch } = tools;
    if (lastSearch.startedAt !== reading.startedAt) {
      if (!online) return stuck("There are no searches left.", false);
      try {
        lastSearch.pages = await tools.search.search(searchFor(reading));
        lastSearch.startedAt = reading.startedAt;
      } catch (error) {
        return stuck(error instanceof Error ? error.message : String(error), true);
      }
    }
    const read = await readPages(tools.client, tools.web.pages, reading, lastSearch.pages);
    if (!read.ok && read.unreachable) return stuck(`Couldn't read what he found: ${read.reason}`, true);
    if (!read.ok || read.response === null) return { ...gotNowhere(now, "nothingGood"), troubles: read.ok ? troubles : [...troubles, { reason: read.reason, unreachable: false }] };
    findings = read.response;
    now = foundOut(now, findings);
  }

  const settled = await makeUpHisMind(tools.client, tools.prompts, now, reading, findings, mando, kimi);
  if (settled.ok) return { ...settled.response, troubles };
  if (settled.unreachable) return stuck(`Couldn't make up his mind: ${settled.reason}`, true);
  return { ...gotNowhere(now, "nothingGood"), troubles: [...troubles, { reason: settled.reason, unreachable: false }] };
}
