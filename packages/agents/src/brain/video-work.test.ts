import type { Draft, WorldEvent, WorldState } from "@kimi-mando/shared";
import { createWorld, DIALS } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { loadPromptSet } from "../prompt/prompt-set";
import { fakeClient, fakeVideoTools, kimiReply, reply, videoReply } from "./fake-client";
import { startRun, stepRun, type RunState, type StepOptions } from "./run-both";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const prompts = loadPromptSet();

interface Seen {
  readonly run: RunState;
  readonly events: WorldEvent[];
  readonly posted: Draft[];
}

/** Plays `minutes` from `state`, with Mando doing `does` in turn and then scrolling. */
async function play(state: RunState | WorldState, minutes: number, does: string[], videos: StepOptions["videos"], kimiClient = fakeClient(kimiReply("wait")), onVideoTrouble: (reason: string) => void = () => {}): Promise<Seen> {
  const events: WorldEvent[] = [];
  const posted: Draft[] = [];
  const options: StepOptions = {
    ...prompts,
    videos,
    kimiClient,
    mandoClient: fakeClient(...does, reply("scrollPhone", 30)),
    random: () => 0.5, // a flop
    onEvent: (event) => events.push(event),
    onPosted: (video) => posted.push(video),
    onVideoTrouble,
  };
  let run = "begun" in state ? state : await stepRun(startRun(state), options);
  for (let i = 0; i < minutes / 5; i++) run = await stepRun(run, options);
  return { run, events, posted };
}
const kinds = (events: readonly WorldEvent[]) => events.map(({ type }) => type).filter((type) => /video|content|filming/i.test(type));
const lasting = ({ run }: Seen) => ({ his: run.mando.longTerm.events.map((e) => e.text), hers: run.kimi.longTerm.events.map((e) => e.text) });

describe("from filming to posted", () => {
  it("he writes what he filmed, it's checked when he posts it, and the dice say how it did", async () => {
    const seen = await play(createWorld(START), 150, [reply("filmContent"), reply("postContent")], fakeVideoTools(videoReply("Fridge")));
    expect(kinds(seen.events)).toEqual(["videoFilmed", "contentPosted"]);
    expect(seen.posted.map(({ list }) => list.title)).toEqual(["Fridge"]);
    expect(seen.run.world.content).toMatchObject({ footage: null, drafts: [], posting: null });
    expect(lasting(seen).his).toEqual([expect.stringMatching(/^filmed and posted "Fridge": flop/)]);
    expect(lasting(seen).hers).toEqual([expect.stringMatching(/^Mando filmed and posted "Fridge": flop/)]);
  });

  it("Kimi's idea is in front of him as he writes, and she knows nothing of the script before it's up", async () => {
    const world = createWorld(START);
    const videos = fakeVideoTools(videoReply("Fridge"));
    const kimiClient = fakeClient(kimiReply("wait"));
    const seen = await play({ ...world, help: { ...world.help, contentIdea: "Film the empty fridge" } }, 125, [reply("filmContent")], videos, kimiClient);
    expect(videos.client.prompts[0]!.user).toContain("Film the empty fridge");
    expect(lasting(seen)).toEqual({ his: ['filmed a video: "Fridge"'], hers: ["Mando filmed a video"] });
    for (const { user } of kimiClient.prompts) expect(user).not.toMatch(/whole story|"Fridge"/);
  });

  it("with two drafts, posting one leaves the other remembered as filmed", async () => {
    const videos = fakeVideoTools(videoReply("First"), videoReply("First"), videoReply("Second"), videoReply("Second"), videoReply("checked"));
    const both = await play(createWorld(START), 245, [reply("filmContent"), reply("filmContent")], videos);
    expect(both.run.world.content.drafts.map(({ list }) => list.title)).toEqual(["First", "Second"]);
    const { world, ...rest } = both.run;
    const second = { ...world, content: { ...world.content, drafts: world.content.drafts.slice(0, 1), posting: world.content.drafts[1]! }, mando: { ...world.mando, activity: null } };
    const seen = await play({ ...rest, world: second }, 5, [], videos);
    expect(lasting(seen).his).toEqual(['filmed a video: "First"', expect.stringMatching(/^filmed and posted "Second"/)]);
    expect(lasting(seen).hers).toEqual(["Mando filmed a video", expect.stringMatching(/^Mando filmed and posted "Second"/)]);
  });
});

