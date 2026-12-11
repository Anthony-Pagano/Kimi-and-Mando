# Round 3: Kimi's looks

Refines milestone 3 of `packages/viewer/plans/2026-12-12-viewer-actions-design.md`. It assumes round 2's layout and camera (`2026-12-12-viewer-looks-mando.md`). Poses were tried on the real Kimi model on the studio page, in the browser only, and judged from the default camera at 1920 × 1080.

## What's wrong today

- **13 of her 14 actions are one of two pictures.** The four talking actions, `wait` and `hidePhone` are the same: beside him, facing the way he faces. Seven more are a still hover at 1.25 m, about half a metre above what she's meant to be doing. (`tidyApartment` wanders.)
- **She's tiny**: about 30 px tall at 1920 × 1080, and still only 35–40 px after round 2. Wing and head details can't carry an action. Where she is, how she tilts, and what she holds can.
- **She hides his face, or he hides her.** She keeps to his left shoulder and turns with him, so as he turns she passes in front of his face or behind his head. When he faces away, her bubble's tail points at **his** head, so her words look like his.

## How it fits `kimi-motion.ts`

Today the animator sets the body, head, wings and tail outright every frame. Add one thing: a **gesture**, a named set of offsets added on top, eased in and out with `blendRate`. Each is pure maths from time (and how far through the action she is), so it can be tested in Node.

A gesture may set: body pitch and roll, head nod, turn and tilt, wing lift, wing fold and wing speed, tail, an offset to her place (for circles, dips and loops), and what she carries.

Keep the rule that body and head are set outright: add the gesture to the final number, never to the stored rest pose, or it drifts. While a gesture runs, it replaces the "look at him" head turn unless it says otherwise.

## Order of work, by how much it helps

### 1. Her place beside him (helps every minute of the show)

Replace `shoulderOffset` (which turns with him) with a place fixed by the **default camera's** right-hand side: from his head, 0.60 m along (0.81, 0, -0.59), and 0.2 m down. When he lies down, 0.15 m up.
- She's then always to the right of his head on screen, never in front of his face or behind him. Tried with gaming, vlogging, stirring and sleeping: clear in all four.
- Her bubble grows right and his grows left, so they stop crossing.
- Keep it fixed: don't follow the live camera, or she'd slide about as someone drags the view.
- Likely mistake: putting her nearer than 0.5 m, where she touches his gesturing left hand.

Check: in default-camera stills of every Mando spot, his face and all of Kimi are visible, and neither overlaps the other.

### 2. The four talking actions

All at the place above, for the whole action. Angles in degrees; "towards him" means facing him.

| Action | Pose | Movement | Extra |
| --- | --- | --- | --- |
| talkToMando | faces him, leaning in (pitch 14), head up a little (-6), wings half up | head bobs 8° at 1.5 a second in bursts: 1.2 s on, 0.5 s off; drifts 5 cm closer on each burst | none |
| encourageOrPraise | higher (+0.10 m), leaning back (pitch -10), wings wide (+35), roll 10 | wings at twice the speed; a small upright loop (radius 0.10 m) every 2.5 s | 3 pink hearts, 0.10–0.15 m across, rising |
| guiltTrip | body turned **away** from him (its back three-quarters to him), head looking back over her shoulder at him (turn 70), wings folded flat (-45, fold 30) | tail swishes slowly, ±25 at 0.5 a second; every 3 s the head turns away for 0.6 s, then back | none |
| bringUpPastFailures | lower (-0.20 m), half turned to us, pitch 14, head down (nod 26), wings drooping (-35) | sinks 4 cm with each slow sigh, every 2 s; wings at half speed | grey cloud, 0.25 m wide, 0.15 m above her |

- What makes them read: height and direction. Praise is high and open, talk is level and leaning in, guilt is turned away, failures are low and bowed.
- Likely mistake: giving all four the same distance and height and leaving the difference to the head. Her head is under 20 px wide, so it can't do it.
- Wings: today's beat swings ±35°. In guilt and failures cut the swing to ±8°, or "folded" never shows.

Check: four stills side by side, hearts and cloud hidden. A fresh person tells all four apart.

### 3. Writing: leaveNote, makePlan, prepareContentIdea

**Scribble gesture**: she comes down to her work. Her feet are 0.12 m above the surface (now about half a metre). Body pitch 35–38, nod 8, wings half up. A pencil 0.16 long under her, slanted 35°. Her place traces small strokes: 5 cm side to side, 3 times a second for 1 s, then a 0.4 s lift and a look at it.

| Action | Where she works | While writing | What stays (from the state) |
| --- | --- | --- | --- |
| leaveNote | kitchen table, [3.5, -3.32], facing 25 | paper lying flat, 0.22 × 0.16 | a **standing** folded card, 0.24 wide, 0.17 tall, blue bottom edge, turned 35° |
| makePlan | desk, the end nearest us, [-1.5, -1.95] | white sheet | a white sheet **standing** on a little clip, 0.28 × 0.22, 3 blue lines, facing 36° |
| prepareContentIdea | same desk end (0–0.6), then to the ring light (0.6–1) | yellow square | the yellow square, 0.16, stuck to the ring's top right |

