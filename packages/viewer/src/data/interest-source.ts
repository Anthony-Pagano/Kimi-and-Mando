// Fetches the map of his interests from the world server. It isn't part of
// what the server sends at every step, as it only ever grows: the map panel
// (ui/map-panel.ts) asks for it when somebody opens it.

import type { InterestMap } from "@kimi-mando/shared";

/** Where the map is: on the same server as the world, whose address starts with ws (or wss) where a page's has http (or https). */
export function interestsAddress(worldUrl: string): string {
  return new URL("/interests.json", worldUrl).href.replace(/^ws/, "http");
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** The parts of a topic that are lists. */
const LISTS = ["ratings", "milestones", "facts", "videos", "items"] as const;

/** Whether this has the outline of a map. Like the world's messages, that's all that's checked: the server is ours. */
function isMap(data: unknown): data is InterestMap {
  if (!isObject(data) || typeof data.at !== "number" || !Array.isArray(data.topics)) return false;
  return data.topics.every((topic) => isObject(topic) && typeof topic.name === "string" && LISTS.every((list) => Array.isArray(topic[list])));
}

/** Asks the server for the map, once. Fails if it can't be reached, takes too long, or sends something else. `ask` is the browser's `fetch`; tests pass a stand-in. */
export async function fetchInterests(worldUrl: string, waitSeconds: number, ask: (address: string, options?: RequestInit) => Promise<Response> = fetch): Promise<InterestMap> {
  const answer = await ask(interestsAddress(worldUrl), { signal: AbortSignal.timeout(waitSeconds * 1000) });
  if (!answer.ok) throw new Error(`The world server answered ${answer.status}`);
  const data: unknown = await answer.json();
  if (!isMap(data)) throw new Error("What the world server sent isn't a map");
  return data;
}
