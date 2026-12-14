import type { HobbyItem, WorldState } from "@kimi-mando/shared";
import { Mesh, MeshStandardMaterial, BoxGeometry, Raycaster, Vector3, type Object3D } from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import type { WorldUpdate } from "../data/feed";
import { createItems } from "./items";
import type { ItemModel } from "./item-model";

const { places, retrySeconds, keepSeconds, comes } = VISUALS.items;
const item = (askedAt: number, place = 0): HobbyItem => ({ askedAt, hobby: "chess", level: 2, words: `thing ${askedAt}`, price: 10, state: "here", place });
type Told = Pick<WorldUpdate, "state" | "backlog" | "jump">;
const told = (items: readonly HobbyItem[], more: Partial<Told> = {}): Told => ({ state: { workshop: { open: true, items } } as unknown as WorldState, ...more });

/** A box 0.4 m wide, as if read from a file. */
function boxModel(): ItemModel {
  const mesh = new Mesh(new BoxGeometry(0.4, 0.6, 0.4).translate(0, 0.3, 0), new MeshStandardMaterial());
  return { mesh, size: new Vector3(0.4, 0.6, 0.4) };
}

function setUp(calm = false) {
  const models = new Map<number, ItemModel>();
  const load = vi.fn(async ({ askedAt }: HobbyItem) => {
    const model = boxModel();
    models.set(askedAt, model);
    return model;
  });
  const items = createItems(load, VISUALS, () => calm);
  /** Lets what was asked for arrive. */
  const arrive = async (): Promise<void> => void (await new Promise((done) => setTimeout(done, 0)));
  const run = (seconds: number): void => {
    for (let left = seconds; left > 1e-9; left -= 0.05) items.update(Math.min(0.05, left));
  };
  /** The things that can be seen, and how big each is now. */
  const seen = (): Record<string, number> => Object.fromEntries([...models].flatMap(([askedAt, { mesh }]) => {
    const holder = mesh.parent?.parent;
    return holder?.visible && holder.parent === items.group ? [[askedAt, Math.round(holder.scale.x * 100) / 100]] : [];
  }));
  return { items, load, models, arrive, run, seen };
}

beforeEach(() => void vi.spyOn(console, "info").mockImplementation(() => {}));

