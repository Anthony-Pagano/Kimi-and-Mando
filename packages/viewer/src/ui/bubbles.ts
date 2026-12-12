// The speech and thought bubbles over Mando's and Kimi's heads. Each is a bit
// of HTML pinned to a point above a head: three.js's CSS2DRenderer moves it
// there every frame. HTML keeps the text sharp, wraps it, and can be clicked.
//
// A turn shows its thought first, and then the line in its place, once whoever
// says it is where they say it. Each stays long enough to read. All of that is
// timed in the page's own seconds, never in game time. Only when game time
// runs so fast that the action would be over first do both show at once.
// Looking back at a moment of the past, both show too, and stay.
//
// The words come from the AIs, so they're only ever set as plain text
// (textContent), never as HTML: a line with "<script>" in it shows as typed.

import type { KimiActionName, MandoActionName } from "@kimi-mando/shared";
import { Box3, Group, MathUtils, Vector3, type Object3D, type PerspectiveCamera } from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { Visuals } from "../config/visuals";
import type { Mind, WorldUpdate } from "../data/feed";
import { refusalWords, turnWords, unheardWords, WORDS_TAG } from "./describe";
import { cloudPlace, topCorners } from "../scene/cloud";
import { keepInside } from "./keep-inside";

type Who = "mando" | "kimi";

/** What the bubbles need of a character: its model, to follow its head. */
export interface BubbleTarget {
  readonly root: Object3D;
  readonly pieces: Readonly<Record<string, Object3D>>;
}

/** What the bubbles need of the stage (the director). */
export interface BubbleStage extends Readonly<Record<Who, BubbleTarget>> {
  /** Whether a character is where they'll say their line. */
  inPlace(who: Who): boolean;
  /** In about how many seconds a character will be out of the home (Infinity if they're staying). */
  leavesIn(who: Who): number;
  /** Told when a line said aloud shows, for how long, and the action it was said with (whoever said it may have gone on to the next): that's when the other one hears it. */
  hear(who: Who, seconds: number, action: MandoActionName | KimiActionName): void;
  /** Told all the time whether there are any words up to read, a thought or a line. */
  wordsUp(up: boolean): void;
}

export interface Bubbles {
  /** The anchors, one per character: add this to the scene. */
  readonly group: Group;
  /** Shows the latest turn of each character among an update's new entries. */
  show(update: WorldUpdate): void;
  /** Follows the heads, and moves on from bubbles that have been up long enough (call every frame). */
  tick(seconds: number): void;
  /** Slides each character's bubbles inside the window and off what's written in its top corners, as `camera` sees them (call it once the camera has moved). */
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
  /** Which way they grow from the head. */
  grows: "left" | "right";
  /** How far they've slid to keep clear of the window's edges and corners, and when that was (seconds on this page's clock). */
  slid: { x: number; y: number; at: number } | null;
  /** When (seconds on this page's clock) what's open has been up long enough. */
  closesAt: number;
  /** The line still to come after the thought, if there's one. */
  next: Line | null;
  /** The newest turn, if it's waiting for the last one's line to be read. */
  waiting: Turn | null;
}

/** A turn, the update it came with, and when (seconds on this page's clock). */
interface Turn {
  readonly mind: Mind;
  readonly update: WorldUpdate;
  readonly came: number;
}

/** A line waiting for its turn. */
interface Line {
  /** Said aloud, so it's heard when it shows. */
  readonly aloud: boolean;
  /** The action it was said with. */
  readonly action: MandoActionName | KimiActionName;
  /** How long it stays. */
  readonly seconds: number;
  /** When it shows at the latest, in place or not. */
  readonly latest: number;
}

/** Seconds to leave a bubble open: long enough to read `characters` of text, within the config's limits. */
export function readingSeconds(characters: number, visuals: Visuals): number {
  const { start, perCharacter, min, max } = visuals.bubbles.readSeconds;
  return Math.min(max, Math.max(min, start + perCharacter * characters));
}

