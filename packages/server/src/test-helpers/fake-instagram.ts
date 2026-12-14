// A stand-in for Instagram and for the online storage, on this computer. It
// keeps Instagram's rules that matter here: a video must be fetchable when its
// container is made, a container is published at most once, and only once it's
// ready. Tests can make any request fail, or lose its answer.

import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

export interface Seen {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly authorization: string | undefined;
  readonly body: Buffer;
}

/** What goes wrong with a request: an error answer, no answer before it's done, no answer after it's done, or nothing at all for ever. */
export type Wrong = { readonly status: number; readonly body: unknown } | "dropBefore" | "dropAfter" | "silent";

export const errorBody = (code: number, message = "It went wrong", error_subcode?: number) => ({ error: { message, type: "OAuthException", code, error_subcode, fbtrace_id: "x" } });

const read = async (request: IncomingMessage): Promise<Buffer> => {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  return Buffer.concat(parts);
};

export async function startFakeInstagram() {
  const seen: Seen[] = [];
  const files = new Map<string, Buffer>();
  const containers = new Map<string, { status: string; caption: string; asked: number }>();
  const published: { id: string; caption: string; timestamp: string }[] = [];
  const fake = {
    seen,
    files,
    containers,
    published,
    token: "FIRST-TOKEN",
    /** The account's followers, as Instagram would write them; undefined leaves them out. */
    followers: 0 as unknown,
    /** A post's views and likes. One that isn't here has none yet. */
    insights: new Map<string, { views: number; likes: number }>(),
    /** How many times a container says it's still working before it's ready. */
    busyFor: 1,
    /** What the clock says when a video is published. */
    now: () => Date.now(),
    wrong: (_request: Seen): Wrong | null => null,
    url: "",
    close: async () => {},
  };

  async function answer({ method, path, query, authorization, body }: Seen): Promise<{ status: number; body: unknown }> {
    const ok = (of: unknown) => ({ status: 200, body: of });
    const stored = /^\/(?:bucket|public)\/(.+)$/.exec(path)?.[1];
    if (stored !== undefined) {
      if (method === "PUT") files.set(stored, body);
      if (method === "DELETE") files.delete(stored);
      if (method !== "GET") return ok("");
      return files.has(stored) ? ok("the video") : { status: 404, body: "" };
    }
    const token = authorization?.replace("Bearer ", "") ?? query.get("access_token");
    if (token !== fake.token) return { status: 400, body: errorBody(190, "Error validating access token") };
    if (path === "/refresh_access_token") return ok({ access_token: (fake.token = `${fake.token}+`), token_type: "bearer", expires_in: 5_183_944 });
    if (path === "/v27.0/me") return ok({ user_id: "178", username: "mando.makes", followers_count: fake.followers, id: "999" });
    // With a key from Facebook's side the account is asked for by its number: "me" would be the person or the app behind the key.
    if (path === "/v27.0/178" && method === "GET") return ok({ username: "mando.makes", followers_count: fake.followers, id: "178" });
    const post = /^\/v27\.0\/(\w+)\/insights$/.exec(path)?.[1];
    if (post !== undefined) return ok({ data: Object.entries(fake.insights.get(post) ?? {}).map(([name, value]) => ({ name, period: "lifetime", values: [{ value }], id: `${post}/insights/${name}/lifetime` })) });
    if (path === "/v27.0/178/media" && method === "GET") return ok({ data: [...published].reverse().map(({ id, timestamp }) => ({ id, timestamp })) });
    if (path === "/v27.0/178/media") {
      const { video_url, caption } = JSON.parse(body.toString()) as { video_url: string; caption: string };
      if (!(await fetch(video_url)).ok) return { status: 400, body: errorBody(9004, "The media could not be fetched", 2207052) };
      const id = `c${containers.size + 1}`;
      containers.set(id, { status: "IN_PROGRESS", caption, asked: 0 });
      return ok({ id });
    }
    if (path === "/v27.0/178/media_publish") {
      const { creation_id } = JSON.parse(body.toString()) as { creation_id: string };
      const container = containers.get(creation_id);
      if (container?.status !== "FINISHED") return { status: 400, body: errorBody(9007, "The media is not ready for publishing", 2207027) };
      container.status = "PUBLISHED";
      const id = `m${published.length + 1}`;
      published.push({ id, caption: container.caption, timestamp: new Date(fake.now()).toISOString().replace(/\.\d+Z$/, "+0000") });
      return ok({ id });
    }
    const container = containers.get(path.replace("/v27.0/", ""));
    if (container === undefined) return { status: 400, body: errorBody(100, "Unsupported request") };
    if (container.status === "IN_PROGRESS" && container.asked++ >= fake.busyFor) container.status = "FINISHED";
    return ok({ status_code: container.status, id: path });
  }

  const server = createServer((request, response) => {
    void (async () => {
      const url = new URL(request.url ?? "/", "http://fake");
      const asked: Seen = { method: request.method ?? "", path: url.pathname, query: url.searchParams, authorization: request.headers.authorization, body: await read(request) };
      seen.push(asked);
      const wrong = fake.wrong(asked);
      if (wrong === "silent") return;
      if (wrong === "dropBefore") return void response.destroy();
      const given = wrong === null || wrong === "dropAfter" ? await answer(asked) : wrong;
      if (wrong === "dropAfter") return void response.destroy();
      response.writeHead(given.status, { "Content-Type": "application/json" });
      response.end(typeof given.body === "string" ? given.body : JSON.stringify(given.body));
    })();
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  fake.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  fake.close = () =>
    new Promise((done) => {
      server.close(() => done());
      server.closeAllConnections();
    });
  return fake;
}

export type FakeInstagram = Awaited<ReturnType<typeof startFakeInstagram>>;

/** Keeps his videos in the fake, through requests, so that tests can make the storage fail too. */
export function fakeStorage(fake: Pick<FakeInstagram, "url">) {
  const send = async (name: string, init: RequestInit): Promise<void> => {
    const answer = await fetch(`${fake.url}/bucket/${name}`, { ...init, signal: AbortSignal.timeout(1000) });
    if (!answer.ok) throw new Error(`The storage said ${answer.status}`);
  };
  return {
    url: (name: string) => `${fake.url}/public/${name}`,
    put: async (name: string, file: string) => send(name, { method: "PUT", body: await readFile(file) }),
    remove: (name: string) => send(name, { method: "DELETE" }),
  };
}
