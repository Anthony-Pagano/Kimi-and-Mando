import type { WorldState } from "@kimi-mando/shared";
import { createWorld, nextRentDue, ruleBreaks, seededDice, type Dice } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { loadPrompt } from "../prompt/load-prompt";
import { KIMI_PLACEHOLDERS, MANDO_PLACEHOLDERS, parsePromptFile, REFLECTION_PLACEHOLDERS } from "../prompt/prompt-file";
import { fakeClient, fakeVideoTools, kimiReply, reply, scriptedClient, videoReply } from "./fake-client";
import type { ReflectionRecord } from "./reflect";
import { runBoth, startRun, stepRun, type RunState } from "./run-both";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const MANDO_PROMPT = parsePromptFile(loadPrompt("mando"), MANDO_PLACEHOLDERS);
const KIMI_PROMPT = parsePromptFile(loadPrompt("kimi"), KIMI_PLACEHOLDERS);
const prompts = {
  mandoPrompt: MANDO_PROMPT,
  kimiPrompt: KIMI_PROMPT,
  mandoReflectionPrompt: parsePromptFile(loadPrompt("reflection-mando"), REFLECTION_PLACEHOLDERS),
  kimiReflectionPrompt: parsePromptFile(loadPrompt("reflection-kimi"), REFLECTION_PLACEHOLDERS),
  videos: fakeVideoTools(videoReply("Fridge")),
  random: () => 0.5,
};

describe("runBoth: privacy", () => {
  it("neither agent's thoughts ever reach the other's prompt, and Mando never sees points, luck or hiding", async () => {
    // Mando chats, scrolls and searches; Kimi chats, helps and hides things. Every thought is a unique marker.
    const mandoActions = [reply("talkToKimi", undefined, "", "Morning, Kimi."), reply("scrollPhone", 15), reply("searchForItem"), reply("watchTv", 30, "", "Leave it.")];
    const kimiActions = [kimiReply("talkToMando", "Shift today?"), kimiReply("hideController"), kimiReply("setUpCamera", "Camera's ready."), kimiReply("wait")];
    const withThought = (json: string, thought: string) => JSON.stringify({ ...JSON.parse(json), thought });
    const mandoClient = scriptedClient((n) => withThought(mandoActions[n % mandoActions.length] ?? "", `MANDO-THOUGHT-${n}`));
    const kimiClient = scriptedClient((n) => withThought(kimiActions[n % kimiActions.length] ?? "", `KIMI-THOUGHT-${n}`));

    await runBoth(createWorld(START), { ...prompts, minutes: 12 * 60, mandoClient, kimiClient });

    expect(mandoClient.prompts.length).toBeGreaterThan(10);
    expect(kimiClient.prompts.length).toBeGreaterThan(10);
    for (const p of kimiClient.prompts) expect(p.system + p.user).not.toContain("MANDO-THOUGHT");
    for (const p of mandoClient.prompts) {
      expect(p.system + p.user).not.toContain("KIMI-THOUGHT");
      expect(p.user).not.toMatch(/points?\b|fortune|luck|hidden|hid\b/i);
    }
  });
});

describe("runBoth: privacy while he's out for fun", () => {
  it("Kimi learns where he went and nothing of what he thinks about it, and he never learns what she thinks at home", async () => {
    const mandoActions = [reply("beachTrip", 60), reply("shoppingSpree"), reply("arcadeTrip", 60), reply("talkToKimi", undefined, "", "I'm back.")];
    const kimiActions = [kimiReply("leaveNote", "Rent's on Sunday."), kimiReply("wait"), kimiReply("talkToMando", "Nice day out?")];
    const withThought = (json: string, thought: string) => JSON.stringify({ ...JSON.parse(json), thought });
    const mandoClient = scriptedClient((n) => withThought(mandoActions[n % mandoActions.length] ?? "", `MANDO-THOUGHT-${n}`));
    const kimiClient = scriptedClient((n) => withThought(kimiActions[n % kimiActions.length] ?? "", `KIMI-THOUGHT-${n}`));

    await runBoth(createWorld(START), { ...prompts, minutes: 6 * 60, mandoClient, kimiClient });

    for (const action of ["beachTrip", "shoppingSpree", "arcadeTrip"]) {
      expect(kimiClient.prompts.some((p) => p.user.includes(`busy with ${action} until`)), action).toBe(true);
      expect(kimiClient.prompts.some((p) => p.user.includes(`Mando finished ${action}`)), action).toBe(true);
      expect(mandoClient.prompts.some((p) => p.user.includes(`finished ${action}`)), action).toBe(true);
    }
    expect(mandoClient.prompts.some((p) => p.user.includes('Kimi left you a note: "Rent\'s on Sunday."'))).toBe(true);
    for (const p of kimiClient.prompts) expect(p.system + p.user).not.toContain("MANDO-THOUGHT");
    for (const p of mandoClient.prompts) {
      expect(p.system + p.user).not.toContain("KIMI-THOUGHT");
      expect(p.user).not.toMatch(/points?\b|fortune|luck|hidden|hid\b/i);
    }
  });
});

