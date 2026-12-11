# Decisions

Newest first. Each entry: the decision and why. Details live in the design files.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-11 | Harsh evictions: coins all taken, wants left behind, fridge emptied, 20% of followers lost, and a forced 4-hour moving-out action on Monday. Mess resets, hidden items turn up, unposted videos are kept | The author chose the harsher option so an eviction shapes the whole next week |
| 2026-12-11 | Food floor: instant noodles (free, 10 minutes, +20 hunger) whenever the fridge is empty and he can't afford a grocery run | A poverty spiral can never trap them with no money and no food |
| 2026-12-11 | Kimi keeps the enabling actions (prep a meal, tidy) | The author chose to keep them; whether doing his chores helps or backfires is something to watch in the logs |
| 2026-12-11 | `prompts/kimi.md` is Kimi's whole prompt, written by the author, with its own placeholders: `day`, `time`, `rent`, `time_until_rent`, `mando_money`, `follower_count`, `points_left`, `mando_location`, `mando_activity`, `perception`, `apartment_state`, `recent_memories`, `long_term_memories`, `available_actions_with_costs` | Same split as Mando's: the author controls the wording, code supplies the facts |
| 2026-12-11 | "Observe Mando" and "think or reflect" aren't separate actions; `wait` is her free choice | Every turn already shows her his situation and asks for a thought, so they'd be duplicate no-ops |
| 2026-12-11 | Kimi's talking actions (talk, encourage, guilt trip, bring up past failures) need words and a Mando who can hear: home, awake, not in a big action. Words with any other paid action are said aloud if he can hear, and go nowhere if he can't (her memory says so). Waiting with words is rejected | Talking costs a point, and her prompt says waiting is silent and free. Big actions can't be interrupted, so she has to wait out a gaming marathon |
| 2026-12-11 | For a note, plan or content idea, her speech is the written text, not said aloud | Her answer has only thought, speech and action, so the words have to come from speech |
| 2026-12-11 | Her help lasts until used: a note until he gets home and reads it, a plan for the Sydney day it was made, an idea and a camera set-up until he films, laid-out clothes until his next shift. A prepped meal is eaten first | The design says what each does but not how long it lasts |
| 2026-12-11 | The controller can't be hidden while he's gaming; the phone only while it's not on him or he's asleep. Found items go back to the living area (controller) or his pocket (phone) | She can't take what he's holding |
| 2026-12-11 | A search rolls separately for each hidden item; stumbling is checked each tick while he's awake at home (not while he's searching). Being caught goes into his short-term memory for now; long-term memory and uncovering lies come in the memory step | Keeps finding fair with two hidden items; long-term memory isn't built yet |
| 2026-12-11 | Kimi's heartbeat is 15 minutes while Mando can hear her, and 30 to 60 minutes (drawn after each turn) while he's out, asleep or in a big action | She can't talk to him then, so frequent calls would be wasted; the design's slower check while he's away is extended to sleep and big actions |
| 2026-12-11 | Each tick, Mando takes his turn first, then Kimi; her words reach him on a later tick | She reacts to what he just did, and two agents can never loop within one tick |
| 2026-12-11 | Conversation cap: every line of speech counts, any action that isn't talking (or her waiting) resets it, and at 6 talking actions are removed and rejected | One reading of "6 lines in a row before someone has to act" |
| 2026-12-11 | An agent's speech is said only when their action goes ahead | A rejected turn says nothing and tries again next time, so rejected turns can't dodge the cap or the cost of talking |
| 2026-12-11 | Kimi's points reset when the weekly rent deadline passes. Taking the rent itself isn't built yet | Her budget is weekly; rent collection is a separate rule for a later step |
| 2026-12-11 | Content pays far less: about 2 coins a post (flop 75% 0–1, decent 22% 2–6, viral 3% 20–35), and filming costs 25 energy instead of 15. Kimi's camera set-up brings it to 12. A normal week now needs three or four shifts | The author found he earned too much from content and filmed too much. Filming should be fun but draining, a video or two a day, and never a way to pay rent |
| 2026-12-11 | Mando's prompt says he never picks up a shift on his own; rent being close makes Kimi's argument land harder rather than motivating him alone. Filming and posting stay things he does willingly | In the first full-day run he took a shift with no one persuading him, which removes Kimi's purpose. A full-day run after the change had no shifts |
| 2026-12-11 | Everything except secrets may be committed, including `prompts/`; prompt changes still need the author's request or a yes | The author asked for it; secrets stay out of git for safety |
| 2026-12-11 | OpenRouter, model `deepseek/deepseek-v4.1-flash`, routed only to zero-data-retention hosts that don't train on prompts, excluding DeepSeek's own API, and only hosts that support JSON mode | One key for many models; privacy enforced on every request, as the design asks |
| 2026-12-11 | Mando thinks only while idle; any finished action triggers thinking, as do feeling changes and the 15-minute heartbeat | Actions can't be interrupted, so thinking during one is wasted money; deciding right after finishing keeps him from idling |
| 2026-12-11 | `prompts/mando.md` is the whole prompt: a stable part (system message) above a `<!-- CHANGING PART -->` line and a template below it whose `{{placeholders}}` code fills each turn. HTML comments are never sent. An unknown placeholder stops the run with the list of known ones | The author controls the wording and order of everything Mando reads, including the answer format; code supplies only the facts |
| 2026-12-11 | Mando's answer is flat: `thought`, `speech`, `action` (one action name) and `minutes` (only for actions whose length he chooses; `null` or `0` counts as not given) | The shape the author's prompt asks for. Models often write `null` for "not applicable", which shouldn't fail a turn |
| 2026-12-11 | Mando always picks an action; there's no "do nothing" | The author's prompt asks for exactly one action. Short idle actions (scrolling, TV, a nap) cover waiting |
| 2026-12-11 | The list of possible actions is in the changing part of the prompt | It changes with the situation (no phone, nothing filmed), which is where the author's template puts it |
| 2026-12-11 | Feeling words ("hungry", "restless") are in code (`feelings.ts`) for now | Plain, factual, in one table; the author can move them into `prompts/` later |
| 2026-12-11 | Needs are shown as words by default, with a setting for numbers or both | The design says feelings; the open question stays testable |
| 2026-12-11 | A hidden item appears to Mando as "you can't find it" | He mustn't learn from his own prompt that Kimi hid it |
| 2026-12-11 | Actions: costs (coins, fridge meals) are paid when an action starts; everything else arrives when it finishes | You pay at the counter and eat afterwards; money can't be spent twice while an action runs |
| 2026-12-11 | Each action has a place; Mando moves there instantly when it starts, and arrives home in the living area after being away | The design gives a room per action; walking time adds nothing to the story yet |
| 2026-12-11 | A rejected request returns a plain-English reason | The AI (step 3) can be told why, instead of the request being quietly changed |
| 2026-12-11 | Randomness is passed into the simulation as a function | Tests can fix the outcome of a roll; the live game uses Math.random |
| 2026-12-11 | A nap's hourly energy rate is 0; its flat +15 is its whole gain | The design says the +15 replaces the hourly sleep gain |
| 2026-12-11 | Mando chooses how long he sleeps, 6 to 9 hours, when he goes to bed | Author's answer. Oversleeping becomes his choice, which Kimi can argue with |
| 2026-12-11 | Plans don't need a separate approval; the author reviews each finished step | Author's preference: decide process questions without coming back to ask |
| 2026-12-11 | Simulation functions are pure: each returns a new world state and never changes the one passed in | Old states stay intact for logs, the viewer and tests; easier to reason about |
| 2026-12-11 | Time is stored as UTC milliseconds; Sydney time is read with `Intl` and an explicit time zone | Daylight saving and the computer's own time zone can't shift the rent deadline. No date library needed |
| 2026-12-11 | tsx runs TypeScript scripts (`npm run day`) | Runs `.ts` files directly with the same import style Vitest uses; no build step |
| 2026-12-11 | Until the sleep action exists, the demo puts Mando to bed from 23:00 to 07:00 itself | Lets the demo show a full day; it's demo code, not simulation logic |
| 2026-12-11 | Rent is taken automatically at 12am Monday; money left over stays and later buys wants (things for the apartment, such as a gaming chair) | Author's answer. Keeps rent simple and gives surplus money a purpose |
| 2026-12-11 | Balance numbers set by Claude at the author's request: food, mess, starting values, luck week types, belief, hidden items, follower mood (all in `dials.ts`) | Target: Kimi's path (3 shifts and a few posts) just covers rent and food, 2 shifts needs luck, 1 shift means eviction. To tune in fast-forward |
| 2026-12-11 | Action effects add on top of hourly rates; an action's own boredom rate replaces the idle rate | The design's worked examples only add up this way |
| 2026-12-11 | Kimi's content idea takes its extra 3% viral chance from flops | Keeps payout chances adding up to 100% |
| 2026-12-11 | Fortune's week result: survived 1, evicted 0; "luck baseline" and fortune are one number | Matches the docs' own example (one eviction: 0.6 to 0.54, Kimi's points 50 to 48) |
| 2026-12-11 | Persuadability lowers or raises the confidence shown in Mando's prompt | The AI makes the choice, so persuadability can only act through a feeling |
| 2026-12-11 | 5-minute clock tick; fast-forward runs ticks without waiting | Every duration is a multiple of 5 minutes; AI calls limit the speed anyway |
| 2026-12-11 | Conversation cap counts lines of speech from either agent (6 in a row) | Cheapest reading; each line is an AI call |
| 2026-12-11 | Mando gets a "search for a missing item" action | The design mentions him searching for hidden items but had no action for it |
| 2026-12-11 | Repo setup: npm workspaces with `shared`, `sim` and `agents`; each package's entry is its `src/index.ts`, with no build step | Packages import each other's TypeScript directly, so there's nothing to compile before running tests. A build step can be added if the server ever needs one |
| 2026-12-11 | Vitest as the test runner, run once from the root over all packages | Runs TypeScript with no extra setup, is fast, and uses the familiar `describe`/`it`/`expect` style. Considered Jest (needs extra TypeScript setup) and Node's built-in `node:test` (fewer features, weaker watch mode) |
| 2026-12-11 | `tsc` only checks types (`noEmit`) and uses `bundler` module resolution | Imports don't need `.js` extensions. Code runs through Vitest now and a TypeScript runner (such as tsx) later, not through compiled output |
| 2026-12-11 | Strict TypeScript plus `noUncheckedIndexedAccess`, no unused variables or parameters | Catches "this might be undefined" bugs at compile time, for example reading a memory slot that doesn't exist |
| 2026-12-11 | `dials.ts` is one read-only `DIALS` object grouped by design-doc section, using the docs' units (per hour, minutes, coins, 0 to 1 chances) and `{ min, max }` for ranges | Each value can be compared to its doc line at a glance. Numbers the docs give only in words are listed at the bottom of the file, not guessed |
| 2026-12-11 | TypeScript everywhere, as a monorepo | Simulation, server and 3D viewer share one set of types |
| 2026-12-11 | DeepSeek V4.1 Flash via a non-China host with zero data retention | Among the cheapest capable models; clearer data handling once visitor messages exist |
| 2026-12-11 | Needs: hunger ~3 meals a day, cleanliness one shower a day, energy mostly action-driven, boredom rises fast and resets to ~45 on waking | Makes Mando's default an unproductive day that starts with scrolling |
| 2026-12-11 | Mando's description says what can move him (rent close, good mood, Kimi making tasks easy) | A purely lazy description risks the AI always refusing, so Kimi never wins |
| 2026-12-11 | Trust and resentment come only from memory, not numbers | Part of the experiment: does a relationship emerge from memory alone? |
| 2026-12-11 | "Easier" effects of Kimi's help are a line in Mando's prompt unless a number is given | Fits the hybrid model: numbers shape feelings, the AI decides |
| 2026-12-11 | Kimi's points, Mando's persuadability and the luck cap all follow one slow fortune baseline | Each week should feel similar to the last; only runs of weeks shift the balance |
| 2026-12-11 | Kimi gets ~50 points a week, reset weekly | Real-time weeks need several attempts a day; weekly budget lets her save for Sunday night |
| 2026-12-11 | Hybrid decision model | Keeps the luck, belief and points systems meaningful while the AI makes real choices |
| 2026-12-11 | Thinking is event-driven plus a 15-minute heartbeat; none during big actions or sleep; conversation cap of 6 | Keeps costs low and prevents agents ping-ponging forever |
| 2026-12-11 | Big actions are labelled in code and can't be interrupted | Simple and predictable; Kimi has to wait out a gaming marathon |
| 2026-12-11 | Thoughts and speech returned in one call; thoughts never shared between agents | Cheaper than two calls; the gap between thought and speech is the main entertainment |
| 2026-12-11 | Short-term memory windows plus long-term big actions and weekly reflections | Keeps memory small while evictions are still remembered |
| 2026-12-11 | One game week = one real week; rent due 12am Monday Sydney time | Syncs with real life; Sunday night becomes the weekly climax |
| 2026-12-11 | Luck baseline is a moving average (weight 0.1) plus random spikes and droughts; weekly luck always below rent | Gradual long-term drift with week-to-week drama; Mando must always take at least one real action |
| 2026-12-11 | Evictions reset with a fail count; memories carry over; evictions hurt both | Never-ending project with shared history and real stakes |
| 2026-12-11 | Kimi is a guardian angel; only Mando can earn money | Splits motivation from ability, so persuasion is the core mechanic |

## Viewer

Decisions for the 3D viewer (`packages/viewer`), kept in their own table so viewer and simulation work don't edit the same lines. Newest first.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-11 | The viewer is built in parallel with the simulation, on its own branches (`viewer-step-N-…`) in a separate worktree | The author asked for it; separate branches and folders keep the two sessions from changing each other's files |
| 2026-12-11 | Thoughts and speech reach the viewer in a viewer-only feed built from shared types (`packages/viewer/src/data/feed.ts`). Each update is the state plus one ordered log of world events and turns; a turn is the AI's shared response plus what the world did with it: `outcome` (started or rejected), `reason`, and `words` (aloud, written, unheard). `packages/shared` stays unchanged | The shared types have no thought or speech event yet; keeping the shape in the viewer avoids merge conflicts with the simulation work. Raw speech isn't enough: refused turns say nothing, and Kimi's notes are written or go unheard, which only the world knows. The viewer must show that, not work it out. One ordered log lets the history show things in the order they happened. When it moves into `shared` for the world server, it stays viewer-only: agents never get each other's thoughts |
| 2026-12-11 | The mock plays a hand-written day (`mock-script.ts`); it never simulates. Refusals and how words went are written in the script; its only bookkeeping is ending actions on time. A script is checked before it plays | The viewer must work without the backend and contain no simulation logic |
| 2026-12-11 | While Mando is away, Kimi wanders the apartment's rooms like a pet; when he's home she hovers at his shoulder | The author's choice. `KimiState` has no location, so this is a viewer-only rule |
| 2026-12-11 | Viewer plans live in `packages/viewer/plans/`; viewer decisions in this section; viewer progress in the "Frontend" section of `progress.md` | The viewer brief keeps viewer work inside its package, apart from the art style, progress and decisions |
| 2026-12-11 | Soft lighting is a hemisphere fill light plus one warm key light with blurred PCF shadows, Neutral tone mapping, and fog in the background colour. Every value is in `src/config/visuals.ts` | Matches the art style's "soft lighting with gentle shadows" with the fewest lights; three.js 0.187 blurs PCF shadows by the light's shadow radius. Neutral tone mapping keeps the palette's hex colours close to true (filmic shifts them); the fog hides the floor's far edge |
| 2026-12-11 | The orbit camera pans along the floor only, and can't tilt below 80° from straight up | Keeps the camera above the floor whatever the viewer drags |
