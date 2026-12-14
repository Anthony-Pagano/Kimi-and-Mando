import type { Draft } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { fakeClient, reply } from "./fake-client";
import { parsePromptFile } from "../prompt/prompt-file";
import { mandoTurn, NEW_MIND } from "./mando-turn";

const START = Date.parse("2026-12-15T21:00:00Z");
const PROMPT = parsePromptFile("You are Mando.\n<!-- CHANGING PART -->\n{{perception}}\n{{available_actions}}");

describe("mandoTurn", () => {
  it("starts the chosen action and remembers the thought", async () => {
    const w = createWorld(START);
    const client = fakeClient(reply("shower", undefined, "Shower time."));
    const { world, mind, record } = await mandoTurn(w, NEW_MIND, client, PROMPT, "heartbeat");
    expect(record.outcome).toBe("started");
    expect(world.mando.activity?.action).toBe("shower");
    expect(mind.memory.thoughts.at(-1)?.text).toBe("Shower time.");
    expect(mind.lastThoughtAt).toBe(START);
  });

  it("keeps his mood in the record when he gives one", async () => {
    const withMood = JSON.stringify({ thought: "Nailed it.", speech: "", action: "shower", mood: "smug" });
    expect((await mandoTurn(createWorld(START), NEW_MIND, fakeClient(withMood), PROMPT, "heartbeat")).record.mood).toBe("smug");
    expect((await mandoTurn(createWorld(START), NEW_MIND, fakeClient(reply("shower")), PROMPT, "heartbeat")).record.mood).toBeUndefined();
  });

  it("rejects an impossible choice and shows the reason in his next prompt", async () => {
    const w = createWorld(START);
    const hidden = { ...w, items: { ...w.items, controller: "hidden" as const } };
    const client = fakeClient(reply("gamingMarathon", 180), reply("shower"));
    const first = await mandoTurn(hidden, NEW_MIND, client, PROMPT, "heartbeat");
    expect(first.record.outcome).toBe("rejected");
    expect(first.world).toBe(hidden);
    await mandoTurn(first.world, first.mind, client, PROMPT, "heartbeat");
    expect(client.prompts[1]?.user).toContain("controller isn't in the living area");
  });

  it("posts the video he picks, and is told the choices if he doesn't say", async () => {
    const video = (filmedAt: number, title: string): Draft => ({ filmedAt, mess: 20, fromKimisIdea: false, list: { title, shots: [], caption: "" } });
    const w = createWorld(START);
    const two = { ...w, content: { ...w.content, drafts: [video(1, "Fridge"), video(2, "Couch")] } };
    const post = (choice: object) => mandoTurn(two, NEW_MIND, fakeClient(JSON.stringify({ thought: "Post it.", speech: "", action: "postContent", ...choice })), PROMPT, "heartbeat");
    const { world, record } = await post({ video: 2 });
    expect(world.content.posting?.list.title).toBe("Couch");
    expect(world.content.drafts.map(({ list }) => list.title)).toEqual(["Fridge"]);
    expect(record.action).toEqual({ action: "postContent", video: 2 });
    expect((await post({})).mind.lastRejection).toBe("You tried postContent: Say which video to post: 1 to 2.");
    expect((await post({ video: 3 })).mind.lastRejection).toContain("There's no video 3");
  });

  it("edits the video he picks", async () => {
    const video = (filmedAt: number, title: string): Draft => ({ filmedAt, mess: 20, fromKimisIdea: false, list: { title, shots: [], caption: "" } });
    const w = createWorld(START);
    const two = { ...w, content: { ...w.content, drafts: [video(1, "Fridge"), video(2, "Couch")] } };
    const text = JSON.stringify({ thought: "The ending's weak.", speech: "", action: "editVideo", minutes: 30, video: 2 });
    const { world, record } = await mandoTurn(two, NEW_MIND, fakeClient(text), PROMPT, "heartbeat");
    expect(world.content.editing).toEqual({ filmedAt: 2, since: START });
    expect(record.action).toEqual({ action: "editVideo", minutes: 30, video: 2 });
  });

  it("doesn't mind a video number on something that isn't a post", async () => {
    const text = JSON.stringify({ thought: "Shower.", speech: "", action: "shower", video: 1 });
    const { record } = await mandoTurn(createWorld(START), NEW_MIND, fakeClient(text), PROMPT, "heartbeat");
    expect(record).toMatchObject({ outcome: "started", action: { action: "shower" } });
    expect(record.action).not.toHaveProperty("video");
  });

  it("treats a garbled reply as invalid and changes nothing", async () => {
    const w = createWorld(START);
    const { world, record } = await mandoTurn(w, NEW_MIND, fakeClient("I think I'll shower"), PROMPT, "heartbeat");
    expect(record.outcome).toBe("invalid");
    expect(record.reason).toEqual(expect.any(String));
    expect(world).toBe(w);
  });

  it("survives the AI failing", async () => {
    const w = createWorld(START);
    const { world, record } = await mandoTurn(w, NEW_MIND, fakeClient(new Error("AI request failed: 500")), PROMPT, "heartbeat");
    expect(record.outcome).toBe("failed");
    expect(world).toBe(w);
  });

  it("says his speech out loud only when his action goes ahead", async () => {
    const w = createWorld(START);
    const said = await mandoTurn(w, NEW_MIND, fakeClient(reply("shower", undefined, "Ugh.", "Fine, I'm going.")), PROMPT, "heartbeat");
    expect(said.spoken).toBe("Fine, I'm going.");
    const hidden = { ...w, items: { ...w.items, controller: "hidden" as const } };
    const refused = await mandoTurn(hidden, NEW_MIND, fakeClient(reply("gamingMarathon", 180, "Game.", "Gaming time!")), PROMPT, "heartbeat");
    expect(refused.spoken).toBeNull();
  });

  it("reads Kimi's note on his turn at home: it's in his prompt, then his memory, then gone", async () => {
    const w = { ...createWorld(START), help: { ...createWorld(START).help, note: "Proud of you." } };
    const client = fakeClient(reply("shower"));
    const { world, mind } = await mandoTurn(w, NEW_MIND, client, PROMPT, "heartbeat");
    expect(client.prompts[0]?.user).toContain('Kimi left you a note: "Proud of you."');
    expect(world.help.note).toBeNull();
    expect(mind.memory.actions.map((m) => m.text)).toContain('read a note from Kimi: "Proud of you."');
  });

  it("shows what Kimi just said", async () => {
    const client = fakeClient(reply("shower"));
    await mandoTurn(createWorld(START), NEW_MIND, client, PROMPT, "Kimi spoke to you", { heard: "Shower. Now.", talkAllowed: true });
    expect(client.prompts[0]?.user).toContain('Kimi just said to you: "Shower. Now."');
  });

  it("can't talk to Kimi without saying anything, or once the conversation has hit its cap", async () => {
    const w = createWorld(START);
    const silent = await mandoTurn(w, NEW_MIND, fakeClient(reply("talkToKimi")), PROMPT, "heartbeat");
    expect(silent.record.outcome).toBe("rejected");
    const capped = await mandoTurn(w, NEW_MIND, fakeClient(reply("talkToKimi", undefined, "Hm.", "One more thing...")), PROMPT, "heartbeat", {
      heard: null,
      talkAllowed: false,
    });
    expect(capped.record.outcome).toBe("rejected");
    expect(capped.mind.lastRejection).toMatch(/talking a while/i);
  });
});

