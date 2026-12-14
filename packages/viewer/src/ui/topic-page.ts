// One topic's page in the map of his interests: how he stands with it, his
// scores as a chart, its whole story, and what came of it. Whatever there's
// nothing of is left out.
//
// The words come from the AIs and, through them, from web pages: they're only
// ever set as plain text.

import type { InterestMap, MapTopic } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { NAMES } from "./describe";
import { dayWords, levelWords, markOf, milestoneWords, scoreWords, STANDING_WORDS, standingOf, storyOf, videoWords, type StoryPart } from "./interest-words";
import { drawScores } from "./score-chart";
import { el } from "./top-display";

/** Draws the page in a space this wide (CSS pixels). `open` is called with another topic's name when a link to it is clicked. */
export function drawTopic(topic: MapTopic, map: InterestMap, width: number, visuals: Visuals, open: (name: string) => void): HTMLElement {
  const { hobby, facts, items, videos } = topic;
  const standing = standingOf(topic);
  const day = (at: number): string => dayWords(at, map.at, visuals.history.timeZone);
  const page = el("div", "topic-page");

  /** What came of it: beside its story where there's room, and else under it. */
  const beside = el("div", "beside");

  /** A part of the page under its own title. */
  function part(where: HTMLElement, title: string, ...inside: readonly Element[]): void {
    const section = el("section", "");
    section.append(el("h3", "", title), ...inside);
    where.append(section);
  }
  /** A list with an item for each of these; `fill` puts in what it says. */
  function list<Thing>(className: string, things: readonly Thing[], fill: (item: HTMLLIElement, thing: Thing) => void): HTMLUListElement {
    const items = things.map((thing) => {
      const item = el("li", "");
      fill(item, thing);
      return item;
    });
    const whole = el("ul", className);
    whole.append(...items);
    return whole;
  }
  /** A button to another topic, with the dot it has on the map. */
  function leadsTo(other: MapTopic): HTMLButtonElement {
    const button = el("button", `leads-to ${standingOf(other)}`);
    button.type = "button";
    button.append(el("span", "dot"), other.name);
    button.addEventListener("click", () => open(other.name));
    return button;
  }

  // First how it stands.
  const about = el("div", `about ${standing}`);
  const word = el("p", "standing");
  word.title = STANDING_WORDS[standing].means;
  word.append(el("span", "dot"), `${STANDING_WORDS[standing].word}${hobby ? ` since ${day(hobby.since)}` : ""}`);
  const left = standing === "faded" || standing === "dropped";
  const score = el("p", "by-now");
  score.append(el("b", "", scoreWords(topic.score)), ` out of 10 ${left ? "in the end" : "by now"}`);
  about.append(word, score);
  const parent = map.topics.find(({ name }) => name === topic.from);
  if (parent) {
    const from = el("p", "from", "Grew out of ");
    from.append(leadsTo(parent));
    about.append(from);
  }
  if (hobby) {
    const level = el("div", "level");
    const bar = el("div", "bar");
    const full = el("span", "full");
    full.style.width = `${hobby.nextAt === null ? 100 : Math.min(100, (hobby.points / hobby.nextAt) * 100)}%`;
    bar.append(full);
    level.append(el("p", "name", `Level ${hobby.level}: ${hobby.levelName}`), bar, el("p", "points", levelWords(hobby)));
    about.append(level);
  }
  page.append(about);

  if (topic.ratings.length > 0) {
    // The two can differ: one bad day counts for half, and what he leaves alone fades.
    const hint = el("p", "hint", `A dot for each time he looked it up. Dotted: on to what he ${left ? "gave it in the end" : "gives it by now"}, all in all.`);
    part(page, "His scores", drawScores(topic, map.at, width, visuals), hint);
  }

  /** A time he looked it up, or something that came of it, with what was said. */
  function tell(item: HTMLLIElement, told: StoryPart): void {
    if (told.kind === "rating") {
      const { score, reason, about } = told.rating;
      item.append(el("p", "when", `${day(told.at)} · looked ${about ? `up “${about}”` : "it up"}`), el("p", "what", `${scoreWords(score)} out of 10`));
      if (reason.trim() !== "") item.append(el("p", "reason", `“${reason}”`));
      return;
    }
    const { milestone } = told;
    const { sign, standing: then } = markOf(milestone);
    const mark = el("span", `sign ${then}`, sign);
    // It's there to find it on the chart; the words say the same.
    mark.setAttribute("aria-hidden", "true");
    item.classList.add("milestone");
    item.append(mark, el("p", "when", day(told.at)), el("p", "what", milestoneWords(milestone)));
    for (const [who, words] of [["mando", milestone.words], ["kimi", milestone.kimi]] as const) {
      if (!words || words.trim() === "") continue;
      const said = el("p", `said ${who}`);
      said.append(el("span", "tag", NAMES[who]), ` “${words}”`);
      item.append(said);
    }
  }
  const story = storyOf(topic);
  if (story.length > 0) part(page, "How it went", list("story", story, tell));
  if (facts.length > 0) part(beside, "What he found out", list("facts", facts, (item, fact) => item.append(fact)));

  /** A thing with a smaller line under it. */
  const withNote = (item: HTMLLIElement, words: string, note: string): void => item.append(el("p", "what", words), el("p", "when", note));
  if (items.length > 0) part(beside, "Things for his flat", list("things", items, (item, { words, level, placedAt }) => withNote(item, words, `Level ${level} · ${day(placedAt)}`)));
  if (videos.length > 0) part(beside, "His videos about it", list("things", videos, (item, video) => withNote(item, video.title, `${day(video.upAt)} · ${videoWords(video)}`)));

  const grown = map.topics.filter(({ from }) => from === topic.name);
  if (grown.length > 0) part(beside, "What grew out of it", list("grown", grown, (item, child) => item.append(leadsTo(child))));
  if (beside.childElementCount > 0) page.append(beside);
  return page;
}
