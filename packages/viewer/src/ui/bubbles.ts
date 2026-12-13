// The speech and thought bubbles over Mando's and Kimi's heads. Each is a bit
// of HTML pinned to a point above a head: three.js's CSS2DRenderer moves it
// there every frame. HTML keeps the text sharp, wraps it, and can be clicked.
//
// They take turns, so there's one thing to read at a time: first what he
// thinks, then what she thinks, and then whoever has something to say says it.
// When he has just said something to her, his line comes before her thought,
// since that's what she's thinking about (`inOrder`). Each stays long enough
// to read, timed in the page's own seconds, never in game time. Once a thought
// has been read, the stage is told to begin what they chose (think-first.ts).
//
// When game time runs so fast that the action would be over first, they begin
// it as they think. Looking back at a moment of the past, its thought and line
// show together, and stay.
//
// The words come from the AIs, so they're only ever set as plain text
// (textContent), never as HTML: a line with "<script>" in it shows as typed.

import type { EpochMs, KimiActionName, MandoActionName } from "@kimi-mando/shared";
import { Box3, Group, MathUtils, Vector3, type Object3D, type PerspectiveCamera } from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { Visuals } from "../config/visuals";
import type { Mind, WorldUpdate } from "../data/feed";
import { refusalWords, turnWords, unheardWords, WORDS_TAG, type TurnWords } from "./describe";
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
  /** Told when a line said aloud shows, for how long, and the action it was said with (whoever said it may have gone on to the next): that's when the other one hears it. */
  hear(who: Who, seconds: number, action: MandoActionName | KimiActionName): void;
  /** Told once the thought of someone's turn at this time has been read: they may now do what they chose. */
  begins(who: Who, at: EpochMs): void;
  /** Told all the time whether there are any words up to read, a thought or a line. */
  wordsUp(up: boolean): void;
}

export interface Bubbles {
  /** The anchors, one per character: add this to the scene. */
  readonly group: Group;
  /** Shows the latest turn of each character among an update's new entries, one thing after the other. */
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
  /** Until when (seconds on this page's clock) the puff stays: Infinity while they've still something to say. */
  puffUntil: number;
}

/** A turn, its words, the update it came with, and when (seconds on this page's clock). */
interface Turn {
  readonly mind: Mind;
  readonly words: TurnWords;
  readonly update: WorldUpdate;
  readonly came: number;
}

/** One thing to read: a turn's thought, or its line. */
interface Step {
  readonly turn: Turn;
  readonly part: "thought" | "line";
}

/**
 * The order in which turns' thoughts and lines show. Both think before anyone
 * speaks, unless the first one said something the other heard: then that line
 * comes before the other's thought, which is about it.
 */
