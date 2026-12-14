// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import { DAY, mapOf, NOW, topic } from "./test-interests";
import { drawTopic } from "./topic-page";

const LOCKS = topic("lock picking", {
  status: "interest",
  from: "puzzles",
  score: 9,
  hobby: { since: NOW - 4 * DAY, level: 2, levelName: "Hobbyist", points: 90, nextAt: 180 },
  ratings: [
    { at: NOW - 8 * DAY, score: 8, reason: "It clicks." },
    { at: NOW - DAY, score: 9, reason: "It clicks faster.", about: "padlocks" },
  ],
  milestones: [
    { at: NOW - 8 * DAY, type: "kept", words: "I'm a locksmith now.", kimi: "For our own door, right?" },
    { at: NOW - 4 * DAY, type: "hobby" },
    { at: NOW - 2 * DAY, type: "levelUp", level: 2 },
  ],
  facts: ["The oldest lock is 4,000 years old."],
  items: [{ level: 2, words: "a padlock on a stand", placedAt: NOW - DAY }],
  videos: [{ title: "Locked out, on purpose", upAt: NOW - DAY, likes: 12, result: "decent" }],
});
const KEYS = topic("old keys", { from: "lock picking" });
const PUZZLES = topic("puzzles");
const MAP = mapOf(PUZZLES, LOCKS, KEYS);

const draw = (which = LOCKS, open = vi.fn<(name: string) => void>()) => ({ open, page: drawTopic(which, MAP, 340, VISUALS, open) });
const texts = (page: HTMLElement, selector: string) => [...page.querySelectorAll(selector)].map((part) => part.textContent);
const part = (page: HTMLElement, title: string) => [...page.querySelectorAll("section")].find((section) => section.querySelector("h3")?.textContent === title);

describe("a topic's page", () => {
  it("says how he stands with it, what he gives it by now, and how far he is", () => {
    const { page } = draw();
    expect(page.querySelector(".standing")!.textContent).toBe("Hobby since 5 Dec");
    expect(page.querySelector(".by-now")!.textContent).toBe("9 out of 10 by now");
    expect(page.querySelector(".level")!.textContent).toBe("Level 2: Hobbyist90 points, 90 to level 3");
    expect(page.querySelector<HTMLElement>(".level .full")!.style.width).toBe("50%");
  });

  it("says what the dots and the dotted line of the chart are", () => {
    expect(part(draw().page, "His scores")!.querySelector(".hint")!.textContent).toBe("A dot for each time he looked it up. Dotted: on to what he gives it by now, all in all.");
    const gone = draw(topic("bread", { status: "dropped" })).page;
    expect(part(gone, "His scores")!.querySelector(".hint")!.textContent).toBe("A dot for each time he looked it up. Dotted: on to what he gave it in the end, all in all.");
  });

  it("tells its story oldest first: his reasons, and what he and Kimi said", () => {
    const story = part(draw().page, "How it went")!;
    expect(texts(story, "li .what")).toEqual(["8 out of 10", "He took it up", "It became a hobby", "Up to level 2", "9 out of 10"]);
    expect(texts(story, ".reason")).toEqual(["“It clicks.”", "“It clicks faster.”"]);
    expect(texts(story, ".said")).toEqual(["Mando “I'm a locksmith now.”", "Kimi “For our own door, right?”"]);
    expect(texts(story, ".when")[4]).toBe("8 Dec · looked up “padlocks”");
  });

  it("has the facts, his items and his videos with their likes", () => {
    const { page } = draw();
    expect(texts(part(page, "What he found out")!, "li")).toEqual(["The oldest lock is 4,000 years old."]);
    expect(texts(part(page, "Things for his flat")!, "li")).toEqual(["a padlock on a standLevel 2 · 8 Dec"]);
    expect(texts(part(page, "His videos about it")!, "li")).toEqual(["Locked out, on purpose8 Dec · 12 likes · decent"]);
  });

  it("leads to what grew out of it, and to what it grew out of", () => {
    const { page, open } = draw();
    const buttons = [...page.querySelectorAll<HTMLButtonElement>(".leads-to")];
    expect(buttons.map((button) => button.textContent)).toEqual(["puzzles", "old keys"]);
    for (const button of buttons) button.click();
    expect(open.mock.calls).toEqual([["puzzles"], ["old keys"]]);
  });

  it("leaves out whatever there's nothing of", () => {
    const { page } = draw(PUZZLES);
    expect([...page.querySelectorAll("h3")].map((title) => title.textContent)).toEqual(["His scores", "How it went", "What grew out of it"]);
    expect(page.querySelector(".level")).toBeNull();
    expect(page.querySelector(".standing")!.textContent).toBe("Meh");
  });

  it("keeps whatever the AI or a web page wrote as plain text", () => {
    const bad = "<img src=x onerror=alert(1)>";
    const at = NOW;
    const { page } = draw(
      topic(bad, {
        from: "puzzles",
        hobby: { since: at, level: 1, levelName: bad, points: 0, nextAt: 60 },
        ratings: [{ at, score: 1, reason: bad, about: bad }],
        milestones: [{ at, type: "kept", words: bad, kimi: bad, other: bad }],
        facts: [bad],
        items: [{ level: 2, words: bad, placedAt: at }],
        videos: [{ title: bad, upAt: at, likes: 0, result: null }],
      }),
    );
    expect(page.querySelector("img")).toBeNull();
    expect(page.textContent!.split(bad).length - 1).toBe(10);
  });
});
