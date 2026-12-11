// The speech and thought bubbles over Mando's and Kimi's heads. Each is a bit
// of HTML pinned to a point above a head: three.js's CSS2DRenderer moves it
// there every frame. HTML keeps the text sharp, wraps it, and can be clicked.
//
// The words come from the AIs, so they're only ever set as plain text
// (textContent), never as HTML: a line with "<script>" in it shows as typed.

import { Box3, Group, MathUtils, Vector3, type Object3D, type PerspectiveCamera } from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { Visuals } from "../config/visuals";
import type { LogEntry, Mind } from "../data/feed";
import { turnWords, WORDS_TAG } from "./describe";
import { keepInside } from "./keep-inside";

type Who = "mando" | "kimi";

/** What the bubbles need of a character: its model, to follow its head. */
export interface BubbleTarget {
  readonly root: Object3D;
  readonly pieces: Readonly<Record<string, Object3D>>;
}

export interface Bubbles {
  /** The anchors, one per character: add this to the scene. */
  readonly group: Group;
  /** Shows the latest turn of each character among these new entries. */
  show(entries: readonly LogEntry[]): void;
  /** Follows the heads, and shrinks bubbles that have been up long enough (call every frame). */
  tick(seconds: number): void;
  /** Slides each character's bubbles inside the window, as `camera` sees them (call it once the camera has moved). */
  fit(camera: PerspectiveCamera, window: { readonly width: number; readonly height: number }): void;
}

/** The HTML of one character's bubbles. */
interface CharacterBubbles {
  readonly who: Who;
  readonly target: BubbleTarget;
  readonly anchor: CSS2DObject;
  readonly stack: HTMLElement;
  readonly thought: HTMLElement;
  readonly speech: HTMLElement;
  readonly puff: HTMLElement;
  /** From the head to just above the top of the character, measured once at the start. */
  readonly above: number;
  /** When (seconds on this page's clock) the open bubbles shrink to a puff. */
  closesAt: number;
}

/** Seconds to leave a bubble open: long enough to read `characters` of text, within the config's limits. */
export function readingSeconds(characters: number, visuals: Visuals): number {
  const { perCharacter, min, max } = visuals.bubbles.readSeconds;
  return Math.min(max, Math.max(min, perCharacter * characters));
}

/**
 * Bubbles for both characters. `onClick` is called with whose bubble was
 * clicked (to open their history).
 */
export function createBubbles(
  characters: Readonly<Record<Who, BubbleTarget>>,
  visuals: Visuals,
  onClick: (who: Who) => void,
): Bubbles {
  const group = new Group();
  group.name = "bubbles";
  // Scratch points reused every frame.
  const head = new Vector3();
  const seen = new Vector3();
  let now = 0;

  function build(who: Who): CharacterBubbles {
    const target = characters[who];
    const element = document.createElement("div");
    element.className = `bubble-anchor ${who}`;
    const stack = document.createElement("div");
    stack.className = "bubble-stack";
    const make = (kind: string): HTMLElement => {
      const bubble = document.createElement("div");
      bubble.className = `bubble ${kind}`;
      bubble.hidden = true;
      stack.append(bubble);
      return bubble;
    };
    // Top to bottom: thought, then speech nearest the head, or the puff once read.
    const thought = make("thought");
    const speech = make("speech");
    const puff = make("puff");
    puff.textContent = "…";
    stack.addEventListener("click", () => onClick(who));
    element.append(stack);
    const anchor = new CSS2DObject(element);
    anchor.name = `${who}Bubbles`;
    anchor.visible = false;
    group.add(anchor);

    // How far the top of the character is above its head piece, so the bubbles clear it.
    target.root.updateMatrixWorld(true);
    const top = new Box3().setFromObject(target.root).max.y;
    const above = top - target.pieces.head!.getWorldPosition(head).y + visuals.bubbles.headroom;
    return { who, target, anchor, stack, thought, speech, puff, above, closesAt: 0 };
  }

  const all: Record<Who, CharacterBubbles> = { mando: build("mando"), kimi: build("kimi") };

  function showTurn(bubbles: CharacterBubbles, mind: Mind): void {
    const words = turnWords(mind);
    if (!words) return;
    bubbles.thought.textContent = words.thought;
    bubbles.thought.hidden = false;
    if (words.speech) {
      bubbles.speech.className = `bubble speech ${words.speech.words}`;
      bubbles.speech.replaceChildren();
      // Said aloud needs no label; a note or unheard words say so.
      if (words.speech.words !== "aloud") {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = words.speech.words === "written" ? `✎ ${WORDS_TAG.written}` : `(${WORDS_TAG.unheard})`;
        bubbles.speech.append(tag);
      }
      bubbles.speech.append(words.speech.text);
      bubbles.speech.hidden = false;
    } else {
      bubbles.speech.hidden = true;
    }
    bubbles.puff.hidden = true;
    const longest = Math.max(words.thought.length, words.speech?.text.length ?? 0);
    bubbles.closesAt = now + readingSeconds(longest, visuals);
  }

  return {
    group,
    show(entries) {
      const latest: Partial<Record<Who, Mind>> = {};
      // Each character's latest turn with an answer (one without has nothing to show).
      for (const entry of entries) if (entry.kind === "mind" && entry.mind.response !== null) latest[entry.mind.who] = entry.mind;
      for (const who of ["mando", "kimi"] as const) {
        const mind = latest[who];
        if (mind) showTurn(all[who], mind);
      }
    },
    tick(seconds) {
      now += seconds;
      for (const bubbles of Object.values(all)) {
        const { target, anchor } = bubbles;
        // Hidden while the character is (Mando away), and until there's something to show.
        const anything = !bubbles.thought.hidden || !bubbles.puff.hidden;
        anchor.visible = target.root.visible && anything;
        if (!anchor.visible) continue;
        // Brings the head's place up to date first (it may have moved this frame).
        const headPiece = target.pieces.head!;
        headPiece.updateWorldMatrix(true, false);
        headPiece.getWorldPosition(anchor.position);
        anchor.position.y += bubbles.above;
        if (!bubbles.thought.hidden && now >= bubbles.closesAt) {
          bubbles.thought.hidden = true;
          bubbles.speech.hidden = true;
          bubbles.puff.hidden = false;
        }
      }
    },
    fit(camera, window) {
      const { margin, headHalf } = visuals.bubbles;
      camera.updateMatrixWorld();
      for (const { who, anchor, stack } of Object.values(all)) {
        if (!anchor.visible) continue;
        // How far in front of the camera the head is, and so how many pixels a metre there takes.
        const depth = -seen.copy(anchor.position).applyMatrix4(camera.matrixWorldInverse).z;
        const pixelsPerMetre = window.height / (2 * Math.tan(MathUtils.degToRad(camera.fov) / 2) * depth);
        // Where the point above the head is on screen: the camera gives −1 to 1 each way, up being positive.
        seen.copy(anchor.position).project(camera);
        const { x, y } = keepInside(
          {
            point: { x: ((seen.x + 1) / 2) * window.width, y: ((1 - seen.y) / 2) * window.height },
            grows: who === "mando" ? "left" : "right",
            size: { width: stack.offsetWidth, height: stack.offsetHeight },
            headHalf: headHalf[who] * pixelsPerMetre,
          },
          window,
          margin,
        );
        stack.style.transform = `translate(${x}px, ${y}px)`;
      }
    },
  };
}
