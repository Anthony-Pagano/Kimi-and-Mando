// Giving out the page itself (the built viewer), so one program at one address
// is the whole site: the page, and the live world it shows.
//
// Every file of the page is read into memory once, at the start, and only
// those can be asked for, by their exact name. A request never touches the
// disk, so however an address is written, it can't reach the save or the key.

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { gzipSync } from "node:zlib";
import type { DataLimit } from "./data-limit";

/** The kinds of file a page is made of; any other file isn't given out. `zip`: whether zipping makes it smaller (a PNG is already packed). */
const KINDS: Readonly<Record<string, { readonly type: string; readonly zip: boolean }>> = {
  ".html": { type: "text/html; charset=utf-8", zip: true },
  ".js": { type: "text/javascript; charset=utf-8", zip: true },
  ".css": { type: "text/css; charset=utf-8", zip: true },
  ".glb": { type: "model/gltf-binary", zip: true },
  ".png": { type: "image/png", zip: false },
};

/**
 * Rules the browser follows for everything we give out, as a second lock: if
 * something nasty ever got into the page, the browser still wouldn't run it.
 */
export const SAFETY = {
  // Trust the kind of file we say it is; never guess.
  "x-content-type-options": "nosniff",
  // Don't tell other sites which page a visitor came from.
  "referrer-policy": "no-referrer",
  "content-security-policy": [
    "default-src 'self'", // scripts, files and the live world: only from this site
    "style-src 'self' 'unsafe-inline'", // the page has a little styling written in it
    "img-src 'self' blob:", // blob: the pictures inside a 3D model, unpacked by the browser
    "connect-src 'self' blob:", // the same pictures, and the live world
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'", // there's nothing to fill in here
    "frame-ancestors 'none'", // no other site may show this one inside its own
  ].join("; "),
} as const;

export interface PageFile {
  readonly type: string;
  readonly body: Buffer;
  /** The same, zipped, for browsers that can unzip it (all of them). */
  readonly zipped: Buffer | null;
  /** A mark that changes when the file does: a browser that has this one needn't load it again. */
  readonly etag: string;
  /** How long a browser may keep it without asking. */
  readonly caching: string;
}

/** The page's files by their address, like "/models/mando.glb". */
export type Page = ReadonlyMap<string, PageFile>;

/** For a file that never changes: a browser keeps it for a year without asking again. */
const FOR_EVER = "public, max-age=31536000, immutable";

const asFile = (body: Buffer, { type, zip }: { readonly type: string; readonly zip: boolean }, caching: string): PageFile => (
  { type, body, zipped: zip ? gzipSync(body) : null, etag: `"${createHash("sha256").update(body).digest("hex").slice(0, 16)}"`, caching }
);

/** Data as a file of the page: for what's made while the server runs, like the map of his interests. */
export const jsonFile = (data: unknown): PageFile => asFile(Buffer.from(JSON.stringify(data)), { type: "application/json; charset=utf-8", zip: true }, "no-cache");

/** A model that's made while the server runs, and never changes after that (workshop/). */
export const modelFile = (model: Buffer): PageFile => asFile(model, { type: "model/gltf-binary", zip: true }, FOR_EVER);

/** Reads the built page in `folder`. Empty if it hasn't been built. */
export function loadPage(folder: string): Page {
  const page = new Map<string, PageFile>();
  if (!existsSync(folder)) return page;
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    const kind = KINDS[extname(entry.name)];
    if (!entry.isFile() || kind === undefined) continue;
    const path = join(entry.parentPath, entry.name);
    const address = `/${relative(folder, path).split(sep).join("/")}`;
    const body = readFileSync(path);
    // Vite puts a hash of the contents in the names under assets/, so a changed file has another name.
    page.set(address, asFile(body, kind, address.startsWith("/assets/") ? FOR_EVER : "no-cache"));
  }
  return page;
}

function say(response: ServerResponse, status: number, text: string): void {
  response.writeHead(status, { ...SAFETY, "content-type": "text/plain; charset=utf-8" }).end(`${text}\n`);
}

/** What a new visitor sees once today's data is used up (data-limit.ts). */
const FULL_TODAY = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kimi and Mando</title>
<style>body { margin: 0; min-height: 100vh; display: grid; place-content: center; text-align: center; font: 1.1rem system-ui, sans-serif; background: #3d3f73; color: #fbf8f1; }</style>
<main>
<h1>Full house today</h1>
<p>So many people came to see Kimi and Mando that there's no room left.<br>Their day goes on. Come and see them tomorrow.</p>
</main>
</html>
`;

/** Which of the things in his flat an address is for, by when he asked for it: `/items/<askedAt>.glb`. Null if it isn't for one. */
export function itemAt(address: string): number | null {
  const askedAt = /^\/items\/([0-9]{1,15})\.glb$/.exec(address)?.[1];
  return askedAt === undefined ? null : Number(askedAt);
}

/** Answers one request for a file of the page. `limit`: the data limit, if there is one. `made`: gives a file that's made while the server runs, if there's one at that address. */
export function givePage(page: Page, request: IncomingMessage, response: ServerResponse, limit: DataLimit | null = null, made: (address: string) => PageFile | undefined = () => undefined): void {
  if (request.method !== "GET" && request.method !== "HEAD") return say(response, 405, "This site is only for watching.");
  const path = (request.url ?? "/").split("?")[0] ?? "/";
  // The host asks this every minute to see if the server works. It must say yes even when today's data is used up.
  if (path === "/up") return say(response, 200, "Up.");
  const address = path === "/" ? "/index.html" : path;
  if (limit !== null && address.endsWith(".html") && !limit.newVisitors()) {
    response.writeHead(503, { ...SAFETY, "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(FULL_TODAY);
    return;
  }
  if (limit !== null && !limit.restOfPage()) return say(response, 503, "Full for today.");
  const file = made(address) ?? page.get(address);
  if (file === undefined) {
    return say(response, 404, page.size === 0 ? "The page hasn't been built. Run npm run build, then start the server again." : "There's nothing here.");
  }

  const headers = {
    "content-type": file.type,
    "cache-control": file.caching,
    etag: file.etag,
    vary: "accept-encoding",
    // Data anyone may see anyway. While building, the page comes from another port, and a browser only lets it read this if we say so.
    ...(file.type.startsWith("application/json") || itemAt(address) !== null ? { "access-control-allow-origin": "*" } : {}),
    ...SAFETY,
  };
  if (request.headers["if-none-match"] === file.etag) {
    response.writeHead(304, headers).end();
    return;
  }
  const zipped = /\bgzip\b/.test(String(request.headers["accept-encoding"] ?? "")) ? file.zipped : null;
  const body = zipped ?? file.body;
  response.writeHead(200, { ...headers, "content-length": body.length, ...(zipped ? { "content-encoding": "gzip" } : {}) });
  response.end(body); // a HEAD request gets the headers only; Node leaves the body out
}