describe("his hobbies' things in the flat", () => {
  it("are simply there when the page opens, in their places", async () => {
    const { items, models, arrive, seen } = setUp();
    items.show(told([item(1), item(2, 2)], { backlog: [] }));
    await arrive();
    expect(seen()).toEqual({ 1: 1, 2: 1 });
    for (const [askedAt, place] of [[1, 0], [2, 2]] as const) {
      const holder = models.get(askedAt)!.mesh.parent!.parent!;
      expect([holder.position.x, holder.position.y, holder.position.z]).toEqual([places[place]!.at[0], VISUALS.apartment.floorThickness, places[place]!.at[1]]);
    }
  });

  it("are only those that are there, and only in places there are", async () => {
    const { items, load, arrive } = setUp();
    items.show(told([{ ...item(1), state: "waiting" as never }, item(2, 9)]));
    await arrive();
    expect(load).not.toHaveBeenCalled();
  });

  it("are each asked for once, however many updates come", async () => {
    const { items, load, arrive, run } = setUp();
    for (let update = 0; update < 5; update++) {
      items.show(told([{ ...item(1) }]));
      run(1);
    }
    await arrive();
    items.show(told([item(1)]));
    run(retrySeconds * 2);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("pop up in a puff when one comes while someone's watching", async () => {
    const { items, arrive, run, seen } = setUp();
    items.show(told([]));
    items.show(told([item(1)]));
    await arrive();
    run(0.05);
    expect(seen()[1]).toBeLessThan(0.5);
    const sizes: number[] = [];
    for (let time = 0; time < comes.seconds; time += 0.05) {
      run(0.05);
      sizes.push(seen()[1]!);
    }
    expect(Math.max(...sizes)).toBeGreaterThan(1.02);
    expect(sizes.at(-1)).toBe(1);
  });

  it("come in a puff each, even two at the same moment", async () => {
    const { items, arrive, run } = setUp();
    items.show(told([]));
    items.show(told([item(1), item(2, 2)]));
    await arrive();
    run(0.2);
    for (const { at } of [places[0]!, places[2]!]) {
      const near: Object3D[] = [];
      items.group.traverse((part) => {
        if (part.parent?.parent?.name === "particles" && part.visible && Math.hypot(part.position.x - at[0], part.position.z - at[1]) < 1) near.push(part);
      });
      expect(near.length).toBeGreaterThan(5);
    }
  });

  it("leaves the old one until the new one has been got, and then swaps them", async () => {
    const { items, load, arrive, run, seen } = setUp();
    items.show(told([item(1)]));
    await arrive();
    let bring!: () => void;
    load.mockImplementationOnce(() => new Promise((done) => (bring = () => done(boxModel()))));
    items.show(told([item(2)]));
    run(2);
    expect(seen()).toEqual({ 1: 1 });
    bring();
    await arrive();
    run(comes.goesSeconds / 2);
    expect(seen()[1]).not.toBe(1);
    run(comes.goesSeconds + comes.seconds);
    expect(seen()).toEqual({});
    expect(items.at(new Raycaster(new Vector3(places[0]!.at[0], 5, places[0]!.at[1]), new Vector3(0, -1, 0)))!.item.askedAt).toBe(2);
  });

  it("are there or not at once, as they were then, for someone who looks back", async () => {
    const { items, load, arrive, run, seen } = setUp();
    items.show(told([item(1)]));
    await arrive();
    const back = { jump: { to: "past", turn: null } } as const;
    items.show(told([item(2)], back));
    await arrive();
    expect(seen()).toEqual({ 2: 1 });
    items.show(told([], back));
    expect(seen()).toEqual({});
    items.show(told([item(1)], { jump: { to: "now" } }));
    expect(seen()).toEqual({ 1: 1 });
    run(1);
    expect(seen()).toEqual({ 1: 1 });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("are finished growing at once if someone jumps in the middle of it", async () => {
    const { items, arrive, run, seen } = setUp();
    items.show(told([]));
    items.show(told([item(1)]));
    await arrive();
    run(0.1);
    items.show(told([item(1)], { jump: { to: "now" } }));
    expect(seen()).toEqual({ 1: 1 });
  });

  it("don't pop for someone who asked for less motion", async () => {
    const { items, arrive, seen } = setUp(true);
    items.show(told([]));
    items.show(told([item(1)]));
    await arrive();
    expect(seen()).toEqual({ 1: 1 });
  });

  it("leave the flat as it is if one can't be had, and are asked for again only now and then", async () => {
    const { items, load, arrive, run, seen } = setUp();
    load.mockRejectedValueOnce(new Error("no"));
    items.show(told([item(1)]));
    await arrive();
    for (let update = 0; update < 10; update++) {
      items.show(told([item(1)]));
      run(1);
      await arrive();
    }
    expect([load.mock.calls.length, seen()]).toEqual([1, {}]);
    run(retrySeconds);
    await arrive();
    run(5);
    expect([load.mock.calls.length, seen()]).toEqual([2, { 1: 1 }]);
  });

  it("aren't asked for more often by going back and forth, when one can't be had", async () => {
    const { items, load, arrive, run } = setUp();
    load.mockRejectedValue(new Error("no"));
    const back = { jump: { to: "past", turn: null } } as const;
    for (let time = 0; time < 4; time++) {
      items.show(told([item(1)], back));
      await arrive();
      items.show(told([], back));
      run(keepSeconds + 1);
    }
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("are thrown away a while after they've gone", async () => {
    const { items, load, models, arrive, run } = setUp();
    items.show(told([item(1)]));
    await arrive();
    const freed = vi.spyOn(models.get(1)!.mesh.geometry, "dispose");
    items.show(told([], { jump: { to: "now" } }));
    run(keepSeconds - 1);
    expect(freed).not.toHaveBeenCalled();
    run(2);
    expect(freed).toHaveBeenCalledTimes(1);
    expect(items.group.children).toHaveLength(0);
    items.show(told([item(1)]));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("can be pointed at, the nearest first, while they're there", async () => {
    const { items, arrive } = setUp();
    items.show(told([item(1), item(2, 2)]));
    await arrive();
    const [x, z] = places[0]!.at;
    const found = items.at(new Raycaster(new Vector3(x, 5, z), new Vector3(0, -1, 0)))!;
    expect(found.item.askedAt).toBe(1);
    expect(found.distance).toBeCloseTo(5 - found.top.y, 1);
    expect(found.top.y).toBeGreaterThan(VISUALS.apartment.floorThickness + 0.5);
    expect(found.there()).toBe(true);
    expect(items.at(new Raycaster(new Vector3(x + 2, 5, z), new Vector3(0, -1, 0)))).toBeNull();
    items.show(told([], { jump: { to: "now" } }));
    expect(found.there()).toBe(false);
  });
});
