import type { Draft, WorldEvent, WorldState } from "@kimi-mando/shared";
import { createWorld, DIALS } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { loadPromptSet } from "../prompt/prompt-set";
import { fakeClient, fakeVideoTools, kimiReply, reply, videoReply } from "./fake-client";
import { startRun, stepRun, type RunState, type StepOptions } from "./run-both";
import type { Instagram } from "./video-work";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const prompts = loadPromptSet();

interface Seen {
  readonly run: RunState;
  readonly events: WorldEvent[];
  readonly posted: Draft[];
}

/** Plays `minutes` from `state`, with Mando doing `does` in turn and then scrolling. */
async function play(state: RunState | WorldState, minutes: number, does: string[], videos: StepOptions["videos"], kimiClient = fakeClient(kimiReply("wait")), onVideoTrouble: StepOptions["onVideoTrouble"] = () => {}, instagram?: Instagram, onTurn?: StepOptions["onTurn"]): Promise<Seen> {
  const events: WorldEvent[] = [];
  const posted: Draft[] = [];
  const options: StepOptions = {
    ...prompts,
    videos,
    kimiClient,
    mandoClient: fakeClient(...does, reply("scrollPhone", 30)),
    random: () => 0.5, // a dead one
    onEvent: (event) => events.push(event),
    onPosted: (video) => posted.push(video),
    onVideoTrouble,
    ...(instagram === undefined ? {} : { instagram }),
    ...(onTurn === undefined ? {} : { onTurn }),
  };
  let run = "begun" in state ? state : await stepRun(startRun(state), options);
  for (let i = 0; i < minutes / 5; i++) run = await stepRun(run, options);
  return { run, events, posted };
}
const kinds = (events: readonly WorldEvent[]) => events.map(({ type }) => type).filter((type) => /video|content|filming|upload/i.test(type));
const lasting = ({ run }: Seen) => ({ his: run.mando.longTerm.events.map((e) => e.text), hers: run.kimi.longTerm.events.map((e) => e.text) });

