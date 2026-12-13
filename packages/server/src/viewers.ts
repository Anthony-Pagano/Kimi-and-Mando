// The site's front: it gives out the page (page.ts), and on the same port the
// viewers' WebSocket (docs/design/server-protocol.md). Each viewer gets a
// `hello` on connecting and every update after that. Viewers only watch:
// what they send is ignored, unless the author started the server with the
// speed controls on. Then a viewer can change the speed and nothing else:
// every message is checked against `viewerMessageSchema`. Nothing a viewer
// sends ever reaches an agent.

import { createServer } from "node:http";
import { viewerMessageSchema, type ServerMessage, type Speed } from "@kimi-mando/shared";
import { WebSocket, WebSocketServer } from "ws";
import { givePage, type Page } from "./page";
import { SERVER_SETTINGS } from "./settings";

export interface ViewerServer {
  /** The port it listens on (useful when started on port 0, which picks a free one). */
  readonly port: number;
  /** The address it listens on: only this machine (SERVER_SETTINGS.host). */
  readonly host: string;
  broadcast(message: ServerMessage): void;
  close(): Promise<void>;
}

export interface ViewerServerOptions {
  readonly port: number;
  readonly hello: () => ServerMessage;
  /** The built page to give out. Left out, there's only the live world. */
  readonly page?: Page;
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
  const page: Page = options.page ?? new Map();
  const web = createServer((request, response) => givePage(page, request, response));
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
    web.listen(options.port, SERVER_SETTINGS.host);
  });

  server.on("connection", (socket) => {
    socket.on("error", () => socket.terminate());
    socket.on("message", (data) => {
      if (!options.onSetSpeed) return;
      const speed = speedAskedFor(data);
      if (speed !== null) options.onSetSpeed(speed);
    });
    socket.send(JSON.stringify(options.hello()));
  });

  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : options.port;
  const host = typeof address === "object" && address !== null ? address.address : SERVER_SETTINGS.host;

  return {
    port,
    host,
    broadcast(message) {
      const text = JSON.stringify(message);
      for (const socket of server.clients) if (socket.readyState === WebSocket.OPEN) socket.send(text);
    },
    close: () =>
      new Promise<void>((resolve) => {
        for (const socket of server.clients) socket.terminate();
        server.close();
        web.close(() => resolve());
        web.closeAllConnections(); // browsers keep theirs open for the next file
      }),
  };
}
