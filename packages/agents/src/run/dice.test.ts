import { seededRandom } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { diceFromSeed, diceFromStates } from "./dice";

describe("diceFromSeed", () => {
  it("gives four separate streams, the world's being the seed's own", () => {
    const dice = diceFromSeed(707);
    expect(dice.world.random()).toBe(seededRandom(707)());
    const firsts = [dice.find, dice.kimi, dice.luck].map((d) => d.random());
    expect(new Set(firsts).size).toBe(3);
  });

  it("saved states make the same four dice again", () => {
    const dice = diceFromSeed(5);
    dice.luck.random();
    const again = diceFromStates(JSON.parse(JSON.stringify({ world: dice.world.state(), find: dice.find.state(), kimi: dice.kimi.state(), luck: dice.luck.state() })));
    expect(again.luck.random()).toBe(dice.luck.random());
    expect(again.world.random()).toBe(dice.world.random());
  });
});
