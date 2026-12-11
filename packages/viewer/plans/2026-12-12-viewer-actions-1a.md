# Actions milestone 1a: the foundation (implementation plan)

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans. Steps use `- [ ]` boxes.

**Goal:** a display clock, the look table, routes and phases, the phone and controller from `items`, held props on grip anchors, and the mock's state patches and real lengths. Existing clips only.

**Architecture:** Looks are data in `visuals.ts`. Pure functions turn the state plus the display time into "what to show now" (target spot, clip, held props, where the phone and controller are). The director applies that every frame. The display clock lives in the director, fed by each update's `pace` and `until`, and the sources set those.

**Tech stack:** three.js 0.187, TypeScript strict, Vitest (with happy-dom where DOM is needed), and Blender 5.3 headless for the grip anchors.

**Spec:** `packages/viewer/plans/2026-12-12-viewer-actions-design.md` (sections 1, 2, 3 "The phone/The controller", 6 "Props", 7).

## Global constraints

- Work only in `packages/viewer`, plus Viewer rows in `docs/decisions.md` and the Frontend section of `docs/progress.md`.
- Every number lives in `src/config/visuals.ts`, with a plain comment.
- The shared types are unchanged. `pace` and `until` live on the viewer's `WorldUpdate` (`src/data/feed.ts`).
- The viewer decides nothing: everything shown comes from the state, the log, the current action and the display time.
- Commits are by the author, with no co-author lines and no mention of AI. Run `npm test && npm run typecheck && npm run build -w @kimi-mando/viewer` before each commit.

## Review focus

1. **A page opened mid-route** (the first update is in the middle of `deepClean`): he's placed straight at the current stop, not at stop 0.
2. **Live paused** (`pace` 0): display time stays still; when it resumes it moves on from the latest update.
3. **Time going backwards** (a new game, or the backlog restarts): display time resets to the new `state.time` and is never held at the old one.
4. **Display time past `endsAt`**, before the update that ends the action arrives: the look stays at its last phase or stop (the fraction is held below 1), and never goes back to idle by itself.
5. **The phone hidden during a phone action** (impossible in the simulation, possible in a bad mock): no phone in his hand; the state wins over the look.

Each of these has a test in the task that owns it (marked **RF**).

---

### Task 1: The display clock

**Files:**
- Create `src/data/display-clock.ts` and `src/data/display-clock.test.ts`.
- Modify `src/data/feed.ts` (WorldUpdate gains `pace?: number` and `until?: EpochMs`, with comments) and `src/config/visuals.ts` (`displayClock: { maxAheadMinutes: 10, paceSamples: 4 }`).

**Interfaces (produces):**
- `createDisplayClock(): DisplayClock`, where `DisplayClock` has:
  - `receive(update: WorldUpdate, realMs: number): void`;
  - `now(realMs: number): EpochMs | null` (null before any update).
- Rule: `now` = `state.time + (realMs − receivedAt) × pace`, capped at `until` when it's given. If there's no `pace`, it uses 0. It's never less than `state.time`.

