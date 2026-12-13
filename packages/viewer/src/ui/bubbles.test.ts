// @vitest-environment happy-dom
import { Box3, PerspectiveCamera, Vector3 } from "three";
import type { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createKimi } from "../characters/models";
import { placeholderMando } from "../characters/load-mando";
import type { LogEntry, Mind, WorldUpdate } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createBubbles, inOrder, readingSeconds } from "./bubbles";
import { turnWords } from "./describe";
import { kimiTurn, mandoTurn, noAnswerTurn } from "./test-entries";

const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const MINUTE = 60_000;
const { waitForPlace, puffSeconds, hurried, thinkShare } = VISUALS.bubbles;

function setUp() {
  /** Who is in place to speak, and whose lines Kimi has been told of. */
  const inPlace = { mando: true, kimi: true };
  /** Who has been told to begin what they chose, and the time of that turn. */
  const begun: string[] = [];
  const heard: string[] = [];
  /** Whether the stage has been told there's something to read. */
  const words = { up: false };
  /** The same lines, each with how long it shows and the action it was said with. */
  const lines: { readonly seconds: number; readonly action: string }[] = [];
  const characters = {
    mando: placeholderMando(VISUALS),
    kimi: createKimi(VISUALS),
    inPlace: (who: "mando" | "kimi") => inPlace[who],
    begins: (who: "mando" | "kimi", at: number) => void begun.push(`${who} ${at}`),
    hear: (who: "mando" | "kimi", seconds: number, action: string) => {
      heard.push(who);
      lines.push({ seconds, action });
    },
    wordsUp: (up: boolean) => void (words.up = up),
  };
  characters.kimi.root.position.set(0.5, 1.2, 0);
  const clicks: string[] = [];
  const { show, ...rest } = createBubbles(characters, VISUALS, (who) => clicks.push(who));
  /** Shows these entries, as they come with a world (left out: one where nothing is going on, its time standing still). */
  const bubbles = { ...rest, show: (log: LogEntry[], update: Partial<WorldUpdate> = {}) => show({ state: start, ...update, log }) };
  const anchor = (who: "mando" | "kimi"): CSS2DObject => bubbles.group.getObjectByName(`${who}Bubbles`) as CSS2DObject;
  const element = (who: "mando" | "kimi"): HTMLElement => anchor(who).element;
  const part = (who: "mando" | "kimi", kind: string): HTMLElement => element(who).querySelector(`.bubble.${kind}`)!;
  /** Everything open over someone's head, as text. */
  const open = (who: "mando" | "kimi"): string[] => [...element(who).querySelectorAll<HTMLElement>(".bubble")].filter((each) => !each.hidden).map((each) => each.textContent!);
  /** Everything there is to read, over either head: not the puffs. */
  const both = (): string[] => [...open("mando"), ...open("kimi")].filter((text) => text !== "…");
  return { characters, bubbles, clicks, element, part, anchor, open, both, inPlace, begun, heard, lines, words };
}
/** How long each stays up. */
const reading = (text: string): number => readingSeconds(text.length, VISUALS);

