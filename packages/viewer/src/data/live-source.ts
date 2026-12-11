// The live world: a WebSocket connection to the world server
// (packages/server, docs/design/server-protocol.md). On connecting the server
// says hello with the world as it is and the last game day of history; then
// it sends an update after every step. The only thing the viewer may send is
// a speed change. If the connection drops, this tries again every few
// seconds, and the next hello covers whatever was missed.

import { PROTOCOL_VERSION, type ServerMessage, type Speed } from "@kimi-mando/shared";
import type { UpdateListener, WorldSource, WorldUpdate } from "./feed";

/**
 * Where the connection is: trying to connect, live, or given up because the
 * server speaks another protocol, or the address can't be used at all.
 */
export type Connection = "connecting" | "live" | "incompatible" | "badAddress";

/** The parts of a browser WebSocket this uses, so tests can pass a stand-in. */
export interface SocketLike {
  onopen: (() => void) | null;
  onmessage: ((message: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  readonly readyState: number;
  send(data: string): void;
  close(): void;
}

/** A WebSocket's readyState when it's open (the standard's number, WebSocket.OPEN). */
const OPEN = 1;

export interface LiveSource extends WorldSource {
  /** Asks the server to change speed. Sent only while connected; every viewer then gets an update with the new clock. */
  setSpeed(speed: Speed): void;
  /** Where the connection is now. */
  readonly connection: Connection;
  /** Calls `listener` whenever the connection changes. Returns a function that stops it. */
  watchConnection(listener: (connection: Connection) => void): () => void;
}

export interface LiveSourceOptions {
  readonly url: string;
  /** Seconds between tries when the connection drops. */
  readonly retrySeconds: number;
  /** Opens a socket. Default: the browser's WebSocket. */
  readonly open?: (url: string) => SocketLike;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** What a message from the server turned out to be. */
export type Reading =
  | { readonly kind: "message"; readonly message: ServerMessage }
  /** A hello in another protocol version: its other parts may be shaped differently, so they're not read. */
  | { readonly kind: "otherProtocol"; readonly protocol: number }
  | { readonly kind: "unreadable" };

/**
 * Reads a message from the server. A hello's protocol version is checked
 * first, before anything else about it. Then only the outline is checked
 * (the server is ours and checks its own); the AI's words are only ever
 * shown as plain text anyway.
 */
export function readMessage(data: unknown): Reading {
  const unreadable = { kind: "unreadable" } as const;
  if (typeof data !== "string") return unreadable;
  let message: unknown;
  try {
    message = JSON.parse(data);
  } catch {
    return unreadable;
  }
  if (!isObject(message)) return unreadable;
  if (message.type === "hello" && typeof message.protocol === "number" && message.protocol !== PROTOCOL_VERSION) {
    return { kind: "otherProtocol", protocol: message.protocol };
  }
  if (!isObject(message.state) || !isObject(message.clock)) return unreadable;
  const shaped =
    (message.type === "hello" && typeof message.protocol === "number" && Array.isArray(message.backlog)) ||
    (message.type === "update" && Array.isArray(message.log));
  return shaped ? { kind: "message", message: message as unknown as ServerMessage } : unreadable;
}

export function createLiveSource(options: LiveSourceOptions): LiveSource {
  const open = options.open ?? ((url: string) => new WebSocket(url) as unknown as SocketLike);
  const listeners = new Set<UpdateListener>();
  const connectionListeners = new Set<(connection: Connection) => void>();
  let latest: WorldUpdate | null = null;
  let socket: SocketLike | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let connection: Connection = "connecting";
  /** Whether this connection's hello has come: updates before it are ignored. */
  let greeted = false;

  function setConnection(next: Connection): void {
    if (next === connection) return;
    connection = next;
    for (const listener of connectionListeners) listener(connection);
  }

  function send(update: WorldUpdate): void {
    latest = update;
    for (const listener of listeners) listener(update);
  }

  /** Stops for good (no more tries), in `why`. */
  function giveUp(why: Connection): void {
    setConnection(why);
    running = false;
    socket?.close();
  }

  function receive(reading: Reading): void {
    if (reading.kind === "unreadable") return;
    if (reading.kind === "otherProtocol") {
      console.error(`The world server speaks protocol ${reading.protocol}; this viewer speaks ${PROTOCOL_VERSION}. Not connecting.`);
      giveUp("incompatible");
      return;
    }
    const { message } = reading;
    if (message.type === "hello") {
      greeted = true;
      setConnection("live");
      send({ state: message.state, clock: message.clock, log: [], backlog: message.backlog });
      return;
    }
    if (!greeted) return;
    send({ state: message.state, clock: message.clock, log: message.log });
  }

  function connect(): void {
    retry = null;
    greeted = false;
    let current: SocketLike;
    try {
      current = open(options.url);
    } catch (error) {
      // Not a WebSocket address at all (a mistyped ?live=…): trying again won't help.
      console.error(`Can't connect to "${options.url}":`, error);
      giveUp("badAddress");
      return;
    }
    socket = current;
    current.onmessage = ({ data }) => {
      // Only the current connection counts: an old one's late messages are ignored.
      if (socket !== current) return;
      const reading = readMessage(data);
      if (reading.kind === "unreadable") console.warn("Skipped a message from the world server that the viewer can't read:", data);
      receive(reading);
    };
    current.onclose = () => {
      // An old connection closing late (after a stop and start) mustn't touch the new one.
      if (socket !== current) return;
      socket = null;
      if (!running) return;
      setConnection("connecting");
      retry = setTimeout(connect, options.retrySeconds * 1000);
    };
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      // A late listener gets the world as it is now (without history: that went to the first).
      if (latest) listener({ state: latest.state, ...(latest.clock ? { clock: latest.clock } : {}), log: [] });
      return () => listeners.delete(listener);
    },
    start() {
      if (running) return;
      running = true;
      setConnection("connecting");
      connect();
    },
    stop() {
      running = false;
      if (retry !== null) clearTimeout(retry);
      retry = null;
      const current = socket;
      socket = null;
      current?.close();
    },
    setSpeed(speed) {
      if (socket && greeted && socket.readyState === OPEN) socket.send(JSON.stringify({ type: "setSpeed", speed }));
    },
    get connection() {
      return connection;
    },
    watchConnection(listener) {
      connectionListeners.add(listener);
      return () => connectionListeners.delete(listener);
    },
  };
}