- [ ] Write the failing tests in `display-clock.test.ts`:
  - `null before any update`;
  - `runs at pace from the update's time` (pace 60, 1000 real ms after → time + 60 000);
  - `stops at until`;
  - `stands still with pace 0 or none` (**RF2**);
  - `a later update with an earlier time resets it` (**RF3**: the second update's time is less than the first's → `now` equals the second update's time).
- [ ] Run `npx vitest run packages/viewer/src/data/display-clock`. Expect FAIL (the module doesn't exist).
- [ ] Implement it.
- [ ] Run again. Expect PASS.
- [ ] Commit: "Add the viewer's display clock".

### Task 2: The sources set pace and until

**Files:**
- Modify `src/data/live-source.ts`: `createLiveSource` options gain `realNow?: () => number`, defaulting to `performance.now`.
- Modify `src/data/mock-source.ts` and `src/data/mock-script.ts`: `Beat` gains an optional `realSeconds?: number`.
- Modify `src/config/visuals.ts`: `mock.secondsPerBeat` goes to 20.
- Modify `src/main.ts`.
- Update the tests: `live-source.test.ts`, `mock-source.test.ts`.

**Interfaces:**
- **Live** (a pure helper `livePace(history: readonly {gameMs, realMs}[], speed: Speed): number`, exported for tests):
  - realTime → 1;
  - paused → 0;
  - fastForward → (newest game − oldest game) / (newest real − oldest real) over the last `displayClock.paceSamples` updates, or 0 with fewer than 2.
- **Live `until`** = `state.time + displayClock.maxAheadMinutes` minutes. The live source takes `visuals.displayClock` in its options.
- **Mock:**
  - A beat's real length is `realSeconds` if set, otherwise `secondsPerBeat`. Playback becomes a `setTimeout` chain, so beats can differ in length.
  - `pace` = (the beat's action minutes × 60 000) / the beat's real ms.
  - A beat with no length of its own (a `wait`, or a refused action) keeps the previous pace. The first update's pace is 0.
  - `until` = the next beat's game time, worked out the same way `playNextBeat` works out times, wrapping to the next day.

- [ ] Write failing tests:
  - `livePace` for each speed, including fewer than 2 samples;
  - the live hello and updates carry `pace` and `until`;
  - mock: `each beat's update carries pace from its own action and until at the next beat`;
  - `a wait beat keeps the previous pace`;
  - `a beat's realSeconds sets when the next beat plays` (fake timers);
  - `until wraps past midnight to the first beat of the next day`.
- [ ] Run them. Expect FAIL.
- [ ] Implement.
- [ ] Run them. Expect PASS. The existing mock and live tests still pass (adjust only their timing to the new default where they assumed 10 s).
- [ ] Commit: "Sources say how fast the display clock runs and how far".

### Task 3: The look table

**Files:**
- Modify `src/config/visuals.ts`:
  - Add the types `MandoLook`, `KimiLook`, `LookPhase`, `RouteStop` and `PropHold`, and the tables `characters.mando.looks` (`satisfies Record<MandoActionName, MandoLook>`) and `characters.kimi.looks` (`satisfies Record<KimiActionName, KimiLook>`).
  - Remove `actionSpots`, `phoneActions`, `stayActions`, `clips.forAction` and `kimiActionSpots`; their contents move into the looks.
  - Add the new route spots (below).
- Create `src/characters/looks.test.ts`.

**Types (produces):**
```ts
type PropHold = { readonly prop: PropName; readonly hand: "right" | "left" | "front" };
interface LookPhase { readonly from: number /* 0..1 of the action */; readonly clip?: ClipName; readonly holds?: readonly PropHold[]; readonly holdsPhone?: boolean }
interface RouteStop { readonly spot: SpotName; readonly clip?: ClipName }
interface MandoLook {
  /** Where: spots by room, the room's phone spot, stay where he is, or a route. Missing room → the room's idle spot. */
  readonly where: { readonly spots: Partial<Record<Room, SpotName>> } | "phoneSpot" | "stay" | { readonly route: readonly RouteStop[] };
  readonly clip?: ClipName;          // default: the pose's basic clip
  readonly walkClip?: ClipName;      // default: "walk"
  readonly holds?: readonly PropHold[];
  readonly holdsPhone?: boolean;     // the look uses the phone (phone actions, vlog, talkToKimi)
  readonly phases?: readonly LookPhase[]; // first starts at 0; each overrides clip/holds/holdsPhone
}
interface KimiLook { readonly where: KimiSpotName | "mando" | "wander" }
```
- `PropName` is the keys of `PROPS` (Task 5).
- In 1a, clips are today's: deepClean and search use `idle`, and orderTakeout's phases are `sitPhone`, then `eat` from 2/3. Milestone 2 swaps in the new clips. The holds are as in spec section 3.
- **Route spots** (new `SPOTS`, standing, each in the floor's free area):
  - `cleanBedroom`, `cleanBathroom`, `cleanKitchen`, `cleanLiving`;
  - `searchBedroom`, `searchKitchen`, `searchLiving`;
  - `boxPile` (by the front door, inside) and `packBedroom`.
- **Routes:**
  - deepClean: all four `clean*`.
  - searchForItem: the three `search*`.
  - movingOut: packBedroom, boxPile, packBedroom, boxPile.

- [ ] Write the failing `looks.test.ts`:
  - `every Mando action has a look` (loops over `MANDO_ACTIONS`);
  - `every Kimi action has a look`;
  - `phases start at 0 and increase`;
  - `every route stop is a known standing spot`.
  - Also extend `spots-furniture.test.ts`, so the new spots are clear of furniture: it already checks every spot, so it covers them once they're added.
- [ ] Run them. Expect FAIL.
- [ ] Add the types and tables. Typecheck shows each old reader; Task 4 replaces them.
- [ ] Commit together with Task 4 (the tree doesn't typecheck between the two).

### Task 4: What to show now (pure)

**Files:**
- Create `src/characters/look-now.ts` and `look-now.test.ts`.
- Delete `src/characters/spots.ts` and `spots.test.ts`; their cases move into `look-now.test.ts`.
- Modify `mando-clips.ts`: `clipFor` takes the look's clip.

**Interfaces (produces):**
- `fractionDone(activity: {startedAt, endsAt}, time: EpochMs): number`, clamped to [0, `looks.maxFraction`], where the config value is 0.999 (**RF4**).
- `mandoNow(mando: MandoState, items: WorldState["items"], time: EpochMs | null, current: Target | null, visuals): MandoNow`.
- `MandoNow`:
  - `target: Target`;
  - `clip: ClipName | null` (null = the pose's basic clip);
  - `walkClip: ClipName`;
  - `holds: readonly PropHold[]`;
  - `phone: "hand" | "rest" | "none"`;
  - `controller: "hands" | "table" | "none"`.
- Rules:
  - **Phone:**
    - `hidden` → none (**RF5**).
    - Lying (the target spot's pose is `lie`) → rest.
    - No action, or the phase or look has `holdsPhone` → hand.
    - Otherwise → none (in his pocket).
  - **Controller:** `hidden` → none; gamingMarathon → hands; otherwise → table.
  - A route stop = `floor(fraction × stops)`; a phase = the last whose `from` ≤ fraction.
  - With time null, the fraction is 0.
- `kimiAim(state, visuals)` keeps today's `aimFor` behaviour, reading `kimi.looks`.
- `Target` moves here; the type `Target = SpotName | "away"` is unchanged.

- [ ] Write the failing tests:
  - every case of the old `spots.test.ts`;
  - `route stop follows the display time` (deepClean at 0.1 → cleanBedroom, at 0.6 → cleanKitchen);
  - `held at the last stop past endsAt` (**RF4**);
  - `phase switches clip and holds` (orderTakeout at 0.5 → sitPhone and phone in hand; at 0.8 → eat, takeoutBox, phone none);
  - each phone and controller rule (**RF5**);
  - `talkToKimi stays where he is`.
- [ ] Run them. Expect FAIL.
- [ ] Implement.
- [ ] Run them. Expect PASS. Typecheck is clean.
- [ ] Commit (with Task 3): "One look table for every action, and what to show now".

### Task 5: Props and grips

**Files:**
- Modify `src/config/visuals.ts`:
  - Add `PROPS`: named `PartGroup`s, each around its grip point. They are the controller, spatula, plate, sponge, sprayBottle, cloth, box, foodPlate, preppedBox, noodleCup, chopsticks and takeoutBox. Plus `phoneRest` (the phone's shape, lying flat).
  - Add `propSpots`: `coffeeTable` (where the controller rests), `nightstand` and `couchArm` (phone rests), each `{at: [x, y, z], turn}`.
  - Spots gain an optional `phoneRest?: "nightstand" | "couchArm"`, set on `bed` and `couchLie`.
  - The placeholder gains marker pieces (no parts): `gripRight` and `gripLeft` (children of the arms, at the claws), and `gripFront` (a child of `body`, in front of his belly at hand height).
  - `glb.pieces` gains `gripRight`, `gripLeft` and `gripFront`.
- Modify `blender/build_mando.py`: add empties `gripRight` (on RightHand), `gripLeft` (on LeftHand) and `gripFront` (on Spine), turned so that in the rest pose their axes match his body's (x to his left, y up, z forward). Rebuild `public/models/mando.glb`.
- Create `src/characters/props.ts` and `props.test.ts`.
- Modify `load-mando.ts` (the new required pieces) and `mando-glb.test.ts`.

**Interfaces (produces):**
- `createHeldProps(mando: CharacterModel, visuals): { show(holds: readonly PropHold[]): void }`. It builds each prop once per hand it's used with, attached to that grip, hidden. `show` makes exactly those visible.
- `createRoomProps(visuals): { group: Group; show(now: { phoneRest: "nightstand" | "couchArm" | null; controllerOnTable: boolean }): void }` (the director passes the rest spot only when `phone` is "rest", and `controllerOnTable` when `controller` is "table"). Built once, placed at the `propSpots`.

- [ ] Write the failing tests:
  - `every prop in a look exists in PROPS`;
  - `both models have the three grips` (the placeholder test in `props.test.ts`; the GLB in `mando-glb.test.ts`);
  - `show makes exactly the asked props visible, on the asked grip`;
  - `the room's controller and phone show only where asked`;
  - the GLB grips at rest have axes within 5° of the body's.
- [ ] Run them. Expect FAIL.
- [ ] Implement, add the Blender empties, and rebuild the GLB (command in `blender/README.md`).
- [ ] Run them. Expect PASS.
- [ ] Commit: "Props in his hands and in the room, on grips both models share".

### Task 6: The director uses it all

**Files:**
- Modify `src/characters/director.ts` and `director.test.ts`.

**Behaviour:**
- `apply` stores the state and feeds the display clock, with the director's `elapsed` as real ms.
- Every `tick`, it calls `mandoNow(state.mando, state.items, clock.now(elapsed), target, …)`:
  - a new target → `walkTo`;
  - otherwise it sets the clip (walking uses `walkClip`) and calls `held.show(holds)` (shown only once settled);
  - it sets the phone piece's visibility to `phone === "hand"`;
  - it calls `room.show(...)`.
- The first update uses `placeAt` the current stop, not stop 0 (**RF1**).
- The existing `mando.pieces.phone.visible = …` line is replaced by the rule.
- The director's group gains the room props.

- [ ] Write the failing tests:
  - `walks from stop to stop as the display time moves` (a deepClean update with pace, then ticks past a quarter → walking to cleanBathroom);
  - `a page opened mid-route starts at the current stop` (**RF1**);
  - `holds the takeout box in the eating phase`;
  - `the phone rests on the nightstand while he sleeps`;
  - `the controller is in his hands while gaming and on the table after`.
- [ ] Run them. Expect FAIL.
- [ ] Implement.
- [ ] Run them, and the whole viewer suite. Expect PASS.
- [ ] Commit: "The director shows each action's look as time moves".

### Task 7: The mock's state patches and the new beats

**Files:**
- Modify `src/data/mock-script.ts`, `mock-source.ts` and their tests.

**Interfaces:**
- `StatePatch = { coins?: number; apartment?: Apartment; help?: KimiHelp; items?: WorldState["items"] }`: absolute values, shallow-replacing those fields.
- Both kinds of beat gain `set?: { atStart?: StatePatch; atFinish?: StatePatch }`. `atStart` applies when the beat plays; `atFinish` when its action finishes (Kimi's too, so her actions gain finishing).
- `checkScript` also checks: `the day ends in the state it started` (all the patches applied in order equal the start state, for the patched fields).
- The header comment is updated.
- **New beats** (times fitted into the current day, each with `realSeconds` where it's a route, about 40):
  - hidePhone (Kimi, at night while he sleeps; atFinish items.phone hidden);
  - searchForItem (morning; onFinish itemFound; atFinish phone withMando);
  - deepClean (atFinish mess lower);
  - orderTakeout (coins down atStart; mess up atFinish);
  - eatInstantNoodles;
  - hideController (Kimi; atFinish controller hidden), and later the controller found by a search.
  - movingOut is left to milestone 4, which adds the box pile.
- A test: `in the mock, every Mando action with a route or phases reaches its last stop or phase`. It replays the script's updates through `createDisplayClock` with simulated real time and checks the fraction reached before the next update that changes his action.

- [ ] Write the failing tests:
  - `atStart and atFinish patches apply when they should`;
  - `the day ends where it started` (a script that drifts fails `checkScript`);
  - the reaching test above.
- [ ] Run them. Expect FAIL.
- [ ] Implement, and add the beats.
- [ ] Run them. Expect PASS.
- [ ] Commit: "The mock day carries state changes and plays the new looks".

### Task 8: Look at it, record it, review

- [ ] Run the dev server and take screenshots, with Playwright, of: deepClean mid-route, the takeout phases, gaming with the controller, and sleep with the phone on the nightstand. Fix what looks wrong.
- [ ] Tick this plan. Add the progress entry (Frontend section) and any new decision rows.
- [ ] Gate review by a fresh reviewer against the design and this plan (GO or FIX FIRST). Fix, then ask the backend session to fast-forward main.