describe("runBoth: privacy through rent day", () => {
  it("across an eviction, a hidden item and luck every day, thoughts stay private and Mando never sees luck, points or hiding", async () => {
    const sundayEvening = Date.parse("2026-12-20T09:00:00Z"); // Sun 20:00 Sydney, 30 coins: evicted at midnight
    const start = createWorld(sundayEvening);
    const world = { ...start, items: { ...start.items, controller: "hidden" as const } };
    const mandoActions = [reply("talkToKimi", undefined, "", "Where's the controller?"), reply("scrollPhone", 30), reply("searchForItem"), reply("watchTv", 60)];
    const kimiActions = [kimiReply("talkToMando", "Rent's at midnight."), kimiReply("guiltTrip", "You promised."), kimiReply("hidePhone"), kimiReply("wait")];
    const withThought = (json: string, thought: string) =>
      JSON.stringify({ ...JSON.parse(json), thought, mood: "smug", reflection: thought.replace("THOUGHT", "REFLECTION") });
    const mandoClient = scriptedClient((n) => withThought(mandoActions[n % mandoActions.length] ?? "", `MANDO-THOUGHT-${n}`));
    const kimiClient = scriptedClient((n) => withThought(kimiActions[n % kimiActions.length] ?? "", `KIMI-THOUGHT-${n}`));
    const seen: string[] = [];

    await runBoth(world, {
      ...prompts,
      minutes: 40 * 60,
      mandoClient,
      kimiClient,
      luckRandom: () => 0.1, // a spike week, and something happens every day
      // findRandom stays 0.5, so he never finds anything: a real catch would rightly add "hid it" to his memory.
      onEvent: (event) => seen.push(event.type),
    });

    expect(seen).toContain("evicted");
    expect(seen).toContain("luckEvent");
    expect(mandoClient.prompts.some((p) => p.user.includes("MANDO-REFLECTION"))).toBe(true);
    for (const p of kimiClient.prompts) expect(p.system + p.user).not.toMatch(/MANDO-(THOUGHT|REFLECTION)/);
    for (const p of mandoClient.prompts) {
      expect(p.system + p.user).not.toMatch(/KIMI-(THOUGHT|REFLECTION)/);
      expect(p.user).not.toMatch(/points?\b|fortune|luck|hidden|hid\b|spike|drought/i);
    }
  });
});

describe("runBoth: dice", () => {
  it("Kimi's check-in times use her own dice, so her turns can't shift the world's luck", async () => {
    const worldDice = () => {
      throw new Error("Kimi drew from the world's dice");
    };
    const mandoClient = fakeClient(reply("scrollPhone", 15));
    const kimiClient = fakeClient(kimiReply("wait"));
    await runBoth(createWorld(START), { ...prompts, minutes: 30, mandoClient, kimiClient, random: worldDice, kimiRandom: () => 0.5 });
    expect(kimiClient.prompts.length).toBeGreaterThan(0);
  });
});

