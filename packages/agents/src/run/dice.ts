// The four dice a run rolls, made from one seed: the world's (posting and
// everything else), finding hidden things, Kimi's check-in times, and the week's
// luck. Each has its own stream so one can't shift another: an extra Kimi turn
// never changes a payout or the luck. The salts just make four different seeds.

import { seededDice, type Dice } from "@kimi-mando/sim";

const FIND_DICE_SALT = 0x9e3779b9;
const KIMI_DICE_SALT = 0x85ebca6b;
const LUCK_DICE_SALT = 0xc2b2ae35;

export interface RunDice {
  readonly world: Dice;
  readonly find: Dice;
  readonly kimi: Dice;
  readonly luck: Dice;
}

/** The dice states, as saved. */
export interface DiceStates {
  readonly world: number;
  readonly find: number;
  readonly kimi: number;
  readonly luck: number;
}

export function diceFromSeed(seed: number): RunDice {
  return {
    world: seededDice(seed),
    find: seededDice((seed ^ FIND_DICE_SALT) >>> 0),
    kimi: seededDice((seed ^ KIMI_DICE_SALT) >>> 0),
    luck: seededDice((seed ^ LUCK_DICE_SALT) >>> 0),
  };
}

export function diceFromStates(states: DiceStates): RunDice {
  return { world: seededDice(states.world), find: seededDice(states.find), kimi: seededDice(states.kimi), luck: seededDice(states.luck) };
}

export function diceStates(dice: RunDice): DiceStates {
  return { world: dice.world.state(), find: dice.find.state(), kimi: dice.kimi.state(), luck: dice.luck.state() };
}

/** The dice as `stepRun` takes them. */
export function diceOptions(dice: RunDice) {
  return { random: dice.world.random, findRandom: dice.find.random, kimiRandom: dice.kimi.random, luckRandom: dice.luck.random };
}
