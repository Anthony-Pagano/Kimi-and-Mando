import type { WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { heardKimi, heardMando, NO_WATCH, syncWatch, uncovered } from "./lie-watch";

const fresh = createWorld(Date.parse("2026-12-15T21:00:00Z"));
const hiding = (...items: ("controller" | "phone")[]): WorldState => ({
  ...fresh,
  items: { ...fresh.items, ...Object.fromEntries(items.map((item) => [item, "hidden"])) },
});

describe("the lie watch", () => {
  it("asked, then answered, then caught: he remembers exactly what she told him", () => {
    let watch = syncWatch(NO_WATCH, hiding("controller"));
    watch = heardMando(watch, "Kimi, where's my Controller?");
    watch = heardKimi(watch, "No idea. Check the couch?");
    watch = heardKimi(watch, "Or under the bed.");
    expect(uncovered(watch, "controller")).toBe('When you asked about the controller, Kimi told you: "No idea. Check the couch?". She\'d hidden it herself.');
  });

  it("if he never asked, or she never answered, there's no lie to uncover", () => {
    const watched = syncWatch(NO_WATCH, hiding("controller"));
    expect(uncovered(heardKimi(watched, "Shift today?"), "controller")).toBeNull();
    expect(uncovered(heardMando(watched, "Where's the controller?"), "controller")).toBeNull();
  });

  it("only what she says after he asks counts as her answer", () => {
    let watch = syncWatch(NO_WATCH, hiding("controller"));
    watch = heardKimi(watch, "Morning!");
    watch = heardMando(watch, "Seen the controller?");
    watch = heardKimi(watch, "Nope.");
    expect(uncovered(watch, "controller")).toContain('"Nope."');
  });

  it("one line can ask about both; an item that isn't hidden isn't watched", () => {
    let watch = syncWatch(NO_WATCH, hiding("controller", "phone"));
    watch = heardMando(watch, "My phone AND the controller are gone?");
    watch = heardKimi(watch, "Weird.");
    expect(uncovered(watch, "controller")).toContain('"Weird."');
    expect(uncovered(watch, "phone")).toContain('"Weird."');
    const onlyPhone = heardKimi(heardMando(syncWatch(NO_WATCH, hiding("phone")), "Where's the controller?"), "Dunno.");
    expect(uncovered(onlyPhone, "controller")).toBeNull();
  });

  it("an item that comes back is dropped, so hiding it again starts fresh", () => {
    let watch = syncWatch(NO_WATCH, hiding("controller"));
    watch = heardKimi(heardMando(watch, "controller?"), "No clue.");
    watch = syncWatch(watch, fresh); // found, or returned by an eviction
    expect(watch).toEqual(NO_WATCH);
    watch = syncWatch(watch, hiding("controller"));
    expect(uncovered(watch, "controller")).toBeNull();
  });
});