describe("looking something up", () => {
  const world = { ...createWorld(START), interests: { ...createWorld(START).interests, online: true } };
  const asks = (change: object) => fakeClient(JSON.stringify({ thought: "Bees?", speech: "", action: "research", ...change }));

  it("starts with the topic he gave", async () => {
    const { world: after, record } = await mandoTurn(world, NEW_MIND, asks({ topic: "bees", about: "their dances" }), PROMPT, "heartbeat");
    expect(record).toMatchObject({ outcome: "started", action: { action: "research", topic: "bees", about: "their dances" } });
    expect(after.interests.reading).toMatchObject({ topic: "bees", about: "their dances" });
  });

  it("never sends off a word or a link that couldn't be in a video", async () => {
    for (const topic of ["porn", "mando.com", "@someone"]) {
      const { record } = await mandoTurn(world, NEW_MIND, asks({ topic }), PROMPT, "heartbeat");
      expect(record, topic).toMatchObject({ outcome: "rejected" });
    }
  });

  it("needs a topic, and leaves one out of anything else he does", async () => {
    expect((await mandoTurn(world, NEW_MIND, asks({}), PROMPT, "heartbeat")).record.reason).toContain("topic");
    expect((await mandoTurn(world, NEW_MIND, asks({ action: "shower", topic: "bees" }), PROMPT, "heartbeat")).record.action).toEqual({ action: "shower" });
  });
});
