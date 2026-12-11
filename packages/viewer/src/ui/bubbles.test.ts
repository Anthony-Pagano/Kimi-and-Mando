// @vitest-environment happy-dom
import { Box3, PerspectiveCamera, Vector3 } from "three";
import type { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createKimi } from "../characters/models";
import { placeholderMando } from "../characters/load-mando";
import { createBubbles, readingSeconds } from "./bubbles";
import { kimiTurn, mandoTurn, noAnswerTurn } from "./test-entries";

function setUp() {
  const characters = { mando: placeholderMando(VISUALS), kimi: createKimi(VISUALS) };
  characters.kimi.root.position.set(0.5, 1.2, 0);
  const clicks: string[] = [];
  const bubbles = createBubbles(characters, VISUALS, (who) => clicks.push(who));
  const anchor = (who: "mando" | "kimi"): CSS2DObject => bubbles.group.getObjectByName(`${who}Bubbles`) as CSS2DObject;
  const element = (who: "mando" | "kimi"): HTMLElement => anchor(who).element;
  const part = (who: "mando" | "kimi", kind: string): HTMLElement => element(who).querySelector(`.bubble.${kind}`)!;
  return { characters, bubbles, clicks, element, part, anchor };
}

describe("the bubbles", () => {
  it("show a turn's thought and speech, as plain text that can't run as HTML", () => {
    const { bubbles, part } = setUp();
    bubbles.show([mandoTurn(1, "<b>bored</b>", "<script>alert(1)</script>", "aloud")]);
    bubbles.tick(0);
    expect(part("mando", "thought").textContent).toBe("<b>bored</b>");
    expect(part("mando", "thought").querySelector("b")).toBeNull();
    expect(part("mando", "speech").textContent).toBe("<script>alert(1)</script>");
    expect(part("mando", "speech").querySelector("script")).toBeNull();
    expect(part("mando", "speech").hidden).toBe(false);
  });

  it("only shows each character's latest turn, in their own bubbles", () => {
    const { bubbles, part } = setUp();
    bubbles.show([mandoTurn(1, "first"), kimiTurn(2, "hers", "Rent!", "aloud"), mandoTurn(3, "second")]);
    expect(part("mando", "thought").textContent).toBe("second");
    expect(part("kimi", "thought").textContent).toBe("hers");
    expect(part("kimi", "speech").textContent).toBe("Rent!");
  });

  it("show nothing new for a turn without an answer, keeping the one before", () => {
    const { bubbles, part } = setUp();
    bubbles.show([mandoTurn(1, "Nap time.")]);
    bubbles.show([noAnswerTurn(2, "mando", "invalid", "the reply wasn't JSON")]);
    expect(part("mando", "thought").textContent).toBe("Nap time.");
    bubbles.show([mandoTurn(3, "Snack.", "", null), noAnswerTurn(4, "mando", "failed", "timed out")]);
    expect(part("mando", "thought").textContent).toBe("Snack.");
  });

  it("shows a thought alone when nothing was said (or the turn was refused)", () => {
    const { bubbles, part } = setUp();
    bubbles.show([mandoTurn(1, "Food.", "", null, { outcome: "rejected", reason: "no food" })]);
    expect(part("mando", "thought").hidden).toBe(false);
    expect(part("mando", "speech").hidden).toBe(true);
  });

  it("marks written notes and unheard words, and leaves lines said aloud plain", () => {
    const { bubbles, part } = setUp();
    bubbles.show([kimiTurn(1, "Plan.", "Budget: 300", "written")]);
    expect(part("kimi", "speech").classList.contains("written")).toBe(true);
    expect(part("kimi", "speech").querySelector(".tag")!.textContent).toContain("wrote");
    bubbles.show([kimiTurn(2, "Hm.", "Wake up!", "unheard")]);
    expect(part("kimi", "speech").classList.contains("unheard")).toBe(true);
    expect(part("kimi", "speech").classList.contains("written")).toBe(false);
    bubbles.show([kimiTurn(3, "Ok.", "Hi.", "aloud")]);
    expect(part("kimi", "speech").querySelector(".tag")).toBeNull();
  });

  it("stay open long enough to read, then shrink to a puff that's still there", () => {
    const { bubbles, part } = setUp();
    const thought = "x".repeat(150);
    bubbles.show([mandoTurn(1, thought)]);
    const open = readingSeconds(thought.length, VISUALS);
    bubbles.tick(open - 0.1);
    expect(part("mando", "thought").hidden).toBe(false);
    bubbles.tick(0.2);
    expect(part("mando", "thought").hidden).toBe(true);
    expect(part("mando", "puff").hidden).toBe(false);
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
    bubbles.show([mandoTurn(1, "A long thought.", "And a line.", "aloud"), kimiTurn(2, "Hers.", "Rent!", "aloud")]);
    bubbles.tick(0);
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
    bubbles.fit(camera, { width: 600, height: 600 });
    expect(shifts()[0]).toEqual([0, 0]);
    // Taller than the half of the window above their heads.
    size(380);
    bubbles.fit(camera, { width: 600, height: 600 });
    const [his, hers] = shifts();
    expect(his![0]).toBeLessThan(-10);
    expect(his![1]).toBeCloseTo(88, 0);
    expect(hers![0]).toBeGreaterThan(10);
    expect(hers![1]).toBeGreaterThan(50);
  });
});
