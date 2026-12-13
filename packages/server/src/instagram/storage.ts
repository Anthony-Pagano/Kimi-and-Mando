// Where his videos wait for Instagram. It only takes a video from a public
// address, so each one is given out on the site itself, under a long random
// name that nobody could guess (and it's about to be public anyway). It's
// fetched once, so it hardly counts against the month's data.

import { createReadStream } from "node:fs";
import { link, mkdir, rm, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";

const ADDRESS = "/videos/";
/** A name as the uploader makes them (a random UUID). Nothing else is looked for on the disk. */
const NAME = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.mp4$/;

export interface Storage {
  /** The public address of a stored video. */
  url(name: string): string;
  put(name: string, file: string): Promise<void>;
  /** Fine if it's already gone. */
  remove(name: string): Promise<void>;
  /** Gives out a stored video. False if the request isn't for one. */
  handle(request: IncomingMessage, response: ServerResponse): boolean;
}

export interface StorageOptions {
  readonly folder: string;
  /** The site's own address, as the world knows it. */
  readonly siteUrl: string;
}

export function createStorage({ folder, siteUrl }: StorageOptions): Storage {
  async function give(name: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
    const path = join(folder, name);
    const asks = request.method === "GET" || request.method === "HEAD";
    const size = asks && NAME.test(name) ? await stat(path).then((file) => file.size, () => null) : null;
    if (size === null) return void response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("There's nothing here.\n");
    response.writeHead(200, { "content-type": "video/mp4", "content-length": size, "x-content-type-options": "nosniff" });
    if (request.method === "HEAD") return void response.end();
    await pipeline(createReadStream(path), response);
  }

  return {
    url: (name) => `${siteUrl.replace(/\/$/, "")}${ADDRESS}${name}`,
    async put(name, file) {
      await mkdir(folder, { recursive: true });
      const path = join(folder, name);
      await rm(path, { force: true });
      await link(file, path); // a second name for the same file, so it takes no more room
    },
    remove: (name) => rm(join(folder, name), { force: true }),
    handle(request, response) {
      const address = (request.url ?? "").split("?")[0] ?? "";
      if (!address.startsWith(ADDRESS)) return false;
      give(address.slice(ADDRESS.length), request, response).catch(() => response.destroy()); // whoever asked has gone
      return true;
    },
  };
}