describe("from filming to posted", () => {
  it("he writes what he filmed, it's checked when he posts it, and the dice say how it did", async () => {
    const seen = await play(createWorld(START), 150, [reply("filmContent"), reply("postContent")], fakeVideoTools(videoReply("Fridge")));
    expect(kinds(seen.events)).toEqual(["videoFilmed", "contentPosted"]);
    expect(seen.posted.map(({ list }) => list.title)).toEqual(["Fridge"]);
    expect(seen.run.world.content).toMatchObject({ footage: null, drafts: [], posting: null });
    expect(lasting(seen).his).toEqual([expect.stringMatching(/^filmed and posted "Fridge": dead/)]);
    expect(lasting(seen).hers).toEqual([expect.stringMatching(/^Mando filmed and posted "Fridge": dead/)]);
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

describe("editing a draft", () => {
  const changed = (title: string) => videoReply(title, { decision: "change" });
  const filmThen = (...does: string[]) => [reply("filmContent"), ...does];

  it("filmed, edited and posted: the changed one goes up, and both memories follow it", async () => {
    const videos = fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), changed("Fridge, the sequel"));
    const edited = await play(createWorld(START), 155, filmThen(reply("editVideo", 30)), videos);
    expect(kinds(edited.events)).toEqual(["videoFilmed", "videoEdited"]);
    expect(videos.client.prompts[2]!.user).toContain("The whole story of Fridge,");
    expect(lasting(edited)).toEqual({ his: ['filmed and edited a video: "Fridge, the sequel"'], hers: ["Mando filmed a video"] });
    expect(edited.run.mando.memory.actions.map((a) => a.text)).toContain('edited "Fridge": it\'s called "Fridge, the sequel" now');

    const free = { ...edited.run, world: { ...edited.run.world, mando: { ...edited.run.world.mando, activity: null } }, mandoHeard: "Post it!" };
    const posted = await play(free, 15, [reply("postContent")], videos);
    expect(posted.posted.map(({ list }) => list.title)).toEqual(["Fridge, the sequel"]);
    expect(lasting(posted).his).toEqual([expect.stringMatching(/^filmed and posted "Fridge, the sequel"/)]);
    expect(lasting(posted).hers).toEqual([expect.stringMatching(/^Mando filmed and posted "Fridge, the sequel"/)]);
  });

  it("binned: neither goes on thinking there's a video to post, and she never hears what it was", async () => {
    const kimiClient = fakeClient(kimiReply("wait"));
    const seen = await play(createWorld(START), 165, filmThen(reply("editVideo", 30)), fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), '{"decision":"bin"}'), kimiClient);
    expect(kinds(seen.events)).toEqual(["videoFilmed", "videoBinned"]);
    expect(seen.run.world.content).toMatchObject({ drafts: [], editing: null });
    expect(lasting(seen)).toEqual({ his: ['filmed "Fridge", then binned it'], hers: ["Mando filmed a video, then binned it"] });
    for (const { user } of kimiClient.prompts) expect(user).not.toMatch(/whole story|"Fridge"/);
  });

  it("left as it was: he remembers looking, and nothing else changes", async () => {
    const seen = await play(createWorld(START), 155, filmThen(reply("editVideo", 30)), fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), '{"decision":"keep"}'));
    expect(kinds(seen.events)).toEqual(["videoFilmed", "videoLeftAlone"]);
    expect(lasting(seen).his).toEqual(['filmed a video: "Fridge"']);
    expect(seen.run.mando.memory.actions.map((a) => a.text)).toContain('went through "Fridge" and left it as it was');
  });

  it("with the AI down the edit waits, through a save, and is settled once it's back", async () => {
    const down = await play(createWorld(START), 165, filmThen(reply("editVideo", 30)), fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), new Error("503")));
    expect(kinds(down.events)).toEqual(["videoFilmed"]);
    expect(down.run.world.content.editing).not.toBeNull();
    const back = await play(JSON.parse(JSON.stringify(down.run)) as RunState, 5, [], fakeVideoTools(changed("Better")));
    expect(kinds(back.events)).toEqual(["videoEdited"]);
    expect(back.run.world.content.drafts.map(({ list }) => list.title)).toEqual(["Better"]);
  });

  it("an edit nobody can make sense of, or that waited a day, leaves the draft as it was", async () => {
    const nonsense = await play(createWorld(START), 155, filmThen(reply("editVideo", 30)), fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), "Nah it's good"));
    expect(kinds(nonsense.events)).toEqual(["videoFilmed", "videoLeftAlone"]);
    const gone = await play(createWorld(START), 125 + DIALS.video.waitsHours * 60, filmThen(reply("editVideo", 30)), fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), new Error("503")));
    expect(kinds(gone.events)).toEqual(["videoFilmed", "videoLeftAlone"]);
    expect(gone.run.world.content).toMatchObject({ editing: null, drafts: [{ list: { title: "Fridge" } }] });
  });

  it("a refused one comes back, he's told why as he edits it, and then it goes up", async () => {
    const rude = videoReply("Fridge", { ok: false, reason: "it gives medical advice" });
    const videos = fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), rude, changed("Nicer fridge"), videoReply("checked"));
    const seen = await play(createWorld(START), 180, filmThen(reply("postContent"), reply("editVideo", 30), reply("postContent")), videos);
    expect(kinds(seen.events)).toEqual(["videoFilmed", "videoRefused", "videoEdited", "contentPosted"]);
    expect(videos.client.prompts[3]!.user).toContain("Instagram wouldn't take it: it gives medical advice");
    expect(seen.posted.map(({ list }) => list.title)).toEqual(["Nicer fridge"]);
    expect(lasting(seen).his).toEqual([expect.stringMatching(/^filmed and posted "Nicer fridge"/)]);
  });
});

