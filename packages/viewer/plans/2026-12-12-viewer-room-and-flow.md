# Round 4: how he gets there, and the room he lives in

Refines milestone 4 of the design and adds movement (backlog 4, 6, 8 and 11). Build it on top of both finished branches (Mando's clips and Kimi's looks).

I played the whole mock day with the new clips (`viewer-actions-look` at c2854eb) and measured every walk. The movement changes, clutter, boxes, light and one pop were tried in the browser only. "Not tried" is marked where it applies.

- `pictures/7-moving-today.png`, `8-moving-tried.png`: the same moments, today and tried
- `pictures/9-clutter-and-boxes-tried.png`, `10-time-of-day-tried.png`, `11-pops-tried.png`
- `flow-tried.mjs.txt`: my working try-out of part 1 (walker, hops, the walk's leg maths). Rough code: copy the numbers and the idea, not the style.
- `room-tried.mjs.txt`: the shapes, places and light values of parts 2 and 3
- The scripts that play the day and measure the walks are in the scratchpad: `shots/finder-flow.mjs`, `shots/finder-flow-measure.mjs`, `shots/finder-flow-strip.mjs` and `lab/an.py`

## What's wrong today, measured over one mock day

- **His feet skate.** The foot on the floor should stand still. It moves at 0.53 m/s (the middle value) while he walks at 0.8. Cause: the clip's keys ease in and out, so each foot stops and starts while his body glides. At full stride both feet are also 3–5 cm off the floor.
- **He walks into his seats.** He walks face first into the couch, spins round **inside the cushions**, then sinks. Getting up from bed he rises through the mattress and walks out through the bed frame.
- **He starts and stops like a machine.** Full speed on the first frame, moving before he has turned (up to 1.2 s a trip facing more than 30° away from where he's going), hard corners.
- **He spends 209 s of the 772 s day walking.** Shower: 12.3 of 20 s. Noodles: 11.5 of 20 s. Eating from the fridge: 20 of 30 s.
- **He goes empty-handed.** He gets food from the fridge and walks to the table with nothing; the plate appears as he sits. The mop vanishes between rooms.

## Part 1. He goes somewhere to do something (about 65 minutes; do this first)

### 1.1 A walk with planted feet

In `build_mando.py`, replace the hand-written `walk` with keys **worked out** by a small function, 24 a loop, with straight lines between keys (`LINEAR`, not `BEZIER`, for these clips only).

| Setting | Value |
| --- | --- |
| Loop | 0.8 s |
| Each foot on the floor for | 56% of the loop |
| Stride (how far a foot travels back while down) | 0.42 m |
| So the clip's own ground speed | 0.42 / (0.56 × 0.8) = **0.94 m/s** |
| Swinging foot | lifts 5.5 cm; toes up 14° on landing, heel up 28° on leaving |
| Hips | 5.2 cm lower than standing, bobbing ±1.2 cm, swaying ±2.2 cm |
| Body | leans 4° forward, rolls ±4°, twists ±6°; head undoes most of it |
| Arms | swing ±24° against the legs |

- For each key: where the ankle should be, then the hip and knee angles that put it there (two bones, one triangle). The foot turns back by the same amount, so the sole stays flat. The maths is in `flow-tried.mjs.txt`, `makeClips`.
- `walkCarry` uses the same legs with the box arms it has now.
- Add `turnStep` (0.5 s): stepping on the spot, stride 0, feet lifting 5 cm. He plays it while turning without moving.
- Clip speed = his speed now ÷ 0.94, never under 0.3. Put the 0.94 in `visuals.ts` beside the walking speed.
- Blend walk and `turnStep` over 0.18 s; everything else stays near 0.4 s.

**Design change:** walking speed 0.8 → **1.0 m/s**, turning 240 → 300° a second. For legs of 0.39 m, 1.0 is still an easy walk, and he does more.

Likely mistake: leaving `BEZIER` on. The feet then stop and start again, which is today's bug.

### 1.2 Starting, stopping and corners (`walker.ts`)

- Speed up and slow down at 2.4 m/s².
- More than 50° off the way he's going: turn on the spot first. Under that, walk at speed × cos(angle off).
- Round each corner with a curve that starts up to 0.35 m before it, at most half of either leg. Check points along the curve with `grid.isFree`; if one isn't free, halve the curve and try again, down to a sharp corner.
- Merge points closer than 0.12 m. Today's routes have many 2–3 cm legs, which cause twitches.

### 1.3 Hop on, hop off (replaces sinking into seats)

His seats are higher than his hips (0.57 against 0.45), so a little hop is the honest way up, and suits a toy.

- **On:** walk to a point 0.5 m out from the seat, on the line from `from` to `at`. Turn to the seat's facing, so his back is to the couch. Then hop: 0.7 s, of which the first 22% is a 5 cm crouch, then an arc 9 cm above the straight line. The sitting clip starts blending as he crouches.
- **Off:** the same backwards, without the crouch. He only starts turning once his feet are down.
- **Bed, and lying on the couch:** hop on *sitting* with his back to it, 0.2 m out from where he'll lie. Then lie back over 0.6 s, turning to his final facing. Getting up: sit up (0.6 s), then hop off.
- Standing spots (stove, sink, shower) keep walking in as now.
- A new action in the middle of a hop: finish the hop, then go.
- The first update still places him straight in his seat.

Tried on the couch, bed and kitchen stool: all three read. Not looked at: toilet, desk stool, bed edge, lying on the couch. The desk's `from` is 1.09 m away, so he walks the first 0.6 m; check he clears the bed.

### 1.4 He takes things with him

Looks table only, apart from one new setting (what he holds after a stop on the way).

| Action | Change |
| --- | --- |
| eatFromFridge | from the fridge to the stool: `walkCarry`, the plate (or the prepped box) in front of him |
| cookMeal | from the fridge to the stove: `walkCarry` with the plate of food; it's gone once he's stirring |
| deepClean | the mop goes with him between rooms, upright in his right hand |
| gamingMarathon | he picks the controller up as the hop starts, while he's beside the table, not after he's seated |
| movingOut | see 2.2 |

- Anything that appears in his hands grows from 0 to full size over 0.18 s, and shrinks the same way.
- The blanket slides up over 0.5 s; today it appears in one frame.
- When he wakes, the "Z"s fade within 0.4 s. Today they hang over the bed after he has left it.

### 1.5 Time to see what he's doing

In the mock only, give a beat enough real seconds for the walk plus about 12 s of doing. With 1.1–1.3 in, that means `realSeconds` 24 for `shower` and `eatInstantNoodles`, and 32 for `eatFromFridge`. The rest are fine.

### Checks for part 1

1. Run `node finder-flow-measure.mjs out.json` in `shots/` (it uses port 5199; set `BASE=` for another), then `python3 ../lab/an.py out.json`. On the try-out the standing foot's speed fell from 0.53 to **0.15 m/s**, and walking from 209 to 176 s. Pass: 0.2 m/s or less.
2. Test on the GLB: through `walk`, the lower foot's height stays within 1 cm of the floor, and its backward speed is within 15% of the clip's ground speed while it's flat.
3. Test on the walker: outside a hop, he never moves more than 50° away from his facing; he's at rest at both ends; rounded routes between all pairs of spots stay free.
4. Test on the director: at no moment between leaving a spot and settling in the next is he inside the couch or bed at floor height.
5. Strips of 10 frames, 0.17 s apart, for **every** seat, on and off, from the default camera. No frame with his legs through furniture.

## Part 2. The room remembers (about 35 minutes)

### 2.1 Mess

Eight small heaps, each its own piece, all off the walking routes. Each shows at its mess level **or more**, read from `apartment.mess` and nothing else.

| Shows at | What | Where (x, z) |
| --- | --- | --- |
| 8 | stack of dirty plates, a red mug on top | island, right of the sink (2.24, -1.97) |
| 14 | open takeout box and a lid | rug, right of the coffee table (1.72, 1.95) |
| 20 | crumpled teal shirt | bedroom floor (-4.55, -0.75) |
| 27 | three cans, one on its side | in front of the couch's near end (0.4, 3.3) |
| 36 | pink towel | by the shower (-3.9, 1.35) |
| 48 | open pizza box, a pizza in it | front of the living area (2.15, 3.6) |
| 62 | laundry heap: khaki, coral, teal | by the bed (-5.1, -1.5) |
| 78 | full rubbish bag | beside the fridge (5.2, -2.85) |

- Why these levels: the mock day runs from 6 to 24, so the first three come and go within it. After `deepClean` (6) the floor is clear. The world's own words are "messy" above 50 and "filthy" above 80.
- Places: I mapped the routes between all pairs of spots. The middle of every floor heap, and of the box pile, is 0.4 m or more from any route, and in view from the default camera.
- Add them to `walkThrough`, so they never change his routes.
- The bag must be **pale lilac-grey (#C3BBD0), squashed, with two ears**. My first one, round and dark with a knot, looked like a cartoon bomb.
- When one appears or goes, scale it over 0.3 s.

### 2.2 Moving-out boxes

- Two boxes by the front door at (5.02, 3.58), clear of the door's swing, his `boxPile` spot and the work clothes: 0.6 × 0.42 × 0.46 with 0.46 × 0.36 × 0.4 on top, each with a strip of tape.
- One box lands each time he gets to `boxPile`. The box leaves his arms as it appears on the pile, and he stands empty-handed until he goes back for the next.
- This is what makes it read as moving out. Today he stands there holding a box he never puts down.

### 2.3 Prepped meal

While `fridge.preppedMeals > 0`, a white box with a blue lid on the fridge's middle shelf, at the front. It's seen when the door is open. Use the colours of Kimi's finished meal. Not tried.

### Checks for part 2

1. Tests: at mess 0 nothing shows; at each level exactly the listed pieces do; at 80 all eight. The middle of each floor piece is at least 0.35 m from every route.
2. Stills at mess 6, 24 and 80 from the default camera. Each heap can be named by someone who hasn't seen the list.
3. `movingOut` at 0.2, 0.45 and 0.95: no box, one box, two boxes.

## Part 3. Time of day (about 25 minutes)

From the shown game time, in Sydney. Blend between these, and hold the last one until the next:

| | Night (20:00 to 05:30) | Dawn (06:30) | Day (08:30 to 16:30) | Evening (18:30) |
| --- | --- | --- | --- | --- |
| Background and fog | #565A86 | #F3E0D8 | as now | #F0CFB4 |
| Sky light | #B6C2F2 | #FFEBE2 | as now | #FFE2CC |
| Ground light | #7F78A2 | #D0BAC2 | as now | #CDADA6 |
| Soft light strength | 1.15 | 1.2 | 1.3 | 1.15 |
| Main light | #B4C6FF, 0.9 | #FFCFAE, 1.7 | as now, 1.8 | #FFB278, 1.8 |
| Main light from | -6, 10, 7 | -10, 7, 5 | -6, 10, 7 | -10, 6, 6 |
| Lamps | 1 | 0 | 0 | 0.6 |
| Window | #39406E | #FFD3C4 | #BFE3F2 | #FFB78A |

- **Lamps:** the nightstand lamp (warm light, strength 2, reach 4) and a small new lamp on the low wall behind the couch at (-1, 2.75), strength 2.6, reach 4.5. Both stand behind him, so neither can hide him.
- While he's asleep or out, only the nightstand lamp is on.
- **Window** on the empty back wall at (2.5, -3.9), 1.3 × 0.9, centre 1.45 high. It shows the time even in a small picture, and fills the bare wall (backlog 10).
- A wall lamp over the island at (0.95, -3.86), 1.5 high, looked good but too bright at strength 3. If you add it, use 1.8.
- Switch lamps like the TV's light: one that's off isn't drawn, and `warm-up.ts` knows about it.
- At night he must stay easy to read. These values keep him so; my first, darker ones lost his face on the couch.

### Checks for part 3

1. Stills at 06:30, 12:00, 18:30 and 22:00. His face reads in all four, on the couch and standing. Bubbles and panels stay readable on the night background.
2. Test: the same time always gives the same light; midnight doesn't jump; noon is exactly today's look.
3. Compare the time to draw one frame at noon and at night (`shots/speed.mjs`). More than 25% slower: drop the wall lamp, then the couch lamp's light (keep its glow).

## Part 4. Event pops (about 25 minutes)

Fired once each, from new log entries only, never from the backlog.

| Event | What bursts from his phone |
| --- | --- |
| contentPosted, viral | 14 hearts and stars, pink and gold, over 0.8 s |
| contentPosted, decent | 5 pink hearts over 0.6 s |
| contentPosted, flop | one grey puff, 0.25 m, sinking slowly |
| statsChecked, gained > 0 | 4 green up-arrows, one after another |
| statsChecked, otherwise | the grey puff |

- **Throw them sideways, never straight up.** Straight up, they covered his face completely (`pictures/11-pops-tried.png`, left). From 0.12 m beside his right grip, at about (0.7, 0.25, 0.6) m/s, they go to the right and towards us, past his face and below Kimi. I tried (0.75, 0.4, 0.3): his face was clear, but they still touched Kimi.
- Size 0.06 growing to 0.11, life 1.5 s. Reuse Kimi's `heart`. New shapes: a star and an arrow.
- The particles need one new thing: let out this many over this long, then stop.
- **He stays to see it.** The event arrives at the same moment as his next action, so today he'd already be getting up. On one of these events, if he's settled with his phone, keep his pose and phone for 1.6 s before he leaves. This only delays the picture; the state isn't touched.
- The mock day never checks stats. Add a `checkFollowerStats` beat in the evening that ends with `statsChecked` and a gain, so it can be seen.

### Checks for part 4

1. Tests: one burst per event; none from the entries a page opens with; none for a refused action.
2. A strip of 6 frames for each of the five rows, default camera: his face is never covered, and the flop can't be mistaken for steam.

## Part 5. Small things that still don't read (last, 10 minutes)

I looked at stills of the new clips and of Kimi's looks at 1:1 from the default camera, while both builders were still working. Not seen: `movingOut`, `nap`, and filming in the living area. The rest read well; these are what's left. Look again when both builders have finished.

- **doDishes:** the bubbles drift over his mouth and the plate. Halve them and send them away to the left.
- **tidyApartment:** her cloth floats about 10 px from her and looks like a loose sheet of paper. Bring it up to her claws.
- **hideController** halfway through: she's at the couch's end with nothing in her claws. I saw one still only. Check the controller can be seen going down.

## If it runs over two hours

The whole list is about 2 h 40, so plan on cutting. Cut in this order:

1. Part 5, then the wall lamp over the island.
2. The stats arrows and the extra mock beat. Keep the three posting pops.
3. The last three mess pieces (48, 62, 78): the mock day never gets there.
4. The 0.18 s grow of held things, and the blanket's slide.
5. The window.

Never cut 1.1 to 1.3. They're in every minute of the show.

## Changes from the agreed design, and why

1. Walking speed 1.0, not 0.8: less of each action lost to walking, and feet that hold still make it look calmer, not hurried.
2. He hops on and off seats; the design says nothing about how he gets there.
3. Time of day, two lamps and a window are new. The light comes only from `state.time`, so the viewer still decides nothing.
4. A 1.6 s wait after a posting or stats event.
5. The boxes land one per trip, not evenly over the action.

## Not in this round

Going closer to him (backlog 1: worth doing next, but it helps when asked, while these help always), a line of text (3, for the author), hurrying in fast-forward, his shirt in the shower, what he carries home.
