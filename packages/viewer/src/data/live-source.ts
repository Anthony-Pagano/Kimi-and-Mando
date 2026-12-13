// The live world: a WebSocket connection to the world server
// (packages/server, docs/design/server-protocol.md). On connecting the server
// says hello with the world as it is and the last game day of history; then
// it sends an update after every step. The only thing the viewer may send is
// a speed change. If the connection drops, this tries again every few
// seconds, and the next hello covers whatever was missed.

import { PROTOCOL_VERSION, type EpochMs, type PastMoment, type ServerMessage, type Speed, type WorldState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { UpdateListener, WorldSource, WorldUpdate } from "./feed";
import { MINUTE_MS } from "./mock-script";

/**
 * Where the connection is: trying to connect, live, waiting for a place
 * because too many are watching, or given up because the server speaks
 * another protocol, or the address can't be used at all.
 */
export type Connection = "connecting" | "live" | "full" | "incompatible" | "badAddress";

/** The parts of a browser WebSocket this uses, so tests can pass a stand-in. */
export interface SocketLike {
  onopen: (() => void) | null;
  onmessage: ((message: { data: unknown }) => void) | null;
  onclose: ((event?: { readonly code: number }) => void) | null;
  readonly readyState: number;
  send(data: string): void;
  close(): void;
}

/** A WebSocket's readyState when it's open (the standard's number, WebSocket.OPEN). */
const OPEN = 1;

/** The number the server closes with when it's full (the standard's "try again later"). */
const TRY_AGAIN_LATER = 1013;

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
  /** Seconds between tries when the server is full. */
  readonly fullRetrySeconds: number;
  /** Opens a socket. Default: the browser's WebSocket. */
  readonly open?: (url: string) => SocketLike;
  /** How far ahead of the last update the shown time may run, and how fast-forward's pace is measured. */
  readonly displayClock: Visuals["displayClock"];
  /** The page's real time in milliseconds, for measuring fast-forward. Default: `performance.now`. */
  readonly realNow?: () => number;
  /** The time on the visitor's own clock. Default: `Date.now`. */
  readonly clockNow?: () => number;
}

/** When an update arrived: its game time and the real time it came. */
export interface Arrival {
  readonly gameMs: number;
  readonly realMs: number;
}

/**
 * How fast game time runs, in game milliseconds per real millisecond: 1 at
 * real time, 0 when paused. Fast-forward has no fixed speed (it goes as
 * fast as the AI answers), so it's measured from the recent updates, oldest
 * first; with fewer than two there's nothing to measure, so 0.
 */
export function livePace(recent: readonly Arrival[], speed: Speed): number {
  if (speed === "realTime") return 1;
  if (speed === "paused") return 0;
  const oldest = recent[0];
  const newest = recent.at(-1);
  if (!oldest || !newest || newest.realMs <= oldest.realMs) return 0;
  return (newest.gameMs - oldest.gameMs) / (newest.realMs - oldest.realMs);
}

/**
 * How many milliseconds ago the world was like this, as a page opens on it in
 * real time: the world only moves every few minutes, and its time is the real
 * time, so the visitor's clock says how long it has been since. Never more
 * than one step, and nothing when their clock can't be right: it's before the
 * world's time, or so far past it that the next step would have come (or the
 * world has been off, and is catching up).
 */
export function openedLate(worldTime: EpochMs, speed: Speed, clockNow: EpochMs, { stepMinutes, maxAheadMinutes }: Visuals["displayClock"]): number {
  const late = clockNow - worldTime;
  if (speed !== "realTime" || late < 0 || late > maxAheadMinutes * MINUTE_MS) return 0;
  return Math.min(late, stepMinutes * MINUTE_MS);
}

/**
 * How his needs went over the last game day, for their graphs: the server's
 * hello has the whole world at every step of it. Empty for a new game, and
 * left out only by a server from before it kept them.
 */
function needsBefore(past: readonly PastMoment[] | undefined): Pick<WorldUpdate, "needsBefore"> {
  if (!past) return {};
  return { needsBefore: past.map(({ state }) => ({ at: state.time, needs: state.mando.needs })) };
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
  /** The latest updates' arrival times, for measuring fast-forward's pace. */
  let arrivals: Arrival[] = [];
  /** The speed they were measured at. */
  let measured: Speed | null = null;
  const realNow = options.realNow ?? (() => performance.now());
  const clockNow = options.clockNow ?? (() => Date.now());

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

  /** How fast the shown time runs after this update, from when, and how far it may go. */
  function timing(state: WorldState, speed: Speed): Pick<WorldUpdate, "pace" | "until" | "ago"> {
    // A new speed is measured afresh, so time spent paused never counts.
    if (speed !== measured) arrivals = [];
    measured = speed;
    // The first one (the hello, or the speed was changed) comes between two steps; the others as each is made.
    const ago = arrivals.length === 0 ? openedLate(state.time, speed, clockNow(), options.displayClock) : 0;
    arrivals = [...arrivals, { gameMs: state.time, realMs: realNow() }].slice(-options.displayClock.paceSamples);
    return {
      pace: livePace(arrivals, speed),
      until: state.time + options.displayClock.maxAheadMinutes * MINUTE_MS,
      ...(ago > 0 ? { ago } : {}),
    };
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
      arrivals = [];
      send({ state: message.state, clock: message.clock, log: [], backlog: message.backlog, ...needsBefore(message.past), ...(message.past ? { past: message.past } : {}), ...timing(message.state, message.clock.speed) });
      return;
    }
    if (!greeted) return;
    send({ state: message.state, clock: message.clock, log: message.log, ...timing(message.state, message.clock.speed) });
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
    current.onclose = (event) => {
      // An old connection closing late (after a stop and start) mustn't touch the new one.
      if (socket !== current) return;
      socket = null;
      if (!running) return;
      const full = event?.code === TRY_AGAIN_LATER;
      setConnection(full ? "full" : "connecting");
      retry = setTimeout(connect, (full ? options.fullRetrySeconds : options.retrySeconds) * 1000);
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

