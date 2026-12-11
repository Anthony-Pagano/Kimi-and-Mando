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
| sleep, nap | Lying down, eyes open, with the same face as when awake |
| Kimi: leaveNote, makePlan, prepareContentIdea, setUpCamera, layOutWorkStuff, prepMeal, hideController | She flies to a spot and hovers. Nothing appears, and nothing she did stays behind |
| Kimi: tidyApartment | She wanders |
| Kimi: talking actions (talk, encourage, guilt trip, past failures) | Identical: she hovers by him and turns to him |
| The world's state | The phone is always in his hand, even when Kimi has hidden it. There's no controller, mess, note, plan, laid-out clothes or prepped meal to see |

## Goals

1. **Every action has its own look.** For each of Mando's 21 actions and Kimi's 14, there's a pose or movement, plus things in hand and things that change in the room, that tell it apart from the others.
2. **The room shows what the world says.** Where the state records it, you can see it:
   - Kimi's help: the note, the plan, the content idea, the camera set up, the work clothes by the door.
   - The items: where the phone and controller are, or that they're gone.
   - The mess.
   - The fridge's meals and prepped meals.
3. **Readable at a glance.** With the camera framing the room, someone who knows the list of actions can name the action from a still picture (see "How we know it's done").
4. **Both models.** The Blender Mando and Kimi get the full look. The placeholders keep working, with simpler looks where needed.

## Non-goals

- New actions, or changes to what actions do. The simulation and the protocol are unchanged.
- A following camera, sound, or the scoreboard.
- Realistic animation. The toy style stays, and clips are short hand-keyed loops like the current ones.

## Anti-goals (a failure even if it "works")

- **Labels instead of looks.** No floating text or emoji badges standing in for the action: it must look like the action. (The history panel and bubbles stay as they are.)
- **The viewer deciding things.** Everything shown comes from the state, the log, or the current action and how far through it is. The viewer never decides that the mess went down, that the phone was found, or anything else the world didn't say.
- **Showing what isn't so.** Something that stays in the room (a note, the clothes, clutter, the phone on a table) shows exactly when the state says it's there. An action's props show only while the action runs.
- **Breaking the art style.** Only soft, rounded, matte toy shapes, in palette colours. Effects use soft particles like Kimi's smoke.
- **Anything that costs money.** Blender, code and free assets only.

## Constraints

- Stay inside `packages/viewer`, with decisions in the Viewer section of `docs/decisions.md` and progress in its Frontend section.
- Every number is in `src/config/visuals.ts`; the Blender scripts keep their model measurements at the top, as now.
- The shared types are used unchanged. If something can't be shown without new state, it's listed under "Not shown", not invented.
- Updates can be far apart: an action is announced once and its state comes again only on later updates. Anything timed within an action (phases, routes) works from the action's `startedAt` and `endsAt` and the game clock the viewer already keeps, not from update timing.
- Tests run in Node: the parts that decide what shows are pure functions of the state, the action and the time, so they can be tested without drawing.

## Approaches considered

- **A. New clips only.** Give each action its own Mando clip and Kimi motion, with no props and no room changes. The cheapest, but cooking and dishes are both "arms move at a counter", the four phone actions stay identical, and nothing Kimi does leaves a trace.
- **B. Clips plus props plus room reactions (chosen).** Adds the things that make an action readable at toy scale: a pan on a glowing stove, a controller and a lit TV, falling water and steam, a note on the table. It also adds state-driven props, so the room keeps what happened. It's more work, but most of it is one reusable mechanism (props built from rounded parts, as the furniture already is) plus a table.
- **C. An icon above each character.** The cheapest and the most unambiguous, but it is exactly the anti-goal: it labels the action instead of showing it.

B was chosen with the reviewer while the author is away: it's the only one that meets "looks like they're doing it". Recorded in `docs/decisions.md`.

## The design

### 1. One "look" table per character