describe("runBoth: the weekly cycle", () => {
  it("luck rolls its own dice, so nothing else can shift it", async () => {
    const worldDice = () => {
      throw new Error("luck drew from the world's dice");
    };
    const wednesdayNight = { ...createWorld(START), time: Date.parse("2026-12-16T12:45:00Z") }; // Wed 23:45
    await runBoth(wednesdayNight, {
      ...prompts,
      minutes: 30,
      mandoClient: fakeClient(reply("scrollPhone", 15)),
      kimiClient: fakeClient(kimiReply("wait")),
      random: worldDice,
      kimiRandom: () => 0.5,
      luckRandom: () => 0.5,
    });
  });

  it("he remembers moving out, though he never chose it", async () => {
    const due = nextRentDue(START);
    const broke = { ...createWorld(START), time: due - 10 * 60_000, coins: 0 };
    const result = await runBoth(broke, {
      ...prompts,
      minutes: 20,
      mandoClient: fakeClient(reply("scrollPhone", 5)),
      kimiClient: fakeClient(kimiReply("wait")),
    });
    const remembered = result.mando.memory.actions.map((a) => a.text);
    expect(remembered.some((t) => t.includes("got evicted"))).toBe(true);
    expect(remembered).toContain("started movingOut (240 min)");
  });

  it("three weeks with scripted agents: three rent days, and no rule ever broken", async () => {
    const mandoPlan = [
      reply("workShift"),
      reply("eatFromFridge", 15),
      reply("eatInstantNoodles"),
      reply("scrollPhone", 30),
      reply("filmContent"),
      reply("postContent"),
      reply("groceryRun"),
      reply("sleep", 480),
    ];
    const kimiPlan = [kimiReply("talkToMando", "Shift today?"), kimiReply("wait"), kimiReply("prepMeal"), kimiReply("wait")];
    const breaks: string[] = [];
    let rentDays = 0;
    await runBoth(createWorld(START), {
      ...prompts,
      minutes: 21 * 24 * 60,
      mandoClient: scriptedClient((n) => mandoPlan[n % mandoPlan.length] ?? ""),
      kimiClient: scriptedClient((n) => kimiPlan[n % kimiPlan.length] ?? ""),
      random: () => 0.5,
      luckRandom: () => 0.1,
      onTick: (world) => breaks.push(...ruleBreaks(world).map((b) => b.detail)),
      onEvent: (event) => {
        if (event.type === "rentPaid" || event.type === "evicted") rentDays++;
      },
    });
    expect(breaks).toEqual([]);
    expect(rentDays).toBe(3);
  }, 60_000);
});

describe("runBoth: speech", () => {
  it("his words reach her next prompt, and hers reach his", async () => {
    const mandoClient = fakeClient(reply("talkToKimi", undefined, "Hm.", "What's the plan?"), reply("scrollPhone", 15));
    const kimiClient = fakeClient(kimiReply("talkToMando", "One shift today."), kimiReply("wait"));
    await runBoth(createWorld(START), { ...prompts, minutes: 30, mandoClient, kimiClient });
    expect(kimiClient.prompts.some((p) => p.user.includes('Mando just said to you: "What\'s the plan?"'))).toBe(true);
    expect(mandoClient.prompts.some((p) => p.user.includes('Kimi just said to you: "One shift today."'))).toBe(true);
  });
});

describe("runBoth: conversation cap", () => {
  it("after six lines in a row, talking stops until someone acts", async () => {
    const mandoClient = fakeClient(reply("talkToKimi", undefined, "Hm.", "Nah."));
    const kimiClient = fakeClient(kimiReply("talkToMando", "Please?"));
    const talked: string[] = [];
    await runBoth(createWorld(START), {
      ...prompts,
      minutes: 120,
      mandoClient,
      kimiClient,
      onTurn: (_who, record) => {
        if (record.outcome === "started") talked.push(record.action?.action ?? "");
      },
    });
    expect(talked).toHaveLength(6);
    expect(mandoClient.prompts.at(-1)?.user).not.toContain("- talkToKimi");
    expect(kimiClient.prompts.at(-1)?.user).not.toContain("- talkToMando");
  });
});

describe("runBoth: what each turn said", () => {
  it("tells the listener what was actually spoken, or null when nothing was", async () => {
    const mandoClient = fakeClient(reply("talkToKimi", undefined, "Hm.", "Morning."), reply("scrollPhone", 30));
    const kimiClient = fakeClient(kimiReply("wait"));
    const said: Array<[string, string | null]> = [];
    await runBoth(createWorld(START), {
      ...prompts,
      minutes: 30,
      mandoClient,
      kimiClient,
      onTurn: (who, _record, _world, spoken) => said.push([who, spoken]),
    });
    expect(said).toContainEqual(["mando", "Morning."]);
    expect(said).toContainEqual(["kimi", null]);
  });
});

