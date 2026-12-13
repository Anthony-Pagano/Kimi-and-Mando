// @vitest-environment happy-dom
import type { Clock, Speed } from "@kimi-mando/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import type { UpdateListener } from "../data/feed";
import type { Connection, LiveSource } from "../data/live-source";
import { mockStartState } from "../data/mock-script";
import { CONNECTION_NOTES, createLiveStatus, OFFLINE_NOTE } from "./live-status";

const state = mockStartState(Date.parse(VISUALS.mock.firstMidnight));

/** A live source the test drives. */
function fakeLive() {
  const listeners = new Set<UpdateListener>();
  const watchers = new Set<(connection: Connection) => void>();
  const asked: Speed[] = [];
  let connection: Connection = "connecting";
  const source: LiveSource = {
    subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    start() {},
    stop() {},
    setSpeed: (speed) => asked.push(speed),
    get connection() {
      return connection;
    },
    watchConnection: (watcher) => (watchers.add(watcher), () => watchers.delete(watcher)),
  };
  const connect = (next: Connection): void => {
    connection = next;
    for (const watcher of watchers) watcher(next);
  };
  const clockAt = (speed: Speed, world = state): void => {
    const clock: Clock = { speed, rentDueAt: 0, week: 1 };
    for (const listener of listeners) listener({ state: world, clock, log: [] });
  };
  return { source, asked, connect, clockAt };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("the live status", () => {
  it("says it's connecting until it's live, and again if the connection drops", () => {
    const { source, connect } = fakeLive();
    const { element } = createLiveStatus(source, { controls: false, offlineSeconds: 10 });
    const note = element.querySelector<HTMLElement>(".connection")!;
    expect(note.hidden).toBe(false);
    expect(note.textContent).toBe(CONNECTION_NOTES.connecting);
    connect("live");
    expect(note.hidden).toBe(true);
    connect("connecting");
    expect(note.hidden).toBe(false);
    connect("incompatible");
    expect(note.textContent).toBe(CONNECTION_NOTES.incompatible);
  });

  it("says the apartment is offline once it has tried for a while, and not for a short break", () => {
    vi.useFakeTimers();
    const { source, connect } = fakeLive();
    const { element } = createLiveStatus(source, { controls: false, offlineSeconds: 10 });
    const note = element.querySelector<HTMLElement>(".connection")!;
    vi.advanceTimersByTime(9_900);
    expect(note.textContent).toBe(CONNECTION_NOTES.connecting);
    expect(element.classList.contains("offline")).toBe(false);
    vi.advanceTimersByTime(200);
    expect(note.textContent).toBe(OFFLINE_NOTE);
    expect(element.classList.contains("offline")).toBe(true);
    connect("live");
    expect(note.hidden).toBe(true);
    expect(element.classList.contains("offline")).toBe(false);
    // Away for 5 seconds, and back.
    connect("connecting");
    vi.advanceTimersByTime(5_000);
    expect(note.textContent).toBe(CONNECTION_NOTES.connecting);
    connect("live");
    vi.advanceTimersByTime(60_000);
    expect(element.classList.contains("offline")).toBe(false);
  });

  it("shows no speed buttons to visitors", () => {
    const { source } = fakeLive();
    expect(createLiveStatus(source, { controls: false, offlineSeconds: 10 }).element.querySelector("button")).toBeNull();
  });

  it("has none for a game that posts to Instagram, which always runs in real time", () => {
    const { source, clockAt } = fakeLive();
    const speeds = createLiveStatus(source, { controls: true }).element.querySelector<HTMLElement>(".speeds")!;
    clockAt("realTime");
    expect(speeds.hidden).toBe(false);
    clockAt("realTime", { ...state, content: { ...state.content, live: { goingUp: [], working: true, sent: { date: "", count: 0 } } } });
    expect(speeds.hidden).toBe(true);
  });

  it("gives the author speed buttons that ask the server, and shows the speed the world is at", () => {
    const { source, asked, clockAt, connect } = fakeLive();
    const { element } = createLiveStatus(source, { controls: true, offlineSeconds: 10 });
    const buttons = [...element.querySelectorAll("button")];
    // Not usable until connected.
    expect(buttons.every((button) => button.disabled)).toBe(true);
    connect("live");
    expect(buttons.some((button) => button.disabled)).toBe(false);
    expect(buttons.map((button) => button.textContent)).toEqual(["Pause", "Real time", "Fast-forward"]);
    buttons[0]!.click();
    expect(asked).toEqual(["paused"]);
    // Nothing shows as chosen until the world says so.
    expect(buttons.map((button) => button.getAttribute("aria-pressed"))).toEqual(["false", "false", "false"]);
    clockAt("paused");
    expect(buttons.map((button) => button.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
  });

  it("disables the speed buttons when the connection drops", () => {
    const { source, connect } = fakeLive();
    const { element } = createLiveStatus(source, { controls: true, offlineSeconds: 10 });
    connect("live");
    connect("connecting");
    expect([...element.querySelectorAll("button")].every((button) => button.disabled)).toBe(true);
  });
});