describe("when it goes wrong", () => {
  it("two replies he can't use: the footage was no good, and neither remembers a video", async () => {
    const seen = await play(createWorld(START), 125, [reply("filmContent")], fakeVideoTools("I filmed it!"));
    expect(kinds(seen.events)).toEqual(["filmingFailed"]);
    expect(seen.run.world.content).toMatchObject({ footage: null, drafts: [] });
    expect(lasting(seen)).toEqual({ his: [], hers: [] });
    expect(seen.run.mando.memory.actions.map((a) => a.text).join()).toContain("no good");
  });

  it("with the AI down the footage waits, through a save, and he writes it once it's back", async () => {
    const down = await play(createWorld(START), 130, [reply("filmContent")], fakeVideoTools(new Error("503")));
    expect(kinds(down.events)).toEqual([]);
    expect(down.run.world.content.footage).not.toBeNull();
    const saved = JSON.parse(JSON.stringify(down.run)) as RunState;
    const back = await play(saved, 5, [], fakeVideoTools(videoReply("Fridge")));
    expect(kinds(back.events)).toEqual(["videoFilmed"]);
    expect(back.run.world.content.drafts).toHaveLength(1);
  });

  it("nothing goes up unchecked: with the AI down the post waits, unpaid, and is checked later", async () => {
    const videos = fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), new Error("503"));
    const down = await play(createWorld(START), 140, [reply("filmContent"), reply("postContent")], videos);
    expect(kinds(down.events)).toEqual(["videoFilmed"]);
    expect(down.posted).toEqual([]);
    expect(down.run.world.content.posting?.list.title).toBe("Fridge");
    const back = await play(down.run, 5, [], fakeVideoTools(videoReply("Fridge")));
    expect(kinds(back.events)).toEqual(["contentPosted"]);
    expect(back.posted).toHaveLength(1);
  });

  it("gives up on a post nobody could check for a day, and on footage he couldn't write up, so he's never stuck", async () => {
    const day = DIALS.video.waitsHours * 60;
    const stuck = await play(createWorld(START), 125 + day + 10, [reply("filmContent"), reply("postContent")], fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), new Error("no reply text")));
    expect(kinds(stuck.events)).toEqual(["videoFilmed", "videoRefused"]);
    expect(stuck.posted).toEqual([]);
    expect(stuck.run.world.content.posting).toBeNull();
    const unwritten = await play(createWorld(START), 125 + day, [reply("filmContent")], fakeVideoTools(new Error("no reply text")));
    expect(kinds(unwritten.events)).toEqual(["filmingFailed"]);
    expect(unwritten.run.world.content.footage).toBeNull();
  });

  it("says why a video is waiting", async () => {
    const trouble: string[] = [];
    await play(createWorld(START), 125, [reply("filmContent")], fakeVideoTools(new Error("503")), undefined, (reason) => trouble.push(reason));
    expect(trouble[0]).toContain("503");
  });

  it("a refused video isn't posted, pays nothing, and both remember it", async () => {
    const videos = fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), videoReply("Fridge", { ok: false, reason: "it gives medical advice" }));
    const seen = await play(createWorld(START), 150, [reply("filmContent"), reply("postContent")], videos);
    expect(kinds(seen.events)).toEqual(["videoFilmed", "videoRefused"]);
    expect(seen.posted).toEqual([]);
    expect(seen.run.world.coins).toBe(createWorld(START).coins);
    expect(lasting(seen).his).toEqual(['filmed "Fridge", but Instagram wouldn\'t take it: it gives medical advice']);
    expect(lasting(seen).hers).toEqual(["Mando tried to post a video, but Instagram wouldn't take it"]); // what was in it stays his
  });
});
