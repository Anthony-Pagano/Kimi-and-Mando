import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { errorBody, startFakeInstagram, type FakeInstagram, type Wrong } from "../test-helpers/fake-instagram";
import { createInstagramApi } from "./api";
import { openNumbers, type Numbering } from "./numbers";

let fake: FakeInstagram;
let opened: Numbering[];
beforeEach(async () => {
  fake = await startFakeInstagram();
  opened = [];
});
afterEach(async () => {
  for (const numbers of opened) await numbers.stop();
  await fake.close();
});

const VIDEO = { postedAt: 1 };
/** Video 1 is post p1, and so on. */
function open({ everyMs = 5, postOf = async ({ postedAt }: { postedAt: number }): Promise<string | null> => `p${postedAt}` } = {}) {
  const said: string[] = [];
  const api = createInstagramApi({ baseUrl: fake.url, version: "v27.0", account: null, longestCallMs: 1000, token: () => fake.token });
  const numbers = openNumbers({ api, postOf, everyMs, now: () => 77, say: (line) => said.push(line) });
  opened.push(numbers);
  return { numbers, said };
}
const asked = () => fake.seen.filter(({ path }) => path.endsWith("/insights")).length;
async function until(true_: () => boolean): Promise<void> {
  for (let i = 0; i < 600 && !true_(); i++) await new Promise((done) => setTimeout(done, 5));
  expect(true_()).toBe(true);
}

describe("reading how his videos do", () => {
  it("knows nothing before it has asked, and keeps asking after that", async () => {
    const { numbers } = open();
    expect(numbers.numbers(VIDEO)).toBeNull();
    fake.insights.set("p1", { views: 12, likes: 1 });
    numbers.watch([VIDEO]);
    await until(() => numbers.numbers(VIDEO)?.views === 12);
    expect(numbers.numbers(VIDEO)).toEqual({ views: 12, likes: 1, at: 77 });
    fake.insights.set("p1", { views: 1_000_000, likes: 80 });
    await until(() => numbers.numbers(VIDEO)?.views === 1_000_000);
  });

  it("asks about a new video straight away, and no longer about one that's gone from the list", async () => {
    const { numbers } = open({ everyMs: 60_000 });
    for (const post of ["p1", "p2"]) fake.insights.set(post, { views: 5, likes: 0 });
    numbers.watch([VIDEO]);
    await until(() => numbers.numbers(VIDEO) !== null);
    numbers.watch([{ postedAt: 2 }]);
    await until(() => numbers.numbers({ postedAt: 2 }) !== null);
    expect(numbers.numbers(VIDEO)).toBeNull();
    numbers.watch([{ postedAt: 2 }]); // every save says the same again
    await new Promise((done) => setTimeout(done, 30));
    expect(asked()).toBe(2);
  });

  it("doesn't lose an answer that comes while the world is being saved", async () => {
    let answer = (_: string): void => {};
    const { numbers } = open({ everyMs: 60_000, postOf: () => new Promise((resolve) => (answer = resolve)) });
    fake.insights.set("p1", { views: 5, likes: 0 });
    numbers.watch([VIDEO]);
    await new Promise((done) => setTimeout(done, 20));
    numbers.watch([VIDEO]); // the next save, while it's still asking
    answer("p1");
    const saving = setInterval(() => numbers.watch([VIDEO]), 0);
    await until(() => asked() === 1);
    await new Promise((done) => setTimeout(done, 50));
    clearInterval(saving);
    expect(numbers.numbers(VIDEO)).toMatchObject({ views: 5 });
  });

  it("knows the difference between no numbers and no answer", async () => {
    const none: Wrong[] = [
      { status: 200, body: { data: [] } },
      { status: 400, body: errorBody(10, "(#10) Not enough viewers for the media to show insights") },
      { status: 400, body: errorBody(100, "Unsupported get request. Object with ID 'p1' does not exist", 33) },
    ];
    for (const wrong of none) {
      fake.wrong = ({ path }) => (path.endsWith("/insights") ? wrong : null);
      const { numbers } = open();
      numbers.watch([VIDEO]);
      await until(() => numbers.numbers(VIDEO) !== null);
      expect(numbers.numbers(VIDEO)).toEqual({ views: null, likes: null, at: 77 });
      await numbers.stop();
    }
    const noAnswer: Wrong[] = [
      { status: 400, body: errorBody(10, "Application does not have permission for this action") },
      { status: 400, body: errorBody(190, "Error validating access token") },
      { status: 400, body: errorBody(4, "Application request limit reached") },
      { status: 200, body: { data: "soon" } },
      "dropBefore",
    ];
    for (const wrong of noAnswer) {
      fake.wrong = () => wrong;
      const { numbers, said } = open();
      numbers.watch([VIDEO]);
      const before = asked();
      await until(() => asked() >= before + 3);
      expect(numbers.numbers(VIDEO)).toBeNull();
      expect(said).toHaveLength(1); // and it's said once
      await numbers.stop();
    }
  });

  it("keeps the last numbers while there's no answer, and one video's trouble isn't another's", async () => {
    for (const post of ["p1", "p2"]) fake.insights.set(post, { views: 5, likes: 0 });
    const { numbers } = open();
    numbers.watch([VIDEO, { postedAt: 2 }]);
    await until(() => numbers.numbers({ postedAt: 2 }) !== null);
    fake.wrong = ({ path }) => (path.includes("/p1/") ? "dropBefore" : null);
    fake.insights.set("p2", { views: 9, likes: 0 });
    await until(() => numbers.numbers({ postedAt: 2 })?.views === 9);
    expect(numbers.numbers(VIDEO)).toMatchObject({ views: 5 });
  });

  it("a video that isn't on the account has no numbers, but not being able to look isn't that", async () => {
    const gone = open({ postOf: async () => null });
    gone.numbers.watch([VIDEO]);
    await until(() => gone.numbers.numbers(VIDEO) !== null);
    expect(gone.numbers.numbers(VIDEO)).toMatchObject({ views: null });
    const down = open({ postOf: async () => { throw new Error("no answer"); } });
    down.numbers.watch([VIDEO]);
    await until(() => down.said.length === 1);
    expect(down.numbers.numbers(VIDEO)).toBeNull();
    expect(asked()).toBe(0);
  });
});