describe("runBoth: long-term memory", () => {
  it("big moments go into each one's long-term memory, in their own words, and survive an eviction", async () => {
    const sundayMorning = Date.parse("2026-12-19T21:00:00Z"); // Sun 20 Dec 08:00 Sydney; 30 coins, so he'll be evicted
    const mandoClient = fakeClient(reply("scrollPhone", 15), reply("workShift"), reply("scrollPhone", 30));
    const kimiClient = fakeClient(kimiReply("guiltTrip", "Rent's tonight."), kimiReply("wait"));
    const result = await runBoth(createWorld(sundayMorning), { ...prompts, minutes: 22 * 60, mandoClient, kimiClient });

    const his = result.mando.longTerm.events.map((e) => e.text);
    expect(his).toContain('Kimi guilt-tripped you: "Rent\'s tonight."');
    expect(his).toContain("finished workShift");
    expect(his.some((t) => t.includes("evicted"))).toBe(true);
    const hers = result.kimi.longTerm.events.map((e) => e.text);
    expect(hers).toContain('you guilt-tripped Mando: "Rent\'s tonight."');
    expect(hers).toContain("Mando finished workShift");
    expect(hers.some((t) => t.includes("evicted"))).toBe(true);
    // After the eviction, his prompt still shows the shift from before it.
    expect(mandoClient.prompts.at(-1)?.user).toMatch(/Big moments:[\s\S]*finished workShift[\s\S]*evicted/);
  });
});

describe("runBoth: a posted video", () => {
  it("once he's posted it, neither prompt's lasting memories still say he only filmed it", async () => {
    const mandoClient = fakeClient(reply("filmContent"), reply("postContent"), reply("scrollPhone", 30));
    const kimiClient = fakeClient(kimiReply("wait"));
    await runBoth(createWorld(START), { ...prompts, minutes: 4 * 60, mandoClient, kimiClient });

    for (const { prompts: seen } of [mandoClient, kimiClient]) {
      const lasting = (seen.at(-1)?.user ?? "").split("From before:")[1] ?? "";
      expect(lasting).toContain('filmed and posted "Fridge":');
      expect(lasting).not.toMatch(/filmed a video|finished filmContent/);
    }
  });
});

describe("runBoth: lies uncovered", () => {
  it("he asks about the missing controller, she answers, he catches her: her words go into his long-term memory", async () => {
    const start = createWorld(START);
    const controllerHidden = { ...start, items: { ...start.items, controller: "hidden" as const } };
    const mandoClient = fakeClient(reply("talkToKimi", undefined, "Hm.", "Where's my controller?"), reply("searchForItem"), reply("scrollPhone", 30));
    const kimiClient = fakeClient(kimiReply("talkToMando", "No idea. Check the couch?"), kimiReply("wait"));
    const result = await runBoth(controllerHidden, { ...prompts, minutes: 90, mandoClient, kimiClient, findRandom: () => 0.1 });

    const lie = 'When you asked about the controller, Kimi told you: "No idea. Check the couch?". She\'d hidden it herself.';
    expect(result.mando.longTerm.events.map((e) => e.text)).toContain(lie);
    expect(mandoClient.prompts.at(-1)?.user).toContain(lie);
    expect(result.kimi.longTerm.events.map((e) => e.text).join("\n")).not.toContain("hidden it herself");
  });

  /** He asks about the controller on his way out to a shift, and finds it when he's back. Returns what he remembers for good. */
  async function askedOnTheWayOut(...sheSays: string[]): Promise<string> {
    const start = createWorld(START);
    const controllerHidden = { ...start, items: { ...start.items, controller: "hidden" as const } };
    const mandoClient = fakeClient(reply("workShift", undefined, "Hm.", "Where's my controller? Whatever, off to work."), reply("searchForItem"), reply("scrollPhone", 30));
    const result = await runBoth(controllerHidden, { ...prompts, minutes: 330, mandoClient, kimiClient: fakeClient(...sheSays), findRandom: () => 0.1 });
    const his = result.mando.longTerm.events.map((e) => e.text);
    expect(his.some((t) => t.includes("worked out Kimi hid it"))).toBe(true);
    return his.join("\n");
  }

  it("asking on the way out to a shift isn't answered by her greeting when he's back", async () => {
    expect(await askedOnTheWayOut(kimiReply("wait"), kimiReply("talkToMando", "Welcome back! How was work?"))).not.toContain("Welcome back");
  });

  it("what she answers as he leaves counts, and what she says later doesn't", async () => {
    const his = await askedOnTheWayOut(kimiReply("talkToMando", "No idea. Off you go!"), kimiReply("talkToMando", "Welcome back! How was work?"));
    expect(his).toContain('Kimi told you: "No idea. Off you go!"');
    expect(his).not.toContain("Welcome back");
  });
});

