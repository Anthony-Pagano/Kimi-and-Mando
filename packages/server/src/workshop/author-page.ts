// The author's page, at /author: each thing that was made for Mando's flat,
// with its picture, and a yes or a no. It's plain HTML without any script, so
// there's nothing in it that a browser could be tricked into running.
//
//   GET  /author               the items, or the question for the password
//   GET  /author/<askedAt>.png an item's picture
//   GET  /author/kimi          how Kimi feels about him, night by night
//   POST /author/in            the password
//   POST /author/answer        a yes or a no
//   POST /author/out           logs out
//
// Anything else there, and anything a stranger asks for, is "nothing here".

import type { IncomingMessage, ServerResponse } from "node:http";
import { toSydneyTime } from "@kimi-mando/sim";
import { inWords } from "../in-words";
import type { MoodNight } from "../mood/mood-file";
import { MOOD_STYLE, moodBody } from "../mood/mood-page";
import { SAFETY } from "../page";
import { safeText as text } from "../safe-text";
import type { AuthorDoor } from "./author-door";
import type { ItemRecord } from "./item-folders";
import type { ItemWorkshop } from "./workshop";

export interface AuthorPageOptions {
  readonly door: AuthorDoor;
  readonly workshop: Pick<ItemWorkshop, "items" | "picture" | "answer">;
  readonly maxFormBytes: number;
  /** Every night she was asked how she feels. Without it that page isn't there. */
  readonly moodNights?: () => readonly MoodNight[];
  say(line: string): void;
}

const HOME = "/author";
const MOOD = `${HOME}/kimi`;

/** The same rules as the rest of the site (page.ts), but stricter: no scripts at all, and forms only to this site. Nothing here is kept by the browser or anyone on the way. */
const HEADERS = {
  ...SAFETY,
  "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "cache-control": "no-store",
};

const STYLE = `
:root { color-scheme: light dark; }
body { margin: 0 auto; max-width: 34rem; padding: 1rem; font: 1.05rem/1.45 system-ui, sans-serif; }
article { margin: 1rem 0; padding: 1rem; border: 1px solid #8886; border-radius: 1rem; overflow-wrap: anywhere; }
h1 { font-size: 1.5rem; } h2 { font-size: 1.2rem; } h3 { margin: 0 0 .25rem; font-size: 1.1rem; }
img { display: block; width: 100%; height: auto; border-radius: .6rem; margin: .75rem 0; }
p { margin: .25rem 0; } .small { font-size: .9rem; opacity: .75; }
form { display: flex; gap: .75rem; margin-top: .75rem; }
button, input { flex: 1; min-width: 0; min-height: 3rem; font: inherit; border-radius: .75rem; border: 1px solid #8888; padding: 0 1rem; box-sizing: border-box; }
button[value=yes] { background: #2e7d5b; color: #fff; } button[value=no] { background: #a8433a; color: #fff; }
`;

const whole = (body: string, title = "Things for the flat", style = ""): string =>
  `<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n<title>${title}</title>\n<style>${STYLE}${style}</style>\n<h1>${title}</h1>\n${body}\n</html>\n`;

const loginPage = (problem = ""): string =>
  whole(`${problem === "" ? "" : `<p role="alert">${text(problem)}</p>\n`}<form method="post" action="${HOME}/in"><input type="password" name="password" aria-label="Password" placeholder="Password" autocomplete="current-password" required autofocus><button>Log in</button></form>`);

/** Where an item stands, in words. */
function standing({ state, since, errors, trouble }: ItemRecord): string {
  const at = toSydneyTime(since).label;
  if (state === "making") return trouble === null ? `Being made: try ${errors.length + 1}.` : `Waiting to go on since ${toSydneyTime(trouble.since).label}: ${trouble.why}`;
  if (state === "failed") return `Couldn't be made (${at}).`;
  if (state === "waiting") return `Ready since ${at}.`;
  return state === "yes" ? `You said yes (${at}).` : `You said no (${at}).`;
}

function itemBlock(record: ItemRecord): string {
  const { askedAt, hobby, level, words, state, errors, made } = record;
  const buttons = `<form method="post" action="${HOME}/answer"><input type="hidden" name="item" value="${askedAt}"><button name="answer" value="yes">Yes</button><button name="answer" value="no">No</button></form>`;
  return [
    "<article>",
    `<h3>${text(hobby)}, level ${level}</h3>`,
    `<p>“${text(words)}”</p>`,
    made === null ? "" : `<img src="${HOME}/${askedAt}.png" alt="A picture of it" loading="lazy">`,
    made === null ? "" : `<p class="small">${made.size.map((side) => side.toFixed(2)).join(" × ")} m, ${made.triangles} triangles, ${Math.round(made.bytes / 1000)} kB</p>`,
    `<p class="small">${text(standing(record))}</p>`,
    ...errors.map((error, index) => `<p class="small">Try ${index + 1}: ${text(error)}</p>`),
    state === "waiting" ? buttons : "",
    "</article>",
  ].filter((line) => line !== "").join("\n");
}

const moodPage = (nights: readonly MoodNight[]): string =>
  whole(`<p><a href="${HOME}">Things for the flat</a></p>\n${moodBody(nights)}`, "How Kimi feels about Mando", MOOD_STYLE);

