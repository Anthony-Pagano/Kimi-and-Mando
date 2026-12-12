# Viewer: actions that look like what they are (design)

## Why

The author, after seeing steps 0–10: "make it actually look like they're doing the actions they say they're doing." Today most actions look the same: Mando walks to a spot and stands or sits, and Kimi flies to a spot and hovers. The history panel says "cooking a meal", but the picture shows a sloth standing at the stove. The audience should be able to tell what each of them is doing without opening the history.

## What it looks like today

| What they do | What you see now |
| --- | --- |
| cookMeal, doDishes, shower, deepClean, searchForItem, movingOut | He stands (idle clip) at the stove, the sink, in the shower, or at the room's idle spot |
| filmContent | At the desk he just sits (the talk clip doesn't fit a seat); in the living area he talks to nobody |
| lateNightGrind | The gaming clip at the desk, with nothing to work on |
| gamingMarathon, watchTv | On the couch; the TV screen glows the same all the time, and there's no controller |
| eatFromFridge, eatInstantNoodles | The eat clip on the kitchen stool, with nothing to eat |
| orderTakeout, scrollPhone, postContent, checkFollowerStats | All the same: sitting with his phone |
| talkToKimi while seated | Plain sitting (the talk clip doesn't fit a seat) |
| sleep, nap | Lying down, eyes open, with the same face as when awake |
| Kimi: leaveNote, makePlan, prepareContentIdea, setUpCamera, layOutWorkStuff, prepMeal, hideController | She flies to a spot and hovers. Nothing appears, and nothing she did stays behind |
| Kimi: tidyApartment | She wanders |
| Kimi: talkToMando, the other talking actions, and no action | Identical: she hovers by him and turns to him |
| The world's state | The phone is always in his hand, even when Kimi has hidden it. There's no controller, mess, note, plan, laid-out clothes or prepped meal to see |

## What the viewer has to work with today (checked against the code)

- **No game clock.** Each update carries `state.time`; live updates also carry `clock.speed`, but the mock sends no clock. The director counts only real seconds. The server sends an update every 5 game minutes (5 real minutes at real time; as fast as the AI allows in fast-forward). The mock jumps minutes to hours of game time every 10 real seconds.
- **Furniture can't switch parts.** Parts have no names, glow is baked into a material when it's built (so the TV, ring light and lamp always glow), and furniture has no sub-groups to hinge. The fridge has no door. There's no laptop and no shower water.
- **Particles are Kimi-only.** `kimi-particles.ts` emits spheres from her snout, keyed to her mood.
- **The mock carries no state changes.** Beats carry room, action and Mando's `onFinish` events. Its header says needs, coins and points never change.
- **What the simulation actually does** (`packages/sim`), which the viewer must match:
  - The phone is only ever `withMando` or `hidden`. The controller is only ever `livingArea` or `hidden`.
  - `hidePhone` is allowed only while he's asleep.
  - Every result of Kimi's (note, plan, idea, camera, clothes, prepped meal, mess change, hidden item) lands when her action **finishes**.
  - The camera set-up and the content idea are used up when filming **starts**.
  - `help.plan` is never cleared: the simulation ignores it after the Sydney day it was made.
- **Event pops won't replay:** `follow-world.ts` already passes only new entries to the director.

## Goals

1. **Every action has its own look.** For each of Mando's 21 actions and Kimi's 14, there's a pose or movement, plus things in hand and things that change in the room, that tell it apart from the others.
2. **The room shows what the world says.** Where the state records it, you can see it:
   - Kimi's help: the note, the plan, the content idea, the camera set up, the work clothes by the door, prepped meals.
   - The items: the phone and controller, or that they're gone.
   - The mess.
3. **Readable at a glance.** From the audience's own camera, someone who knows the list of actions can name the action from a still picture (see "How we know it's done").
4. **The real models.** The Blender Mando and Kimi get the full look. The placeholders keep working with existing clips.

## Non-goals

- New actions, or changes to what actions do. The simulation, the protocol and the shared types are unchanged.
- A following camera, sound, or the scoreboard.
- Realistic animation. The toy style stays, and clips are short hand-keyed loops like the current ones.
- New clips for the placeholder: it plays the closest existing clip.

## Anti-goals (a failure even if it "works")

- **Labels instead of looks.** No floating text or emoji badges naming the action. Soft, rounded 3D particles in the comic tradition ("Z"s, hearts, stars, bubbles, steam) are allowed, but only on top of a pose and props that already read without them. (Since then the author has chosen one exception, the neon sign in the kitchen: see `docs/decisions.md`. It's dark on the studio page, so the blind tests still go without words.)
- **The viewer deciding things.** Everything shown comes from the state, the log, or the current action and how far through it is. The viewer never decides that the mess went down, that the phone was found, or anything else the world didn't say.
- **Showing what isn't so.** Something that stays in the room (a note, the clothes, clutter) shows exactly when the state says it's there. An action's props show only while the action runs.
- **Breaking the art style.** Only soft, rounded, matte toy shapes, in palette colours.
- **Anything that costs money.** Blender, code and free assets only.

## Constraints

- Stay inside `packages/viewer`, with decisions in the Viewer section of `docs/decisions.md` and progress in its Frontend section.
- Every number is in `src/config/visuals.ts`; the Blender scripts keep their model measurements at the top, as now.
- The shared types are used unchanged. Anything the viewer needs that the shared types lack goes in the viewer's own `WorldUpdate` (`src/data/feed.ts`).
- What decides what shows is pure functions of the state, the action and the display time, so it can be tested in Node without drawing.

## Approaches considered

- **A. New clips only.** Give each action its own Mando clip and Kimi motion, with no props and no room changes. The cheapest, but cooking and dishes are both "arms move at a counter" seen from behind, the four phone actions stay identical, and nothing Kimi does leaves a trace.
- **B. Clips plus props plus room reactions (chosen).** Adds the things that make an action readable at toy scale: a glowing burner and steam, a controller and a lit TV, falling water, a note on the table. It also adds state-driven props, so the room keeps what happened.
- **C. An icon above each character.** The cheapest and the most unambiguous, but it is exactly the anti-goal: it labels the action instead of showing it.

B was chosen with the reviewer while the author is away: it's the only one that meets "looks like they're doing it".

## The design

### 1. The display clock

The viewer's `WorldUpdate` gains two optional, viewer-only fields: `pace` (game milliseconds per real millisecond) and `until` (the game time display time may not pass). Each source sets them:
- **Live:** `pace` is 1 at real time and 0 when paused; in fast-forward it's measured from game time against real time over the last few updates. `until` is the last update's time plus `displayClock.maxAheadMinutes` (config, about two ticks).
- **Mock:** `pace` is the beat's own action length divided by the beat's real length, so each action fills its beat; `until` is the next beat's time. A beat with no length of its own (Kimi's `wait`, a refused action) keeps the previous pace, so an action of Mando's still running across it doesn't freeze.

**Display time** = the last update's `state.time` + real time since then × `pace`, never past `until`, so it never runs ahead of the world. Routes, phases and timed props all use display time. A page opened in the middle of an action lands at the right stop. If the right stop moves on faster than Mando can walk, he goes straight to the current one.

### 2. One "look" table per character

The config gets a table saying how each action looks. It replaces the scattered `actionSpots`, `phoneActions`, `stayActions`, `clips.forAction` and `kimiActionSpots`, which move into it. For each action it says:

- **where:** a spot, as now, or a **route**: a list of stops he works through in turn, spending an equal share of the action at each. Routes may take Mando into rooms the state doesn't name, but only for `deepClean` ("whole apartment"), `searchForItem` ("anywhere at home") and `movingOut`. Kimi's routes are for `tidyApartment` and the hiding actions. He returns when the action ends.
- **clip:** the animation, and optionally a **walk clip** for moving while doing it (`walkCarry` for carrying a box); a route stop can have its own clip.
- **holds:** props in his right hand, left hand or both. Each prop is rounded parts in the config, like furniture.
- **room:** furniture reactions while the action runs (see section 6).
- **effects:** particles (see section 6).
- **phases (optional):** parts of the action by fraction of its time, each with its own clip, props, room reactions and stop.
- **face (optional):** a face that overrides the mood, used for sleeping.

A test checks that every action in `MANDO_ACTIONS` and `KIMI_ACTIONS` has an entry, so a new action can't be forgotten.

### 3. Mando's actions

Cooking and dishes are seen from behind (both spots face the back wall), so their cues sit above his shoulders and are kept clearly apart.

| Action | Where | Clip | Holds | Room and effects |
| --- | --- | --- | --- | --- |
| cookMeal | stove | **stir** (new): right arm stirs in circles, a glance into the pan | spatula (right) | pan on the burner; the burner glows orange; grey steam rising above his head |
| doDishes | sink | **scrub** (new): both hands scrub at the basin | plate and sponge | pastel soap bubbles rising above the sink; a stack of clean plates growing beside it over the action |
| shower | shower | **wash** (new): scrubbing his head and arms | nothing | water falling from the shower head, steam |
| deepClean | route: a cleaning stop in each room | **wipe** (new): circular wiping, a bend | spray bottle (left), cloth (right) | sparkle puffs where he wipes |
| searchForItem | route: about 3 search stops in the rooms at home | **search** (new): bends, lifts and peers, turns his head | nothing | none |
| movingOut | route: back and forth between the rooms and a box pile by the front door | **carry** (new) standing, **walkCarry** (new) walking | a cardboard box | a stack of boxes by the door, growing over the action |
| filmContent, bedroom | desk stool | **sitTalk** (new): seated talking to camera, gesturing | nothing | ring light on; the camera's red light on |
| filmContent, living area | livingFilm | **vlog** (new): standing, phone held up at arm's length, gesturing with the other hand | phone up (right) | none |
| lateNightGrind | desk stool | **type** (new): seated, typing | nothing | an open laptop on the desk, its screen glowing |
| gamingMarathon | couch | sitGaming | controller (both) | TV shows a fast, bright game picture |
| watchTv | couch | sit, with a slow lean back | nothing | TV shows a slow, soft picture |
| eatFromFridge | kitchen stool | eat | a plate of food; a blue-lidded box if `boosts.preppedMeal` | the fridge door opens as he passes (section 6) |
| eatInstantNoodles | kitchen stool | eat | a noodle cup and chopsticks | steam from the cup |
| orderTakeout | room's phone spot | phases: sitPhone for 2/3, then eat | phone, then a takeout box (white box with a wire handle, clearly not a plate) | phone glow (below) |
| scrollPhone | phone spot | sitPhone (thumb flicks) | phone | blue phone glow on his face; the screen shows a scrolling feed |
| postContent | phone spot | sitPhone, phone held up and out | phone | coral glow; an upload arrow on the screen. When the `contentPosted` event comes, a pop above the phone: a few hearts for decent, a burst of hearts and stars for viral, a small grey puff for a flop |
| checkFollowerStats | phone spot | sitPhone, phone held close, leaning in | phone | green glow; a bar chart on the screen. When the `statsChecked` event comes, a pop: up-arrows if `gained > 0`, a grey puff if not |
| orderTakeout's phone phase | as above | sitPhone | phone | orange glow; a food picture on the screen |
| talkToKimi | stays where he is | talk standing, **sitTalk** seated, turned to Kimi | phone | none |
| sleep | bed | lieDown, with slow breathing | nothing | **asleep face** (eyes closed); a blanket over him; drifting "Z"s |
| nap | bed or couch | lieDown, with slow breathing | nothing | asleep face; on top of the covers, no blanket; fewer, smaller "Z"s |
| workShift, groceryRun | away | as now | – | – |

**The phone:** the art style says it's "almost always in his claws", and the simulation only ever has it `withMando` or `hidden`.
- With him, in his right hand: only while he has no action, or his action's look holds the phone (the phone actions, vlog, talkToKimi).
- With him, during any other action (cooking, typing, watching TV, searching…): in his pocket, shown nowhere.
- With him and lying down: on the nightstand (bed) or the couch arm (couch). This is the phone Kimi takes when she hides it.
- Hidden: shown nowhere.

**The controller:** on the coffee table when `items.controller` is `livingArea`; in his hands while gaming; nowhere when hidden.

### 4. Kimi's actions

She has no rig. Her looks are motions added to her procedural animation, plus props she carries and results that stay.

| Action | Where | How she moves | What it leaves (from the state, once her action finishes) |
| --- | --- | --- | --- |
| leaveNote | kitchen table | **scribble:** dips low over the table, head bobbing, a tiny pencil under her and a small paper below | a folded paper note on the table, with a blue edge (`help.note`) |
| makePlan | desk | scribble, over a white lined sheet | the lined sheet with a checklist, on the desk, while `plan.madeAt` is on the same Sydney day as `state.time` |
| prepareContentIdea | desk, then the ring light | phases: scribble over a yellow sticky square, then she carries it to the ring light and sticks it on | the yellow sticky square on the ring light (`help.contentIdea`) |
| setUpCamera | camera | **fuss:** circles the camera and ring light, nudging | the ring light softly on and the camera turned to the stool (`help.cameraSetUp`) |
| layOutWorkStuff | by the front door | **carry:** the folded clothes under her, set down at the end | a folded uniform with the pizza cap on top, by the door (`help.workStuffLaidOut`) |
| prepMeal | fridge | fuss, with a blue-lidded box under her | the fridge door opens while she's there; a blue-lidded box shows inside while `fridge.preppedMeals > 0` |
| tidyApartment | route: a stop in each room | **zip:** quick hops between stops, with sparkle puffs | nothing of its own: the clutter follows `apartment.mess` |
| hideController | phases: to the coffee table, then to the couch cushions | carry: the controller leaves the table when she reaches it and rides under her | the controller nowhere (`items.controller` is `hidden`) |
| hidePhone | phases: to the nightstand or couch arm, then to a spot nearby | carry, as above | the phone nowhere (`items.phone` is `hidden`) |
| talkToMando | beside him | **leans in** close, head bobbing as she talks, for the whole action | none |
| encourageOrPraise | beside him | a happy flutter: a little loop and fast wings, with soft hearts | none |
| guiltTrip | beside him | turned half away, wings folded, a slow look back at him, tail swishing | none |
| bringUpPastFailures | beside him | low and slow, head down, a small grey cloud above her | none |
| wait (and no action) | beside him, or wandering | as now | none |

Her mood particles (smoke and flame) stay on top of all of these.

### 5. The room follows the state

- **Mess:** about 5 to 8 clutter items in the config (clothes on the floor, takeout boxes, cans, dirty dishes by the sink), each at a spot with the mess level at which it appears. At mess 0 the floor is clear; by the top threshold everything shows.
- **Items:** as in section 3.
- **Kimi's help:** as in section 4, each shown exactly while its state says so.
- **The TV and ring light** are dark unless something uses them (an action or `help.cameraSetUp`).

### 6. Mechanisms (for the builder)

- **Props:** named groups of rounded parts in the config, built by the existing shapes code. A held prop attaches to a hand anchor: a node named in the config for each model (the Blender Mando's `mixamorigRightHand` and `LeftHand`; the placeholder's arm pieces). Its place and turn in the hand are in the config. Kimi's carried props hang under her body.
- **Switchable furniture:** furniture parts can be named, and named parts can be built as their own sub-groups, so they can be shown, hidden, hinged or re-lit. That covers the TV screen (a canvas texture: a slow soft picture, a fast bright one, or off), the burner, the ring light, the camera light, the laptop, the fridge door (a new hinged part) and the shower water. Glow becomes a switchable setting instead of baked in. All of them default to off.
- **The fridge door** opens by nearness, like the front door: when Mando is near it during `eatFromFridge` or `cookMeal`, or Kimi during `prepMeal`. Inside is lit.
- **Particles:** a general emitter, anchored to a point in the room or on a character, with soft rounded shapes (spheres, and simple rounded shapes for "Z"s, hearts, stars and arrows). Kimi's mood particles move onto it.
- **New clips:** stir, scrub, wash, wipe, search, carry, walkCarry, sitTalk, vlog and type: ten in all, hand-keyed in `build_mando.py` like the eight existing ones (looping, in place, Mixamo bone names), with the GLB rebuilt. Breathing is added to lieDown if it doesn't already have it. The asleep face is a new painted shell, `faceAsleep`. The placeholder maps each new clip to its closest existing one, from a table in the config.
- **Event pops** come from new log entries only, once each, never from the backlog replayed on connecting.

### 7. The mock day

- Beats gain optional **state patches**: `set: { atStart?, atFinish? }` holding absolute values for `coins`, `apartment`, `help` and `items`. Their timing copies the simulation: his costs and the help he uses up apply at start; everything else, including all of Kimi's results, at finish.
- Beats gain an optional **real length**. Any beat a still is taken from must last long enough for the walk there plus every phase settled: about 20 s by default, and about 40 s for route actions.
- `checkScript` also checks that the state at the end of the day equals the state at the start, so the loop never drifts.
- The mock still decides nothing: it plays back what's written. Its header comment is updated.
- Each milestone adds the beats its work needs, so every review can watch it running. By the end the day plays every action of both, except the ones that can't be seen (`workShift` and `groceryRun` happen away).

## How we know it's done

1. **Tests (automatic):**
   - every action has a look;
   - every prop's hand anchor exists in both models;
   - the new clips exist in the GLB, loop and stay in place, like the existing clip tests;
   - each action's props, furniture reactions and effects are on exactly while it runs (and in its phase), and off after;
   - each state-driven prop follows its state field: the phone in each case of section 3, the controller, each piece of help, the plan's Sydney day, the mess thresholds;
   - routes and phases land at the right stop for the display time, including for a page opened mid-action;
   - display time never passes `until`;
   - in the mock, every action reaches its last stop or phase, including routes that run across several beats;
   - the mock's day ends where it started;
   - event pops don't replay from the backlog.
2. **The blind test (by a fresh reviewer, at the end):**
   - Stills are taken from the mock day with the Blender models, the history closed and bubbles hidden. Each one is taken once the character has settled, mid-action, and once per phase.
   - The camera is on the default camera's side, framing the room, no closer than the orbit allows (4 m), so the audience could get the same view. The four phone actions are also taken close up.
   - Left out because there's nothing to see: `workShift`, `groceryRun` and `wait`. Added: 3–4 decoy stills where nobody is doing anything.
   - The reviewer judges each still on its own, in shuffled order and with repeats allowed, naming the action from the list (or "nothing").
   - **The bar:** Mando and Kimi each at least 90% right. The only misses allowed are pairs named in advance as close: the phone actions at room view, and sleep against nap. The phone actions' close-ups must all be named right. Any other miss is fixed, and the test is taken again.
3. **Gate reviews:** each milestone below is reviewed against this document by a fresh reviewer (GO or FIX FIRST) before it's merged.

## Milestones

1. **1a: the foundation.** The display clock (`pace`), the look table and its tests, routes and phases, the phone and controller from `items`, held props and hand anchors, and the mock's state patches and real lengths. Uses existing clips only.
2. **1b: the room reacts.** Switchable furniture (TV picture, burner, ring light and camera light, laptop, fridge door, shower water, sink) with the TV and ring light dark by default, and the general particle emitter, with Kimi's mood particles moved onto it.
3. **2: Mando's clips and face.** The ten new clips and the asleep face in Blender, the placeholder's mapping, and every Mando look switched to its real clip. (Doesn't depend on 1b.)
4. **3: Kimi's looks.** Scribble, fuss, carry, zip, lean-in, and the talking actions' body language; her props while working and her lasting results from `help`.
5. **4: the room's state and finishing touches.** Mess clutter, the prepped-meal box, the moving-out box pile, then the event pops.
6. **5: the full mock day and the blind test.**

## Not shown

- What the content idea, plan or note says: the history panel already shows her words.
- Which videos he filmed: `unpostedVideos` exists, but a pile of tapes would be a guess at what it means.
- Where exactly a hidden item is: the state only says `hidden`.
- **Deferred:** props he carries home (a pizza cap after a shift, grocery bags after shopping). They'd show for a few seconds and make no action easier to read.
- **Cut:** a count of the fridge's meals as containers. The door opening, the lit inside and the prepped-meal box carry the meaning.

## Left to the builder

The exact shapes, sizes, positions, colours (from the palette in `art-style.md`), timings, how many particles, the clutter items and their thresholds, and the route stops' spots. All of it goes in the config.

## Decisions made with the reviewer (the author is away; recorded in `docs/decisions.md`)

- Approach B: looks, not labels. Soft 3D comic particles are allowed, only on top of a pose that already reads.
- A viewer-only display clock (`pace` and `until` on the viewer's `WorldUpdate`), each source saying how far it may run.
- The look table replaces the five scattered action tables.
- Routes may show Mando outside the room the state names, only for `deepClean`, `searchForItem` and `movingOut`.
- The phone and controller follow `items` and the simulation's real cases. Hidden means shown nowhere. The phone rests on the nightstand or couch arm while he lies down.
- The TV and ring light are dark unless something uses them.
- The mock gains state patches timed like the simulation, and must end the day where it started.
- The placeholder gets no new clips.
- The success bar: the blind test, at 90% each for Mando and Kimi, with only the named close pairs allowed as misses.