describe("runBoth: weekly reflections", () => {
  it("at the rent deadline each writes one reflection on the week, which their own later prompts show", async () => {
    const sundayEvening = Date.parse("2026-12-20T09:00:00Z"); // Sun 20:00 Sydney
    const withReflection = (json: string, reflection: string) => JSON.stringify({ ...JSON.parse(json), reflection });
    const mandoClient = fakeClient(withReflection(reply("scrollPhone", 30), "Rough one. Kimi never let up."));
    const kimiClient = fakeClient(withReflection(kimiReply("wait"), "He slid again. I'm tired."));
    const reflections: ReflectionRecord[] = [];
    await runBoth({ ...createWorld(sundayEvening), coins: 150 }, {
      ...prompts,
      minutes: 6 * 60,
      mandoClient,
      kimiClient,
      onReflection: (record) => reflections.push(record),
    });

    expect(reflections.map((r) => [r.who, r.week, r.outcome, r.text])).toEqual([
      ["mando", 1, "saved", "Rough one. Kimi never let up."],
      ["kimi", 1, "saved", "He slid again. I'm tired."],
    ]);
    expect(reflections[0]?.at).toBe(Date.parse("2026-12-20T13:00:00Z"));
    const reflectionCalls = [...mandoClient.prompts, ...kimiClient.prompts].filter((p) => p.system.includes("A week has just ended"));
    expect(reflectionCalls).toHaveLength(2);
    expect(reflectionCalls[0]?.user).toContain("Week 1 is over. rent came out");
    expect(mandoClient.prompts.at(-1)?.user).toContain('Week 1: "Rough one. Kimi never let up."');
    expect(kimiClient.prompts.at(-1)?.user).toContain(`Week 1: "He slid again. I'm tired."`);
  });
});

describe("stepRun: saving and carrying on", () => {
  it("a run saved as JSON halfway, with its dice, ends exactly where an unbroken run ends", async () => {
    const sundayMorning = Date.parse("2026-12-19T21:00:00Z"); // Sun 20 Dec 08:00 Sydney: the run crosses a rent day
    const steps = 1 + (2 * 24 * 60) / 5; // the opening turns, then two days of ticks
    const half = 300;
    const mandoReply = JSON.stringify({ thought: "Eh.", speech: "Yeah, yeah.", action: "scrollPhone", minutes: 30, reflection: "A week." });
    const kimiReply_ = JSON.stringify({ thought: "Hm.", speech: "One shift?", action: "talkToMando", reflection: "He drifts." });
    const options = (dice: Dice[]) => ({
      ...prompts,
      mandoClient: fakeClient(mandoReply),
      kimiClient: fakeClient(kimiReply_),
      random: dice[0]!.random,
      findRandom: dice[1]!.random,
      kimiRandom: dice[2]!.random,
      luckRandom: dice[3]!.random,
    });
    const newDice = (states: number[]) => states.map((s) => seededDice(s));

    let unbroken = startRun(createWorld(sundayMorning));
    const unbrokenOptions = options(newDice([1, 2, 3, 4]));
    for (let i = 0; i < steps; i++) unbroken = await stepRun(unbroken, unbrokenOptions);

    let first = startRun(createWorld(sundayMorning));
    const firstDice = newDice([1, 2, 3, 4]);
    const firstOptions = options(firstDice);
    for (let i = 0; i < half; i++) first = await stepRun(first, firstOptions);
    const saved = JSON.stringify({ run: first, dice: firstDice.map((d) => d.state()) });

    const restored = JSON.parse(saved) as { run: RunState; dice: number[] };
    let second = restored.run;
    const secondOptions = options(newDice(restored.dice));
    for (let i = half; i < steps; i++) second = await stepRun(second, secondOptions);

    expect(unbroken.world.record.weeksSurvived + unbroken.world.record.evictions).toBe(1);
    expect(unbroken.mando.longTerm.reflections).toHaveLength(1);
    expect(second).toEqual(unbroken);
  });
});

describe("runBoth: points", () => {
  it("Kimi's points never go below zero, however hard she pushes", async () => {
    const mandoClient = fakeClient(reply("scrollPhone", 15, "Hm.", "Yeah, yeah."));
    const kimiClient = fakeClient(kimiReply("guiltTrip", "Rent, Mando."));
    let lowest = Infinity;
    const result = await runBoth(createWorld(START), {
      ...prompts,
      minutes: 12 * 60,
      mandoClient,
      kimiClient,
      onTurn: (_who, _record, world: WorldState) => {
        lowest = Math.min(lowest, world.kimi.points);
      },
    });
    expect(lowest).toBeGreaterThanOrEqual(0);
    expect(result.world.kimi.points).toBeLessThan(3);
  });
});

