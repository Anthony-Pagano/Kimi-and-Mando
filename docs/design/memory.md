# Memory

Memory is split into short-term and long-term so it stays small without forgetting what matters. Anger, trust and resentment have no stat for either character; they must emerge from memory alone.

- **Short-term:** recent small actions and thoughts. Starting sizes: about 10 actions and 50 thoughts, not final.
- **Long-term:** big actions (shifts, filming, rent paid, evictions, big fights) plus weekly reflections.
- **Weekly reflection:** at the end of each week, each agent writes a 2 to 3 sentence summary that's saved permanently. This is how evictions from weeks ago can still be thrown back at Mando.
- **Thoughts are remembered:** Kimi's private thoughts are saved, so resentment can build quietly while she's polite out loud.
- **Persists through evictions:** a reset clears the apartment, not their memories.

## How it's built (step 7) (provisional: made while the author was away)

- **Big moments, in each one's own words.** Mando keeps: finishing a big action (not sleep, which happens every night), each video he films, edits, posts, bins or has refused, rent paid, an eviction, taking up a new interest (with what he and Kimi said about it), working out that Kimi hid something, an uncovered lie, and any guilt trip or past failures he heard, quoted. Kimi keeps the same about him, plus her own guilt trips and past-failure talks that he heard. She isn't told when he works out she hid something: that's his conclusion, and she learns it only if he says so.
- **A posted video is remembered as posted.** The post takes the place of that same video's filming: "filmed a video: "Me and my fridge"" becomes "filmed and posted "Me and my fridge": eh, +1 coins, +29 followers", dated when it was posted. An edit does the same with the new title ("filmed and edited a video: …"), and so does binning it ("filmed …, then binned it"). In a live game it's first "filmed and posted …: it's on its way up", then "it's up on Instagram", and two days later its result. If an upload fails, "filmed and tried to post …, but the upload failed". So "filmed a video" in long-term memory always means one that's still waiting. It's the same for Kimi, except that she only learns the title once it's up, and if Instagram won't take it, or he bins it, she never does. She doesn't hear what he changed, and in a live game she learns the title once the video is really up. The filming isn't simply forgotten, because remembering the post is how he knows the video is gone and that he's already done one today.
- **Lies.** While something she hid is missing, his naming it out loud counts as asking, and what he hears from her on her very next turn is her answer. If her next turn says nothing he hears (he's gone out, say), the question lapses and he can ask again, so a greeting hours later never counts. If he later works out she hid it, he remembers her exact words: "When you asked about the controller, Kimi told you: "...". She'd hidden it herself." Code never judges whether it was a lie; he does.
- **Weekly reflection.** At the rent deadline, before anyone's turn, each writes 2 to 3 sentences on the week that ended (`prompts/reflection-mando.md`, `prompts/reflection-kimi.md`, drafts). The prompt holds only their own memories. A failed or invalid reply saves nothing that week. The viewer sees saved reflections.
- **In the prompt.** `{{long_term_memories}}` shows the last 8 reflections, then the last 15 key moments (rent day, big and viral videos, five dead ones in a row, fights, being caught, lies) and the last 5 routine ones (big actions finishing, the other videos) together with dates, oldest first, so a month of shifts can't push out a lie. Everything else is kept; only the prompt is capped (`memory.*` in `dials.ts`).
- **His notes on his videos** are kept apart from his memories: the last 10, shown only when he writes, edits or thinks over a video (`instagram.md`).
- **Evictions.** Minds live outside the world state, so an eviction can't touch them.

## The experiment

Does anger emerge from limited memory alone? Every night Kimi is asked how she feels about Mando, and the answers are charted over time.

- **Five multiple-choice questions** at midnight, Sydney time, about the day that just ended, with her mind as it was at the last step before midnight (so before the rent and the weekly reflection on a Sunday). They measure warmth, patience, trust, hope and letting go. The words are the author's, in `prompts/mood-questions.md`.
- **The score** is worked out by code: 4 points for the best answer down to 0 for the worst, added up and turned into 0 to 100. 100 is close and trusting, 0 is deeply resentful.
- **She never knows it's counted.** She sees the answers in a new random order every night, with no numbers. She also says why in a sentence, which isn't scored.
- **It changes nothing.** Her answers don't go into her memory, to Mando, to viewers or into the world, or the questions could cause what they measure. There's still no stat for feelings.
- **A copy of her without long-term memories** answers the same questions in the same order. Her prompt already says that her patience isn't endless, so she may sound annoyed whatever happens. The gap between the two is what her long-term memories add.
- **Three times a night,** each time with the answers in a new order and without knowing she was asked before. Her score is the average, because one answer is noisy: with the same memories, the copy scored from 25 to 50 in a test of nine. Averaging three of those brought the usual distance from the middle down from about 9 points to 4 or 5. It's still worth looking at weeks, not nights.
- **A night without a usable answer is a gap,** never a 0. That's also so if the server stops between midnight and her answer.
- **Where to see it:** `/author/kimi`, behind the author's password. The nights are kept in `kimi-mood.json` in the data folder; a new game starts a new file and keeps the last one as `.bak`. Going back to an older save drops the nights that haven't happened yet in it, and keeps them as `.undone`.
- **In code:** `packages/agents/src/mood/` asks and scores, `packages/server/src/mood/` does it every night. Scripted agents and `npm run live` don't have it.

Later, including all 50 thoughts in every prompt may cost too much. Retrieving only the most relevant memories (RAG) is the planned fix.
