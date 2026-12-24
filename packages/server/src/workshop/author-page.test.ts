import { request, type IncomingHttpHeaders } from "node:http";
import type { ServerMessage } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { MoodNight } from "../mood/mood-file";
import { startViewerServer, type ViewerServer } from "../viewers";
import { openAuthorDoor } from "./author-door";
import { authorPage, type AuthorPageOptions } from "./author-page";
import type { ItemRecord } from "./item-folders";
import { smallPicture } from "./small-files";

const PASSWORD = "correct horse battery";
const ITEM: ItemRecord = {
  askedAt: 1_765_000_000_000, hobby: "surfing", level: 2, words: "a foam board", price: 10, before: null, state: "waiting", since: 1_765_000_100_000, errors: [], trouble: null,
  made: { triangles: 1234, bytes: 45_678, size: [0.55, 1.8, 0.07] },
};

let items: ItemRecord[];
let answers: [number, boolean][];
let said: string[];
let diskFull: boolean;
let nights: MoodNight[];
let server: ViewerServer;

beforeEach(async () => {
  items = [ITEM];
  answers = [];
  said = [];
  diskFull = false;
  const workshop: AuthorPageOptions["workshop"] = {
    items: () => items,
    picture: (askedAt) => (askedAt === ITEM.askedAt ? smallPicture() : null),
    answer: (askedAt, yes) => {
      if (diskFull) throw new Error("the disk is full");
      answers.push([askedAt, yes]);
      return true;
    },
  };
  const door = openAuthorDoor({ password: PASSWORD, settings: { triesPerVisitor: 3, triesInAll: 10, triesMs: 60_000, sessionMs: 60_000, maxSessions: 5 }, now: Date.now, say: (line) => said.push(line) });
  nights = [{ date: "2026-12-24", kimi: { score: 35, answers: [] }, recentOnly: null }];
  const page = authorPage({ door, workshop, maxFormBytes: 500, moodNights: () => nights, say: (line) => said.push(line) });
  server = await startViewerServer({ port: 0, hello: () => ({ type: "hello" }) as unknown as ServerMessage, others: page });
});
afterEach(() => server.close());

interface Answer { readonly status: number; readonly headers: IncomingHttpHeaders; readonly body: Buffer }
/** One request, exactly as written. A form makes it a POST, as the page's own buttons do. */
function ask(path: string, { cookie, form, method, headers = {} }: { cookie?: string; form?: string; method?: string; headers?: Record<string, string> } = {}) {
  return new Promise<Answer>((resolve, reject) => {
    const asked = request({
      host: "127.0.0.1", port: server.port, path, method: method ?? (form === undefined ? "GET" : "POST"),
      headers: { ...(cookie === undefined ? {} : { cookie }), ...(form === undefined ? {} : { "content-type": "application/x-www-form-urlencoded" }), ...headers },
    }, (response) => {
      const parts: Buffer[] = [];
      response.on("data", (part: Buffer) => parts.push(part));
      response.on("end", () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(parts) }));
    });
    asked.on("error", reject);
    asked.end(form);
  });
}
const logIn = async (password = PASSWORD) => {
  const answer = await ask("/author/in", { form: new URLSearchParams({ password }).toString() });
  return { ...answer, cookie: String(answer.headers["set-cookie"]?.[0] ?? "").split(";")[0] ?? "" };
};