function itemsPage(items: readonly ItemRecord[], withMood: boolean): string {
  const waiting = items.filter(({ state }) => state === "waiting");
  const making = items.filter(({ state }) => state === "making");
  const earlier = items.filter(({ state }) => state !== "waiting" && state !== "making").reverse(); // the newest first
  const part = (title: string, some: readonly ItemRecord[]): string => (some.length === 0 ? "" : `<h2>${title}</h2>\n${some.map(itemBlock).join("\n")}\n`);
  return whole(
    `${withMood ? `<p><a href="${MOOD}">How Kimi feels about Mando</a></p>\n` : ""}${waiting.length === 0 ? "<p>Nothing is waiting for you.</p>\n" : ""}${part("Waiting for you", waiting)}${part("Being made", making)}${part("Earlier", earlier)}<form method="post" action="${HOME}/out"><button>Log out</button></form>`,
  );
}

/** Reads a form, up to a limit. Null if it isn't one. Throws if it's too big, or if whoever sent it is gone. */
async function readForm(request: IncomingMessage, maxBytes: number): Promise<URLSearchParams | null> {
  if (!(request.headers["content-type"] ?? "").startsWith("application/x-www-form-urlencoded")) return null;
  const parts: Buffer[] = [];
  let bytes = 0;
  for await (const part of request as AsyncIterable<Buffer>) {
    bytes += part.length;
    if (bytes > maxBytes) throw new Error("too big");
    parts.push(part);
  }
  return new URLSearchParams(Buffer.concat(parts).toString("utf8"));
}

/** Answers everything under /author. False if the request isn't for it. */
export function authorPage({ door, workshop, maxFormBytes, moodNights, say }: AuthorPageOptions): (request: IncomingMessage, response: ServerResponse) => boolean {
  const send = (response: ServerResponse, status: number, body: string | Buffer, more: Record<string, string> = {}): void =>
    void response.writeHead(status, { ...HEADERS, "content-type": "text/html; charset=utf-8", ...more }).end(body);
  const plain = (response: ServerResponse, status: number, words: string): void => send(response, status, `${words}\n`, { "content-type": "text/plain; charset=utf-8" });
  const nothing = (response: ServerResponse): void => plain(response, 404, "There's nothing here.");
  /** Back to the page. So loading it again never sends a form twice. */
  const home = (response: ServerResponse, more: Record<string, string> = {}): void => void response.writeHead(303, { ...HEADERS, location: HOME, ...more }).end();

  function look(address: string, request: IncomingMessage, response: ServerResponse): void {
    const inside = door.knows(request);
    if (address === HOME || address === `${HOME}/`) return send(response, 200, inside ? itemsPage(workshop.items(), moodNights !== undefined) : loginPage());
    if (address === MOOD && inside && moodNights !== undefined) return send(response, 200, moodPage(moodNights()));
    const asked = /^\/author\/([0-9]{1,15})\.png$/.exec(address)?.[1];
    const picture = inside && asked !== undefined ? workshop.picture(Number(asked)) : null;
    return picture === null ? nothing(response) : send(response, 200, picture, { "content-type": "image/png" });
  }

  function logIn(form: URLSearchParams, request: IncomingMessage, response: ServerResponse): void {
    const result = door.logIn(request, (form.get("password") ?? "").trim()); // a phone's keyboard likes to add a space
    if (result === "shut") return send(response, 429, loginPage("Too many wrong passwords. Try again in a quarter of an hour."));
    if (result === "wrong") return send(response, 403, loginPage("That isn't it."));
    home(response, { "set-cookie": result });
  }

  function answer(form: URLSearchParams, response: ServerResponse): void {
    const [item = "", yesOrNo = ""] = [form.get("item") ?? "", form.get("answer") ?? ""];
    if (!/^[0-9]{1,15}$/.test(item) || (yesOrNo !== "yes" && yesOrNo !== "no")) return plain(response, 400, "That isn't a yes or a no.");
    workshop.answer(Number(item), yesOrNo === "yes"); // if it wasn't waiting any more, the page shows what was said
    home(response);
  }

  async function change(address: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
    // Every browser says which site a form was sent from. Another site's can't log anyone in or answer for them; the cookie wouldn't come along either.
    const from = request.headers["sec-fetch-site"];
    if (from !== undefined && from !== "same-origin") return plain(response, 403, "Only this site's own page can do that.");
    const known = address === `${HOME}/in` || ((address === `${HOME}/answer` || address === `${HOME}/out`) && door.knows(request));
    if (!known) return nothing(response);
    let form: URLSearchParams | null;
    try {
      form = await readForm(request, maxFormBytes);
    } catch {
      return void response.destroy(); // nothing of it is used, so there's nothing to say either
    }
    if (form === null) return plain(response, 400, "That isn't a form.");
    if (address === `${HOME}/in`) return logIn(form, request, response);
    if (address === `${HOME}/answer`) return answer(form, response);
    home(response, { "set-cookie": door.logOut(request) });
  }

  return (request, response) => {
    // What comes after a "?" is never looked at.
    const address = (request.url ?? "").split("?")[0] ?? "";
    if (address !== HOME && !address.startsWith(`${HOME}/`)) return false;
    if (request.method === "POST") {
      change(address, request, response).catch((error: unknown) => {
        say(`The author's page couldn't do that: ${inWords(error)}`);
        plain(response, 500, "That didn't work. The server's log says why.");
      });
    } else if (request.method === "GET" || request.method === "HEAD") look(address, request, response);
    else nothing(response);
    return true;
  };
}