/**
 * The real seconds there are for a turn's words before that character's next
 * turn may come: until the action it started is over, or the next update if it
 * started none. No end to it while game time stands still.
 */
function secondsFor({ who, at }: Mind, { state, pace = 0, until = Infinity }: WorldUpdate): number {
  if (pace <= 0) return Infinity;
  const { activity } = state[who];
  const gameMs = activity?.startedAt === at ? activity.endsAt - activity.startedAt : until - state.time;
  return gameMs / pace / 1000;
}

/** A little label in a bubble. */
function tagOf(text: string): HTMLElement {
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = text;
  return tag;
}

/**
 * Bubbles for both characters. `onClick` is called with whose bubble was
 * clicked (to open their history).
 */
export function createBubbles(
  stage: BubbleStage,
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
    const target = stage[who];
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
    // One of them at a time; both at once, the thought is above, and the speech nearest the head.
    const thought = make("thought");
    const speech = make("speech");
    const puff = make("puff");
    puff.textContent = "…";
    stack.addEventListener("click", () => onClick(who));
    // Away from each other, for they're often side by side.
    const grows = who === "mando" ? "left" : "right";
    element.dataset.grows = grows;
    element.append(stack);
    const anchor = new CSS2DObject(element);
    anchor.name = `${who}Bubbles`;
    anchor.visible = false;
    group.add(anchor);

    // How far the top of the character is above its head piece, so the bubbles clear it.
    target.root.updateMatrixWorld(true);
    const top = new Box3().setFromObject(target.root).max.y;
    const above = top - target.pieces.head!.getWorldPosition(head).y + visuals.bubbles.headroom;
    return { who, target, anchor, stack, thought, speech, puff, above, grows, slid: null, closesAt: 0, next: null, waiting: null };
  }

  const all: Record<Who, CharacterBubbles> = { mando: build("mando"), kimi: build("kimi") };

  /** Takes in someone's newest turn: it shows now, or after the last one's line if that hasn't had its moment yet. */
  function take(bubbles: CharacterBubbles, turn: Turn): void {
    if (!turnWords(turn.mind)) return;
    const { next, who } = bubbles;
    const { waitingLine, leavingThought, readSeconds } = visuals.bubbles;
    // There's no waiting for someone who'd be gone before it's their new turn's line.
    const inTime = stage.leavesIn(who) >= waitingLine + leavingThought + readSeconds.min;
    if (!inTime || (!next && !bubbles.waiting)) {
      showTurn(bubbles, turn);
      return;
    }
    if (next) sayLine(bubbles, { ...next, seconds: Math.min(next.seconds, waitingLine) });
    bubbles.waiting = turn;
  }

  function showTurn(bubbles: CharacterBubbles, { mind, update, came }: Turn): void {
    bubbles.waiting = null;
    // New words are in their place at once.
    bubbles.slid = null;
    const words = turnWords(mind);
    if (!words || !mind.response) return;
    const { action } = mind.response;
    const { who, thought, speech, puff } = bubbles;
    const refused = who === "mando" && words.refused !== null ? refusalWords(words.refused) : "";
    thought.textContent = words.thought;
    if (refused) thought.append(tagOf(`✗ ${refused}`));
    thought.hidden = false;
    speech.hidden = true;
    puff.hidden = true;
    let thinking = readingSeconds(words.thought.length + refused.length, visuals);
    if (words.speech && stage.leavesIn(who) < Infinity) thinking = Math.min(thinking, visuals.bubbles.leavingThought);
    bubbles.closesAt = now + thinking;
    bubbles.next = null;
    if (!words.speech) return;

    const { text, words: said } = words.speech;
    speech.className = `bubble speech ${said}`;
    // Said aloud needs no label; a note says what it is, and unheard words why they were.
    speech.replaceChildren(
      ...(said === "written" ? [tagOf(`✎ ${WORDS_TAG.written}`)] : said === "unheard" ? [tagOf(`(${unheardWords(mind, update.state, visuals)})`)] : []),
      text,
    );
    const speaking = readingSeconds(text.length, visuals);
    const time = secondsFor(mind, update) - (now - came);
    // It waits for them to get into place, if it can still be read in time after that.
    const latest = Math.min(bubbles.closesAt + visuals.bubbles.waitForPlace, now + time - speaking);
    bubbles.next = { aloud: said === "aloud", action, seconds: speaking, latest };
    // No time for one after the other.
    if (time < thinking + speaking) sayWithThought(bubbles, bubbles.next);
  }

  /** The thought and the line both together, for as long as both take to read. */
  function sayWithThought(bubbles: CharacterBubbles, line: Line): void {
    const thinking = Math.max(0, bubbles.closesAt - now);
    sayLine(bubbles, line);
    bubbles.thought.hidden = false;
    bubbles.closesAt += thinking;
  }

  /** The line takes the thought's place. */
  function sayLine(bubbles: CharacterBubbles, line: Line): void {
    bubbles.next = null;
    bubbles.thought.hidden = true;
    bubbles.speech.hidden = false;
    bubbles.closesAt = now + line.seconds;
    if (line.aloud) stage.hear(bubbles.who, line.seconds, line.action);
  }

  /** Once what's open has been up long enough: the line, then the turn that waited for it, or else the puff, then nothing. */
  function moveOn(bubbles: CharacterBubbles): void {
    const { who, thought, speech, puff, next, waiting } = bubbles;
    const { up, fade } = visuals.bubbles.puffSeconds;
    // They'd be gone before the line could be read after the thought.
    if (next && stage.leavesIn(who) < Math.max(0, bubbles.closesAt - now) + visuals.bubbles.readSeconds.min) {
      sayWithThought(bubbles, next);
      return;
    }
    if (now >= bubbles.closesAt) {
      if (next) {
        if (stage.inPlace(who) || now >= next.latest) sayLine(bubbles, next);
      } else if (waiting) {
        showTurn(bubbles, waiting);
      } else if (puff.hidden) {
        thought.hidden = speech.hidden = true;
        puff.hidden = false;
        bubbles.closesAt = now + up;
      } else {
        puff.hidden = true;
      }
    }
    if (!puff.hidden) puff.style.opacity = String(Math.min(1, (bubbles.closesAt - now) / fade));
  }

  /** The visitor has gone to another moment: nothing is left of before. In the past, that moment's turn is up, thought and line together, until they go on. */
  function jump(update: WorldUpdate): void {
    for (const bubbles of Object.values(all)) {
      const { thought, speech, puff } = bubbles;
      thought.hidden = speech.hidden = puff.hidden = true;
      bubbles.next = bubbles.waiting = null;
      // Wherever the next ones belong, they don't slide there from here.
      bubbles.slid = null;
    }
    const turn = update.jump?.to === "past" ? update.jump.turn : null;
    if (!turn) return;
    const bubbles = all[turn.who];
    showTurn(bubbles, { mind: turn, update, came: now });
    // Nobody hears it: it was said then, not now.
    if (bubbles.next) bubbles.speech.hidden = false;
    bubbles.next = null;
    bubbles.closesAt = Infinity;
  }

  /** Lets the stage know whether there's something to read (over someone who's in sight). */
  function tellWords(): void {
    stage.wordsUp(Object.values(all).some(({ target, thought, speech }) => target.root.visible && !(thought.hidden && speech.hidden)));
  }

  /** With him out, turns hers to the side where they cover less of the cloud he's in, and of the sign under it: there's nobody on her left. */
  function turnFromCloud(bubbles: CharacterBubbles, headX: number, window: { readonly width: number; readonly height: number }): void {
    if (bubbles.who !== "kimi") return;
    const { x, width } = cloudPlace(window.width, window.height, visuals);
    /** How many pixels of it are under a stack that begins this far from the left. */
    const under = (left: number): number => Math.min(left + bubbles.stack.offsetWidth, x + width / 2) - Math.max(left, x - width / 2);
    const out = !all.mando.target.root.visible;
    bubbles.grows = out && under(headX) > Math.max(0, under(headX - bubbles.stack.offsetWidth)) ? "left" : "right";
    bubbles.anchor.element.dataset.grows = bubbles.grows;
  }

  return {
    group,
    show(update) {
      if (update.jump) jump(update);
      const latest: Partial<Record<Who, Mind>> = {};
      // Each character's latest turn with an answer (one without has nothing to show).
      for (const entry of update.log) if (entry.kind === "mind" && entry.mind.response !== null) latest[entry.mind.who] = entry.mind;
      for (const who of ["mando", "kimi"] as const) {
        const mind = latest[who];
        if (mind) take(all[who], { mind, update, came: now });
      }
      tellWords();
    },
    tick(seconds) {
      now += seconds;
      for (const bubbles of Object.values(all)) {
        const { target, anchor } = bubbles;
        const open = (): boolean => [bubbles.thought, bubbles.speech, bubbles.puff].some((each) => !each.hidden);
        if (open()) moveOn(bubbles);
        // Hidden while the character is (Mando away), and while there's nothing to show.
        const anything = open();
        anchor.visible = target.root.visible && anything;
        if (!anchor.visible) continue;
        // Brings the head's place up to date first (it may have moved this frame).
        const headPiece = target.pieces.head!;
        headPiece.updateWorldMatrix(true, false);
        headPiece.getWorldPosition(anchor.position);
        anchor.position.y += bubbles.above;
      }
      tellWords();
    },
    fit(camera, window) {
      const { headHalf } = visuals.bubbles;
      const { needs, counts } = topCorners(window.width, window.height, visuals);
      const corners = [
        { left: 0, right: needs.width, foot: needs.foot },
        { left: window.width - counts.width, right: window.width, foot: counts.foot },
      ];
      camera.updateMatrixWorld();
      for (const bubbles of Object.values(all)) {
        const { who, anchor, stack, slid } = bubbles;
        if (!anchor.visible) {
          bubbles.slid = null;
          continue;
        }
        // It stays out of the page until it's drawn, and has no size till then: in it goes, to be measured.
        anchor.element.style.display = "";
        // How far in front of the camera the head is, and so how many pixels a metre there takes.
        const depth = -seen.copy(anchor.position).applyMatrix4(camera.matrixWorldInverse).z;
        const pixelsPerMetre = window.height / (2 * Math.tan(MathUtils.degToRad(camera.fov) / 2) * depth);
        // Where the point above the head is on screen: the camera gives −1 to 1 each way, up being positive.
        seen.copy(anchor.position).project(camera);
        const point = { x: ((seen.x + 1) / 2) * window.width, y: ((1 - seen.y) / 2) * window.height };
        // Only as a turn comes up: they never change sides while someone's reading.
        if (!slid) turnFromCloud(bubbles, point.x, window);
        const { x, y, covers } = keepInside(
          {
            point,
            grows: bubbles.grows,
            size: { width: stack.offsetWidth, height: stack.offsetHeight },
            headHalf: headHalf[who] * pixelsPerMetre,
          },
          window,
          visuals.bubbles,
          corners,
        );
        // Newly up, they're there at once.
        const share = slid ? 1 - Math.exp(-visuals.bubbles.slideRate * (now - slid.at)) : 1;
        const [right, down] = [MathUtils.lerp(slid?.x ?? x, x, share), MathUtils.lerp(slid?.y ?? y, y, share)];
        if (stack.offsetWidth > 0) bubbles.slid = { x: right, y: down, at: now };
        stack.style.transform = `translate(${right}px, ${down}px)`;
        // With no room beside them, his needs and the rent can still be pointed at through it.
        stack.style.pointerEvents = covers ? "none" : "";
      }
    },
  };
}