describe("runBoth: one answer as he gets going", () => {
  /** He says goodnight and sleeps at 22:00; she answers with a line every time she can. */
  async function night(sheSays: string) {
    const mandoClient = fakeClient(reply("sleep", 480, "Bed.", "Night, Kimi."), reply("scrollPhone", 30));
    const kimiClient = fakeClient(kimiReply("talkToMando", sheSays));
    const spoken: (string | null)[] = [];
    await runBoth(createWorld(Date.parse("2026-12-16T11:00:00Z")), {
      ...prompts,
      minutes: 8 * 60 + 5,
      mandoClient,
      kimiClient,
      onTurn: (who, _record, _world, words) => {
        if (who === "kimi") spoken.push(words);
      },
    });
    return { mandoClient, kimiClient, spoken };
  }

  it("she answers his goodnight once, and can't talk to him again while he sleeps", async () => {
    const { spoken, kimiClient } = await night("Sleep well.");
    expect(spoken[0]).toBe("Sleep well.");
    const asleep = kimiClient.prompts.findIndex((p) => p.user.includes("asleep until") && !p.user.includes("He'll still hear one answer"));
    expect(asleep).toBeGreaterThan(0);
    expect(spoken[asleep]).toBeNull();
  });

  it("he remembers it when he wakes, but not as something she has only just said", async () => {
    const { mandoClient } = await night("Sleep well.");
    const waking = mandoClient.prompts[1]!.user;
    expect(waking).toContain('Kimi said "Sleep well."');
    expect(waking).not.toContain("Kimi just said to you");
  });

  it("if she's busy as he says it, it's too late once she's free", async () => {
    const mandoClient = fakeClient(reply("scrollPhone", 10), reply("sleep", 480, "Bed.", "Night, Kimi."));
    const kimiClient = fakeClient(kimiReply("makePlan", "Shift at 2."), kimiReply("talkToMando", "Sleep well."));
    const turns: (string | null)[] = [];
    await runBoth(createWorld(Date.parse("2026-12-16T11:00:00Z")), {
      ...prompts,
      minutes: 60,
      mandoClient,
      kimiClient,
      onTurn: (who, record) => {
        if (who === "kimi") turns.push(record.outcome);
      },
    });
    expect(kimiClient.prompts[1]!.user).toContain('Mando just said to you: "Night, Kimi."');
    expect(turns.slice(0, 2)).toEqual(["started", "rejected"]);
  });
});

describe("runBoth: calls", () => {
  it("a failing AI waits for the heartbeat even when someone has just spoken to them", async () => {
    const mandoClient = fakeClient(reply("talkToKimi", undefined, "Hm.", "Hey Kimi."), reply("scrollPhone", 30));
    const kimiClient = fakeClient(new Error("AI request failed: 429"));
    await runBoth(createWorld(START), { ...prompts, minutes: 60, mandoClient, kimiClient });
    // Her first try, then one per 15-minute heartbeat, not one every 5-minute tick.
    expect(kimiClient.prompts.length).toBeLessThanOrEqual(6);
  });

  it("while Mando sleeps, neither calls the AI every tick", async () => {
    const mandoClient = fakeClient(reply("sleep", 480));
    const kimiClient = fakeClient(kimiReply("wait"));
    await runBoth(createWorld(START), { ...prompts, minutes: 480, mandoClient, kimiClient });
    expect(mandoClient.prompts).toHaveLength(2); // falling asleep, waking up
    expect(kimiClient.prompts.length).toBeLessThanOrEqual(1 + 480 / 30 + 1); // at most every 30 minutes
  });

  it("a failing AI waits for the heartbeat instead of calling every tick", async () => {
    const mandoClient = fakeClient(new Error("AI request failed: 500"));
    const kimiClient = fakeClient(new Error("AI request failed: 500"));
    await runBoth(createWorld(START), { ...prompts, minutes: 60, mandoClient, kimiClient });
    expect(mandoClient.prompts.length).toBeLessThanOrEqual(5);
    expect(kimiClient.prompts.length).toBeLessThanOrEqual(5);
  });
});

describe("runBoth: onTick", () => {
  it("is called once per tick with that tick's world", async () => {
    const times: number[] = [];
    await runBoth(createWorld(START), {
      ...prompts,
      minutes: 30,
      mandoClient: fakeClient(reply("sleep", 480)),
      kimiClient: fakeClient(kimiReply("wait")),
      onTick: (world) => times.push(world.time),
    });
    expect(times).toEqual([1, 2, 3, 4, 5, 6].map((n) => START + n * 5 * 60_000));
  });
});
