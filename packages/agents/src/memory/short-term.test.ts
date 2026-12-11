import { DIALS } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { EMPTY_MEMORY, rememberAction, rememberThought, type ShortTermMemory } from "./short-term";

const entry = (i: number) => ({ at: i, text: `entry ${i}` });

describe("short-term memory", () => {
  it("keeps only the most recent actions, oldest first", () => {
    let memory: ShortTermMemory = EMPTY_MEMORY;
    for (let i = 1; i <= 12; i++) memory = rememberAction(memory, entry(i));
    expect(memory.actions).toHaveLength(DIALS.memory.shortTermActions);
    expect(memory.actions[0]).toEqual(entry(3));
    expect(memory.actions.at(-1)).toEqual(entry(12));
  });

  it("keeps only the most recent thoughts", () => {
    let memory: ShortTermMemory = EMPTY_MEMORY;
    for (let i = 1; i <= 55; i++) memory = rememberThought(memory, entry(i));
    expect(memory.thoughts).toHaveLength(DIALS.memory.shortTermThoughts);
    expect(memory.thoughts[0]).toEqual(entry(6));
  });

  it("doesn't change the memory it was given", () => {
    const before = rememberAction(EMPTY_MEMORY, entry(1));
    rememberAction(before, entry(2));
    expect(before.actions).toEqual([entry(1)]);
  });
});