describe("the bubbles", () => {
  it("show a turn's thought and speech, as plain text that can't run as HTML", () => {
    const { bubbles, part } = setUp();
    bubbles.show([mandoTurn(1, "<b>bored</b>", "<script>alert(1)</script>", "aloud")]);
    bubbles.tick(0);
    expect(part("mando", "thought").textContent).toBe("<b>bored</b>");
    expect(part("mando", "thought").querySelector("b")).toBeNull();
    bubbles.tick(reading("<b>bored</b>"));
    expect(part("mando", "speech").textContent).toBe("<script>alert(1)</script>");
    expect(part("mando", "speech").querySelector("script")).toBeNull();
    expect(part("mando", "speech").hidden).toBe(false);
  });

  it("tell the stage while there's something to read, from the moment it comes", () => {
    const { bubbles, words, characters } = setUp();
    bubbles.tick(1);
    expect(words.up).toBe(false);
    bubbles.show([kimiTurn(1, "hers", "Rent!", "aloud")]);
    expect(words.up).toBe(true);
    bubbles.tick(reading("hers"));
    expect(words.up).toBe(true);
    bubbles.tick(reading("Rent!"));
    expect(words.up).toBe(false);
    // Nobody sees what he thinks while he's out.
    characters.mando.root.visible = false;
    bubbles.show([mandoTurn(2, "Nap time.")]);
    expect(words.up).toBe(false);
  });

  it("only shows each character's latest turn, in their own bubbles", () => {
    const { bubbles, open, both } = setUp();
    bubbles.show([mandoTurn(1, "first"), kimiTurn(2, "hers", "Rent!", "unheard"), mandoTurn(3, "second")]);
    expect(open("kimi")).toEqual(["hers"]);
    bubbles.tick(reading("hers"));
    expect(open("mando")).toEqual(["second"]);
    bubbles.tick(reading("second"));
    expect(both()).toEqual(["(he's asleep)Rent!"]);
  });

  describe("take turns", () => {
    it("with both thoughts first, and then whoever has something to say", () => {
      const { bubbles, both, open, begun, heard } = setUp();
      bubbles.show([mandoTurn(1, "Couch.", "Bathroom's all yours.", "unheard"), kimiTurn(1, "He needs to move.", "Up you get!", "aloud")]);
      const seen: string[][] = [];
      for (const text of ["Couch.", "He needs to move.", "Bathroom's all yours.", "Up you get!"]) {
        seen.push(both());
        // Never anything else beside it, right up to its end.
        bubbles.tick(reading(text) - 0.1);
        expect(both()).toEqual(seen.at(-1));
        bubbles.tick(0.1);
      }
      expect(seen).toEqual([["Couch."], ["He needs to move."], ["(not said)Bathroom's all yours."], ["Up you get!"]]);
      expect(both()).toEqual([]);
      expect(heard).toEqual(["kimi"]);
      expect(begun.slice(0, 2)).toEqual(["mando 1", "kimi 1"]);
      expect(open("kimi")).toEqual(["…"]);
    });

    it("with his line before her thought, if she heard it: she's thinking about that", () => {
      const order = (turns: LogEntry[]): string[] =>
        inOrder(turns.map((entry) => ({ words: turnWords((entry as Extract<LogEntry, { kind: "mind" }>).mind)! }))).map(({ turn, part }) => (part === "thought" ? turn.words.thought : turn.words.speech!.text));
      expect(order([mandoTurn(1, "T1", "L1", "aloud"), kimiTurn(1, "T2", "L2", "aloud")])).toEqual(["T1", "L1", "T2", "L2"]);
      expect(order([mandoTurn(1, "T1"), kimiTurn(1, "T2", "L2", "aloud")])).toEqual(["T1", "T2", "L2"]);
      expect(order([mandoTurn(1, "T1", "L1", "unheard"), kimiTurn(1, "T2", "L2", "aloud")])).toEqual(["T1", "T2", "L1", "L2"]);
      expect(order([kimiTurn(1, "T2", "L2", "written")])).toEqual(["T2", "L2"]);
      expect(order([])).toEqual([]);
    });

    it("and each begins what they chose once their own thought has been read", () => {
      const { bubbles, begun } = setUp();
      bubbles.show([mandoTurn(1, "Couch."), kimiTurn(2, "Tidy up, then.")]);
      bubbles.tick(reading("Couch.") - 0.1);
      expect(begun).toEqual([]);
      bubbles.tick(0.1);
      expect(begun).toEqual(["mando 1"]);
      bubbles.tick(reading("Tidy up, then."));
      expect(begun).toEqual(["mando 1", "kimi 2"]);
    });

    it("and someone off out says their line before they go", () => {
      const { bubbles, begun, open } = setUp();
      bubbles.show([mandoTurn(1, "Beach.", "Back later!", "aloud")], { state: { ...start, mando: { ...start.mando, location: "away" } } });
      bubbles.tick(reading("Beach."));
      expect(open("mando")).toEqual(["Back later!"]);
      expect(begun).toEqual([]);
      bubbles.tick(reading("Back later!"));
      expect(begun).toEqual(["mando 1"]);
    });

    it("and he stays to hear her answer before he goes, if she has one and there's time for it", () => {
      const out = { ...start, mando: { ...start.mando, location: "away" as const, activity: { action: "workShift" as const, startedAt: start.time, endsAt: start.time + 60 * MINUTE } } };
      const his = mandoTurn(start.time, "Work.", "I'm off!", "aloud");
      const hers = kimiTurn(start.time, "He's going!", "Proud of you.", "aloud");
      /** Who has begun after each of the four things there are to read, with his shift taking `seconds` here. */
      const begins = (log: LogEntry[], seconds: number): number[] => {
        const { bubbles, begun } = setUp();
        bubbles.show(log, { state: out, pace: (60 * MINUTE) / (seconds * 1000) });
        return ["Work.", "I'm off!", "He's going!", "Proud of you."].map((text) => {
          bubbles.tick(reading(text));
          return begun.filter((each) => each.startsWith("mando")).length;
        });
      };
      expect(begins([his, hers], 1000).map((times) => times > 0)).toEqual([false, false, false, true]);
      // Too fast for all of it: he goes after his own line.
      const [own, all] = [["Work.", "I'm off!"], ["Work.", "I'm off!", "He's going!", "Proud of you."]].map((texts) => texts.reduce((sum, text) => sum + reading(text), 0));
      expect(begins([his, hers], (own! + all!) / 2 / thinkShare).map((times) => times > 0)).toEqual([false, true, true, true]);
      // Nothing said back: nothing to stay for.
      expect(begins([his, kimiTurn(start.time, "He's going!")], 1000).map((times) => times > 0)).toEqual([false, true, true, true]);
    });

    it("and he goes at once if the next turns come before she has answered", () => {
      const { bubbles, begun } = setUp();
      const out = { ...start, mando: { ...start.mando, location: "away" as const } };
      bubbles.show([mandoTurn(1, "Work.", "I'm off!", "aloud"), kimiTurn(1, "He's going!", "Proud of you.", "aloud")], { state: out });
      bubbles.tick(reading("Work."));
      bubbles.tick(reading("I'm off!"));
      expect(begun).toEqual([]);
      bubbles.show([kimiTurn(2, "Quiet here.")], { state: out });
      expect(begun).toContain("mando 1");
    });

    it("and nobody waits for the thoughts of someone who's out, but for someone coming in they do", () => {
      const { bubbles, both, begun, characters } = setUp();
      characters.mando.root.visible = false;
      const out = { ...start, mando: { ...start.mando, location: "away" as const } };
      bubbles.show([mandoTurn(1, "Long shift."), kimiTurn(1, "Quiet here.")], { state: out });
      expect(both()).toEqual(["Quiet here."]);
      expect(begun).toEqual(["mando 1"]);
      bubbles.tick(60);
      bubbles.show([mandoTurn(2, "Home."), kimiTurn(2, "He's back.")]);
      bubbles.tick(2);
      expect(both()).toEqual([]);
      characters.mando.root.visible = true;
      bubbles.tick(0.1);
      expect(both()).toEqual(["Home."]);
      // He goes out of sight before it's read: on with hers.
      characters.mando.root.visible = false;
      bubbles.tick(0.1);
      expect(both()).toEqual(["He's back."]);
    });
  });

  it("show nothing new for a turn without an answer, keeping the one before", () => {
    const { bubbles, part } = setUp();
    bubbles.show([mandoTurn(1, "Nap time.")]);
    bubbles.show([noAnswerTurn(2, "mando", "invalid", "the reply wasn't JSON")]);
    expect(part("mando", "thought").textContent).toBe("Nap time.");
    bubbles.tick(reading("Nap time."));
    bubbles.show([mandoTurn(3, "Snack.", "", null), noAnswerTurn(4, "mando", "failed", "timed out")]);
    expect(part("mando", "thought").textContent).toBe("Snack.");
  });

  it("shows a thought alone when nothing was said (or the turn was refused)", () => {
    const { bubbles, part } = setUp();
    bubbles.show([mandoTurn(1, "Food.", "", null, { outcome: "rejected", reason: "no food" })]);
    expect(part("mando", "thought").hidden).toBe(false);
    expect(part("mando", "speech").hidden).toBe(true);
  });

  it("show the thought first and then the line, never both, each long enough to read", () => {
    const { bubbles, open, heard } = setUp();
    const [thought, line] = ["Early night would help tomorrow. Suggest, don't push.", "Big day done. Early night?"];
    bubbles.show([kimiTurn(1, thought, line, "aloud")]);
    bubbles.tick(reading(thought) - 0.1);
    expect(open("kimi")).toEqual([thought]);
    expect(heard).toEqual([]);
    bubbles.tick(0.1);
    expect(open("kimi")).toEqual([line]);
    // Only now has anyone heard it.
    expect(heard).toEqual(["kimi"]);
    bubbles.tick(reading(line) - 0.1);
    expect(open("kimi")).toEqual([line]);
    bubbles.tick(0.11);
    expect(open("kimi")).toEqual(["…"]);
    expect(heard).toEqual(["kimi"]);
  });

  it("wait with the line until whoever it is has got to where they say it, with only the puff up, but not for ever", () => {
    const { bubbles, open, inPlace } = setUp();
    inPlace.mando = false;
    bubbles.show([mandoTurn(1, "This is the one.", "Posted!", "aloud")]);
    bubbles.tick(reading("This is the one."));
    bubbles.tick(1);
    expect(open("mando")).toEqual(["…"]);
    inPlace.mando = true;
    bubbles.tick(0.01);
    expect(open("mando")).toEqual(["Posted!"]);
    bubbles.tick(60);

    inPlace.mando = false;
    bubbles.show([mandoTurn(2, "Hungry.", "Lunch!", "aloud")]);
    bubbles.tick(reading("Hungry."));
    bubbles.tick(waitForPlace - 0.1);
    expect(open("mando")).toEqual(["…"]);
    bubbles.tick(0.11);
    expect(open("mando")).toEqual(["Lunch!"]);
  });

  describe("when the next turn comes before the last one has been read", () => {
    const [thought, line] = ["thought, long enough to take a while.", "line, long enough to take a while."];
    const turn = (name: string, at: number): LogEntry => kimiTurn(at, `${name} ${thought}`, `${name} ${line}`, "aloud");

    it("give what's left of it a moment each, and then show the next turn", () => {
      const { bubbles, open, lines } = setUp();
      bubbles.show([turn("First", 1)]);
      bubbles.tick(1);
      bubbles.show([turn("Second", 2)]);
      expect(open("kimi")).toEqual([`First ${thought}`]);
      bubbles.tick(hurried - 1);
      expect(open("kimi")).toEqual([`First ${line}`]);
      expect(lines).toEqual([{ seconds: hurried, action: "talkToMando" }]);
      bubbles.tick(hurried);
      expect(open("kimi")).toEqual([`Second ${thought}`]);
      bubbles.tick(reading(`Second ${thought}`));
      expect(open("kimi")).toEqual([`Second ${line}`]);
      // With nothing behind it, it gets all the time it takes to read.
      expect(lines[1]!.seconds).toBe(reading(`Second ${line}`));
    });

    it("cut off at once what has had its moment", () => {
      const { bubbles, open } = setUp();
      bubbles.show([turn("First", 1)]);
      bubbles.tick(hurried + 0.1);
      bubbles.show([turn("Second", 2)]);
      expect(open("kimi")).toEqual([`First ${line}`]);
    });

    it("keep no queue: a turn nobody has seen anything of is left out, and what it chose begins", () => {
      const { bubbles, both, begun } = setUp();
      bubbles.show([turn("First", 1)]);
      bubbles.show([mandoTurn(2, "Second.", "Second!", "aloud")]);
      bubbles.show([turn("Third", 3)]);
      expect(begun).toEqual(["mando 2"]);
      bubbles.tick(hurried);
      bubbles.tick(hurried);
      expect(both()).toEqual([`Third ${thought}`]);
    });
  });

  describe("when time runs fast", () => {
    const [thought, line] = ["She's hovering again.", "What's up, Kimi?"];
    const both = reading(thought) + reading(line);
    /** A world where he does something for 5 minutes, with time running so that it takes `seconds` here. */
    const lasting = (seconds: number): Partial<WorldUpdate> => ({
      state: { ...start, mando: { ...start.mando, activity: { action: "talkToKimi", startedAt: start.time, endsAt: start.time + 5 * MINUTE } } },
      pace: (5 * MINUTE) / (seconds * 1000),
    });

    it("show the thought and then the line all the same, and have them begin at once", () => {
      const { bubbles, open, begun } = setUp();
      bubbles.show([mandoTurn(start.time, thought, line, "aloud")], lasting(1));
      expect(open("mando")).toEqual([thought]);
      expect(begun).toEqual([`mando ${start.time}`]);
      bubbles.tick(reading(thought));
      expect(open("mando")).toEqual([line]);
      bubbles.tick(reading(line));
      expect(open("mando")).toEqual(["…"]);
    });

    it("don't keep someone off out at home for their line, if that would take too much of their time out", () => {
      /** Whether he's off before he has said it. */
      const leavesFirst = (seconds: number): boolean => {
        const { bubbles, begun } = setUp();
        const out = { ...start, mando: { ...start.mando, location: "away" as const, activity: { action: "beachTrip" as const, startedAt: start.time, endsAt: start.time + 5 * MINUTE } } };
        bubbles.show([mandoTurn(start.time, thought, line, "aloud")], { ...lasting(seconds), state: out });
        bubbles.tick(reading(thought));
        return begun.length > 0;
      };
      expect(leavesFirst(both / thinkShare - 0.1)).toBe(true);
      expect(leavesFirst(both / thinkShare + 0.1)).toBe(false);
    });

    it("have them begin as they think, if reading it would take too much of the time it lasts", () => {
      const beginsAtOnce = (seconds: number): boolean => {
        const { bubbles, begun } = setUp();
        bubbles.show([mandoTurn(start.time, thought)], lasting(seconds));
        return begun.length > 0;
      };
      expect(beginsAtOnce(reading(thought) / thinkShare - 0.1)).toBe(true);
      expect(beginsAtOnce(reading(thought) / thinkShare + 0.1)).toBe(false);
    });

    it("don't wait so long for them to get into place that the line can't be read", () => {
      const { bubbles, open, inPlace } = setUp();
      inPlace.mando = false;
      bubbles.show([mandoTurn(start.time, thought, line, "aloud")], lasting(both + 1));
      bubbles.tick(reading(thought));
      bubbles.tick(0.9);
      expect(open("mando")).toEqual(["…"]);
      bubbles.tick(0.11);
      expect(open("mando")).toEqual([line]);
    });

    it("count the time to the next update for a turn that started nothing", () => {
      const beginsAtOnce = (pace: number): boolean => {
        const { bubbles, begun } = setUp();
        bubbles.show([kimiTurn(1, thought, line, "unheard", { outcome: "rejected", reason: "Mando is out." })], { pace, until: start.time + 10 * MINUTE });
        return begun.length > 0;
      };
      expect(beginsAtOnce(300)).toBe(true);
      expect(beginsAtOnce(1)).toBe(false);
    });
  });

  it("mark a written note, and leave a line said aloud plain", () => {
    const { bubbles, part } = setUp();
    bubbles.show([kimiTurn(1, "Plan.", "Budget: 300", "written")]);
    bubbles.tick(reading("Plan."));
    expect(part("kimi", "speech").classList.contains("written")).toBe(true);
    expect(part("kimi", "speech").querySelector(".tag")!.textContent).toContain("wrote");
    bubbles.tick(60);
    bubbles.show([kimiTurn(3, "Ok.", "Hi.", "aloud")]);
    bubbles.tick(reading("Ok."));
    expect(part("kimi", "speech").querySelector(".tag")).toBeNull();
  });

  it("say why her line went unheard, and tell nobody they heard it", () => {
    const { bubbles, part, heard } = setUp();
    bubbles.show([kimiTurn(2, "Hm.", "Wake up!", "unheard")], { state: { ...start, mando: { ...start.mando, location: "away" } } });
    bubbles.tick(reading("Hm."));
    expect(part("kimi", "speech").classList.contains("unheard")).toBe(true);
    expect(part("kimi", "speech").querySelector(".tag")!.textContent).toBe("(he's out)");
    expect(heard).toEqual([]);
  });

  it("say under his thought why the world refused him", () => {
    const { bubbles, part } = setUp();
    bubbles.show([mandoTurn(1, "Quick scroll.", "", null, { outcome: "rejected", reason: "He doesn't have his phone." })]);
    expect(part("mando", "thought").querySelector(".tag")!.textContent).toBe("✗ He doesn't have his phone.");
    bubbles.tick(60);
    bubbles.show([mandoTurn(2, "Shower, then.")]);
    expect(part("mando", "thought").querySelector(".tag")).toBeNull();
  });

  it("shrink to a puff once read, which fades away", () => {
    const { bubbles, part, anchor } = setUp();
    bubbles.show([mandoTurn(1, "Nap time.")]);
    bubbles.tick(reading("Nap time."));
    expect(part("mando", "thought").hidden).toBe(true);
    expect(part("mando", "puff").hidden).toBe(false);
    bubbles.tick(puffSeconds.up - puffSeconds.fade);
    expect(Number(part("mando", "puff").style.opacity)).toBeCloseTo(1);
    bubbles.tick(puffSeconds.fade / 2);
    expect(Number(part("mando", "puff").style.opacity)).toBeCloseTo(0.5);
    bubbles.tick(puffSeconds.fade / 2);
    expect(part("mando", "puff").hidden).toBe(true);
    expect(anchor("mando").visible).toBe(false);
    // The next one is as solid as ever.
    bubbles.show([mandoTurn(2, "Snack.")]);
    bubbles.tick(reading("Snack."));
    expect(Number(part("mando", "puff").style.opacity)).toBeCloseTo(1);
  });

  it("give short lines the minimum time, and long ones no more than the maximum", () => {
    const { min, max } = VISUALS.bubbles.readSeconds;
    expect(readingSeconds(3, VISUALS)).toBe(min);
    expect(readingSeconds(100_000, VISUALS)).toBe(max);
  });

  it("float above the head, and hide while Mando is away", () => {
    const { bubbles, characters, anchor } = setUp();
    expect(anchor("mando").visible).toBe(false); // nothing said yet
    bubbles.show([mandoTurn(1, "Hi.")]);
    bubbles.tick(0);
    expect(anchor("mando").visible).toBe(true);
    characters.mando.root.updateMatrixWorld(true);
    const top = new Box3().setFromObject(characters.mando.root).max.y;
    expect(anchor("mando").position.y).toBeGreaterThan(top);
    expect(anchor("mando").position.y).toBeLessThan(top + VISUALS.bubbles.headroom + 0.01);
    // Follows him when he moves.
    characters.mando.root.position.x = 2;
    bubbles.tick(0);
    expect(anchor("mando").position.x).toBeCloseTo(characters.mando.pieces.head!.getWorldPosition(new Vector3()).x);
    characters.mando.root.visible = false;
    bubbles.tick(0);
    expect(anchor("mando").visible).toBe(false);
  });

  it("say whose bubble was clicked", () => {
    const { bubbles, clicks, element } = setUp();
    bubbles.show([kimiTurn(1, "Hm.")]);
    element("kimi").querySelector<HTMLElement>(".bubble-stack")!.click();
    expect(clicks).toEqual(["kimi"]);
  });

  it("slide down from the top of the window, his to the left of his head and hers to the right", () => {
    const { bubbles, element, anchor } = setUp();
    bubbles.show([mandoTurn(1, "A long thought."), kimiTurn(2, "Hers.", "Rent!", "aloud")]);
    // Her thought, and what's left of his: the puff.
    bubbles.tick(reading("A long thought."));
    // Looking straight at the points above their heads, they're half way down the window.
    const camera = new PerspectiveCamera(40, 1, 0.1, 100);
    const { x, y } = anchor("mando").position;
    camera.position.set(x, y, 5);
    camera.lookAt(x, y, 0);
    const stacks = (["mando", "kimi"] as const).map((who) => element(who).querySelector<HTMLElement>(".bubble-stack")!);
    const size = (height: number): void => {
      for (const stack of stacks) {
        Object.defineProperty(stack, "offsetWidth", { value: 100, configurable: true });
        Object.defineProperty(stack, "offsetHeight", { value: height, configurable: true });
      }
    };
    const shifts = (): number[][] => stacks.map((stack) => stack.style.transform.match(/-?[\d.]+/g)!.map(Number));
    size(100);
    bubbles.fit(camera, { width: 1000, height: 600 });
    expect(shifts()[0]).toEqual([0, 0]);
    // Taller than the half of the window above their heads.
    size(380);
    // They slide there.
    bubbles.tick(1 / 60);
    bubbles.fit(camera, { width: 1000, height: 600 });
    expect(shifts()[0]![1]).toBeGreaterThan(1);
    expect(shifts()[0]![1]).toBeLessThan(30);
    bubbles.tick(1.5);
    bubbles.fit(camera, { width: 1000, height: 600 });
    const [his, hers] = shifts();
    expect(his![0]).toBeLessThan(-10);
    expect(his![1]).toBeCloseTo(88, 0);
    expect(hers![0]).toBeGreaterThan(10);
    expect(hers![1]).toBeGreaterThan(50);
    expect(stacks[0]!.style.pointerEvents).toBe("");
    // So low and narrow a window that his can only be over the needs: those get the pointer.
    bubbles.fit(camera, { width: 320, height: 420 });
    expect(stacks[0]!.style.pointerEvents).toBe("none");
  });

  it("has hers grow away from the cloud he's in, if she's beside it, and back to her own side the next time", () => {
    const { bubbles, characters, element, anchor } = setUp();
    const stack = element("kimi").querySelector<HTMLElement>(".bubble-stack")!;
    Object.defineProperty(stack, "offsetWidth", { value: 240, configurable: true });
    Object.defineProperty(stack, "offsetHeight", { value: 60, configurable: true });
    const window = { width: 1440, height: 810 };
    const sides: (string | undefined)[] = [];
    bubbles.show([kimiTurn(1, "Off to work.")]);
    bubbles.tick(0);
    // She's right in the middle of the window, just left of the cloud.
    const camera = new PerspectiveCamera(40, window.width / window.height, 0.1, 100);
    const { x, y } = anchor("kimi").position;
    camera.position.set(x, y, 5);
    camera.lookAt(x, y, 0);
    const fit = (out: boolean): void => {
      characters.mando.root.visible = !out;
      bubbles.fit(camera, window);
      sides.push(element("kimi").dataset.grows);
    };
    fit(true);
    // He's home while it's still up: it stays where it is.
    fit(false);
    bubbles.tick(60);
    bubbles.show([kimiTurn(2, "There you are.")]);
    bubbles.tick(0);
    fit(false);
    expect(sides).toEqual(["left", "left", "right"]);
    expect(element("mando").dataset.grows).toBe("left");
  });
});

