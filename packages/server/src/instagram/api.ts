// Talking to Instagram (docs/design/instagram.md, "Uploading"): the few calls
// needed to put a Reel up. There are two ways in, and the calls are the same:
// - with a login from Instagram itself (graph.instagram.com);
// - with a key from Facebook's side (graph.facebook.com), the only kind Meta
//   gives to newer apps. That key belongs to a person or an app and not to the
//   Instagram account, so the account has to be named by its number.
// Nothing that people write on Instagram is ever
// asked for. Only a live game opens this (mode.ts).

import { z } from "zod";

/** Where a container (Instagram's word for a video it's getting ready) is up to. It expires if it isn't published within a day. */
export const CONTAINER_STATUSES = ["IN_PROGRESS", "FINISHED", "PUBLISHED", "ERROR", "EXPIRED"] as const;
export type ContainerStatus = (typeof CONTAINER_STATUSES)[number];

export interface Reel {
  readonly videoUrl: string;
  readonly caption: string;
}

/** A video on the account, and when it went up. */
export interface Post {
  readonly id: string;
  readonly at: number;
}

export interface InstagramApi {
  /** `followers` is null if Instagram doesn't say. */
  me(): Promise<{ readonly userId: string; readonly username: string; readonly followers: number | null }>;
  /** Gives Instagram a video to get ready. Returns its container's id. */
  createReel(reel: Reel): Promise<string>;
  status(container: string): Promise<ContainerStatus>;
  /** Puts it up. Returns the post's id. */
  publish(container: string): Promise<string>;
  /** The account's latest posts, newest first. */
  latest(): Promise<readonly Post[]>;
  /** How many times a post was watched, and liked. Null for what it has no number for, as with a post that's gone or too new. Up to two days late. */
  numbers(post: string): Promise<{ readonly views: number | null; readonly likes: number | null }>;
  /** A new login for the same account, good for 60 days. Only for Instagram's own login. */
  renew(): Promise<string>;
}

export class InstagramError extends Error {
  /** `blocked`: Instagram won't let this account post, whatever the video. Otherwise trying again may work. `code` and `subcode`: Instagram's own numbers for it, if it gave them. */
  constructor(
    message: string,
    readonly blocked: boolean,
    readonly code: number | null = null,
    readonly subcode: number | null = null,
  ) {
    super(message);
  }
}

/** Instagram's error numbers that mean the login or the account, not this one request: an invalid login, a missing permission, a restricted or blocked account. */
const BLOCKED_CODES: readonly number[] = [3, 10, 25, 102, 190, 368];
/** The same among its finer numbers: the day's limit, a restricted account, and posts that look like spam. */
const BLOCKED_SUBCODES: readonly number[] = [2207042, 2207050, 2207051];
const isBlocked = (code: number, subcode = 0): boolean => BLOCKED_CODES.includes(code) || (code >= 200 && code < 300) || BLOCKED_SUBCODES.includes(subcode);

/** Too few people have seen a post for it to have numbers. A missing permission has the same error number, so only the words tell which it is. */
const tooFewViewers = ({ code, message }: InstagramError): boolean => code === 10 && /not enough viewers/i.test(message);
/** It can't find the post. 100 alone isn't enough: that's for any question it can't make sense of. */
const cantFind = ({ code, subcode }: InstagramError): boolean => code === 100 && subcode === 33;

const errorSchema = z.object({ error: z.object({ message: z.string(), code: z.number(), error_subcode: z.number().optional() }) });
const idSchema = z.object({ id: z.string() });
// As text: these numbers are too long for JavaScript to hold exactly.
/** A number that may come as text. Anything else is no number, and no reason to stop. */
const countSchema = z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).nullable().catch(null);
const meSchema = z.object({ user_id: z.string(), username: z.string(), followers_count: countSchema });
const accountSchema = meSchema.omit({ user_id: true });
const statusSchema = z.object({ status_code: z.enum(CONTAINER_STATUSES) });
const latestSchema = z.object({ data: z.array(z.object({ id: z.string(), timestamp: z.string() })) });
const insightsSchema = z.object({
  data: z.array(z.object({ name: z.string(), values: z.array(z.object({ value: z.number() })).optional(), total_value: z.object({ value: z.number() }).optional() })),
});
const renewSchema = z.object({ access_token: z.string().min(1) });

export interface ApiOptions {
  readonly baseUrl: string;
  readonly version: string;
  /** A call that takes longer is given up on. */
  readonly longestCallMs: number;
  /** The account's number, with a key from Facebook's side. Null with Instagram's own login, which knows whose it is. */
  readonly account: string | null;
  /** The login to use right now: it changes when it's renewed. */
  token(): string;
}

