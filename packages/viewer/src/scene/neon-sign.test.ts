// The neon sign: painted only when its words change, with a short flicker,
// and dark while there's nothing for it to say. The canvas is a pretend one
// that remembers what was written on it.

import type { WorldState } from "@kimi-mando/shared";
import { Vector3, type Mesh, type MeshBasicMaterial, type PlaneGeometry } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import pageCode from "../main.ts?raw";
import studioCode from "../studio/studio.ts?raw";
import { createDirector } from "../characters/director";
import { VISUALS } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { DOING_WORDS, type SignWords } from "../ui/sign-words";
import { createApartment } from "./apartment";
import { createStage } from "./create-stage";
import { fitCamera } from "./fit-camera";
import { createNeonSign, type NeonSign } from "./neon-sign";

const { neonSign } = VISUALS;
const FRAME = 1 / 30;
/** How wide a letter is, as a share of its height: about what a wide, bold font has. */
const LETTER = 0.62;

const tv = (top = "21:04"): SignWords => ({ top, bottom: "watching TV", clock: true, quiet: false });
const work: SignWords = { top: "AT WORK", bottom: "back at 17:20", clock: false, quiet: false };

/** A canvas that only remembers. */
function pretendCanvas() {
  const written: { text: string; size: number }[] = [];
  let paints = 0;
  const sizeOf = (font: string): number => Number(/([\d.]+)px/.exec(font)![1]);
  const context = {
    font: "",
    clearRect: () => {
      paints++;
      written.length = 0;
    },
    measureText: (text: string) => ({ width: text.length * LETTER * sizeOf(context.font) }),
    strokeText: () => {},
    fillText: (text: string) => void written.push({ text, size: sizeOf(context.font) }),
  };
  return { canvas: { width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement, written, paints: () => paints };
}

let drawn: ReturnType<typeof pretendCanvas>;
let sign: NeonSign;
beforeEach(() => {
  drawn = pretendCanvas();
  sign = createNeonSign(VISUALS, () => drawn.canvas);
});
/** The sign's letters, and the glow on the wall round it. */
const part = (name: string): Mesh<PlaneGeometry, MeshBasicMaterial> => sign.group.getObjectByName(name) as never;
/** How brightly the letters shine, 0 to 1. */
const bright = (): number => (part("letters").visible ? part("letters").material.color.r : 0);
/** Lets time pass in frames, and gives how bright it was in each. */
const pass = (words: SignWords | null, seconds: number, lamps = 0): number[] =>
  Array.from({ length: Math.round(seconds / FRAME) }, () => (sign.show(words, lamps, FRAME), bright()));
const text = (): string[] => drawn.written.map((each) => each.text);

describe("the neon sign", () => {
  it("is dark, and unpainted, while it has nothing to say", () => {
    pass(null, 1);
    expect(bright()).toBe(0);
    expect(part("glow").visible).toBe(false);
    expect(drawn.paints()).toBe(0);
  });

  it("shows its two lines, and paints them once however long they stay", () => {
    pass(work, 20);
    expect(text()).toEqual(["AT WORK", "back at 17:20"]);
    expect(drawn.paints()).toBe(1);
  });

  it("paints new words at once, with a short flicker that ends as bright as before", () => {
    const steady = pass(tv(), 3).at(-1)!;
    const seen = pass(work, 3);
    expect(text()).toEqual(["AT WORK", "back at 17:20"]);
    expect(drawn.paints()).toBe(2);
    expect(Math.min(...seen)).toBeLessThan(steady * 0.7);
    // Never brighter than it was: a dip is calmer than a flash.
    expect(Math.max(...seen)).toBeLessThanOrEqual(steady + 1e-6);
    const last = seen.findLastIndex((each) => each < steady - 1e-6);
    expect(last * FRAME).toBeLessThan(1);
    expect(seen.at(-1)).toBeCloseTo(steady);
  });

  it("doesn't flicker as its clock goes on, and moves it on only now and then when time runs fast", () => {
    const steady = pass(tv("21:00"), 3).at(-1)!;
    const before = drawn.paints();
    const seen: number[] = [];
    // A game minute every frame, for ten seconds.
    for (let frame = 0; frame < 300; frame++) seen.push(...pass(tv(`21:${String(frame % 60).padStart(2, "0")}`), FRAME));
    expect(Math.min(...seen)).toBeCloseTo(steady);
    expect(drawn.paints() - before).toBeGreaterThanOrEqual(3);
    expect(drawn.paints() - before).toBeLessThanOrEqual(Math.ceil(10 / neonSign.clockSeconds) + 1);
    // And it's right again once time slows down.
    pass(tv("22:15"), neonSign.clockSeconds + FRAME);
    expect(text()[0]).toBe("22:15");
  });

  it("doesn't flicker all the time when he does one thing after another", () => {
    pass(tv(), 10);
    let dips = 0;
    let before = bright();
    for (let change = 0; change < 20; change++) {
      for (const now of pass(change % 2 ? tv() : work, 0.5)) {
        if (now < before - 0.05) dips++;
        before = now;
      }
    }
    // Ten seconds: at most one flicker in each `flicker.atMostEvery`, of two dips.
    expect(dips).toBeLessThanOrEqual(2 * (Math.floor(10 / neonSign.flicker.atMostEvery) + 1));
    expect(text()[0]).toBe("21:04");
  });

  it("shines less after dark, when everything round it is darker, and least while he sleeps", () => {
    const day = pass(tv(), 4, 0).at(-1)!;
    const night = pass(tv(), 4, 1).at(-1)!;
    const asleep = pass({ ...tv(), bottom: "asleep", quiet: true }, 4, 1).at(-1)!;
    expect(night).toBeLessThanOrEqual(day);
    expect(asleep).toBeLessThan(night * 0.7);
    expect(asleep).toBeGreaterThan(0);
  });

  it("says what the world says at the shown time, and nothing before there is one", () => {
    const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
    const time = Date.parse("2026-12-09T14:05:00+11:00");
    sign.follow(null, null, false, FRAME);
    expect(drawn.paints()).toBe(0);
    sign.follow({ ...start, mando: { ...start.mando, location: "livingArea", activity: { action: "watchTv", startedAt: time, endsAt: time + 1 } } }, time, true, FRAME);
    expect(text()).toEqual(["14:05", "watching TV"]);
    expect(bright()).toBeGreaterThan(0);
  });

  it("says he's at work only once he's out of the door", () => {
    const director = createDirector(createApartment(VISUALS), VISUALS);
    const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
    const time = Date.parse("2026-12-09T08:50:00+11:00");
    const home: WorldState = { ...start, time, mando: { ...start.mando, location: "kitchen", activity: null } };
    const gone: WorldState = { ...home, mando: { ...home.mando, location: "away", activity: { action: "workShift", startedAt: time, endsAt: time + 4 * 3600_000 } } };
    const frame = (world: WorldState): void => {
      director.tick(FRAME);
      sign.follow(world, director.time, director.mandoAt !== "away", FRAME);
    };
    director.apply({ state: home, log: [] });
    for (let i = 0; i < 60; i++) frame(home);
    director.apply({ state: gone, log: [] });
    let onTheWay = 0;
    for (frame(gone); director.mandoAt !== "away" && onTheWay < 60 / FRAME; frame(gone)) {
      onTheWay++;
      expect(text()[1]).toBe("off to work");
    }
    expect(onTheWay * FRAME).toBeGreaterThan(2);
    expect(text()).toEqual(["AT WORK", "back at 12:50"]);
  });

  it("goes out again when there's nothing to say", () => {
    pass(work, 2);
    pass(null, 2);
    expect(bright()).toBe(0);
  });

  it("makes words that are too long for it smaller, and keeps all of ours at full size or close to it", () => {
    const wide = (line: { text: string; size: number }): number => line.text.length * LETTER * line.size;
    pass({ ...tv(), bottom: "a great deal more than fits on one line of it" }, FRAME);
    for (const line of drawn.written) expect(wide(line)).toBeLessThanOrEqual(drawn.canvas.width * (1 - 2 * neonSign.margin) + 1e-6);
    const full = neonSign.lines.bottom.size;
    for (const bottom of [...Object.values(DOING_WORDS), "back at 17:20", "off shopping", "off to the arcade", "doing nothing"]) {
      pass({ ...tv(), bottom }, FRAME);
      const metres = (drawn.written[1]!.size / drawn.canvas.width) * neonSign.size[0];
      expect(metres, bottom).toBeGreaterThan(full * 0.8);
    }
  });

  it("can be read from where the audience starts, in a window of 1440 by 810", () => {
    const { camera } = createStage(VISUALS);
    fitCamera(camera, 1440, 810, VISUALS);
    camera.updateMatrixWorld(true);
    sign.group.updateMatrixWorld(true);
    const y = (up: number): number => (part("letters").localToWorld(new Vector3(0, up, 0)).project(camera).y * 810) / 2;
    // A small letter is about half as tall as its line.
    expect(y(neonSign.lines.bottom.size / 4) - y(-neonSign.lines.bottom.size / 4)).toBeGreaterThan(8);
    expect(y(neonSign.lines.top.size / 4) - y(-neonSign.lines.top.size / 4)).toBeGreaterThan(11);
  });

  it("keeps its glow on the wall: not past its top, and behind what hangs on it", () => {
    const glow = part("glow");
    glow.geometry.computeBoundingBox();
    sign.group.updateMatrixWorld(true);
    const { min, max } = glow.geometry.boundingBox!;
    expect(glow.localToWorld(max.clone()).y).toBeLessThanOrEqual(VISUALS.apartment.walls[0]!.height);
    expect(glow.localToWorld(min.clone()).y).toBeGreaterThan(0);
    const wall = VISUALS.apartment.walls[0]!.from[1] + VISUALS.apartment.wall.thickness / 2;
    expect(glow.localToWorld(min.clone()).z).toBeGreaterThan(wall);
    expect(glow.localToWorld(min.clone()).z).toBeLessThan(part("letters").getWorldPosition(new Vector3()).z);
  });

  it("is on the real page, and on the studio's only when the address asks for it", () => {
    // Neither page can run in a test (they draw), so this only reads them.
    expect(pageCode).toContain('sign.follow(thinkFirst.world, director.time, director.mandoAt !== "away", seconds);');
    // It goes by the world as it's shown, so it doesn't say what he'll do while he's still thinking.
    expect(pageCode).toContain("followWorld(source, history, { director: thinkFirst, bubbles });");
    expect(studioCode).toContain('const signOn = address.has("sign");');
    expect(studioCode).toContain("createDirector(apartment, VISUALS, { mando, kimi, signOff: !signOn");
    expect(studioCode.match(/signWorld = /g)).toHaveLength(2);
    expect(studioCode.match(/if \(signOn\) signWorld = update\.state;/g)).toHaveLength(2);
  });
});

describe("the neon sign, when the visitor goes to another moment", () => {
  it("has the new words at once, without a flicker, also if only its clock is different", () => {
    const steady = pass(tv("21:04"), 3).at(-1)!;
    sign.startOver();
    const after = pass(tv("09:30"), 2);
    expect(text()).toEqual(["09:30", "watching TV"]);
    for (const light of after) expect(light).toBeCloseTo(steady);
    sign.startOver();
    for (const light of pass({ ...tv("09:35"), bottom: "cooking" }, 2)) expect(light).toBeCloseTo(steady);
    expect(text()).toEqual(["09:35", "cooking"]);
  });
});
