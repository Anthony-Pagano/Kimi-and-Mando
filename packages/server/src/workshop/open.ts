// Puts the parts together for the things in Mando's flat: the AI that writes
// the scripts, the item maker that runs them, the folders they're kept in, and
// the author's page. What isn't set up is left out, and the game goes on
// without it.

import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { loadItemPrompts, writeItemScript, type ChatClient, type ItemPrompts } from "@kimi-mando/agents";
import type { ItemMaker } from "@kimi-mando/shared";
import { inWords } from "../in-words";
import type { MoodNight } from "../mood/mood-file";
import type { PageFile } from "../page";
import type { SERVER_SETTINGS } from "../settings";
import { openAuthorDoor } from "./author-door";
import { authorPage } from "./author-page";
import { openItemFolders } from "./item-folders";
import { createItemMaker, type MakeItem } from "./item-maker";
import { readWorkshopKeys } from "./keys";
import { openWorkshop } from "./workshop";

/** All that the server has to do with things in his flat. */
export interface ItemsSide {
  /** For the game: what it asks at every step. */
  readonly maker: ItemMaker;
  /** The model of an item that the author said yes to, by when it was asked for. */
  model(askedAt: number): PageFile | undefined;
  /** Answers the author's page. False if the request isn't for it. */
  handle(request: IncomingMessage, response: ServerResponse): boolean;
  /** Carries on with what's still to be made. */
  start(): void;
  stop(): Promise<void>;
}

export interface ItemsOptions {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly client: ChatClient;
  /** The folder the game is kept in. */
  readonly data: string;
  readonly settings: (typeof SERVER_SETTINGS)["items"];
  hasMoney(): boolean;
  now(): number;
  say(line: string): void;
  /** How Kimi feels, night by night, for the author's page. */
  readonly moodNights?: () => readonly MoodNight[];
  /** Others than the real ones, for tests. */
  readonly make?: MakeItem;
  readonly prompts?: ItemPrompts;
}

export function openItems({ env, client, data, settings, hasMoney, now, say, moodNights, ...forTests }: ItemsOptions): ItemsSide {
  const { maker, password, problems } = readWorkshopKeys(env, settings.author.shortestPassword);
  problems.forEach(say);

  /** The guide and the example for the AI; null if they aren't there. */
  function prompts(): ItemPrompts | null {
    try {
      return forTests.prompts ?? loadItemPrompts();
    } catch (error) {
      say(inWords(error));
      return null;
    }
  }

  // Without the author's page nobody could say yes to anything, so then nothing is made either.
  const found = maker === null || password === null ? null : prompts();
  const { maxErrorCharacters, longestMakeMs, files, script } = settings;
  const tools = maker === null || found === null ? null : {
    write: (item: Parameters<typeof writeItemScript>[2]) => writeItemScript(client, found, item, script),
    make: forTests.make ?? createItemMaker(maker, { longestMs: longestMakeMs, maxFileBytes: Math.max(files.maxModelBytes, files.maxPictureBytes), maxErrorCharacters }),
  };
  say(tools !== null ? "Things for his flat can be made. The author says yes or no at /author." : "No things for his flat: that takes ITEM_MAKER_URL, ITEM_MAKER_KEY and AUTHOR_PASSWORD.");

  const workshop = openWorkshop({ folders: openItemFolders(join(data, settings.folder), say), tools, settings, hasMoney, now, say });
  const page = password === null ? null : authorPage({ door: openAuthorDoor({ password, settings: settings.author, now, say }), workshop, maxFormBytes: settings.author.maxFormBytes, ...(moodNights === undefined ? {} : { moodNights }), say });
  return {
    maker: workshop.maker,
    model: workshop.model,
    handle: (request, response) => page?.(request, response) ?? false,
    start: workshop.start,
    stop: workshop.stop,
  };
}
