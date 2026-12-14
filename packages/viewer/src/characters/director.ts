// Moves Mando and Kimi to match the world. Each update says where Mando is
// and what each of them is doing; the director picks the spot that goes with
// it and walks (or flies) them there, a frame at a time. It never decides
// what they do. Kimi's wandering while he's away is only for show.

import type { EpochMs, KimiActionName, MandoActionName, Room, WorldState } from "@kimi-mando/shared";
import { Group, Vector3, type Object3D } from "three";
import { degrees, type ClipName, type EventPopName, type FloorPoint, type KimiThingName, type MandoGag, type PhoneRest, type Pose, type PropHold, type RoomSpec, type Spot, type SpotName, type Visuals } from "../config/visuals";
import { createDisplayClock } from "../data/display-clock";
import type { LogEntry, WorldUpdate } from "../data/feed";
import type { Apartment } from "../scene/apartment";
import type { MandoPlace } from "../scene/closer-view";
import { createCloud, type Cloud, type CloudSceneName } from "../scene/cloud";
import { createParticles } from "../scene/particles";
import { createReactions } from "../scene/reactions";
import { foundIn, popsFor } from "./event-pops";
import { createGagTurns, type Chance, type GagTurns } from "./gag-turns";
import { createGagStage } from "./gag-stage";
import { gagClip, gagFace, gagHolds, hisGagsFor } from "./home-gags";
import { createKimiFlight } from "./kimi-flight";
import { thingsLeft } from "./kimi-now";
import { createKimiProps, type KimiGagNow } from "./kimi-props";
import { placeholderMando, type MandoModel } from "./load-mando";
import { createMandoAnimator } from "./mando-animator";
import { createMandoClothes } from "./mando-clothes";
import { createMandoFace } from "./mando-face";
import { createMandoGaze } from "./mando-gaze";
import { DEFAULT_MOODS, nextMoods, type Moods } from "./moods";
import { clipFor, liftFor } from "./mando-clips";
import { createMandoMoves } from "./mando-moves";
import { createKimi, type CharacterModel } from "./models";
import { createNavGrid } from "./nav-grid";
import { mandoNow, type MandoNow, type Target } from "./look-now";
import { roomNow } from "./room-now";
import { createHeldProps, createRoomProps } from "./props";

export interface Director {
  /** Both characters: add this to the scene. */
  readonly group: Group;
  readonly mando: CharacterModel;
  readonly kimi: CharacterModel;
  readonly frontDoor: Object3D;
  /** The clip Mando is playing (or blending into). */
  readonly mandoClip: ClipName | null;
  /** The room the closer view should show him in, or "away": it changes as he walks, once he's well inside the next one. One he only cuts the corner of is left out. Null before the first update. */
  readonly mandoAt: MandoPlace;
  /** How each of them feels, from their latest turn with a mood. */
  readonly moods: Moods;
  /** The cloud he's in while he's out at work: draw it after the home. */
  readonly cloud: Cloud;
  /** The gag that's on, or null: his in the cloud or hers home alone, or a moment inside what one of them is doing at home. */
  readonly gag: GagTurns["on"];
  /** How many seconds that one lasts, or 0. */
  readonly gagLasts: number;
  /** For the studio page: plays only this one from now on, over and over. */
  playGag(name: string): void;
  /** What Kimi is at with her free time while he's home (characters/kimi-free-time.ts), or null; and for the studio page: only this one, whenever she's free (null: none, she stays beside him). */
  readonly kimiPastime: string | null;
  playPastime(name: string | null): void;
  /** The game time to show right now (the light goes by it), or null before the first update. */
  readonly time: EpochMs | null;
  /**
   * Catches up on past entries (the server's backlog on connecting): they
   * replace the history, so the moods start again from the defaults and take
   * their latest. Nothing else reacts.
   */
  catchUp(entries: readonly LogEntry[]): void;
  /** Whether a character is where they'll say their next line: at their place, or on the way out (it has to come before he's gone). */
  inPlace(who: "mando" | "kimi"): boolean;
  /** Someone says a line aloud, now, and it shows for `seconds`: they look at each other meanwhile. Left out: as long as Kimi's attention lasts. `action` is what it was said with, which he answers to: by now she may be at something else. */
  hear(who: "mando" | "kimi", seconds?: number, action?: MandoActionName | KimiActionName): void;
  /** Whether there are words up to read, a thought or a line: no gag at home takes the eye off them. */
  wordsUp(up: boolean): void;
  /** Takes in a world update: sets where each of them is heading. With a `jump` in it, they're put straight in their places, and nothing is left of what they were at. */
  apply(update: WorldUpdate): void;
  /** Moves everything on by `seconds` (call every frame). */
  tick(seconds: number): void;
}

/** Something that has just happened to him that he reacts to: what came of a video, or (`item`) what he found. */
interface News {
  readonly pops: readonly EventPopName[];
  readonly item: ReturnType<typeof foundIn>;
}