The config gets a table saying how each action looks. It replaces the scattered `actionSpots`, `phoneActions`, `stayActions`, `clips.forAction` and `kimiActionSpots`, which move into it. For each action it says:

- **where:** a spot as now, or a **route**: a list of stops he works through in turn, spending an equal share of the action at each.
- **clip:** the animation; a route stop can have its own.
- **holds:** props in his right hand, left hand or both. Each prop is rounded parts in the config, like furniture.
- **room:** furniture reactions while the action runs: the TV picture, the stove burner, the shower water, the ring light, the laptop, the fridge door…
- **effects:** soft particles (steam, water drops, bubbles, sparkles, "Z"s), using the same particle machinery as Kimi's smoke.
- **phases (optional):** parts of the action by fraction of its time, each with its own clip, props and room. For example, ordering takeout is the phone for the first two thirds, then eating from a box.
- **face (optional):** a face that overrides the mood, used for sleeping.

A test checks that every action in `MANDO_ACTIONS` and `KIMI_ACTIONS` has an entry, so a new action can't be forgotten.

### 2. Mando's actions

| Action | Where | Clip | Holds | Room and effects |
| --- | --- | --- | --- | --- |
| cookMeal | stove | **stir** (new): right arm stirs in circles, a glance into the pan | spatula (right) | pan on the burner; the burner glows; steam puffs |
| doDishes | sink | **scrub** (new): both hands scrub at the basin | plate and sponge | tap water, soap bubbles |
| shower | shower | **wash** (new): scrubbing his head and arms | none (phone put away) | water falling from the shower head, steam |
| deepClean | route: one cleaning stop per room (bedroom, bathroom, kitchen, living area) | **wipe** (new): circular wiping, a bend | spray bottle (left), cloth (right) | sparkle puffs where he wipes |
| searchForItem | route: a search stop per home room he isn't in yet, about 3 in 15 minutes | **search** (new): bends, lifts and looks, turns his head | none | none |
| movingOut | route: back and forth between rooms and the box pile by the front door | **carry** (new): walking and standing with a box held in both arms | cardboard box | a growing stack of cardboard boxes by the door while it runs |
| filmContent, bedroom | desk stool | **sitTalk** (new): seated talking to camera, with hand gestures | none | ring light on; the camera's red light on |
| filmContent, living area | livingFilm | **vlog** (new): standing, phone held up at arm's length, gesturing with the other hand | phone up (right) | none |
| lateNightGrind | desk stool | **type** (new): seated, typing | none | an open laptop on the desk, its screen glowing |
| gamingMarathon | couch | sitGaming | controller (both) | TV shows a fast, bright game picture |
| watchTv | couch | sit (a slow lean back) | none | TV shows a slow, soft picture |
| eatFromFridge | kitchen stool | eat | plate of food; a blue-lidded box if `boosts.preppedMeal` | the fridge door opens for the first moments |
| eatInstantNoodles | kitchen stool | eat | noodle cup and chopsticks | steam from the cup |
| orderTakeout | room's phone spot | phases: sitPhone for 2/3, then eat | phone, then a takeout box | the phone screen shows a food picture |
| scrollPhone | phone spot | sitPhone (thumb flicks) | phone | the screen shows a scrolling feed |
| postContent | phone spot | sitPhone | phone | the screen shows an upload arrow. When the `contentPosted` event comes, a pop above the phone: a few hearts for decent, a burst of hearts and stars for viral, a small grey puff for a flop |
| checkFollowerStats | phone spot | sitPhone | phone | the screen shows a little bar chart. When the `statsChecked` event comes, a pop: up-arrows if `gained > 0`, a grey puff if not |
| talkToKimi | stays | talk, turned to Kimi | phone | none |
| sleep, nap | bed / couch | lieDown, with slow breathing | none | **asleep face** (eyes closed); a blanket over him in bed; drifting "Z" puffs |
| workShift, groceryRun | away | as now | none | **coming home:** after a shift he walks in wearing a pizza-shop cap; after a grocery run, carrying two grocery bags. These "carry-in" props show from the door until he reaches his next spot |

