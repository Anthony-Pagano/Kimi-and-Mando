// The site's front: it gives out the page (page.ts), and on the same port the
// viewers' WebSocket (docs/design/server-protocol.md). Each viewer gets a
// `hello` on connecting and every update after that. Viewers only watch:
// what they send is ignored, unless the author started the server with the
// speed controls on. Then a viewer can change the speed and nothing else:
// every message is checked against `viewerMessageSchema`. Nothing a viewer
// sends ever reaches an agent.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { viewerMessageSchema, type ServerMessage, type Speed } from "@kimi-mando/shared";
import { WebSocket, WebSocketServer } from "ws";
import { limitData, type DataPerMonth } from "./data-limit";
import { givePage, itemAt, jsonFile, type Page, type PageFile } from "./page";
import { SERVER_SETTINGS } from "./settings";

export interface ViewerServer {
  /** The port it listens on (useful when started on port 0, which picks a free one). */
  readonly port: number;
  /** The address it listens on: only this machine (SERVER_SETTINGS.host), unless it was started with --open. */
  readonly host: string;
  broadcast(message: ServerMessage): void;
  close(): Promise<void>;
}

/** How many can watch, and how bad a connection may get (SERVER_SETTINGS says why). */
export interface ViewerLimits {
  readonly maxViewers: number;
  readonly maxBehindBytes: number;
  readonly pingMs: number;
}

/** The standard's number for "try again later", sent when it's full. The viewer knows it by this number (live-source.ts). */
const TRY_AGAIN_LATER = 1013;

export interface ViewerServerOptions {
  readonly port: number;
  /** Listen to other computers too. Left out, only this machine can reach it. */
  readonly open?: boolean;
  readonly hello: () => ServerMessage;
  /** The built page to give out. Left out, there's only the live world. */
  readonly page?: Page;
  /** What there is to fetch besides the page, by its address: made when it's asked for, and again only after the next update. */
  readonly data?: ReadonlyMap<string, () => unknown>;
  /** The model of a thing in his flat, by when he asked for it. Undefined if there's none to give out. */
  readonly itemModel?: (askedAt: number) => PageFile | undefined;
  /** The most data to send in a month, and the file to count it in. Left out, there's no limit. */
  readonly dataPerMonth?: { readonly limit: DataPerMonth; readonly path: string; readonly now: () => number };
  /** Asked first about every request. True if it has answered: the video worker's and Instagram's aren't for the page. */
  readonly others?: (request: IncomingMessage, response: ServerResponse) => boolean;
  /** Other limits than SERVER_SETTINGS, for tests. */
  readonly limits?: Partial<ViewerLimits>;
  /** Called when a viewer asks for another speed. Left out, viewers can't change it: a stranger in fast-forward would spend the AI money. */
  readonly onSetSpeed?: (speed: Speed) => void;
}

/** The speed asked for, or null if the message isn't a valid setSpeed. */
function speedAskedFor(data: unknown): Speed | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(data));
  } catch {
    return null;
  }
  const message = viewerMessageSchema.safeParse(parsed);
  return message.success ? message.data.speed : null;
}

export async function startViewerServer(options: ViewerServerOptions): Promise<ViewerServer> {
  const { maxViewers, maxBehindBytes, pingMs }: ViewerLimits = { ...SERVER_SETTINGS, ...options.limits };
  const page: Page = options.page ?? new Map();
  /** What was asked for since the last update. */
  const fetched = new Map<string, PageFile>();
  const made = (address: string): PageFile | undefined => {
    const askedAt = itemAt(address);
    if (askedAt !== null) return options.itemModel?.(askedAt);
    const make = options.data?.get(address);
    if (make === undefined) return undefined;
    const file = fetched.get(address) ?? jsonFile(make());
    fetched.set(address, file);
    return file;
  };
  const web = createServer((request, response) => {
    if (!options.others?.(request, response)) givePage(page, request, response, dataLimit, made);
  });
  const data = options.dataPerMonth;
  const dataLimit = data ? limitData(web, data.limit, { path: data.path, now: data.now, log: console.log }) : null;
  const saveData = (): void => {
    try {
      dataLimit?.save();
    } catch (error) {
      console.log(`Couldn't write down how much data was sent: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  const dataSaves = data ? setInterval(saveData, data.limit.saveMs) : undefined;
  // Messages over maxPayload (unpacked) close that one connection; the rest carry on.
  // What's sent is compressed: a hello with a whole game day in it is several
  // hundred kilobytes, and very repetitive.
  const server = new WebSocketServer({
    server: web,
    maxPayload: SERVER_SETTINGS.maxViewerMessageBytes,
    perMessageDeflate: true,
  });
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
    web.listen(options.port, options.open ? SERVER_SETTINGS.openHost : SERVER_SETTINGS.host);
  });

  /** Everyone watching, and whether they've answered since the last check. */
  const watching = new Map<WebSocket, { answered: boolean }>();
  /** The hello as text, worked out once for everyone who comes before the next update: it's big, and many may come at once. */
  let hello: string | null = null;

  server.on("connection", (socket) => {
    socket.on("error", () => socket.terminate());
    if (watching.size >= maxViewers || dataLimit?.restOfPage() === false) {
      socket.close(TRY_AGAIN_LATER);
      return;
    }
    const viewer = { answered: true };
    watching.set(socket, viewer);
    socket.on("close", () => watching.delete(socket));
    socket.on("pong", () => {
      viewer.answered = true;
    });
    socket.on("message", (data) => {
      if (!options.onSetSpeed) return;
      const speed = speedAskedFor(data);
      if (speed !== null) options.onSetSpeed(speed);
    });
    hello ??= JSON.stringify(options.hello());
    socket.send(hello);
  });

  // Every browser answers a ping by itself. Whoever didn't since the last one is gone (a closed laptop, say) without a goodbye.
  const checks = setInterval(() => {
    for (const [socket, viewer] of watching) {
      if (!viewer.answered) {
        socket.terminate();
        continue;
      }
      viewer.answered = false;
      socket.ping();
    }
  }, pingMs);

  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : options.port;
  const host = typeof address === "object" && address !== null ? address.address : SERVER_SETTINGS.host;

  return {
    port,
    host,
    broadcast(message) {
      hello = null;
      fetched.clear();
      const text = JSON.stringify(message);
      for (const socket of watching.keys()) {
        if (socket.bufferedAmount > maxBehindBytes) socket.terminate();
        else if (socket.readyState === WebSocket.OPEN) socket.send(text);
      }
    },
    close: () =>
      new Promise<void>((resolve) => {
        clearInterval(checks);
        clearInterval(dataSaves);
        for (const socket of server.clients) socket.terminate();
        server.close();
        web.close(() => {
          saveData();
          resolve();
        });
        web.closeAllConnections(); // browsers keep theirs open for the next file
      }),
  };
}