export interface DirectorOptions {
  /** Mando's model and clips (the GLB, once there is one). Default: the placeholder. */
  readonly mando?: MandoModel;
  /** Kimi's model (the GLB, once there is one). Default: the placeholder. */
  readonly kimi?: CharacterModel;
  /** Random numbers for Kimi's wandering and her mood particles. Tests pass a fixed sequence. */
  readonly random?: () => number;
  /** The neon sign is off (the studio page, unless asked for). Default: it's on. */
  readonly signOff?: boolean;
  /** Says whether whoever is watching asked their browser for less motion: then his cloud stays where it is, nobody has a gag, and Kimi has her own fun quietly. Asked every frame, so it can change. Default: never. */
  readonly calm?: () => boolean;
}

// A scratch vector reused every frame, so finding his head creates no garbage.
const mandoHead = new Vector3();
const mandoFeet = new Vector3();
const herHead = new Vector3();

export function createDirector(apartment: Apartment, visuals: Visuals, options: DirectorOptions = {}): Director {
  const config = visuals.characters;
  const floor = visuals.apartment.floorThickness;
  const random = options.random ?? Math.random;
  const mando = options.mando ?? placeholderMando(visuals);
  const calm = options.calm ?? (() => false);
  // Copied from him before he's given anything to hold.
  const cloud = createCloud(mando, visuals, calm);
  const mandoAnimator = createMandoAnimator(mando.root, mando.clips, visuals);
  const kimi = options.kimi ?? createKimi(visuals);
  const group = new Group();
  group.name = "characters";
  group.add(mando.root, kimi.root);
  const frontDoor = apartment.furniture.frontDoor!;
  const doorHinge: FloorPoint = [frontDoor.position.x, frontDoor.position.z];

  // --- Mando ---------------------------------------------------------------
  // How he gets from spot to spot: mando-moves.ts.
  const moves = createMandoMoves(createNavGrid(apartment, visuals), doorHinge, visuals);
  /** The action he was last seen at, and since when, to notice a new one. */
  let lastAction = "none";
  /** Until when he stays where he is, taking in what came of his video: the world has moved on, only the picture waits. */
  let watchingUntil = -Infinity;
  /** Since when he's been taking in the last of his news. */
  let reactsSince = -Infinity;
  /** News that came before he was in his place for it, and until when it's kept for him. */
  let kept: { readonly news: News; readonly until: number } | null = null;
  /** What he does about it meanwhile: a cheer, a slump, or (null) he just looks. */
  let reaction: ClipName | null = null;
  /** What he holds meanwhile in place of his phone as it was, if the news changes what's on it. */
  let newsOnPhone: PropHold | null = null;
  /** What he has just found, since when he's been holding it up, and how. */
  let found: { readonly caughtKimi: boolean; readonly since: number; readonly hold: PropHold } | null = null;
  /** How he should look now: where, what he plays, what he holds. */
  let now: MandoNow | null = null;
  /** The latest world, and the game time to show (it runs on between updates). */
  let world: WorldState | null = null;
  const clock = createDisplayClock();
  const held = createHeldProps(mando, visuals);
  const roomProps = createRoomProps(visuals);
  group.add(roomProps.group);
  /** Where his phone lies, and whether the controller is on the table, as far as he's concerned. */
  let phoneRest: PhoneRest | null = null;
  let controllerOnTable = false;
  // The furniture that answers what they do (the TV, the stove…): all off until something uses it.
  const reactions = createReactions(apartment, visuals);
  const gagStage = createGagStage(mando, apartment, visuals);
  group.add(gagStage.group);

  let mandoAt: MandoPlace = null;

  /** The room whose floor a point is on, well inside its edges; null in a doorway or outside. */
  function roomUnder([x, z]: FloorPoint): Room | null {
    const { inside } = visuals.closerView;
    for (const [name, { x: [left, right], z: [back, front] }] of Object.entries(visuals.apartment.rooms) as [Room, RoomSpec][]) {
      if (x > left + inside && x < right - inside && z > back + inside && z < front - inside) return name;
    }
    return null;
  }

  /**
   * The room for the closer view: the one he's in, from well inside it on. A
   * room he only cuts across the corner of is left out: it's the next one
   * already, so the view doesn't swing there and straight on.
   */
  function roomToShow(): MandoPlace {
    const here = roomUnder(moves.position);
    if (here === null || here === mandoAt) return mandoAt;
    let room: Room | null = here;
    let metres = 0;
    let [x, z] = moves.position;
    for (const point of moves.wayAhead) {
      const next = roomUnder(point);
      if (next !== null && next !== room) [room, metres] = [next, 0];
      else if (next !== null) metres += Math.hypot(point[0] - x, point[1] - z);
      if (metres >= visuals.closerView.crossing) return room;
      [x, z] = point;
    }
    // His way ends there.
    return room;
  }

  /** Whether the world has him home, but he's still outside: the cloud goes first. */
  const comingIn = (): boolean => moves.target === "away" && world !== null && world.mando.location !== "away";

  /** Whether he's at his spot and in its pose. */
  const settled = (): boolean => moves.doing === "there";

  // --- His look at Kimi ------------------------------------------------------
  const gaze = createMandoGaze(mando, visuals);
  const talkingToHer = (): boolean => ["talkToKimi", "teachKimi"].includes(world?.mando.activity?.action ?? "");

  /** Whether he can look at her now: not on the move, asleep, or taking something in. */
  const freeToLook = (): boolean => settled() && moves.pose !== "lie" && !now?.asleep && elapsed >= watchingUntil;

  /** Whether he was out of sight in the last frame, and until when he looks at her for being there as he came in. */
  let wasOut = false;
  let greetsUntil = -Infinity;

  /** Sees whether he's just coming in, with her waiting by the door. */
  function seeToGreeting(): void {
    const [x, z] = config.kimiSpots.atFrontDoor.at;
    const { seconds, near } = config.mando.gaze.greets;
    if (wasOut && moves.visible && Math.hypot(kimi.root.position.x - x, kimi.root.position.z - z) < near) greetsUntil = elapsed + seconds;
    wasOut = !moves.visible;
  }

  /** Whether he has his head turned to her (never during a gag of his own, whose clip moves his head): as he comes in and she's waiting (the one time he does it walking), while a line is being said, all the time he talks to her, and once he has caught her. */
  const looksAtHer = (): boolean =>
    hisGag() !== null
      ? false
      : found
      ? found.caughtKimi && elapsed >= found.since + visuals.found.looksAtHer
      : elapsed < greetsUntil || (freeToLook() && (elapsed < attentionUntil || talkingToHer()));

  /**
   * Works out how he should look at the shown time, and sends him there if
   * that's somewhere new (the next stop of a round). Everything that makes
   * him get up and go comes through here, and nothing else does.
   */
  function refresh(): void {
    if (world === null || (elapsed < watchingUntil && !(elapsed >= reactsSince + visuals.newsGets && shortOfTime()))) return;
    // He's still in the cloud: he comes in once it has gone.
    if (cloud.there && !moves.visible && world.mando.location !== "away") return;
    // On his way to news that's kept for him, he goes on, whatever the world has him at by now: in fast-forward the next thing has always begun.
    if (kept !== null && elapsed < kept.until) return;
    kept = null;
    watchingUntil = -Infinity;
    reaction = null;
    newsOnPhone = null;
    found = null;
    // Not put on stage yet, or (after a jump) not where he'll be: he's nowhere.
    const here = inSight ? moves.target : null;
    now = mandoNow(world.mando, world.items, clock.now(elapsed * 1000), here, visuals);
    const action = actionNow();
    // Only an action he starts in front of us takes him by its stop on the way: a page opened in the middle finds him there.
    const started = action !== lastAction;
    const via = started && (now.viaFor === null || now.viaFor === pickingUp) ? now.via : null;
    lastAction = action;
    if (here === null) moves.placeAt(now.target);
    // A new action also drops a stop still ahead for the one before it, even if it ends at the same spot.
    else if (now.target !== moves.target || via || (started && moves.stopAhead)) moves.goTo(now.target, via, secondsToGetThere(now, started), now.viaFor !== null);
  }

  /** Which action he's on: what, and since when. */
  function actionNow(): string {
    const activity = world?.mando.activity;
    return activity ? `${activity.action} ${activity.startedAt}` : "none";
  }

  /** Whether the world has him at something else than he was last seen at (nothing at all doesn't count). */
  const onToSomethingElse = (): boolean => !!world?.mando.activity && actionNow() !== lastAction;

  /** He takes news in, in his place for it: he stays there and reacts. */
  function takeIn({ pops, item }: News): void {
    kept = null;
    reactsSince = elapsed;
    if (item) {
      const { clip, holds, seconds } = visuals.found;
      found = { caughtKimi: item.caughtKimi, since: elapsed, hold: holds[item.item] };
      watchingUntil = elapsed + (item.caughtKimi ? seconds.caught : seconds.unseen);
      reaction = clip;
      return;
    }
    // What came of his video bursts from his phone.
    for (const pop of pops) particles.burst(visuals.eventPops[pop]);
    const { clip, seconds, phone } = visuals.popReactions[pops.at(-1)!];
    watchingUntil = elapsed + seconds;
    newsOnPhone = phone ?? null;
    // Both his reactions are made for sitting.
    reaction = moves.pose === "sit" ? clip : null;
  }

  /** How long what he (or she) is doing takes in real seconds, as fast as game time runs, and how much of that is gone. Null if it's nothing, or time stands still. */
  function realSeconds(who: "mando" | "kimi" = "mando"): { readonly total: number; readonly gone: number } | null {
    const activity = world?.[who].activity;
    if (!activity || clock.pace === 0) return null;
    const perSecond = clock.pace * 1000;
    return { total: (activity.endsAt - activity.startedAt) / perSecond, gone: (clock.now(elapsed * 1000)! - activity.startedAt) / perSecond };
  }

  /** Whether he has no time left to stay and look: the new thing he should be doing by now is somewhere else, and has used up the share of its time that getting there may take. */
  function shortOfTime(): boolean {
    const time = realSeconds();
    if (world === null || !onToSomethingElse() || time === null || time.gone <= time.total * config.walking.hurriesAfter) return false;
    return mandoNow(world.mando, world.items, clock.now(elapsed * 1000), moves.target, visuals).target !== moves.target;
  }

  /** The real seconds until he's back, if he's out; or never, for all we know. While time stands still, they stay as they were. */
  let tillBack = Infinity;
  function secondsTillBack(): number {
    if (world?.mando.location !== "away") tillBack = Infinity;
    else if (clock.pace > 0) {
      const time = realSeconds();
      tillBack = time ? time.total - time.gone : Infinity;
    }
    return tillBack;
  }

  /**
   * The real seconds his way to where he should be may take before he
   * hurries: a share of the time he has there. If he has only just `started`
   * on it, what's already gone of it counts: he may have been looking at his phone.
   */
  function secondsToGetThere(look: MandoNow, started: boolean): number {
    const time = realSeconds();
    if (time === null) return Infinity;
    return time.total * look.share * config.walking.hurriesAfter - (started ? time.gone : 0);
  }

  function moveMando(seconds: number): void {
    // Nothing to do until the first update says where he is (a live world
    // takes a moment to say hello, and frames keep coming meanwhile).
    if (now === null) return;
    // At his stop on the way he stays until his gag there is over.
    moves.update(hisGag() !== null && stopNow() !== null ? 0 : seconds);
    seeToClothes(!inSight);
    inSight = true;
    seeToGreeting();
    // He has it, or isn't stopping for it. (Still taking in some news, he hasn't set off yet.)
    if (actionNow() === lastAction && !moves.stopAhead) pickingUp = null;
    const { position, facing, height, visible } = moves;
    mando.root.visible = visible;
    mando.root.position.set(position[0], floor, position[1]);
    mando.root.rotation.y = degrees(facing);
    mando.pieces.body!.position.y = height;
    showDoing(now, seconds);
    mandoAt = visible ? roomToShow() : "away";
    if (kept !== null && settled()) {
      takeIn(kept.news);
      showDoing(now, seconds);
    }
    mandoAnimator.pace(moves.speed);
    gaze.takeOff();
    mandoAnimator.update(seconds);
    gaze.putOn(seconds, looksAtHer() ? kimi.pieces.head!.getWorldPosition(herHead) : null);
    // What's on his phone's screen goes by the action's own clip: during a gag it waits at its start, unless the gag says when it goes.
    const waits = gagShown !== null && !gagShown.holds?.some(({ sends }) => sends?.clip === gagClip(gagShown!, moves.pose));
    held.update(seconds, waits ? undefined : mandoAnimator);
  }

  /** Whether he's walking, or turning on the spot before or after it. */
  const onFoot = (): boolean => moves.doing === "walking" || moves.doing === "turning";

  // --- His clothes ------------------------------------------------------------
  const clothes = createMandoClothes(mando.root);
  /** Whether he has been put on stage yet. */
  let inSight = false;
  /** Since when he's been in the shower; null while he isn't. */
  let washingSince: number | null = null;

  /**
   * Has him undressed while he's in his place in the shower, and at no other
   * time. Steam is all round him as he changes; a page opened in the middle
   * finds him changed already. Out of the shower he's dressed at once,
   * whatever he's wanted for next and however suddenly.
   */
  function seeToClothes(wasThere: boolean): void {
    const washing = settled() && now !== null && now.undressed;
    if (washing && washingSince === null) {
      washingSince = wasThere ? -Infinity : elapsed;
      if (!wasThere) particles.burst(["changePuff"]);
    }
    if (!washing) washingSince = null;
    const on = washingSince === null || elapsed < washingSince + config.mando.undressesAfter;
    if (on && !clothes.on) particles.burst(["changePuff"]);
    clothes.wear(on);
  }

  /** Plays the clip, and puts out the things, that go with how far he has got: on his way, hopping onto his seat, or there. */
  function showDoing(look: MandoNow, frame: number): void {
    const { doing, pose } = moves;
    // On from his stop he carries what he got there, if anything, in both arms.
    const laden = moves.madeStop && look.fromStop.length > 0;
    const walkClip = laden ? "walkCarry" : look.walkClip;
    // Sitting, he's at it from the moment he hops (or turns round) into his place. Lying back is still on the way.
    const atIt = doing === "there" || (moves.settlingIn && pose === "sit");
    // Turning on the spot he steps round, unless his arms are full: then he shuffles round with them.
    const stepClip = doing === "turning" && walkClip === "walk" ? "turnStep" : walkClip;
    const gag = hisGag();
    const own = gag ? gagClip(gag, pose) : (reaction ?? look.clip);
    mandoAnimator.play(clipFor(atIt ? own : doing === "waiting" ? (gag ? own : look.viaClip) : null, pose, onFoot(), stepClip, visuals));
    const holds = newsOnPhone ? look.holds.map((hold) => (hold.hand === newsOnPhone!.hand ? newsOnPhone! : hold)) : look.holds;
    // For a gag, and after it, things are in his claws at once: there's no time for them to grow.
    const swaps = gag !== gagShown;
    gagShown = gag;
    gagInto = gag ? turns.on!.seconds + frame : 0;
    const has = atIt ? holds : laden ? look.fromStop : look.walkHolds;
    held.show(atIt && found ? [found.hold] : gag ? gagHolds(gag, has) : has, swaps);
    // Things change place once he's there: on his way to lie down the phone
    // is still in his claws, and on his way to play the controller still on
    // the table.
    phoneRest = doing === "there" ? look.phoneRest : null;
    controllerOnTable = look.controller === "table" || (!atIt && look.controller === "hands");
  }

  /** Shows his clothes, and the phone and controller, lying in the room, unless Kimi has taken them. Comes after she has moved, so neither ever shows twice. */
  function showLying(): void {
    roomProps.show({
      phoneRest: flight.taken === "phone" ? null : phoneRest,
      controllerOnTable: controllerOnTable && flight.taken !== "controller",
      clothesOff: !clothes.on,
    });
  }

  /** Puts on what the room does for what they're doing now: the furniture's reactions and the particles. */
  function showRoom(): void {
    if (world === null || now === null) return;
    const at = kimi.root.position;
    const room = roomNow(
      world,
      now,
      { settled: settled(), onFoot: onFoot(), time: clock.now(elapsed * 1000), mando: moves.visible ? moves.position : null, kimi: [at.x, at.z], kimiEffects: flight.effects, kimiRoom: flight.room, kimiRingLight: flight.ringLight, signOff: options.signOff },
      moods.kimi,
      visuals,
    );
    // One of them may go out for a moment of his gag.
    const off = gagShown?.off;
    reactions.show(off && gagInto >= off.from && gagInto < off.to ? { ...room.reactions, [off.reaction]: 0 } : room.reactions);
    particles.show(room.effects);
  }

  // --- The cloud, and whose turn it is for a gag ----------------------------------
  const { mandoHome, kimiHome, kimi: kimiAlone, atHome, startsWithin } = visuals.gags;
  const gagsByName: Readonly<Record<string, { readonly seconds: number }>> = Object.assign({}, kimiAlone, mandoHome, kimiHome, ...Object.values(visuals.cloud.scenes).map((scene) => scene.gags));
  const turns = createGagTurns({ ...visuals.gags, gags: gagsByName }, random);
  const hisClips = new Set(mando.clips.map(({ name }) => name));
  /** The gag he was last seen at, to notice it beginning and ending. */
  let gagShown: MandoGag | null = null;
  /** How many seconds into it he is in this frame: as far as its clip. */
  let gagInto = 0;
  /** The same for hers. */
  let herGagShown: string | null = null;
  /** Where his head was as that gag began; null with none. */
  let headBefore: Vector3 | null = null;
  /** Whether there are words up to read. */
  let reading = false;
  /** How many times the shown time has leapt: what they were at before one is over. */
  let leaps = 0;

  /** The stop he's at on his way to where he does it (the fridge), or null. */
  const stopNow = (): SpotName | null => (moves.doing === "waiting" && moves.stopAhead ? (now?.via ?? null) : null);

  /** What he's at, as far as a gag inside it goes: the action, the place and the part of it, and whether he has his phone and the controller. */
  const hisDoing = (): string => `${actionNow()} ${stopNow() ?? now?.target} ${now?.clip} ${now?.phone} ${now?.controller} ${leaps}`;

  /** The gags that fit him, and what he was at when they were worked out: only done again once that changes. */
  let fitting: { readonly at: string; readonly gags: readonly string[] } = { at: "", gags: [] };
  function gagsFor(look: MandoNow, stopping: boolean): readonly string[] {
    const { items, mando: { activity } } = world!;
    const at = `${hisDoing()} ${stopping} ${items.phone}`;
    if (fitting.at !== at) fitting = { at, gags: hisGagsFor({ action: activity?.action, look, stopping, items, clips: hisClips }, visuals) };
    return fitting.gags;
  }

  /** The gag he's having at home, or null. One that began in something else is over at once, whatever the turns still say. */
  const hisGag = (): MandoGag | null => (turns.on?.who === "mando" && (settled() || stopNow() !== null) && turns.on.doing === hisDoing() ? (mandoHome[turns.on.name] ?? null) : null);

  /** Nobody has a gag at home now: there are words to read, or he's taking something in (or on his way to). */
  const noGagsNow = (): boolean => reading || kept !== null || elapsed < watchingUntil;

  /** The real seconds until he's (or she's) this share of the way through the action, or null for one too short to have a gag in. */
  function secondsUntil(share: number, who: "mando" | "kimi"): number | null {
    const time = realSeconds(who);
    if (time === null) return Infinity;
    return time.total < atHome.shortest ? null : time.total * share - time.gone;
  }

  /** The gags he could have inside what he's doing at home: only in his place for it, and only as its clip starts over. */
  function hisChance(): Chance | null {
    const action = world?.mando.activity?.action;
    if (!action || now === null || now.target === "away" || actionNow() !== lastAction || noGagsNow()) return null;
    const stop = stopNow();
    if (stop !== null) {
      // As long as it may take him to get there.
      const left = secondsUntil(now.share * config.walking.hurriesAfter, "mando");
      const look: MandoNow = { ...now, target: stop, clip: now.viaClip };
      return left === null ? null : { get gags() { return gagsFor(look, true); }, seconds: left, mayStart: true, ready: true, doing: hisDoing(), atOnce: true };
    }
    if (!settled() || moves.stopAhead) return null;
    const seconds = secondsUntil(now.until, "mando");
    if (seconds === null) return null;
    const { playing, blending } = mandoAnimator;
    const startsOver = playing === clipFor(now.clip, moves.pose, false, "walk", visuals) && !blending && mandoAnimator.seconds < startsWithin;
    const look = now;
    // Only worked out when it's asked for: when one is due, or on.
    return { get gags() { return gagsFor(look, false); }, seconds, mayStart: startsOver, ready: true, doing: hisDoing() };
  }

  /** The gags she could have inside her action. He has to be in his place too: on the move, he'd walk through it. */
  function herChance(): Chance | null {
    const { work } = flight;
    if (!work || (moves.visible && !settled()) || noGagsNow()) return null;
    const seconds = secondsUntil(work.until, "kimi");
    return seconds === null ? null : { get gags() { return work.gags; }, seconds, mayStart: work.mayStart, ready: work.inPlace, doing: `${work.doing} ${actionNow()} ${leaps}` };
  }

  /** Seconds since he went out of the door. A page opened with him out: he's been gone a while. */
  let outFor = Infinity;

  /** What he should be seen at in the cloud, or null for no cloud: from when he's well out of the door until the world has him home, however long after the planned time that is. */
  function inCloud(): CloudSceneName | null {
    const { comesAfter, shortest, scenes } = visuals.cloud;
    const action = world?.mando.activity?.action;
    if (!action || !scenes[action] || world!.mando.location !== "away" || moves.visible || outFor < comesAfter) return null;
    // It doesn't come for a moment only. On a page that opens with him out, it's there already.
    return cloud.there || outFor === Infinity || secondsTillBack() > shortest ? action : null;
  }

  /** Moves on whoever's gag it is, and the cloud with it. Comes after Kimi has moved. */
  function moveCloud(seconds: number): void {
    // Opened in the middle of a shift, the page has it there already.
    const atOnce = outFor === Infinity;
    outFor = moves.visible ? 0 : outFor + seconds;
    const wanted = inCloud();
    const back = secondsTillBack();
    // Out there nobody is talking to him, so he finishes his through a line. Hers only stops for a line of her own.
    const his: Chance | null = wanted !== null && cloud.there ? { gags: cloud.gags, seconds: back, mayStart: cloud.atStart, ready: true, throughLines: true } : hisChance();
    const fits = Object.keys(visuals.gags.kimi).filter((name) => !visuals.gags.kimi[name]!.needsCloud || his !== null);
    const hers: Chance | null = flight.alone ? { gags: fits, seconds: back - config.kimi.door.waitsFor, mayStart: true, ready: flight.atGag === turns.on?.name, throughLines: speaker !== "kimi" } : herChance();
    // For someone who asked for less motion they just go on with what they're doing.
    turns.update(seconds, { speaking: elapsed < attentionUntil, atHome: world!.mando.location !== "away", mando: calm() ? null : his, kimi: calm() ? null : hers });
    // Any other cloud after this one comes the usual way.
    if (atOnce && wanted !== null) outFor = visuals.cloud.comesAfter;
    cloud.update(seconds, { wanted, atOnce, gag: turns.on?.who === "mando" ? turns.on.name : null, time: clock.now(elapsed * 1000) });
  }

  function swingDoor(seconds: number): void {
    const { openAngle, openDistance, swingSpeed } = config.frontDoor;
    const near =
      moves.visible && Math.hypot(moves.position[0] - doorHinge[0], moves.position[1] - doorHinge[1]) < openDistance;
    const wanted = degrees(near ? openAngle : 0);
    const most = degrees(swingSpeed) * seconds;
    const now = frontDoor.rotation.y;
    frontDoor.rotation.y = now + Math.max(-most, Math.min(most, wanted - now));
  }

  // --- Moods ---------------------------------------------------------------
  // His face and her smoke or flame. Only new turns come in (see follow-world.ts).
  const face = createMandoFace(mando);
  const particles = createParticles(
    ({ of, name }) => (of === "furniture" ? (apartment.pieces[name] ?? apartment.furniture[name]) : of === "mando" ? mando.pieces[name] : kimi.pieces[name])!,
    visuals,
    random,
  );
  group.add(particles.group);
  let moods = DEFAULT_MOODS;

  function feel(next: Moods): void {
    moods = next;
    showFace();
  }

  /** The face for his mood, unless he's lying there asleep, or a gag has one of its own. */
  function showFace(): void {
    face.show((gagShown && gagFace(gagShown, gagInto)) ?? (settled() && now?.asleep ? "asleep" : moods.mando));
  }

  // --- Kimi ----------------------------------------------------------------
  // Where she flies and what she does there: kimi-flight.ts.
  const flight = createKimiFlight(kimi, apartment, visuals, random);
  const kimiProps = createKimiProps(kimi, visuals);
  group.add(kimiProps.group);
  /** What her help has left in the room, from the latest state. */
  let left: readonly KimiThingName[] = [];
  /** What he's on his way to pick up: for the world it's gone as he sets off, but it lies there until he has it. */
  let pickingUp: KimiThingName | null = null;
  /** Seconds since the director started, for timing how long she pays attention. */
  let elapsed = 0;
  /** Who said the last line aloud, and until when she pays attention to it. */
  let speaker: "mando" | "kimi" | null = null;
  let attentionUntil = -Infinity;

  /** How high the middle of his head is when he stands: lying, it's that far behind his feet. */
  const headUp = mando.pieces.head!.localToWorld(new Vector3(0, config.mando.headMiddle, 0)).y;

  /**
   * Where Kimi should take his head (and his feet) to be, so she's never in
   * front of his face, nor in the fridge door's way. As he walks, it's a
   * little ahead of him: just as far as she'd otherwise trail behind. As he
   * gets onto what he'll lie on, and as he comes up to the fridge, it's where
   * his head will be there, so she's in her place before him. Returns the
   * pose that goes with it.
   */
  function aheadOfHim(head: Vector3, feet: Vector3): Pose {
    const spotOf = (target: Target | null | undefined): Spot | null => (!target || target === "away" ? null : config.spots[target]);
    const stop = moves.stopAhead ? spotOf(now?.via) : null;
    const bed = moves.doing === "gettingOn" ? spotOf(moves.target) : null;
    const toStop = (x: number, z: number): number => (stop ? Math.hypot(stop.at[0] - x, stop.at[1] - z) : Infinity);
    const left = toStop(...moves.position);
    if (stop && left < config.fridge.kimiGoesAhead) {
      head.set(stop.at[0], floor + headUp, stop.at[1]);
      // Behind him, she takes him to reach from here to there, so she goes over him and not through.
      if (toStop(kimi.root.position.x, kimi.root.position.z) < left) feet.set(stop.at[0], floor, stop.at[1]);
    } else if (bed?.pose === "lie") {
      const angle = degrees(bed.facing);
      head.set(bed.at[0] - Math.sin(angle) * headUp, floor + liftFor("lie", bed.seat ?? 0, visuals), bed.at[1] - Math.cos(angle) * headUp);
      return "lie";
    } else {
      const ahead = moves.speed / config.kimi.catchUp;
      head.x += Math.sin(degrees(moves.facing)) * ahead;
      head.z += Math.cos(degrees(moves.facing)) * ahead;
    }
    return moves.pose;
  }

  /** The gag she's having home alone, in her place for it, and how many seconds into it she is; or null. */
  const aloneIn = (): KimiGagNow | null => (turns.on?.who === "kimi" && flight.atGag === turns.on.name ? { name: turns.on.name, seconds: turns.on.seconds } : null);

  function moveKimi(seconds: number): void {
    if (world === null) return;
    mando.pieces.head!.localToWorld(mandoHead.set(0, config.mando.headMiddle, 0));
    mando.pieces.body!.getWorldPosition(mandoFeet);
    // In a gag of his he may fall over, right off the couch: she stays by where his head was as it began, or he'd drag her through himself.
    if (gagShown === null) headBefore = null;
    else mandoHead.copy((headBefore ??= mandoHead.clone()));
    const pose = aheadOfHim(mandoHead, mandoFeet);
    flight.update(seconds, {
      world,
      time: clock.now(elapsed * 1000),
      mando: { home: world.mando.location !== "away", inSight: moves.visible, head: mandoHead, feet: mandoFeet, pose, facing: moves.facing, onFoot: onFoot(), onCouch: now?.target === "couchLie", backIn: secondsTillBack(), talking: talkingToHer() },
      found: found && { caughtKimi: found.caughtKimi, seconds: elapsed - found.since },
      gag: turns.on?.who === "kimi" ? turns.on.name : null,
      answers: gagShown?.kimi ? { gesture: gagShown.kimi, seconds: gagInto } : null,
      lying: { phone: phoneRest !== null, controller: controllerOnTable },
      speaker: elapsed < attentionUntil && moves.visible ? speaker : null,
      wordsUp: reading,
      mood: moods.kimi,
      calm: calm(),
    });
    kimiProps.show({ holds: flight.holds, things: new Set([...left, ...(pickingUp ? [pickingUp] : []), ...flight.things]), gag: flight.inGag ?? aloneIn() });
    // His head's part in her gag, from its first moment; broken off, he looks back.
    const gagOfHers = flight.inGag?.name ?? null;
    if (gagOfHers !== herGagShown) {
      const { hisHead } = kimiHome[gagOfHers ?? herGagShown!] ?? {};
      if (hisHead) gaze.answer(gagOfHers ? hisHead : []);
    }
    herGagShown = gagOfHers;
    kimiProps.update(seconds);
  }

  /** Moves everything on by `seconds`. */
  function moveOn(seconds: number): void {
    elapsed += seconds;
    refresh();
    moveMando(seconds);
    showFace();
    swingDoor(seconds);
    moveKimi(seconds);
    if (world !== null) moveCloud(seconds);
    showLying();
    gagStage.putBack();
    showRoom();
    reactions.update(seconds);
    gagStage.show(gagShown, gagInto, moves.position, moves.facing);
    const hers = aloneIn();
    const pushed = hers && kimiAlone[hers.name]!.turns;
    if (pushed) gagStage.turn(pushed, hers.seconds);
    particles.update(seconds);
  }

  // --- Going to another moment -------------------------------------------------
  /** Forgets all that was going on, so the next update finds everything as on a page that has just been opened. */
  function startOver(): void {
    world = null;
    now = null;
    lastAction = "none";
    watchingUntil = reactsSince = greetsUntil = attentionUntil = -Infinity;
    kept = null;
    reaction = null;
    newsOnPhone = null;
    found = null;
    phoneRest = null;
    controllerOnTable = false;
    mandoAt = null;
    wasOut = false;
    tillBack = Infinity;
    inSight = false;
    washingSince = null;
    left = [];
    pickingUp = null;
    speaker = null;
    gagShown = null;
    gagInto = 0;
    herGagShown = null;
    headBefore = null;
    reading = false;
    outFor = Infinity;
    turns.startOver();
    gagStage.putBack();
    cloud.startOver();
    clothes.wear(true);
    gaze.startOver();
    mandoAnimator.startOver();
    held.startOver();
    flight.startOver();
    particles.startOver();
  }

  /** Lets everything come to rest at this moment: the lights on, the doors shut, the steam up. */
  function settle(): void {
    const { seconds, steps } = visuals.lookBack.settles;
    for (let step = 0; step < steps; step++) moveOn(seconds / steps);
  }

  return {
    group,
    mando,
    kimi,
    frontDoor,
    get mandoClip() {
      return mandoAnimator.playing;
    },
    get mandoAt() {
      return mandoAt;
    },
    get moods() {
      return moods;
    },
    cloud,
    get gag() {
      return turns.on;
    },
    get gagLasts() {
      return turns.on ? gagsByName[turns.on.name]!.seconds : 0;
    },
    playGag(name) {
      turns.only(name);
      // Hers for waiting are beside him: she doesn't go off.
      flight.playPastime(null);
    },
    get kimiPastime() {
      return flight.pastime;
    },
    playPastime: flight.playPastime,
    get time() {
      return clock.now(elapsed * 1000);
    },
    catchUp(entries) {
      feel(nextMoods(DEFAULT_MOODS, entries));
    },
    // While he still takes in what came of his video, he isn't where his next line belongs.
    inPlace: (who) => (who === "mando" ? !comingIn() && ((settled() && actionNow() === lastAction) || moves.target === "away") : flight.there),
    hear(who, seconds = config.kimi.motion.listen.seconds, action) {
      speaker = who;
      attentionUntil = elapsed + seconds;
      if (who === "kimi" && action && freeToLook()) gaze.answer(config.mando.gaze.answers[action as KimiActionName] ?? []);
    },
    wordsUp(up) {
      reading = up;
    },
    apply(update) {
      const { state, log, jump } = update;
      if (jump) startOver();
      feel(nextMoods(moods, log));
      // Nothing bursts out for what happened before the page opened, or while he's out.
      const pops = world !== null && moves.visible ? popsFor(log) : [];
      const item = world !== null && moves.visible ? foundIn(log) : null;
      // A post needs his phone in his hand, where he looks at it, and a find needs him searching: on his way there, it waits for him.
      if ((pops.length > 0 && now?.phone === "hand") || (item && now?.clip === "search")) {
        const news = { pops, item };
        if (settled()) takeIn(news);
        else kept = { news, until: elapsed + visuals.newsKeeps };
      }
      const things = thingsLeft(state, visuals);
      const wanted = state.mando.activity ? config.mando.looks[state.mando.activity.action].viaFor : undefined;
      if (wanted && left.includes(wanted) && !things.includes(wanted)) pickingUp = wanted;
      left = things;
      world = state;
      const before = clock.now(elapsed * 1000);
      // Game time stands still while everything settles after a jump.
      clock.receive(jump ? { ...update, pace: 0 } : update, elapsed * 1000);
      if (!jump && before !== null && Math.abs(clock.now(elapsed * 1000)! - before) > atHome.leap * 1000 * clock.pace) leaps += 1;
      // A new spot, or the same place with a new action (he starts talking to Kimi from the couch).
      refresh();
      moveMando(0);
      showFace();
      moveKimi(0);
      showLying();
      if (!jump) return;
      settle();
      clock.receive(update, elapsed * 1000);
    },
    tick(seconds) {
      // Nobody's on stage until the world says where they are. (Not hidden
      // from the start: warm-up.ts draws them once before the first frame.)
      group.visible = world !== null;
      moveOn(seconds);
    },
  };
}