- Why standing: paper lying flat is seen at 31° and shrinks to a sliver. Upright and turned to 36°, it's twice as big.
- Why the near end of the desk: at the far end the ring light covers it (tried).
- Plan against idea: white with blue lines, against plain yellow and carried away.
- Likely mistake: scribbling from flying height. The gap between her and the paper is the first thing the eye sees.

Check: default-camera stills at 0.4 (she's over the paper, pencil touching it) and afterwards with `help=note`, `plan`, `contentIdea`. Each result can be pointed at without zooming.

### 4. Carrying: layOutWorkStuff, hideController, hidePhone

**Carry gesture**: the load hangs 0.06 below her feet. Body pitch -8 (leaning back from the weight), nod 15 at it, wings +30 and 1.5 times as fast, the bob twice as deep, flying at 0.7 of her speed.

- **layOutWorkStuff** phases: 0–0.15 she picks the pile up in the bedroom (its edge by the bed, [-3.0, -1.3]); 0.15–0.8 she carries it across; 0.8–1 she sets it down and gives it two little pats. It stays at **[4.5, 3.35]**, turned 30°. Not by the door at [4.9, 2.1]: the door hides that spot from the camera.
  The pile: folded dark trousers on a red-orange shirt (0.36 × 0.28 × 0.18) with the pizza cap on top, 0.22 wide, a yellow badge on its front. Make the cap too big: it's what says "work".
- **hideController**: 0–0.35 down to the coffee table, look left, look right (head ±40, 0.4 s each); 0.35–0.8 carry it to the couch; 0.8–1 dive behind a cushion (0.25 m down, tail up) and come back without it.
- **hidePhone**: the same, from the nightstand or couch arm. He's always asleep, so she moves at half speed with her wings down to 1.5 beats a second: tiptoeing. End behind the pillow, or behind the couch arm.
- The sneaky look left and right is what separates "hiding" from "carrying".
- The thing disappears from its place when she lifts it, and from her when the last phase starts. Afterwards only the state decides.
- Likely mistake: both shown at once, one on the table and one under her.

Check: a 5-frame strip of each: there, lifted, carried, hidden, empty-handed.

### 5. Fussing: setUpCamera, prepMeal

**Fuss gesture**: short hops between 3–4 points round the thing, 0.5 s moving and 0.5 s stopped, always facing it. On each stop a small poke (5 cm forward and back, nod 10).

- **setUpCamera**: points in front, right, above and left of the ring light, 0.35 m out. Phases: ring off until 0.5; it flickers on at 0.5; the last quarter she backs off 0.5 m and tilts her head at it, pleased. After: ring softly lit, while `help.cameraSetUp`.
- **prepMeal**: the fridge door is open all the while. She goes between the fridge and the island, [1.0, -1.95], at counter height, working on a box with a blue lid. The lid goes on at 0.7, then she carries it back (the carry gesture).
- Likely mistake: smooth orbiting, which looks like idle flying. The stops and pokes are the "work".

Check: 4 frames 0.5 s apart show her in at least 3 places, facing the thing in each.

### 6. tidyApartment

**Zip**: a route with two stops in each room at floor height (0.35 m). Dash between them at twice her speed, stretched along the flight, then 1.5 s of scrubbing on the spot: small fast circles of 0.12 m, a yellow cloth under her, and sparkle puffs. Then she looks at it and goes on.
- It must not look like wandering: she's **low**, fast, and stops to work.
- Don't make clutter vanish as she passes: the state says when the mess changes.

Check: a 6-frame strip over 6 s: low in every frame but the dashes, cloth visible, at least 2 stops.

### 7. wait, and no action

As today, at her new place. Add only a slow look round (head ±20 every 6 s) so she looks awake.

## Sizes and colours

All from her palette in `art-style.md`. Nothing she holds or leaves should be under 0.14 m across: at the default view that's about 14 px. Nothing here needs a change to her Blender model.

## Tests

- Each gesture returns to zero offset when it ends, and her volume stays the same.
- Her place beside him is 0.60 ± 0.02 m from his head for every spot and pose.
- Each result shows exactly while its state says so; what she carries shows only in its phase.
- A page opened in the middle of an action starts in the right phase.
- Every `KIMI_ACTIONS` entry names a gesture (or says "none").

## Changes from the agreed design, and why

1. Her place is fixed to the default camera's right, not to his shoulder: she and his face stop hiding each other.
2. The note stands up instead of lying flat; the plan and note are bigger and turned to us.
3. The work clothes lie at [4.5, 3.35], not right beside the door, which hides them.
4. prepMeal uses the island as well as the fridge. At the fridge alone she's in front of the open door, hiding the light inside.
5. tidyApartment gets a cloth and works at floor height.

## Out of scope

What her notes say, mess clutter (milestone 4), changes to her model or face, arms that reach, her mood smoke and flame, sound.