**The phone, in general:** the art style says it's "almost always in his claws". It's in his right hand when `items.phone` is `withMando` and the action doesn't need his hands (cooking, dishes, cleaning, gaming, shower, eating and sleeping put it away). If it's in a room, it lies on that room's phone rest (a surface spot in the config). If it's hidden, it shows nowhere.

### 3. Kimi's actions

She has no rig. Her looks are motions added to her procedural animation, plus props and lasting results.

| Action | Where | How she moves | What it leaves (shown while the state holds it) |
| --- | --- | --- | --- |
| leaveNote | kitchen table | **scribble:** dips low over the table, head bobbing, a tiny pencil under her | a paper note on the table, with a blue edge (`help.note`) |
| makePlan | desk | scribble | a sheet with a checklist drawn on it, on the desk (`help.plan`) |
| prepareContentIdea | desk | scribble, then a hop | a sticky note with a little lightbulb drawn on it, on the desk lamp or ring light (`help.contentIdea`) |
| setUpCamera | camera | **fuss:** circles the camera and ring light, nudging | the ring light softly on and the camera turned to the stool (`help.cameraSetUp`) |
| layOutWorkStuff | by the front door | **carry:** brings the folded clothes in under her and sets them down | a folded uniform with the pizza cap on top, by the door (`help.workStuffLaidOut`) |
| prepMeal | fridge | fuss at the fridge, carrying a box in | the fridge door opens while she's there. With the door open you see meals as small containers, and prepped meals with blue lids, counted from `apartment.fridge` |
| tidyApartment | route: a stop in each room | **zip:** quick hops between stops with sparkle puffs | none of its own: the clutter follows `apartment.mess` |
| hideController | phases: to the controller, then to the couch cushions | carry: the controller under her | the controller gone (`items.controller` is `hidden`) |
| hidePhone | phases: to the phone, then to a hiding spot nearby | carry: the phone under her | the phone gone (`items.phone` is `hidden`) |
| talkToMando | beside him | as now: turned to him, a curious tilt | none |
| encourageOrPraise | beside him | a happy flutter: a little loop and fast wings, with soft hearts | none |
| guiltTrip | beside him | turned half away, wings folded, a slow look back at him, tail swishing | none |
| bringUpPastFailures | beside him | low and slow, head down, a small grey cloud above her | none |
| wait | beside him (or wandering) | as now | none |

Her mood particles (smoke and flame) stay on top of all of these.

### 4. The room follows the state

- **Mess:** clutter in the config, each item at a spot with a mess level at which it appears: clothes on the floor, takeout boxes, cans, a stack of dirty dishes by the sink. At mess 0 the floor is clear; by 100 every item shows. Built from rounded parts like everything else.
- **Items:** the controller sits on the coffee table when `items.controller` is `livingArea`, and is in his hands while gaming. Another room puts it on that room's rest spot; `hidden` shows it nowhere. The phone is as in section 2.
- **Kimi's help:** as in section 3, each shown exactly while its state field says so.
- **The TV and ring light** no longer glow all the time: they're dark when nothing uses them.

### 5. Mechanisms (for the builder)