export function createInstagramApi({ baseUrl, version, longestCallMs, account: known, token }: ApiOptions): InstagramApi {
  let userId = known;

  /** Every failure goes through here, so the login is never in a message. */
  const failure = (detail: string, blocked = false, code: number | null = null, subcode: number | null = null): InstagramError => {
    const hidden = [token(), encodeURIComponent(token()), new URLSearchParams({ t: token() }).toString().slice(2)];
    return new InstagramError(hidden.reduce((text, secret) => text.split(secret).join("[login]"), `Instagram: ${detail}`), blocked, code, subcode);
  };

  async function call<T>(schema: z.ZodType<T>, method: "GET" | "POST", path: string, values: Readonly<Record<string, unknown>> = {}, signedIn = true): Promise<T> {
    const url = new URL(path, baseUrl);
    if (method === "GET") for (const [name, value] of Object.entries(values)) url.searchParams.set(name, String(value));
    let status: number;
    let text: string;
    try {
      const response = await fetch(url, {
        method,
        redirect: "error", // the login only ever goes to Instagram itself
        signal: AbortSignal.timeout(longestCallMs), // covers reading the answer too
        headers: { ...(signedIn ? { Authorization: `Bearer ${token()}` } : {}), ...(method === "POST" ? { "Content-Type": "application/json" } : {}) },
        ...(method === "POST" ? { body: JSON.stringify(values) } : {}),
      });
      status = response.status;
      text = await response.text();
    } catch (error) {
      throw failure(`no answer (${error instanceof Error ? error.message : String(error)})`);
    }
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw failure(`${status}, and the answer wasn't JSON`);
    }
    const problem = errorSchema.safeParse(body);
    if (problem.success) {
      const { message, code, error_subcode: subcode } = problem.data.error;
      throw failure(`${message} (code ${code}${subcode === undefined ? "" : `, ${subcode}`})`, isBlocked(code, subcode), code, subcode);
    }
    const answer = schema.safeParse(body);
    if (!answer.success || status >= 400) throw failure(`${status}, with an answer that can't be used`);
    return answer.data;
  }

  const me = async () => {
    if (known !== null) {
      const { username, followers_count } = await call(accountSchema, "GET", `/${version}/${known}`, { fields: "username,followers_count" });
      return { userId: known, username, followers: followers_count };
    }
    const found = await call(meSchema, "GET", `/${version}/me`, { fields: "user_id,username,followers_count" });
    userId = found.user_id;
    return { userId, username: found.username, followers: found.followers_count };
  };
  const account = async (): Promise<string> => `/${version}/${userId ?? (await me()).userId}`;

  const latest = async (): Promise<Post[]> => {
    const { data } = await call(latestSchema, "GET", `${await account()}/media`, { fields: "id,timestamp" });
    // Instagram writes "+0000" where dates in code want "+00:00".
    return data.map(({ id, timestamp }) => ({ id, at: Date.parse(timestamp.replace(/([+-]\d\d)(\d\d)$/, "$1:$2")) }));
  };

  return {
    me,
    async createReel({ videoUrl, caption }) {
      // `is_ai_generated` puts Instagram's own AI label on it.
      const reel = { media_type: "REELS", video_url: videoUrl, caption, share_to_feed: true, is_ai_generated: true };
      return (await call(idSchema, "POST", `${await account()}/media`, reel)).id;
    },
    status: async (container) => (await call(statusSchema, "GET", `/${version}/${container}`, { fields: "status_code" })).status_code,
    publish: async (container) => (await call(idSchema, "POST", `${await account()}/media_publish`, { creation_id: container })).id,
    latest,
    async numbers(post) {
      try {
        const { data } = await call(insightsSchema, "GET", `/${version}/${post}/insights`, { metric: "views,likes" });
        const read = (wanted: string): number | null => {
          const found = data.find(({ name }) => name === wanted);
          return found?.total_value?.value ?? found?.values?.at(-1)?.value ?? null;
        };
        return { views: read("views"), likes: read("likes") };
      } catch (error) {
        if (!(error instanceof InstagramError)) throw error;
        // "Can't find it" may also be a missing permission, so the account's own list has to agree.
        const none = tooFewViewers(error) || (cantFind(error) && !(await latest()).some(({ id }) => id === post));
        if (none) return { views: null, likes: null };
        throw error;
      }
    },
    // The one call where the login goes in the address: that's the only way Instagram takes it.
    renew: async () => (await call(renewSchema, "GET", "/refresh_access_token", { grant_type: "ig_refresh_token", access_token: token() }, false)).access_token,
  };
}