describe("the author's page", () => {
  it("shows the author how Kimi feels, with a way there and back", async () => {
    const { cookie } = await logIn();
    expect(String((await ask("/author", { cookie })).body)).toContain('href="/author/kimi"');
    const { status, headers, body } = await ask("/author/kimi", { cookie });
    expect([status, headers["cache-control"]]).toEqual([200, "no-store"]);
    expect(String(body)).toContain("<h1>How Kimi feels about Mando</h1>");
    expect(String(body)).toContain("35 <small>out of 100");
    expect(String(body)).toContain('href="/author"');
    expect(String(body)).not.toContain("<script");
  });

  it("shows a stranger only the question for the password", async () => {
    const { status, body } = await ask("/author");
    expect(status).toBe(200);
    expect(String(body)).toContain('type="password"');
    expect(String(body)).not.toContain("surfing");
    for (const path of [`/author/${ITEM.askedAt}.png`, "/author/answer", "/author/in", "/author/nothing", "/author/kimi", "/author/../data/game.json"]) expect([path, (await ask(path)).status]).toEqual([path, 404]);
    expect((await ask("/author/answer", { form: `item=${ITEM.askedAt}&answer=yes` })).status).toBe(404);
    expect(answers).toEqual([]);
  });

  it("shows the items after the password: what waits, with its picture and numbers, and what came before", async () => {
    items = [{ ...ITEM, askedAt: 1, hobby: "chess", state: "yes" }, { ...ITEM, askedAt: 2, hobby: "bees", state: "failed", made: null, errors: ["line 2: no"] }, { ...ITEM, askedAt: 3, hobby: "kites", state: "making", made: null, trouble: { since: 1, why: "The item maker said 401." } }, ITEM];
    const login = await logIn();
    expect(login.status).toBe(303);
    expect(login.headers.location).toBe("/author");
    const body = String((await ask("/author", { cookie: login.cookie })).body);
    for (const text of ["surfing", "level 2", "a foam board", "1234 triangles", "46 kB", "0.55 × 1.80 × 0.07 m", `/author/${ITEM.askedAt}.png`, "chess", "bees", "line 2: no", "kites", "The item maker said 401."]) expect(body).toContain(text);
    expect(body.match(/value="yes"/g)).toHaveLength(1);
    expect(body.match(/value="no"/g)).toHaveLength(1);
    const picture = await ask(`/author/${ITEM.askedAt}.png`, { cookie: login.cookie });
    expect([picture.status, picture.headers["content-type"]]).toEqual([200, "image/png"]);
    expect(picture.body).toEqual(smallPicture());
    for (const path of ["/author/5.png", "/author/5", "/author/item.json", "/author/..%2f..%2fgame.json"]) expect((await ask(path, { cookie: login.cookie })).status).toBe(404);
  });

  it("takes a yes or a no, and nothing else", async () => {
    const { cookie } = await logIn();
    const answer = await ask("/author/answer", { cookie, form: `item=${ITEM.askedAt}&answer=yes` });
    expect([answer.status, answer.headers.location]).toEqual([303, "/author"]);
    await ask("/author/answer", { cookie, form: `item=${ITEM.askedAt}&answer=no` });
    expect(answers).toEqual([[ITEM.askedAt, true], [ITEM.askedAt, false]]);
    for (const form of ["", "item=1", "item=&answer=yes", "item=x&answer=yes", `item=${ITEM.askedAt}&answer=maybe`]) expect((await ask("/author/answer", { cookie, form })).status).toBe(400);
    expect(answers).toHaveLength(2);
  });

  it("says so when an answer couldn't be kept", async () => {
    const { cookie } = await logIn();
    diskFull = true;
    expect((await ask("/author/answer", { cookie, form: `item=${ITEM.askedAt}&answer=yes` })).status).toBe(500);
    expect(said).toEqual(["The author's page couldn't do that: the disk is full"]);
  });

  it("changes nothing for an address alone, or for a form on another site", async () => {
    const { cookie } = await logIn();
    expect((await ask(`/author/answer?item=${ITEM.askedAt}&answer=yes`, { cookie })).status).toBe(404);
    const form = `item=${ITEM.askedAt}&answer=yes`;
    expect((await ask("/author/answer", { cookie, form, headers: { "sec-fetch-site": "cross-site" } })).status).toBe(403);
    expect((await ask("/author/answer", { cookie, form, headers: { "sec-fetch-site": "same-site" } })).status).toBe(403);
    expect((await ask("/author/answer", { cookie, form, headers: { "content-type": "text/plain" } })).status).toBe(400);
    expect(answers).toEqual([]);
    expect((await ask("/author/answer", { cookie, form, headers: { "sec-fetch-site": "same-origin" } })).status).toBe(303);
  });

  it("refuses a wrong password, and after a few of them everything for a while, without writing any of them down", async () => {
    for (let n = 0; n < 3; n++) expect(await logIn("hunter2 hunter2")).toMatchObject({ status: 403, cookie: "" });
    const shut = await logIn();
    expect(shut).toMatchObject({ status: 429, cookie: "" });
    expect(String(shut.body)).not.toContain(PASSWORD);
    expect((await ask(`/author?password=${encodeURIComponent(PASSWORD)}`)).headers["set-cookie"]).toBeUndefined();
    expect(said.join()).not.toMatch(/hunter2|horse/);
  });

  it("ends a login when asked", async () => {
    const { cookie } = await logIn();
    expect((await ask("/author/out", { cookie, form: "" })).status).toBe(303);
    expect(String((await ask("/author", { cookie })).body)).not.toContain("surfing");
  });

  it("writes everything the AI made up as plain text", async () => {
    items = [{ ...ITEM, hobby: "<script>alert(1)</script>", words: `"><img src=x onerror='alert(1)'>&amp;` }, { ...ITEM, askedAt: 2, state: "failed", errors: ["</p><b>bold"] }];
    const { cookie } = await logIn();
    const body = String((await ask("/author", { cookie })).body);
    expect(body).not.toContain("<script");
    expect(body).not.toContain("<img src=x");
    expect(body).not.toContain("<b>");
    expect(body).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(body).toContain("&quot;&gt;&lt;img src=x onerror=&#39;alert(1)&#39;&gt;&amp;amp;");
  });

  it("tells the browser to run nothing, keep nothing and show it nowhere else", async () => {
    const { cookie } = await logIn();
    for (const path of ["/author", `/author/${ITEM.askedAt}.png`, "/author/nothing"]) {
      const { headers } = await ask(path, { cookie });
      expect(headers["cache-control"]).toBe("no-store");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe("no-referrer");
      for (const rule of ["default-src 'none'", "form-action 'self'", "frame-ancestors 'none'", "base-uri 'none'"]) expect(headers["content-security-policy"]).toContain(rule);
    }
  });

  it("doesn't read a form that's too big, and leaves every other address to the site", async () => {
    await expect(ask("/author/in", { form: `password=${"x".repeat(1000)}` }).then(({ status }) => status, () => "cut off")).resolves.toBe("cut off");
    expect((await ask("/authors")).status).toBe(404);
    expect(String((await ask("/authors")).body)).not.toContain("password");
  });
});