export function inOrder<T extends { readonly words: Pick<TurnWords, "speech"> }>(turns: readonly T[]): { readonly turn: T; readonly part: "thought" | "line" }[] {
  const thought = (turn: T) => ({ turn, part: "thought" as const });
  const line = (turn: T) => (turn.words.speech ? [{ turn, part: "line" as const }] : []);
  const [first, ...others] = turns;
  if (!first) return [];
  if (first.words.speech?.words === "aloud") return [thought(first), ...line(first), ...inOrder(others)];
  return [...turns.map(thought), ...turns.flatMap(line)];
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

/** Why the world refused his turn, as his thought says it; empty if it didn't. */
const refusedWords = ({ who }: Mind, { refused }: TurnWords): string => (who === "mando" && refused !== null ? refusalWords(refused) : "");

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
    // One of them at a time. Looking back, both: the thought above, and the speech nearest the head.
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
    return { who, target, anchor, stack, thought, speech, puff, above, grows, slid: null, puffUntil: 0 };
  }

  const all: Record<Who, CharacterBubbles> = { mando: build("mando"), kimi: build("kimi") };

  /** What's still to be read, in order. */
  let steps: Step[] = [];
  /** What's up to read now, since when and until when. */
  let on: { readonly step: Step; readonly since: number; until: number } | null = null;
  /** He's off out, and stays until she has answered him: his turn, and hers. */
  let staying: { readonly his: Turn; readonly hers: Turn } | null = null;
  /** Since when the next step has been waiting for whoever it is to get to their place, or null. */
  let waitingSince: number | null = null;

  const whose = ({ turn }: Step): CharacterBubbles => all[turn.mind.who];
  const inSight = (step: Step): boolean => whose(step).target.root.visible;
  /** The real seconds left for a turn's words. */
  const secondsLeft = ({ mind, update, came }: Turn): number => secondsFor(mind, update) - (now - came);
  const begin = ({ mind }: Turn): void => stage.begins(mind.who, mind.at);

  /** Takes in the newest turns. They come after what's up, which is cut short if it's still not read by now. */
  function take(turns: readonly Turn[]): void {
    const { hurried } = visuals.bubbles;
    if (on) on.until = Math.min(on.until, Math.max(now, on.since + hurried));
    // A line whose thought has shown is still said; a turn nobody has seen anything of is left to the history.
    const toldOf = new Set(steps.filter(({ part }) => part === "thought").map(({ turn }) => turn));
    for (const turn of toldOf) begin(turn);
    // Time's up for her answer too.
    if (staying) begin(staying.his);
    staying = null;
    steps = [...steps.filter(({ turn }) => !toldOf.has(turn)), ...inOrder(turns)];
    moveOn();
  }

  /** Writes a turn's thought in its bubble. */
  function writeThought({ mind, words }: Turn): void {
    const { thought } = all[mind.who];
    thought.textContent = words.thought;
    const refused = refusedWords(mind, words);
    if (refused) thought.append(tagOf(`✗ ${refused}`));
  }

  /** Writes a turn's line in its bubble. Said aloud it needs no label; a note says what it is, and unheard words why they were. */
  function writeLine({ mind, update }: Turn, { text, words: said }: NonNullable<TurnWords["speech"]>): void {
    const { speech } = all[mind.who];
    speech.className = `bubble speech ${said}`;
    speech.replaceChildren(
      ...(said === "written" ? [tagOf(`✎ ${WORDS_TAG.written}`)] : said === "unheard" ? [tagOf(`(${unheardWords(mind, update.state, visuals)})`)] : []),
      text,
    );
  }

  /** Puts someone's thought up, for as long as it takes to read. */
  function startThought(step: Step): void {
    const { turn } = step;
    const bubbles = whose(step);
    // New words are in their place at once.
    bubbles.slid = null;
    writeThought(turn);
    bubbles.thought.hidden = false;
    const thinking = readingSeconds(turn.words.thought.length + refusedWords(turn.mind, turn.words).length, visuals);
    on = { step, since: now, until: now + thinking };
    // Read at leisure, it would eat up too much of the action it comes before.
    if (thinking > secondsLeft(turn) * visuals.bubbles.thinkShare) begin(turn);
  }

  /** Puts someone's line up, and lets the other one hear it. */
  function startLine(step: Step): void {
    const { mind, words } = step.turn;
    const line = words.speech;
    if (line === null || mind.response === null) return;
    writeLine(step.turn, line);
    whose(step).speech.hidden = false;
    const speaking = readingSeconds(line.text.length, visuals);
    // With new turns waiting behind it, it has only a moment.
    const seconds = steps.some(({ turn }) => turn.update !== step.turn.update) ? Math.min(speaking, visuals.bubbles.hurried) : speaking;
    on = { step, since: now, until: now + seconds };
    if (line.words === "aloud") stage.hear(mind.who, seconds, mind.response.action);
  }

  /** The seconds it takes to read a turn's thought and line. */
  const toRead = ({ words }: Turn): number => readingSeconds(words.thought.length, visuals) + (words.speech ? readingSeconds(words.speech.text.length, visuals) : 0);

  /** Whether he says something and then goes out: he stays to say it, if his time out is long enough for that. With `answer`, long enough to hear her turn's line as well. */
  function saysGoodbye(his: Turn, answer?: Turn): boolean {
    const { mind, words, update } = his;
    if (mind.who !== "mando" || words.speech === null || update.state.mando.location !== "away") return false;
    return toRead(his) + (answer ? toRead(answer) : 0) <= secondsFor(mind, update) * visuals.bubbles.thinkShare;
  }

  /** Her turn in the same update as this one of his, if it has a line he hears that's still to come. */
  const answerTo = (his: Turn): Turn | undefined => steps.find(({ turn, part }) => part === "line" && turn.mind.who === "kimi" && turn.update === his.update && turn.words.speech?.words === "aloud")?.turn;

  /** Takes down what has been read. */
  function finish({ step }: NonNullable<typeof on>): void {
    const bubbles = whose(step);
    const { thought, speech, puff } = bubbles;
    const more = steps.some(({ turn }) => turn === step.turn);
    thought.hidden = speech.hidden = true;
    // The puff says there's more to come; or else it fades away.
    puff.hidden = false;
    bubbles.puffUntil = more ? Infinity : now + visuals.bubbles.puffSeconds.up;
    if (more) {
      if (!saysGoodbye(step.turn)) begin(step.turn);
      return;
    }
    const answer = answerTo(step.turn);
    if (answer && saysGoodbye(step.turn, answer)) staying = { his: step.turn, hers: answer };
    else begin(step.turn);
    // She has answered: off he goes.
    if (staying?.hers === step.turn) {
      begin(staying.his);
      staying = null;
    }
  }

  /** Whether the next step can show: whoever it is has got to where they think or say it, or has had long enough to. */
  function ready(step: Step): boolean {
    const { turn, part } = step;
    const { who } = turn.mind;
    if (part === "line" ? stage.inPlace(who) : inSight(step)) return true;
    // Out, he's nowhere to be seen, and nothing will change that.
    if (part === "thought" && who === "mando" && turn.update.state.mando.location === "away") return true;
    waitingSince ??= now;
    const speaking = part === "line" ? readingSeconds(turn.words.speech!.text.length, visuals) : 0;
    return now >= waitingSince + visuals.bubbles.waitForPlace || secondsLeft(turn) <= speaking;
  }

  /** Once what's up has been read (or whoever it is has gone): the next thing, if it can show yet. */
  function moveOn(): void {
    for (;;) {
      if (on) {
        if (now < on.until && inSight(on.step)) return;
        const read = on;
        on = null;
        finish(read);
      }
      const step = steps[0];
      if (!step || !ready(step)) return;
      waitingSince = null;
      steps = steps.slice(1);
      const bubbles = whose(step);
      bubbles.puff.hidden = true;
      // Nobody can read the words of someone who isn't there.
      if (!inSight(step)) begin(step.turn);
      else if (step.part === "thought") startThought(step);
      else startLine(step);
    }
  }

  /** The visitor has gone to another moment: nothing is left of before. In the past, that moment's turn is up, thought and line together, until they go on. */
  function jump(update: WorldUpdate): void {
    steps = [];
    on = waitingSince = staying = null;
    for (const bubbles of Object.values(all)) {
      const { thought, speech, puff } = bubbles;
      thought.hidden = speech.hidden = puff.hidden = true;
      // Wherever the next ones belong, they don't slide there from here.
      bubbles.slid = null;
    }
    const mind = update.jump?.to === "past" ? update.jump.turn : null;
    const words = mind && turnWords(mind);
    if (!mind || !words) return;
    const turn: Turn = { mind, words, update, came: now };
    writeThought(turn);
    all[mind.who].thought.hidden = false;
    // Nobody hears it: it was said then, not now.
    if (words.speech === null) return;
    writeLine(turn, words.speech);
    all[mind.who].speech.hidden = false;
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
      // Each character's latest turn with an answer (one without has nothing to show), in the order they came.
      const latest = new Map<Who, Turn>();
      for (const entry of update.log) {
        const words = entry.kind === "mind" ? turnWords(entry.mind) : null;
        if (entry.kind !== "mind" || words === null) continue;
        latest.delete(entry.mind.who);
        latest.set(entry.mind.who, { mind: entry.mind, words, update, came: now });
      }
      if (latest.size > 0) take([...latest.values()]);
      tellWords();
    },
    tick(seconds) {
      now += seconds;
      moveOn();
      const { fade } = visuals.bubbles.puffSeconds;
      for (const bubbles of Object.values(all)) {
        const { target, anchor } = bubbles;
        bubbles.puff.hidden ||= now >= bubbles.puffUntil;
        bubbles.puff.style.opacity = String(Math.min(1, (bubbles.puffUntil - now) / fade));
        // Hidden while the character is (Mando away), and while there's nothing to show.
        const anything = [bubbles.thought, bubbles.speech, bubbles.puff].some((each) => !each.hidden);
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