describe("a video that's too much like another of his", () => {
  /** A stand-in for the word table: a video is about its fridge, its couch or its pigeon. */
  const meaning = (text: string) => ["fridge", "couch", "pigeon"].map((word) => text.toLowerCase().split(word).length - 1);
  const comparing = (...replies: string[]) => ({ ...fakeVideoTools(...replies), originality: { meaning: () => meaning } });
  /** He filmed and posted one about his fridge, and the world has let go of it since. */
  const longAgo = async (): Promise<RunState> => {
    const { run } = await play(createWorld(START), 150, [reply("filmContent"), reply("postContent")], comparing(videoReply("Fridge")));
    expect(run.mando.videosMade).toMatchObject([{ title: "Fridge", idea: "A video called Fridge." }]);
    return { ...run, mandoHeard: "Film!", world: { ...run.world, mando: { ...run.world.mando, activity: null, needs: { ...run.world.mando.needs, energy: 100 } }, content: { ...run.world.content, posted: [] } } };
  };

  it("he thinks of something else, even when the old one is long gone from the world", async () => {
    const videos = comparing(videoReply("Fridge again"), videoReply("Fridge again"), videoReply("Pigeon"));
    const seen = await play(await longAgo(), 130, [reply("filmContent")], videos);
    expect(seen.run.world.content.drafts.map(({ list }) => list.title)).toEqual(["Pigeon"]);
    expect(seen.run.world.content.drafts[0]).not.toHaveProperty("tooMuchLike");
    expect(videos.client.prompts[2]!.user).toContain('"Fridge again", but it\'s a lot like "Fridge"');
  });

  it("keeps a second one like it, sees the warning, and loses it by changing the video. Kimi never hears of it", async () => {
    const kimiClient = fakeClient(kimiReply("wait"));
    const mine = comparing(videoReply("Fridge again"), videoReply("Fridge again"), videoReply("Fridge again"), videoReply("Fridge again"), videoReply("Couch", { decision: "change" }));
    const filmed = await play(await longAgo(), 130, [reply("filmContent")], mine, kimiClient);
    expect(filmed.run.world.content.drafts).toMatchObject([{ list: { title: "Fridge again" }, tooMuchLike: { title: "Fridge" } }]);
    const free = { ...filmed.run, mandoHeard: "Edit it!", world: { ...filmed.run.world, mando: { ...filmed.run.world.mando, activity: null } } };
    const edited = await play(free, 40, [reply("editVideo", 30)], mine, kimiClient);
    expect(mine.client.prompts[4]!.user).toContain('It\'s a lot like "Fridge"');
    expect(edited.run.world.content.drafts).toMatchObject([{ list: { title: "Couch" }, idea: "A video called Couch." }]);
    expect(edited.run.world.content.drafts[0]).not.toHaveProperty("tooMuchLike");
    for (const { user } of kimiClient.prompts) expect(user).not.toMatch(/a lot like|A video called|again/);
  });

  it("nothing is compared while there's no word table", async () => {
    const videos = { ...fakeVideoTools(videoReply("Fridge again")), originality: { meaning: () => null } };
    const seen = await play(await longAgo(), 130, [reply("filmContent")], videos);
    expect(seen.run.world.content.drafts).toHaveLength(1);
    expect(videos.client.prompts).toHaveLength(2);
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
    const kimiClient = fakeClient(kimiReply("wait"));
    const stuck = await play(createWorld(START), 125 + day + 60, [reply("filmContent"), reply("postContent")], fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), new Error("no reply text")), kimiClient);
    expect(kimiClient.prompts.at(-1)!.user).toContain("Mando tried to post a video, but the upload failed");
    for (const { user } of kimiClient.prompts) expect(user).not.toContain("Fridge");
    expect(kinds(stuck.events)).toEqual(["videoFilmed", "uploadFailed"]);
    expect(stuck.posted).toEqual([]);
    expect(stuck.run.world.content).toMatchObject({ posting: null, drafts: [{ list: { title: "Fridge" } }] }); // he can try again
    expect(lasting(stuck)).toEqual({ his: ['filmed and tried to post "Fridge", but the upload failed'], hers: ["Mando filmed and tried to post a video, but the upload failed"] });
    expect(stuck.run.mando.memory.actions.map((a) => a.text)).toContain('tried to post "Fridge", but the upload failed');
    const unwritten = await play(createWorld(START), 125 + day, [reply("filmContent")], fakeVideoTools(new Error("no reply text")));
    expect(kinds(unwritten.events)).toEqual(["filmingFailed"]);
    expect(unwritten.run.world.content.footage).toBeNull();
  });

  it("says why a video is waiting", async () => {
    const trouble: string[] = [];
    await play(createWorld(START), 125, [reply("filmContent")], fakeVideoTools(new Error("503")), undefined, ({ reason }) => trouble.push(reason));
    expect(trouble[0]).toContain("503");
  });

  it("a refused video isn't posted, pays nothing, and both remember it", async () => {
    const videos = fakeVideoTools(videoReply("Fridge"), videoReply("Fridge"), videoReply("Fridge", { ok: false, reason: "it gives medical advice" }));
    const seen = await play(createWorld(START), 150, [reply("filmContent"), reply("postContent")], videos);
    expect(kinds(seen.events)).toEqual(["videoFilmed", "videoRefused"]);
    expect(seen.posted).toEqual([]);
    expect(seen.run.world.coins).toBe(createWorld(START).coins);
    expect(seen.run.world.content.drafts).toMatchObject([{ list: { title: "Fridge" }, refused: "it gives medical advice" }]);
    expect(lasting(seen).his).toEqual(['filmed "Fridge", but Instagram wouldn\'t take it: it gives medical advice']);
    expect(lasting(seen).hers).toEqual(["Mando tried to post a video, but Instagram wouldn't take it"]); // what was in it stays his
  });
});

