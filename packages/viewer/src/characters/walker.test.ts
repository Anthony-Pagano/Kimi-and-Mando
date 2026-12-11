import { describe, expect, it } from "vitest";
import { Walker } from "./walker";

const SPEED = 1;
const TURN = 180;

describe("Walker", () => {
  it("walks along the route at its speed", () => {
    const walker = new Walker([0, 0], 0, SPEED, TURN);
    walker.setRoute([[0, 0], [3, 0]], 0);
    walker.update(1);
    expect(walker.position[0]).toBeCloseTo(1);
    expect(walker.arrived).toBe(false);
  });

  it("goes round corners, keeping its speed", () => {
    const walker = new Walker([0, 0], 0, SPEED, TURN);
    walker.setRoute([[0, 0], [1, 0], [1, 2]], 0);
    walker.update(1.5);
    expect(walker.position[0]).toBeCloseTo(1);
    expect(walker.position[1]).toBeCloseTo(0.5);
  });

  it("stops exactly at the end and says it has arrived", () => {
    const walker = new Walker([0, 0], 0, SPEED, TURN);
    walker.setRoute([[0, 0], [1, 0], [1, 2]], 0);
    walker.update(10);
    expect(walker.position).toEqual([1, 2]);
    expect(walker.arrived).toBe(true);
  });

  it("turns to face the way it walks, at its turning speed", () => {
    const walker = new Walker([0, 0], 0, SPEED, TURN);
    walker.setRoute([[0, 0], [5, 0]], 0); // +x is 90°
    walker.update(0.25);
    expect(walker.facing).toBeCloseTo(45);
    walker.update(0.25);
    expect(walker.facing).toBeCloseTo(90);
  });

  it("turns the short way round", () => {
    const walker = new Walker([0, 0], 170, SPEED, TURN);
    walker.setRoute([[0, 0], [-0.1, -5]], 0); // about −179°: 11° away the short way
    walker.update(0.05);
    expect(Math.abs(walker.facing)).toBeGreaterThan(170);
  });

  it("turns to the final facing once there", () => {
    const walker = new Walker([0, 0], 0, SPEED, TURN);
    walker.setRoute([[0, 0], [1, 0]], -90);
    walker.update(1);
    walker.update(2);
    expect(walker.facing).toBeCloseTo(-90);
  });

  it("takes a new route from wherever it is", () => {
    const walker = new Walker([0, 0], 0, SPEED, TURN);
    walker.setRoute([[0, 0], [4, 0]], 0);
    walker.update(1);
    walker.setRoute([walker.position, [1, 3]], 0);
    walker.update(1);
    expect(walker.position[0]).toBeCloseTo(1);
    expect(walker.position[1]).toBeCloseTo(1);
  });

  it("can be put down somewhere without walking", () => {
    const walker = new Walker([0, 0], 0, SPEED, TURN);
    walker.placeAt([2, 2], 45);
    expect(walker.position).toEqual([2, 2]);
    expect(walker.facing).toBe(45);
    expect(walker.arrived).toBe(true);
  });
});

describe("Walker.done", () => {
  it("waits for the final turn after arriving", () => {
    // Turning at 90° a second, the half turn takes 2 s; the walk takes 1 s.
    const walker = new Walker([0, 0], 0, SPEED, 90);
    walker.setRoute([[0, 0], [0, 1]], 180);
    walker.update(1);
    expect(walker.arrived).toBe(true);
    expect(walker.done).toBe(false);
    walker.update(1);
    expect(walker.done).toBe(true);
  });
});