- **Props:** named groups of rounded parts in the config, built by the existing shapes code. A held prop is attached to a hand anchor: a node named in the config for each model (the Blender Mando's `mixamorigRightHand`/`LeftHand`; the placeholder's arm pieces). Its position and turn in the hand are in the config. Kimi's carried props hang under her body.
- **Furniture reactions:** each reacting piece of furniture gets named parts the look table can switch: the TV screen's picture (made in code, a canvas texture), the burner's glow, the ring light's glow, the camera's light, the fridge door's hinge, the laptop. Their default is off.
- **New clips:** stir, scrub, wash, wipe, search, carry, sitTalk, vlog and type. They're hand-keyed in `build_mando.py` like the eight existing ones (looping, in place, Mixamo bone names), and the GLB is rebuilt. Sleeping gets slow breathing if lieDown doesn't already have it. The asleep face is a new painted face shell, `faceAsleep`. The placeholder gets simple stand-ins for the new clips in the config, or, where that's not worth it, the closest existing clip; the table of which is in the config.
- **Routes and phases** are worked out from the action's `startedAt`/`endsAt` and the game clock, so a page opened mid-action lands at the right stop. Walking between route stops uses the existing path finding.
- **Event pops** (posting and stats) come from the log entries, once each, and never for the backlog replayed on connecting, matching how bubbles work today.

### 6. The mock day

The made-up day is extended so it plays every one of Mando's and Kimi's actions at least once, including the hiding actions, `searchForItem` with the item found, `movingOut`, `orderTakeout` and `eatInstantNoodles`. Its beats carry the state changes that go with them (mess, fridge, help, items, coins) as script data, as the mock already does for rooms and actions. The mock still decides nothing: it plays back what's written. This lets everything be seen and tested without the server.

## How we know it's done

1. **Tests (automatic):**
   - every action has a look;
   - every prop's hand anchor exists in both models;
   - the new clips exist in the GLB, loop and stay in place, like the existing clip tests;
   - each action's props, furniture reactions and effects are on exactly while it runs (and in its phase), and off after;
   - each state-driven prop follows its state field, including the phone and controller in each location and the mess thresholds;
   - routes land at the right stop for the time, including for a page opened mid-action;
   - event pops don't replay from the backlog.
2. **The blind test (by a fresh reviewer, at the end):**
   - For every action, a still is taken from the mock day, with the history closed and the bubbles hidden. The camera frames the room the action is in (a "room view" set by the screenshot script, not part of the page).
   - The four phone actions are also taken close up, framing his head and hands.
   - The reviewer sees the pictures numbered in shuffled order, with the list of action names, and names each one.
   - **The bar:** at least 90% right overall, and every miss either fixed or recorded with a reason in the plan.
   - At the page's default camera, the room-level cue (stove glow, water, TV picture, ring light, "Z"s, the note) must also be visible.
3. **Gate reviews:** each milestone below is reviewed against this document by a fresh reviewer (GO or FIX FIRST) before it's merged.

## Milestones

1. **Foundation:** the look table and its tests; props and hand anchors; furniture reactions (TV, stove, ring light, camera light, fridge door, laptop, shower water, sink); phases and routes; the phone and controller from `items`; the TV and ring light dark by default. Uses existing clips only.
2. **Mando's clips and face:** the nine new clips and the asleep face in Blender, the placeholder's stand-ins, and every Mando look switched to its real clip.
3. **Kimi's looks:** scribble, fuss, carry, zip, and the talking actions' body language; her lasting results from `help`.
4. **The room's state:** mess clutter, the fridge shelves, carry-in props after a shift or a grocery run, event pops, and the moving-out boxes.
5. **The mock day and the blind test.**

## Not shown (no state for it)

- What the content idea, plan or note says: the history panel already shows her words.
- Which video he filmed: `unpostedVideos` exists, but a pile of tapes would be a guess at what it means. Left out.
- Where exactly a hidden item is: the state only says `hidden`, so a hidden item shows nowhere rather than in a guessed spot.

## Left to the builder

The exact shapes, sizes, positions, colours (from the palette in `art-style.md`), timings, how many particles, which clutter items there are and their thresholds, and the route stops' exact spots. All of it goes in the config.

## Decisions made with the reviewer (the author is away)

- Approach B: looks, not labels.
- The look table replaces the five scattered action tables.
- The phone and controller follow `items`, and hidden means not shown anywhere.
- The TV and ring light are dark unless something uses them.
- The success bar is the blind test at 90%, with misses fixed or explained.