describe("in a live game", () => {
  const works: Instagram = { working: () => true, outcome: () => null, wentUpAt: () => null, followers: () => null, numbers: () => null };
  const filmAndPost = [reply("filmContent"), reply("postContent")];
  const go = (state: RunState | WorldState, minutes: number, does: string[], instagram: Instagram | undefined, kimiClient = fakeClient(kimiReply("wait"))) =>
    play(state, minutes, does, fakeVideoTools(videoReply("Fridge"), videoReply("Fridge")), kimiClient, undefined, instagram);

  it("what he posts is sent up with no dice and no pay, and Kimi hears the title once it's up", async () => {
    const kimiClient = fakeClient(kimiReply("wait"));
    const sent = await go(createWorld(START, true), 150, filmAndPost, works, kimiClient);
    expect(kinds(sent.events)).toEqual(["videoFilmed", "videoSent"]);
    expect([sent.run.world.coins, sent.run.world.content.followers]).toEqual([DIALS.start.coins, 0]);
    expect(lasting(sent)).toEqual({ his: ['filmed and posted "Fridge": it\'s on its way up'], hers: ["Mando filmed and posted a video: it's on its way up"] });
    for (const { user } of kimiClient.prompts) expect(user).not.toContain("Fridge");

    const up = await go(sent.run, 5, [], { ...works, outcome: () => "up" }, kimiClient);
    expect(kinds(up.events)).toEqual(["videoUp"]);
    expect(up.run.world.content.live!.goingUp).toEqual([]);
    expect(lasting(up)).toEqual({ his: ['filmed and posted "Fridge": it\'s up on Instagram'], hers: ['Mando filmed and posted "Fridge": it\'s up on Instagram'] });
  });

  it("one that couldn't go up is his again, remembered as filmed and not up, and Kimi never hears its title", async () => {
    const kimiClient = fakeClient(kimiReply("wait"));
    const sent = await go(createWorld(START, true), 150, filmAndPost, works, kimiClient);
    const back = await go(sent.run, 60, [], { ...works, outcome: () => "failed" }, kimiClient);
    expect(kinds(back.events)).toEqual(["uploadFailed"]);
    expect(back.run.world.content.drafts.map(({ list }) => list.title)).toEqual(["Fridge"]);
    expect(lasting(back)).toEqual({
      his: ['filmed and tried to post "Fridge", but the upload failed'],
      hers: ["Mando filmed and tried to post a video, but the upload failed"],
    });
    for (const { user } of kimiClient.prompts) expect(user).not.toContain("Fridge");
  });

  it("asks about the very upload, each tick, and only while it's on its way", async () => {
    const asked: (number | undefined)[] = [];
    const sent = await go(createWorld(START, true), 150, filmAndPost, works);
    const instagram: Instagram = { ...works, outcome: (video) => (asked.push(video.postedAt), asked.length < 3 ? null : "up") };
    await go(sent.run, 30, [], instagram);
    expect(asked).toEqual(Array(3).fill(sent.run.world.content.live!.goingUp[0]!.postedAt));
  });

  it("he can't post while Instagram isn't working, or when nothing connects the game to it", async () => {
    for (const instagram of [undefined, { ...works, working: () => false }]) {
      const seen = await go(createWorld(START, true), 150, filmAndPost, instagram);
      expect(kinds(seen.events)).toEqual(["videoFilmed"]);
      expect(seen.run.world.content.drafts).toHaveLength(1);
    }
  });

  it("two days later its result comes in: coins, both memories, and both of them think about it", async () => {
    const sent = await go(createWorld(START, true), 150, filmAndPost, works);
    const up = await go(sent.run, 5, [], { ...works, outcome: () => "up" });
    const { postedAt, upAt } = up.run.world.content.posted[0]!;
    const hours = DIALS.video.resultHours;
    const asked = new Set<number>();
    let at = upAt;
    const counting: Instagram = { ...works, followers: () => 212, numbers: (video) => (asked.add(video.postedAt), { views: 12_000, likes: 80, at: (at += 5 * 60_000) }) };
    const kimiClient = fakeClient(kimiReply("wait"));
    const thought: string[] = [];
    const early = await go(up.run, hours * 60 - 5, [reply("sleep", 480)], counting, kimiClient);
    expect(kinds(early.events)).toEqual([]);
    expect(early.run.world.content.followers).toBe(212);
    expect([...asked]).toEqual([postedAt]);

    const free = { ...early.run, world: { ...early.run.world, mando: { ...early.run.world.mando, activity: null } }, mando: { ...early.run.mando, lastThoughtAt: early.run.world.time } };
    const done = await play(free, 5, [], fakeVideoTools(videoReply("Fridge")), kimiClient, undefined, counting, (who, { trigger }) => thought.push(`${who}: ${trigger}`));
    expect(kinds(done.events)).toEqual(["videoResult"]);
    expect(done.run.world.coins).toBe(early.run.world.coins + 5);
    expect(lasting(done).his).toContain('filmed and posted "Fridge": 12,000 views, decent, +5 coins');
    expect(lasting(done).hers).toContain('Mando filmed and posted "Fridge": 12,000 views, decent, +5 coins');
    expect(thought).toContain("mando: a video's result came in");
    const later = await go(done.run, 60, [], counting);
    expect(kinds(later.events)).toEqual([]);
  });

  it("went up when it really did, though the world was behind", async () => {
    const sent = await go(createWorld(START, true), 150, filmAndPost, works);
    const real = sent.run.world.time + 11 * 3_600_000;
    const up = await go(sent.run, 5, [], { ...works, outcome: () => "up", wentUpAt: () => real });
    expect(up.run.world.content.posted).toMatchObject([{ upAt: real }]);
  });

  describe("his note about how it did", () => {
    const NOTE = "Nobody cares about fridges.";
    /** A live game with one video that has been up for two days, and Mando free to think. */
    async function decided(notes: (string | Error)[], minutes = 5, change: (run: RunState) => RunState = (run) => run) {
      const sent = await go(createWorld(START, true), 150, filmAndPost, works);
      const up = await go(sent.run, 5, [], { ...works, outcome: () => "up" });
      const late = up.run.world.content.posted[0]!.upAt + DIALS.video.resultHours * 3_600_000;
      const run = change({ ...up.run, world: { ...up.run.world, time: late - 5 * 60_000, mando: { ...up.run.world.mando, activity: null } } });
      const kimiClient = fakeClient(kimiReply("wait"));
      const videos = fakeVideoTools(...notes);
      const counting: Instagram = { ...works, numbers: () => ({ views: 312, likes: 4, at: late }) };
      return { ...(await play(run, minutes, [], videos, kimiClient, undefined, counting)), videos, kimiClient, counting };
    }
    const noteReply = JSON.stringify({ note: NOTE });

    it("is kept for when he writes the next one, and Kimi never sees it", async () => {
      const seen = await decided([noteReply], 60);
      expect(seen.videos.client.prompts).toHaveLength(1); // asked once
      expect(seen.run.mando.videoNotes).toEqual([{ postedAt: seen.run.world.content.posted[0]!.postedAt, text: NOTE }]);

      const videos = fakeVideoTools(videoReply("Couch"));
      const free = { ...seen.run, world: { ...seen.run.world, mando: { ...seen.run.world.mando, activity: null, needs: { ...seen.run.world.mando.needs, energy: 100 } } } };
      const next = await play(free, 220, [reply("filmContent"), reply("editVideo", 30)], videos, seen.kimiClient, undefined, seen.counting);
      expect(kinds(next.events)).toContain("videoFilmed");
      expect(videos.client.prompts.length).toBeGreaterThanOrEqual(3); // the idea, the script and the edit
      for (const { user } of videos.client.prompts) expect(user).toContain(`Your note: "${NOTE}"`);
      for (const { user, system } of seen.kimiClient.prompts) expect(system + user).not.toContain(NOTE);
    });

    it("waits until he's free, and until the AI is back", async () => {
      const busy = await decided([noteReply], 5, (run) => ({ ...run, world: { ...run.world, mando: { ...run.world.mando, activity: { action: "sleep", startedAt: run.world.time, endsAt: run.world.time + 8 * 3_600_000 } } } }));
      expect([busy.videos.client.prompts.length, busy.run.mando.videoNotes]).toEqual([0, []]);
      const down = await decided([new Error("503"), noteReply], 60);
      expect(down.run.mando.videoNotes).toMatchObject([{ text: NOTE }]);
    });

    it("gets a whole day of tries, however late the result came", async () => {
      const late = await decided([new Error("503"), new Error("503"), noteReply], 240, (run) => ({ ...run, world: { ...run.world, content: { ...run.world.content, posted: run.world.content.posted.map((v) => ({ ...v, upAt: v.upAt - 5 * 24 * 3_600_000 })) } } }));
      expect(late.run.mando.videoNotes).toMatchObject([{ text: NOTE }]);
    });

    it("is nothing if he has nothing to say, or can't say it", async () => {
      for (const replies of [['{"note":""}'], ["Nah."]]) {
        const seen = await decided(replies, 60);
        expect(seen.run.mando.videoNotes).toEqual([]);
        expect(seen.run.world.content.posted[0]!.noted).toBe(true);
      }
    });

    it("is never asked for in a practice game", async () => {
      const videos = fakeVideoTools(videoReply("Fridge"));
      const seen = await play(createWorld(START), 240, filmAndPost, videos);
      expect(seen.run.world.content.posted).toMatchObject([{ result: "dead" }]);
      expect(videos.client.prompts).toHaveLength(3); // the idea, the script and the check
    });
  });

  it("no numbers changes nothing, however long that lasts", async () => {
    const sent = await go(createWorld(START, true), 150, filmAndPost, works);
    const up = await go(sent.run, 5, [], { ...works, outcome: () => "up" });
    const seen = await go(up.run, 9 * 24 * 60, [reply("sleep", 480)], works);
    expect(kinds(seen.events)).toEqual([]);
    expect(seen.run.world.content.posted).toMatchObject([{ result: null, views: null }]);
  });

  it("a practice game never asks Instagram anything", async () => {
    const never = (): never => { throw new Error("asked Instagram in a practice game"); };
    const seen = await go(createWorld(START), 150, filmAndPost, { working: never, outcome: never, wentUpAt: never, followers: never, numbers: never });
    expect(kinds(seen.events)).toEqual(["videoFilmed", "contentPosted"]);
  });
});