describe("the bubbles, when the visitor goes to another moment", () => {
  const past = (turn: Mind | null): Partial<WorldUpdate> => ({ pace: 0, jump: { to: "past", turn } });
  const mindOf = (entry: LogEntry): Mind => (entry as Extract<LogEntry, { kind: "mind" }>).mind;

  it("show that moment's thought and line together, and leave them up", () => {
    const { bubbles, open, heard } = setUp();
    bubbles.show([], past(mindOf(mandoTurn(1, "Ugh, dishes.", "In a minute.", "aloud"))));
    bubbles.tick(0);
    expect(open("mando")).toEqual(["Ugh, dishes.", "In a minute."]);
    for (let seconds = 0; seconds < 600; seconds += 5) bubbles.tick(5);
    expect(open("mando")).toEqual(["Ugh, dishes.", "In a minute."]);
    // It was said then, not now: nobody turns to it.
    expect(heard).toEqual([]);
  });

  it("show a thought alone if nothing was said", () => {
    const { bubbles, open } = setUp();
    bubbles.show([], past(mindOf(kimiTurn(1, "He's asleep. Good."))));
    expect(open("kimi")).toEqual(["He's asleep. Good."]);
  });

  it("leave nothing of before: neither what was up, nor a line or a turn still to come", () => {
    const { bubbles, open, inPlace, heard } = setUp();
    inPlace.mando = false;
    bubbles.show([mandoTurn(1, "First.", "A line.", "aloud"), kimiTurn(2, "Hers.", "Her line.", "aloud")]);
    bubbles.tick(1);
    bubbles.show([mandoTurn(3, "Second.", "Another line.", "aloud")]);
    const before = heard.length;
    bubbles.show([], past(null));
    expect([...open("mando"), ...open("kimi")]).toEqual([]);
    for (let seconds = 0; seconds < 60; seconds++) bubbles.tick(1);
    expect([...open("mando"), ...open("kimi")]).toEqual([]);
    expect(heard).toHaveLength(before);
  });

  it("go away as the visitor comes back to now, and the next turn shows as ever", () => {
    const { bubbles, open } = setUp();
    bubbles.show([], past(mindOf(mandoTurn(1, "Ugh.", "No.", "aloud"))));
    bubbles.show([], { jump: { to: "now" } });
    expect(open("mando")).toEqual([]);
    bubbles.show([mandoTurn(5, "Right.", "Fine!", "aloud")]);
    expect(open("mando")).toEqual(["Right."]);
    bubbles.tick(reading("Right."));
    expect(open("mando")).toEqual(["Fine!"]);
  });
});
