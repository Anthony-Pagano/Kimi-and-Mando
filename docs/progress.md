# Progress

## How Kimi feels about Mando, every night (live since 25 December)

- **What's new:** at midnight Kimi answers five multiple-choice questions about her and Mando, and code makes a score from 0 to 100 of it, without her knowing. A copy of her without long-term memories answers the same. The author sees it at `/author/kimi`. Design: `design/memory.md`, "The experiment"; plan: `plans/2026-12-25-kimi-mood.md`.
- **Tried with the real AI** (18 calls, 1.7 cents): the same day with three made-up pasts, three times each. After two evictions and broken promises she scored 20 to 25, with no past 35 to 55, after two good weeks 45 to 55. The copy, which had the same memories every time, scored 25 to 50: one night is noisy.
- **Three times a night,** with the average as her score. Tried with the real AI on the same made-up pasts: after two evictions she averaged 18 (15, 25, 15) and the copy 28; after two good weeks 50 (55, 50, 45) and the copy 45.
- **Cost:** six calls a night, about half a cent.
- **Live** since 6:00 on Friday 25 December, so that's the first day she's asked about, at midnight that night. Days before it can't be asked about afterwards.
- **For the author:** the questions are in `prompts/mood-questions.md`. The words around them, `prompts/mood-kimi.md`, are a draft by the builder.
- **Open:** see `open-questions.md`: whether viewers should see it.

## Instagram points to the site (15 December)

- **A line under every caption,** after his own words, says he's an AI you can watch live, thoughts and all, at the site (link in bio). Added only on the way up (`design/instagram.md`, "Posting").
- **For the author, by hand in the Instagram app:** put the site in the profile's website link, as the line says "link in bio". Instagram's API can't change the profile, or the caption of a post that's already up.

## Step 10, parts 2 to 4: hobbies, items and the map (built and put live on 15 December)

Design: `design/hobbies.md`. The author asked for all of it in one go.

- **Hobbies:** what he sticks with becomes a hobby with five levels. He can practise it from the start, go out for it and teach it to Kimi, and gets worse if he leaves it alone.
- **Things in his flat:** from level 2 he can ask for something for a hobby and pays for it. The AI writes it, Modal builds it, **and the author says yes or no at `/author`** (`hosting.md`, "The things in his flat"). Then it stands in the 3D flat.
- **The public map:** a button on the site shows everything he ever looked up, and the story of each thing.
- **Reviewed twice by fresh reviewers:** the hobbies, and the items. What they found is fixed, each with a test.
- **Tried with the real AI** (about 1.25 dollars): 63 scores for things already on his list and about eleven game days, to set the bar for a hobby (lock picking became one, though only because two refused videos he rewrote still counted, which is fixed now; juggling slid a level, chillies faded); the six test things, until all six came out in one piece, for 0.18 cents each; and about four game days. In the last one he asked for juggling balls, practised while he waited, went out to juggle, and got them.
- **Prompts changed,** for the author to read: one sentence and the `topic` and `about` fields in `mando.md`; two sentences and a `cheer` field in `kimi.md`. New: `packages/items/prompt/style_guide.md`, for the AI that makes the things.
- **Not seen yet:** a hobby in the live story. He has to come back to one thing 8 times, with look-ups or videos, over 3 days or more, and give it a 6.
- **Open points for the author:**
  - How often he goes back to something decides how many hobbies he gets, and that's an estimate from about eleven real game days: the first after two to three weeks, and one or two at a time. `becomes` in `dials.ts` is what to change.
  - Nobody tells the author that a thing is waiting, except `/author` itself and the server's log.
  - Of the three places for things, only the one by the kitchen counter suits something tall.
  - Practising looks much like watching TV, and going out for a hobby has no picture of its own.
- **Known, left alone:** if the file about one thing is damaged, its model is lost; no test starts the whole server, so nothing would notice if `main.ts` stopped connecting the item maker.

## Step 10, part 1: research and interests (built, merged and put live on 14 December)

- **What's new:** Mando looks things up at his desk, says how much he liked it, and takes up the few things he really likes after hearing Kimi out. They come up in his talk and his videos, and fade if he leaves them alone. Design: `design/interests.md`.
- **Tried with the real AI** (about 25 cents): the same 20 topics four times, while tuning how picky he is (now 5 of 20 get a 7, the rest 2 to 6); 36 game hours, in which he looked up bees (4), vinyl records (5) and lock picking (7, and kept it); and three videos about an interest, all three with a fact he had read and all three past the safety check.
- **Tried for free:** eight scripted game days with no rule broken, and a copy of the live story, which carries on with everything it had.
- **Prompts:** the author said yes to them. New: `interest-rate.md`, `interest-want.md`, `interest-kimi.md`, `interest-decide.md`, `read-pages.md`, `read-news.md`. Changed: one paragraph and three reply fields in `mando.md`, one paragraph in `kimi.md`, and one paragraph, two reply fields and a place for his interests in `video-idea.md`.
- **Live** as an update to the running story, with `TAVILY_API_KEY` as a Fly secret. **Not seen yet:** his first real look-up there.
- **Reviewed by a fresh reviewer:** no serious problems. Fixed, each with a test: text off the web could still hold orders and disguised addresses; one fact could end up in two videos; a failed reading cost another search each time; he could rate things in his sleep; Kimi could tell from the order which interest he likes best; one bad rating could sink an interest; and some smaller ones.
- **Known, left alone:** a page that calmly says something untrue can become a "fact" of his; code can't tell. The checks in code only catch the usual tricks and orders: the rest is left to the AI that reads the pages, and to the video check. If he rewrites a video so that it's no longer about the thing he looked up, the fact still counts as used once it's posted. What he and Kimi say about a new interest is in the history, not in bubbles over their heads.

## Step 9, Mando's real Instagram (merged and pushed on 14 December)

- **Now: Mando posts for real**, since 14 December, 18:50, as @yeahnahmando, whose bio says he's an AI character. The author opened the last lock, and a new story started on the public site as a live game. He films, writes, edits and posts by himself; Instagram's real views and followers come back to him. **Not seen yet:** his first real post, so uploading, publishing and reading its numbers have only ever been tried on a stand-in.
- **The practice story** that was on the site is kept there in `/data/practice-story`, and on the author's computer in `data/practice-story-2026-12-14`.
- **The video worker:** the site's machine is too small to make videos, so Modal does it (`hosting.md`, "The video worker"). A 24-second example took 7 minutes and cost 3 cents of the free $30 a month. The whole trip is tried out too: the public site asked for an 11-second video and had it back 3 minutes later.
- **The key** is from Facebook's side (`design/instagram.md`, "Uploading"), and the author checked that it never ends.
- **Originality check** (new): a video that's too much like another of his sends him back for a new idea, once; after that it carries a warning (`design/instagram.md`, "Originality"). It goes by a word table, not an AI call. Tried on his real scripts and with scripted replies, not yet with the real AI. Changed prompts to read: one line and an "idea" in `video-edit.md`; `video-idea.md` only got a place for the message, whose words are in `write-video.ts`.
- **Open point for the author:** his videos were nearly all the same idea, Kimi nagging him to go to work. See if the check is enough; if not, `video-idea.md` is the next place to look.
- **New odds and coins for his videos**, in a practice game too: five results instead of three, and at most 60 coins a week (`design/instagram.md`, "Real numbers in his world").
- **To see it here:** `npm run server -- --new --speed fastForward --videos --data data-try` plays with the real AI, in a folder of its own, until Ctrl+C, and makes what he posts. Without `--videos`, videos are only made in real time.
- **Prompts to read** (all written with the author's permission): `video-idea.md`, `video-script.md`, `video-edit.md`, `video-check.md`, `video-note.md` (his own notes) and the lessons in `content/` are new. In `mando.md`: his old 40,000 views were on an account he lost, he likes to go back over his videos, and his reply can name a video. `video-edit.md` and `video-script.md` share three parts word for word; a test says so if only one is changed.
- **Slow without a graphics card:** about 25 seconds of video takes 10 to 60 minutes.
- **Known, left alone:** a post that ends exactly at the rent deadline pays after the rent; a wrong list or a missing browser is only reported once the voice has loaded; if the first voice download is interrupted, delete `data/voice-model`; a server that's killed outright (not stopped) leaves the video program running until that video is done; two servers at once would share the same save and videos. `npm audit` names two packages that come with the voice (`sharp` and `tar`). The first is for pictures and the second for unpacking downloads, and neither is given anything from outside. The public site doesn't install them.

## The site is live: https://kimi-and-mando.fly.dev (14 December, merged and pushed)

How to update it or take it offline: `hosting.md`, "On Fly.io". Their story there began on Monday 14 December at 02:25, and is separate from the one on the author's computer.

- **Always live:** one small machine that never sleeps and starts again by itself, with a disk for their story.
- **Stays within Fly's free $5 a month:** about $3.85, plus at most about $1 of data: 15 GB a month, shared over the days left, with room for at least 50 first visits every day. After that, new visitors are asked to come back tomorrow.
- **New:** `Dockerfile`, `.dockerignore`, `fly.toml`, the server's `--open`, and rules that make browsers refuse anything that isn't from our own site.
- **Tried here:** a clean copy with only the packed files builds, runs and shows the page. Fly has built the package too.
- **Checked on the live site:** the page and the live world work with no errors, a stranger can't change the speed, and the save and the settings can't be fetched.
- **Next:** watch it for a few days, look on a real phone, set a spend alert at $4 on Fly, then Instagram.

## Kimi's free time (14 December, merged and pushed)

Plan: `packages/viewer/plans/2026-12-14-kimi-free-time.md`.

- **She no longer just hovers.** With Mando home and nothing to do, she flies round the home, loops, rolls, zooms about, sits on the couch's arm or the kitchen island, looks out of the window, chases her tail, or naps on the couch. While he sleeps she's quiet, and may nap beside him on the bed. She's back with him at once when either of them thinks or speaks, or she has something to do.
- **Mended:** her six gags for waiting beside him (bored, copying him, upside down) never came in a real game, only in the demo. The world keeps no action for waiting, and the viewer looked for one.
- **Only for show:** no AI calls, and nothing of it is remembered. See one at a time with `/studio.html?free=window` (a wrong name lists them all).
- **Yours to decide** (provisional, in `decisions.md`): which things she does, and how often she's away from him.

## Ready to host (13 December, merged and pushed on 14 December)

Plan: `plans/2026-12-13-ready-to-host.md`. How to put it online, when you want to: `hosting.md`. Nothing is online.

- **Visitors can't change the speed.** The server obeys the speed buttons only if it's started with `--controls`. So for trying things out it's now `npm run server -- --scripted --controls`, then `?live&controls`.
- **A daily spending limit:** $0.25 (a usual day is about $0.05). Then the world waits until midnight and catches up. `--dollars-a-day N` changes it; a long fast-forward needs more.
- **One program is the whole site:** `npm run build`, then `npm run server`, and watch at http://127.0.0.1:8787/. The built page shows the live world; `?demo` after the address shows the made-up day. `npm run dev -w @kimi-mando/viewer` works as before.
- **`--data FOLDER`** keeps a game in another folder, so a try-out never replaces the real story.
- **Crowds:** at most 200 viewers at once, the next is told it's full; bad and dead connections are let go.
- **Reviewed once,** by someone who tried to break it: nothing a stranger sent got through, and the key doesn't leak. Its findings are fixed: no AI is paid for if the spending can't be written down, the AI service's error messages stay in the server's log, and a stopped service finishes its turn and saves. Not tried: Caddy, a rented server, and the spending count with real replies.
- **Next:** a private week in real time with the AI, on your own computer, and a look on a real phone. Then a key of its own for the site, a server and a name.

## The night of 12 to 13 December, in the viewer: start here

- **What's new, and how to see it:** `npm run dev -w @kimi-mando/viewer`, then http://localhost:5173 (reload the page if it was open).
  - **Little gags:** about 155 short funny moments, 4 to 6 for each thing Mando does, and more for Kimi, 20 to 40 seconds apart. The list is in `visuals.ts` under `gags`; `/studio.html?gag=NAME` plays one, for example `?gag=giantZ`.
  - **Where he is when he's out:** a cloud behind the house, with him at the pizza shop (7 gags) or in the supermarket (6).
  - **The beach** behind the home, with sunset, night, stars and a little boat.
  - **Softer furniture:** the couch, fridge, window, TV, lamps, table, stools, sink, stove, toilet and shower. New: two pictures, a shelf, a plant, a bath mat and a towel.
  - **A small History button** beside "Who's who": it opens what they thought, said and did, by keyboard too.
  - **Smoother:** clean shadows by day, without dots or stripes, and less for the computer to draw in each picture.
  - **On a phone:** held upright, the page opens close to him; held sideways, the needs and the rent are small, so they don't cover him. Buttons are easy to touch, and a swipe can't end behind the walls. Pinching or the mouse wheel zooms to where you point.
  - **Rent night:** at midnight on Monday a banner says "Rent paid. One more week." or "Evicted. 91 coins and 21 followers gone." He cheers or slumps if he's sitting with his phone. Until he has moved out, the sign and the rent tag say they're evicted; then the home goes dark for 3 seconds with "A new apartment".
  - **Clearer words, live:** the History is in plain sentences, the page opens at the right minute, it says so when the world server is offline, and bubbles keep clear of the open History.
  - From before: the needs, coins, followers and rent along the top, the neon sign, the who's-who card, and no clothes in the shower.
- **Checked:** one review of the code, one of the page by eye, and two that rated every gag, with what they found fixed: about 30 gags mended and 4 weak ones taken out. One of evenings, nights and phones: evenings and nights are good, and what it found on phones is mended. All gags' clips are tested: they start and end where the action does, and his arms and claws stay out of the furniture and of Kimi.
- **Yours to decide** (provisional, in `decisions.md`):
  - Yellow taps and shower, or grey? A wooden toilet seat, or a white one?
  - The words on the who's-who card ("Both are AIs, living out their own day") and on the sign ("off to work", "doing nothing").
  - On a phone held upright the page opens with "Closer" on, and "Closer" off always goes back to the opening view.
  - Rent night: should he react when he isn't on his phone too? It needs a few new movements. And the mess is gone the moment they're evicted, which looks like a reward: should it stay until he has moved out? That last one is a rule of the game.
  - How often gags come: now 20 to 40 seconds apart at home, and none in an action shorter than 30 seconds.
- **Known, left alone:** `mando.glb` is 7.5 MB (about 3.5 MB zipped), as every gag is a clip of its own. Most gags were looked at in strips of still pictures, not watched in motion. It hasn't been tried on a real phone.
- **Decided since:** a new apartment looks the same as the old one, and visitors may see his needs, coins and followers.
- **Added on the 13th, at your say, and on local `main`** (tried once with the live AI, see below):
  - **Outings for Mando, just for fun:** the beach, shopping and the arcade, each with its own place in the cloud and 4 gags. Daytime only: he sets off between 8:00 and 17:00. Shopping comes with lunch, the arcade with a snack (`plans/2026-12-13-outings.md`).
  - **Prices:** his list of actions says what each one costs him.
  - **Fun for Kimi while he's out:** she can play his game, dance around or nap on his bed, for free. It ends when he walks in, and he remembers that he walked in on it. Two lines in `prompts/kimi.md` changed, so she knows she's allowed to.
  - **Coming back to the tab:** what popped up while you were away (old bubbles, the rent banner) is gone, and the page starts again from now.
- **Tried with the live AI** (3 game days, Tuesday to Friday morning, `logs/2026-12-13-081651-71h-seed1312.log`; it stopped at the spending limit, before rent night):
  - **Mando never went out.** The beach, shopping and the arcade were open to him in the daytime, when he chose 36 times, and he never even thought about them. His phone, videos and the TV keep him happy for free: his fun was at 71% or more each time he left for a shift.
  - **Prices don't make him save.** Once the fridge was empty he ordered takeout 5 times (75 coins), and never bought groceries (8 coins). The rent was covered twice, and takeout took it back under both times. He had 81 coins on Friday, with a shift under way.
  - **Kimi helps first, then has fun.** 5 times in 3 days (4 dances, 1 nap), each time once her help was done or her points were gone. While he was out she waited 17 times, helped 5 and had fun 5. She never played his game.
- **To watch for in the next live run:** rent night, and him walking in on her fun.
- **Talking in turns** (the 13th, at your say, on local `main`, tried with the live AI, see below):
  - **Shorter:** thoughts and lines are at most 15 words (both prompts). They were 18 to 52 on average.
  - **Philosophies:** Mando tries to win Kimi over to his; she never believes them (both prompts).
  - **Spending:** with plenty of money, or rent easily covered, he's happy to spend some and go out (`prompts/mando.md`).
  - **One bubble at a time:** his thought, her thought, then whoever speaks. What they do starts once their thought has been read.
- **Tried with the live AI** (two games from Wednesday to past the rent deadline, seeds 404 and 505; then two of 41 hours, 606 and 707, with the philosophy lines made clearer; logs `2026-12-13-12*`; $0.53):
  - **Short enough:** his thoughts and lines never went over 15 words. Hers: the lines twice, by a word, and about 1 thought in 6, up to 25 words. In the first live run 243 of 324 bubbles were gone before they could be read; now none are.
  - **He goes out, and still makes rent:** one outing in each of the four games, each time with the rent covered or nearly. Both rents were paid, with 19 and 3 coins left.
  - **They debate now, after a second try.** In the first two games he only talked to her to dodge a shift. The prompt now says when to bring a philosophy up (a couple of times a day, with nothing on), and hers says to answer out loud. Then he did it several times a day, and she never gave in.
  - **She's out of points by Friday night or Saturday noon** in both full games, so she's silent on the days that decide rent, as before. Debating costs her points too.
  - **She thought he had to pay the rent himself.** Her prompt says now that it's taken by itself.
- **Talking is free for Kimi, what she does costs more** (the 13th, at your say, on local `main`): talking and praise 0 points, a note 2, help 3, a guilt trip or past failures 4, hiding something 6.
- **Tried with the live AI** (two games from Wednesday to past the rent deadline, seeds 808 and 909, logs `2026-12-13-130538*`; $0.44):
  - **She talks every day now, the weekend too:** 10 to 18 times on each full day. Never more than 6 lines in a row, so no endless chat.
  - **She still spends her points early:** down to 1 by Friday morning in one game, 0 by Friday evening in the other. So on Saturday and Sunday she can talk, but not help or hide anything.
  - **The rent was paid in both,** and she didn't worry about it being "unpaid".
  - **Some answers are lost:** 48 times (of about 480 turns) she put words into "wait", which is silent. In 39 of them he had just said something to her and then started something else, usually filming or sleep, where he can't hear her.
  - **Fixed since, at your say:** when he says something to her and starts something big in the same breath, she gets one answer in, and he hears it. In the viewer he waits for it before he goes out. In a live game of 41 hours (seed 1010, $0.08) she answered all 11 times, and no line was lost. The waiting hasn't been watched in the viewer yet, only tested.

## The 3D viewer's actions (2026-12-12, the afternoon and evening)

- **Done and merged into `main`** (fast-forward only, nothing pushed, each batch reviewed first). Each round: find what doesn't read, write the spec, build it, review it. The details are in the Frontend section, rounds 4 to 6.
  - Every action has its own movement and things in hand, and the room answers: night and day, mess, the TV, steam, what Kimi prepped.
  - The two of them look at each other, answer each other, and meet at the front door.
- **Can people tell what they're doing?** Three blind tests, each with a new person, from strips of four pictures, with no labels. The bar was 90% for each, and every close-up of his four phone actions right.

  | Test | Mando | Kimi | Phone close-ups |
  | --- | --- | --- | --- |
  | 1 | 34 of 37 (92%) | 23 of 27 (85%) | 3 of 4 |
  | 2 | 35 of 37 (95%) | 26 of 27 (96%) | 3 of 4 |
  | 3, his phone actions and a few others | 12 of 12 | not tested | 4 of 4 |

  In test 3, two of the twelve were guesses: posting a video in the bedroom, and watching TV with the TV outside the picture.
- **To see it:** `npm run dev -w @kimi-mando/viewer`, then http://localhost:5173. The "Closer" button (or C) goes nearer. His needs, coins and followers are along the top; `?stats` adds the hidden numbers. `/studio.html` plays one action at a time. For a live world without the AI: `npm run server -- --scripted --controls`, then `?live&controls`.
- **Yours to confirm** (provisional, in `decisions.md`): the new layout and camera; his walking speed (1 m/s, up to 1.4 in a hurry); the time of day, with the lamps and the window; one bubble at a time; the work clothes and Kimi's hellos at the door.
- **Added since, at your say:** a graph of the last game day when you point at a need; the rent under his coins, with what's missing, the time left and what happens if he's short; the needs, coins and followers along the top; the neon sign with the time and what he's doing; the who's-who card on a first visit; a livelier first minute; a shower without clothes.
- **Known, left alone:** an arm goes into the counter at the stove and the sink; the cheer looks much like waiting; his blanket is a stiff hump; as he calls, his phone looks stuck to his cheek; his phone is a different shape for the chart, for posting and for scrolling; he holds his screen to the audience, where he couldn't see it himself.
- **Known, in fast-forward:** short actions can be over before they've played. In a recorded game, her list was fully out in 0 of 31 talks at 1 real second per update, 12 at 3 and all 31 at 8; his posting swipe finished only at 8. He still cheers or slumps at the news.
- **Not checked:** a real graphics card, a real phone, or a live day with the AI. No AI money was spent on this.

## While you were away (autonomous run, brief: `plans/autonomous-run.md`)

- **Done and merged into `main`** (fast-forward only, nothing pushed; each step reviewed by a fresh reviewer, its Critical and Important findings fixed test-first):
  - **Step 5, fast-forward:** the shift limit and your early-week line.
  - **Step 6, weekly cycle:** rent at 12am Monday or the harsh eviction, weekly luck under the cap, fortune and belief, instant noodles, both agents seeing the week, the viewer protocol.
  - **Step 7, memory and relationships:** long-term memory, weekly reflections, lies uncovered. The live run showed week 1 shaping week 2 (see "Done" below).
  - **Step 8, the world server:** `npm run server`, real time, saving and restarting, live updates to viewers. A live fast-forward now shows end to end in the viewer.
- **What the reviewers decided:** all in `decisions.md`, marked "(provisional: made while the author was away)". The ones that most change how the game feels:
  - **Rent is strict at 12am Monday:** a shift still running then pays after the rent is settled. The agents see the exact time left, never rounded up.
  - **An eviction moves them at midnight:** Kimi's help is left behind; memories carry over.
  - **A "lie" is her very next line after he asks about a missing item.** Code never judges it; Mando reads her words if he works out she hid it. Kimi is never told he found out.
  - **Prompts show 15 key moments plus 5 routine ones**, and the last 8 reflections.
  - **The server saves a JSON file for now** (Postgres isn't installed here), listens on this machine only, and backs off while the AI fails.
- **Waiting for you:**
  - **Prompt suggestions:** 4 in `prompt-suggestions.md`. #4 is new: the two reflection prompts (`prompts/reflection-mando.md`, `prompts/reflection-kimi.md`) are my drafts and need your voice. The reviewer also suggests checking the code-made lines Mando remembers ("Kimi guilt-tripped you: …", "When you asked about the X, Kimi told you: … She'd hidden it herself."), which set the tone of his resentment.
  - **The biggest balance finding: three evictions in four live rent days.** In both two-week runs Kimi ran out of points by Thursday or Friday and was silent on the Sundays that decide rent ("my points stayed locked until midnight", her week-2 reflection). Mando drifts early in the week and orders takeout a lot (15 coins against 8 for a grocery run). Your call: more points, cheaper talk, a free line at 0, or cheaper food.
  - **Questions the reviewers left for you:** whether Kimi should ever learn what kind of week it is; whether a shift crossing midnight on Sunday should count toward rent; once the apartment is public, whether audience viewers may change the speed; and whether catch-up after long downtime needs a cost cap (today it replays every missed tick with the AI).
- **Spent on live runs:** $2.39 of $3. The key's usage was $1.42 at the start and is now $3.81.
- **Stuck on:** nothing.

## Fix: videos that don't exist (2026-12-12, branch `fix-phantom-videos`, waiting for review)

- **What was wrong:** Mando reacted to a video he'd already posted. Kimi had written a content idea about it ("It just needs posting"), and ideas stay until he next films. Separately, long-term memory kept every filming but only viral posts.
- **What changed:** Kimi can't write an idea while he's filming or has a video to post. Once a video is posted, the post replaces the filming in both agents' long-term memory.
- **Not checked:** no live run with the AI yet.
- **Known:** her plan for the day can still say "post the video" until midnight. No phantom came from a plan in the saved runs, so it's left alone.

## Looking back over the last day (2026-12-13)

A slider to go back over the last 24 game hours; the page opens on now. Design: `plans/2026-12-12-look-back-design.md`. Three parts:

- [x] **1. The server remembers the day** (reviewed, merged into local `main`): it keeps the world at every step, sends it to each viewer who connects, and keeps it through a restart. It only goes back to when this server first runs: restart a running server to start recording.
- [x] **2. The viewer can show any moment** (on local `main`): the page keeps the last game day and can be sent to any moment of it, where everything is as on a page just opened then.
- [x] **3. The slider** (on local `main`): along the bottom, a mark for everything they did, ◀ ▶ between those, and "Back to live". Tried on the made-up day, and on a scripted server with a restart and a new game. Reviewed, and every test passes. Not yet seen moving on a real graphics card or a phone.
- [ ] Yours: restart the game server, so it starts keeping the day to look back over; then drag the slider on your computer and a phone, and say if it isn't smooth.

## Current step

**Steps 1 to 8 are done.** Next is your call: the balance findings and the prompt suggestions above. After that the roadmap (`design/roadmap.md`) has the 3D apartment and website (the viewer session's work), then visitor interaction and launch; saving moves to Postgres before going public. The viewer's live connection to the server is reviewed and merged too: to watch, run the server and open the viewer (see the Frontend section).

## Done

- Design complete for the text prototype (see `design/`).
- Docs and repo structure set up.
- Repo setup for step 1 (2026-12-11):
  - npm workspaces monorepo with `packages/shared`, `packages/sim`, `packages/agents`.
  - Strict TypeScript (`tsconfig.base.json`), Vitest, and root scripts: `npm test` and `npm run typecheck` both pass.
  - One setup test per package.
  - `packages/sim/src/config/dials.ts` holds every number from the design docs, not used yet.
  - `.gitignore` and `README.md`.
  - Balance numbers decided and recorded; `dials.test.ts` checks the dials agree with each other (payout chances add to 1, luck cap below rent, durations fit the 5-minute tick).
- Step 1, world state (2026-12-11):
  - World-state types in `packages/shared/src/world.ts`.
  - Sydney clock and next rent deadline (`packages/sim/src/clock/`), correct across daylight saving and on any computer time zone.
  - Needs changing awake or asleep (`packages/sim/src/needs/`), tested against the design's worked examples.
  - `createWorld` and the 5-minute `tick` (`packages/sim/src/world/`); mess builds while Mando is awake at home.
  - `npm run day` prints a simulated day hour by hour.
- Step 2, actions (2026-12-11):
  - All of Mando's actions except talking to Kimi and searching for items: requests are checked (`checkAction`), started (`startAction`) and finished by the tick (`finishAction`).
  - Costs are paid when an action starts; results arrive when it finishes. Actions can't be interrupted.
  - Posting rolls a random payout (flop, decent or viral) and moves belief.
  - `npm run day` now plays a scripted day of actions as a log.
- Step 3, one agent (2026-12-11):
  - Mando's view of the world as prompt text: feelings as words, surroundings, memory, and only the actions possible now. Never shows luck, fortune, points, or that an item was hidden.
  - Short-term memory (last 10 actions, 50 thoughts).
  - The prompt is the author's `prompts/mando.md`: the part above `<!-- CHANGING PART -->` is sent as written; code fills the `{{placeholders}}` below it each turn.
  - Every reply is validated with Zod; bad replies and impossible actions become a reason he sees next turn.
  - OpenRouter client for DeepSeek V4.1 Flash, zero data retention only.
  - Brain loop: thinks only when idle, after an action finishes, when a feeling changes, or every 15 minutes.
  - A game day with the real AI ran from the command line (now `npm run live`).
- Step 4, add Kimi (2026-12-11):
  - **Kimi as an AI agent**, from the author's `prompts/kimi.md`:
    - 13 paid actions plus `wait`, with a weekly points budget (50 at the start) that resets at the rent deadline;
    - a refused action costs nothing.
  - **Her help changes his actions:**
    - a set-up camera makes filming cheaper and more fun;
    - her idea raises a video's viral chance;
    - a prepped meal gives +60 hunger.
    - Her note, plan and laid-out clothes appear in his prompt.
  - **Hiding:** she can hide the controller or phone. He can search (40%) or stumble on it (3% an hour), and may work out she did it.
  - **Talking:**
    - Mando can talk to Kimi, and speech passes between them.
    - Each thought stays in its thinker's memory, and a 12-hour test with marked thoughts checks that.
    - Talking stops at 6 lines in a row until someone acts.
  - **The live run:** `npm run live` runs both; `--show-prompt mando|kimi` prints either prompt.
- Step 5, fast-forward (2026-12-11):
  - **Saved logs:** every `npm run live` also writes to `logs/`, with a header (model, seed, prompt fingerprints, the command to repeat it) and a summary at the end (money, followers, Kimi's points, shifts and videos, AI calls, rules broken, real time).
  - **Seeds:** `--seed N` fixes the world's dice. Posting, finding hidden things and Kimi's check-in times each get their own stream, so the k-th post always gets the same roll. The AI's replies still vary.
  - **Rule checks:** `ruleBreaks(world)` checks every world rule after each tick and turn. A break is printed where it starts, once while it lasts, and listed in the summary. It also catches numbers that aren't numbers (NaN).
  - **Fewer wasted calls:** while Mando sleeps, Kimi checks in every 2 to 3 hours instead of every 30 to 60 minutes. Her own finished talking action no longer calls her again while he's busy. Her `wait` option says it's silent.
  - Unused dials removed (`observeMando`, `thinkOrReflect`, `prepMeal.fridgeMeals`).

- Step 6, weekly cycle (2026-12-12):
  - **Rent day:** at 12am Monday (Sydney) the rent is taken, or they're evicted: what coins there are go as back rent, followers drop, and they move to a new apartment. Fortune, belief and Kimi's weekly points follow the result.
  - **Weekly luck:** each week rolls a kind (typical, lucky, drought…) and luck events land through it, never more than the luck cap in a week.
  - **Instant noodles** when the fridge is empty and he can't afford groceries.
  - **Both agents see the week:** the exact time until rent (never rounded up), coins against rent, and for Kimi the shift limit.
  - **The viewer protocol** (`design/server-protocol.md`) with recorded samples, the feed that builds its messages, and an optional `mood` in each reply.
  - **Rules held** over two simulated years for each of 5 seeds with no AI: 520 rent days, all at 00:00 Sydney.
  - **A live two-week run** (`logs/2026-12-12-001355-317h-seed707.log`, 1099 AI calls, no failed calls, no rules broken): both rent days were evictions (43 and 28 coins taken). He worked 12 shifts in two weeks, and ordered takeout a lot. Kimi ran out of points on the Friday of week 1, so she was silent all that Sunday.

- Step 7, memory and relationships (2026-12-12):
  - **Long-term memory** for each of them, in their own words, that survives an eviction: big actions, viral posts, rent days, guilt trips heard, and fights. Prompts show the last 15 key moments plus the last 5 routine ones (shifts and the like), so routine can't push a lie or an eviction out of view.
  - **Weekly reflections:** at the rent deadline each looks back on the week in a short paragraph (at most 600 characters), from their own memories only. Prompts show the last 8. The two prompts are drafts for you: `prompts/reflection-mando.md` and `prompts/reflection-kimi.md`.
  - **Lies uncovered:** when Mando asks about an item she hid, her next line is her answer. If he later finds she hid it, he remembers what she told him. Kimi isn't told he found out.
  - The viewer gets saved reflections as a third log entry kind.
  - **A live two-week run** (`logs/2026-12-12-003648-317h-seed808.log`, 971 AI calls, no failed calls, no rules broken, 4 reflections saved): rent paid in week 1, eviction in week 2. Week 1 shaped week 2. Kimi's reflection said "I spent Sunday repeating myself into the void… I was noise, not support… turn that nervous energy into an actual plan"; on Monday she wrote one plan, then held back for days, thinking "exactly the noise I promised to cut this week". After the eviction Mando wrote: "I'm filthy at her for going quiet when I actually needed a shove, but honestly she was right all along."

- Step 8, the world server (2026-12-12), in `packages/server`:
  - **`npm run server`** carries on the saved game or starts one at the current time. Options: `--new`, `--speed paused|realTime|fastForward`, `--seed`, `--port`, `--scripted` (free scripted agents, for testing the viewer) and `--step-ms` (slow a fast-forward down to watch it). See `design/server-protocol.md`, "Running the server".
  - **Real time:** a tick happens when the real clock reaches it, so one game week is one real week. After downtime it catches up tick by tick, with the AI, so nothing (a rent day, say) is skipped. Fast-forward doesn't wait; paused does nothing.
  - **Saving:** after every step, to `data/game.json` (git-ignored), written to a temporary file then renamed, so a crash leaves the last good save. A save holds the whole run, the four dice streams, the speed and the viewers' last game day, so a restart carries on exactly: a test runs a day straight through and the same day saved and reopened halfway, and they match. Ctrl+C finishes the step, saves and stops. `--new` keeps the old save as `game.json.bak`.
  - **Viewers:** a WebSocket on `ws://127.0.0.1:8787/` (this machine only). Each gets a `hello` (the world, the clock, the last game day), then every update; a speed change reaches all of them at once. A viewer can only send `setSpeed`; anything else is ignored. A test checks that nothing sent to a viewer can reach an agent and that an agent's prompt never holds the other's thoughts.
  - **When the AI fails** it waits 5 s, doubling up to 5 min, and says why once.
  - The stepper (`stepRun`) replaces the run loop, so the server and `npm run live` run the same code.
  - Checked by hand: a scripted server stopped with Ctrl+C and started again carried on from the saved time and speed. A test client connected to a scripted server got the hello and the updates, and its `setSpeed` came straight back as an update with the new clock. A short real-AI fast-forward (seed 909, under $0.01) ran through the server: both agents talked, their turns reached the client, and it carried on from 02:30 after a restart. The key appeared in neither the console nor the save.
  - **End to end with the viewer** (the viewer session, scripted server on port 8790; now merged): the hello filled the history and placed both characters; updates drove the bubbles, walking (out the front door for a shift and back) and the history; Pause stopped the world and Fast-forward resumed it; with the server killed the viewer showed "Connecting…", retried every 3 s, and reconnected after a restart without `--new`.
  - **Left for later, from the review:** startup errors other than a busy port (a failed save, a bug in a step) still end in a stack trace; nothing stops two servers on different ports writing the same save; a stalled viewer's queued messages aren't limited; `--step-ms` also slows real-time catch-up; saves aren't flushed to disk (a power cut, unlike a crash, could lose the last one); the restart tests don't cover the lie watch; the 60 000 cap on `--step-ms` belongs in `SERVER_SETTINGS`.

## Next

1. ~~**World state:** time, needs, money, apartment mess, fridge contents and item locations. Clock ticking and needs changing with no AI.~~ Done.
2. ~~**Actions:** a few of Mando's actions as plain functions that change the world state, tested without AI.~~ Done.
3. ~~**One agent:** Mando alone, returning thought, speech and action.~~ Done; live runs work.
4. ~~**Add Kimi:** her actions, her points, and speech passed between them with thoughts kept private.~~ Done.
5. ~~**Fast-forward:** run a whole simulated day in a few minutes and read the log.~~ Done.
6. ~~**Weekly cycle:** rent, eviction, weekly luck, fortune and belief.~~ Done.
7. ~~**Memory and relationships:** long-term memory, weekly reflections, lies uncovered.~~ Done.
8. ~~**The world server:** real time, saving, live updates.~~ Done.

## Setup questions: answered (2026-12-11)

The 21 questions from setup are settled. The author answered rent: it's taken automatically, and money left over goes to wants, things for the apartment like a gaming chair (designed later). The author asked Claude to set every other number for balance. All are in `dials.ts`, the design files and `decisions.md`. They're starting values to tune in fast-forward.

## Frontend (viewer)

Built in parallel with the simulation, from the author's viewer brief, one step at a time with a review stop after each. Branches `viewer-step-N-…`; plans in `packages/viewer/plans/`; rules in `packages/viewer/CLAUDE.md`; look in `docs/design/art-style.md`.

**Current step:** all ten viewer steps are built, reviewed and merged. Each step is reviewed by a fresh reviewer, fixed, and merged into the local `main` (the author asked for this instead of stopping after each step).

**Done:**

- Step 0, art style (2026-12-11): `docs/design/art-style.md` holds the author's spec word for word; `packages/viewer/CLAUDE.md` holds the viewer's rules.
- Step 1, setup (2026-12-11):
  - `packages/viewer`: a Vite + TypeScript three.js app in the workspaces. `npm run dev -w @kimi-mando/viewer` opens it at http://localhost:5173.
  - An empty stage: cream floor, one rounded test block, soft hemisphere fill and a warm key light with blurred shadows. Drag to orbit, scroll to zoom, right-drag to slide along the floor; the camera can't go under the floor. The floor's far edge fades into the background.
  - Every visual number is in `src/config/visuals.ts`. Tests check the stage is built from the config, that shadows reach every floor corner, and that the camera limits make sense.
  - Reviewed by a fresh reviewer against the brief: no rule breaks. Fixed: panning could sink the camera under the floor; the shadow area missed two floor corners (and its test checked the wrong thing); filmic tone mapping would have shifted the palette colours; the matte material's numbers were outside the config.

- Step 2, mock data (2026-12-11):
  - `src/data/feed.ts`: what any source sends. Each update is the world state plus an ordered log of events and turns (thought, speech, action, and whether it went ahead and how the words went: aloud, written or unheard). `WorldSource` is the interface a live server connection will implement later.
  - `src/data/mock-script.ts`: a hand-written day (wake, scroll, shower, breakfast, shift, gaming, filming, posting, dinner, TV, bed), with a refused action, a written idea and words he doesn't hear. Checked against the shared reply schemas.
  - `src/data/mock-source.ts`: plays the day one beat every few seconds (10 since step 4) and loops. It never simulates; it only ends actions when their time is up.
  - The viewer logs each update to the browser console for now.

- Step 3, apartment (2026-12-11):
  - A dollhouse seen from the front right: bedroom and bathroom on the left, open-plan kitchen and living area on the right; full back and left walls, 1 m inside walls, a low rim at the front and right with the front door.
  - Rounded toy furniture: couch, TV, coffee table, rug, front door; counter with stove and sink, fridge, table and stool; bed, nightstand with a glowing lamp, desk with camera and ring light facing into the room, stool; shower, basin, toilet.
  - Everything is config data (`VISUALS.apartment`): rooms, walls with doorways, furniture as lists of rounded parts. Tests check each piece sits in its room and on what holds it up, each wall runs along its line, and each doorway is open edge to edge.

- Step 4, placeholder characters (2026-12-12):
  - Mando (about 1.55 m, big head, coral hibiscus shirt, khaki shorts, teal slides, phone in his right claws) and Kimi (a small blue dragon, about three quarters of his head's height) are built from rounded parts in the config. The pieces later steps move (legs, arms, head, wings, tail) are named.
  - A spot table says where he goes for each action in each room: the bed to sleep, the couch for TV and gaming, the stove, sink, kitchen stool, shower, the desk stool to film (facing the viewer), the toilet or bed edge or couch for his phone. Talking keeps him where he is; anything unknown uses the room's idle spot.
  - He walks there around furniture: the floor is a 10 cm grid and an A* search finds the way through doorways, smoothed into straight legs. He gets up out of seats the way he got in, turns to face the right way, then sits or lies down. For away actions he walks out of the front door, which swings open, and comes back the same way.
  - Kimi hovers at his shoulder (above him when he lies down), flies to her own spots for her actions (desk, camera, fridge, front door), and wanders the rooms like a pet while he's away.
  - The mock now plays a beat every 10 s, so he has time to get there.
  - Review: settling before he'd finished turning (he lay down backwards), a misleading lying comment, an unknown Kimi action sending her outside, and leaving a seat through the coffee table when plans changed twice were all fixed, with tests that fail if they come back.

- Step 5, Kimi's animation (2026-12-12):
  - No rig and no clips: each frame her motion is worked out from the time, her flying speed and whether someone is talking. She hovers with a gentle bob, beats her wings (faster in flight), sways her tail, squashes and stretches with the bob without changing volume, and leans into her flight.
  - When a line is said aloud she turns to Mando and looks him in the face for a few seconds: a curious head tilt if he spoke, leaning in if she did. Written notes and unheard words don't count.
  - Every size and speed is in `VISUALS.characters.kimi.motion`.
  - Review: her head aimed 12° low when she leaned in, and rolled at big turns; fixed by aiming in the frame her head hangs in and turning before nodding, with tests that measure where her head actually points.

- Step 6, Mando's animation (2026-12-12):
  - Each action plays one of eight clips (idle, walk, sit, sit with phone, sit gaming, lie down, eat, talk) from one table in the config. If a clip doesn't fit the pose of the spot he's at, that pose's basic clip plays (talking to Kimi from the couch keeps him seated).
  - Clips blend smoothly into each other, and his height onto a seat or bed eases over the same time.
  - The placeholder plays stand-in clips made of keyframes in the config. A real model dropped in at `packages/viewer/public/models/mando.glb` replaces it, with its own clips and bones found by the names in the config.
  - Review: every clip after the first was being thrown away by the zero-length step after each update, so he walked without moving his legs. Fixed, with tests that check what actually plays.

- Step 7, bubbles and history (2026-12-12):
  - Speech and thought bubbles float over each character's head: a cloud for thoughts, a rounded box for speech. Mando's are coral, Kimi's blue and purple. Kimi's notes are dashed and unheard words faded. After a reading time they shrink to a small "…" puff.
  - Clicking a character or their bubble opens their history from the right (tabs Mando, Kimi and Both): each turn's thought, speech and what became of it, the action or why it was refused, weekly reflections, and world events.
  - Every update goes through the history first; only new entries pop up bubbles or catch Kimi's attention, so a re-sent update never replays old lines. The AIs' words are only ever shown as plain text.
  - Review: bubbles could cover the open panel and catch its clicks; fixed. Entries are now recognised by who and when, any outcome but "started" reads as not happening, and only a left click picks.

- Step 8, moods (2026-12-12):
  - Each character shows the mood on their latest turn (the world's lists); a turn without one keeps the last. Before any: bored and calm.
  - Mando has four faces: bored (droopy half-shut eyes), smug (a smirk, eyes to one side), guilty (eyes sideways, a wobbly mouth, a sweat drop) and excited (big sparkly eyes, an open smile). On the placeholder they're rounded parts; only the current one shows.
  - Kimi puffs lilac-grey smoke from her snout when frustrated and a tiny orange and yellow flame when fed up. The puffs rise, drift, swell or shrink and fade, and stay in the room as she flies on, so she leaves a trail. Calm shows nothing.
  - The prompts don't ask for moods yet, so only the mock day shows them for now. At the default camera distance they're small; they read when you zoom in.
  - Review: two numbers were outside the config; the face test couldn't catch a part sunk inside his head; the particles relied on their parent staying put. All fixed, with tests.

- Step 9, the real Mando (2026-12-12):
  - Made in Blender by a script in the repo (`packages/viewer/blender/build_mando.py`, run headless; its README says how), no Mixamo account needed. It writes `packages/viewer/public/models/mando.glb` (1.4 MB), which the viewer now loads instead of the placeholder.
  - The same look as the placeholder, smoother: rounded pieces each pinned to a bone of a skeleton with Mixamo's names, in a T-pose, so Mixamo or Quaternius clips could be used later.
  - Eight hand-keyed clips, looping and in place. Sitting and lying keep the placeholder's heights, so he rests on seats and the bed.
  - His four mood faces are painted pictures on thin shells over his face; only the current one shows.
  - A test checks the real file: pieces, clips, faces, his height, walking in place, every clip looping cleanly, and the sitting and lying heights.
  - Review: a Python cache file had been committed; the face pictures had dark edges; clips started one frame late; there was no test for a file without faces. All fixed.

- The live world (2026-12-12), the backend's step 8 done bar:
  - Open the viewer with `?live` to watch the world server (`npm run server`, at ws://127.0.0.1:8787/); `?live=ws://host:port/` for another address. Without it the page plays the made-up day, so it works with no server running.
  - On connecting, the server's last game day becomes the history and sets the moods, without replaying bubbles. Updates then move everyone as before. If the connection drops, a "Connecting…" note shows and it tries again every 3 s.
  - `?controls` adds pause, real-time and fast-forward buttons, for the author only: any viewer could change the world's speed, so visitors don't see them.
  - The viewer now uses the world's own turn types. A turn where the AI call failed or its reply was garbled shows no bubble and appears in the history as "… no answer: why".
  - Checked by hand against the scripted server (free, no AI): catching up, bubbles, walking out of the door and back, pause and fast-forward, and the server stopping and coming back.
  - Fixed on the way: frames before the server's first message crashed the director and stopped the drawing for good. Review found that the repo's `data/` ignore rule had hidden the new files from git; the backend narrowed it to `/data/`.

- Step 10, the real Kimi (2026-12-12):
  - Made by a Blender script too (`packages/viewer/blender/build_kimi.py`). It writes `packages/viewer/public/models/kimi.glb` (0.6 MB), which the viewer now loads instead of the placeholder.
  - No rig: her motion is already code, so the file is a tree of separate pieces (body, head, both wings, tail) at the placeholder's pivots. She's the same size and shape, so her spots, bubbles, smoke and flame fit.
  - Adds the art style's details: big shiny eyes with white highlights and pink cheeks painted on a face shell, two round spines on her head, and a curled tail with a round tip.
  - The parts both scripts use moved into `toy_shapes.py`. Mando's file was rebuilt with them and passed every test.
  - A test checks the file: pieces, face, size, pivots, resting pose, where her snout is, and that her motion moves her.
  - Review: no problems; added tests for falling back to the placeholder (no file, no answer, a file missing a piece) and that each piece hangs from her body.

- The display along the top (2026-12-12), in place of the first stats panel:
  - Top left, how Mando is: food, energy, cleanliness and fun, each a little picture with a bar. A full bar is always good. Click one, or point at it, for its number, how he feels about it, and a graph of the last 24 game hours (already there as the page opens, as far back as the server has kept it).
  - Top right, his followers and coins. A change floats off them ("+15").
  - The bars turn yellow when he starts to feel a need and coral when it's bad, at the design's thresholds, and the picture of a bad one rocks.
  - With `?stats` in the address, one slim line at the bottom left for the author: what he's doing and until when, belief, unposted videos, mess, shifts today, Kimi's points, fortune, weeks survived, evictions, and fridge meals. Visitors don't see it.
  - The pictures are made by `packages/viewer/blender/build_icons.py`.
  - On a narrow screen it's smaller, and steps aside while the history is open.
  - The thresholds are copied from `design/needs-and-actions.md` into `visuals.ts`: if the design changes them, change them there too.

- Actions, milestone 1a: the foundation for making actions look like what they are (2026-12-12). The design is `packages/viewer/plans/2026-12-12-viewer-actions-design.md`, passed by a reviewer; this milestone's plan is `plans/2026-12-12-viewer-actions-1a.md`.
  - A display clock: between the world's updates, the viewer runs the game time on at the world's speed (never more than 10 game minutes past the last update, so a pause or a lost connection never runs ahead). Actions can now change as they go.
  - One look table for every action (`MANDO_LOOKS`, `KIMI_LOOKS` in `visuals.ts`): where he does it, what he plays, what he holds. It replaces four separate lists. Some actions move through stops (a deep clean goes round every room) or parts (takeout: on the phone, then eating).
  - Props: twelve small things he can hold (a spatula, the controller, a box, a spray bottle and cloth, takeout…), hung on three grips in both models (each hand and in front of him). The Blender Mando has the grips too. His phone rests on the nightstand while he sleeps and on the couch's arm while he naps; the controller lies on the coffee table unless he's gaming or Kimi hid it.
  - The made-up day now changes the world as the simulation would, written out by hand: coins after a shift, mess, Kimi's note, and where the phone and controller are. A check makes sure each day ends the world as it found it, so it can loop. New beats: Kimi hides his phone at night and he searches for it in the morning; noodles for lunch; a deep clean; Kimi hides the controller and he finds it (and knows it was her); a late takeout.
  - Review (fix first): everything he held floated away from his hands in the Blender model, because the grips were all at the floor's middle; props tipped with his hand; the shown time could jump back and walk him back with it; the made-up day's clean was nearly all walking; the napping phone was buried in the couch's arm. All fixed, with tests that fail if they come back.

- Actions, milestone 1b: the room reacts (2026-12-12). Plan: `plans/2026-12-12-viewer-actions-1b.md`.
  - The furniture answers what he does, and is off otherwise: the TV shows a slow show or a fast bright game and lights the room in its colours; the burner glows under a pan; the tap runs, foam fills the sink and clean plates pile up as the dishes go on; the ring light and the camera's red light come on while he films (the ring softly once Kimi has set the camera up); a laptop is open on the desk while he works at night.
  - The fridge has a door, shelves with food and a light. It opens for Mando on his way to eat or cook (he now goes by it first) and for Kimi when she preps a meal.
  - Soft particles, all from one emitter: cooking steam, dish bubbles, shower water and steam, noodle steam, "Z"s for sleep and fewer, smaller ones for a nap, and Kimi's smoke and flame.
  - What's on is decided by one small function of the world (`src/characters/room-now.ts`), and shows only once he has settled at the spot. The studio page (`/studio.html`) shows it all too.
  - Left for later: the phone's glow and screen (its clips are being redone), and the final tuning of how each effect reads from the default camera (the furniture and camera are about to move).
  - The new lights make each frame about a third slower to draw, measured with software drawing (290 to 390 ms); not measured on a real graphics card yet.

- Actions, milestone 1b, after its review (2026-12-12): lights that are off no longer cost drawing time, and the first use of one no longer freezes the picture (the page starts slower instead); the TV repaints 18 times a second, not every frame; starting something else drops his trip to the fridge; the fridge is empty when there are no meals; steam is soft puffs, not see-through balls.

- Looks, round 2, part one: staging (2026-12-12, reviewed and merged). Specs: `plans/2026-12-12-viewer-looks-mando.md` (section A) and `plans/2026-12-12-viewer-looks-kimi.md` (item 1).
  - New furniture layout, spots and starting camera, so his face shows at everything he does but the stop at the fridge. Provisional: `decisions.md` lists every old value and where we left the spec.
  - Kimi stays to the right of his head on screen. Bubbles stay inside the window. He walks round open doors.
  - What he holds is bigger, and the steam, bubbles, "Z"s, laptop and ring light are tuned from the new camera.
  - Tests check what the audience sees (`src/characters/staging.test.ts`): the whole home in the window, his face, nothing in front of him, Kimi clear of furniture, the doors, and a way to every spot.
  - Known: Kimi's own desk spot is behind the ring light.
  - Open: one full test run had one failure whose name wasn't kept, and it came back once in part two (again without its name; nine full runs since passed). Probably one of the longest tests running out of time on a busy machine, but not proven. Separately, the longest tests pass the 30 s limit if several full runs share the machine.

- After the layout's review (2026-12-12): the whole home fits a window of any shape; the page opens faster (it gets the lights ready by drawing one dot instead of whole pictures); long thoughts stay clear of their cloud's round edge.

- Looks, round 2, part two: Mando's clips (2026-12-12, reviewed and merged). Spec: `plans/2026-12-12-viewer-looks-mando.md`, sections B and C.
  - New movements, so each action is told apart: he stirs, scrubs, lathers up, mops, carries boxes (on the way to the door too), eats with a fork or chopsticks, games, types, films at the desk or with his phone held out, and searches.
  - Four ways with his phone (slumped scrolling, punching it up when a post is sent, peering at the numbers, at his ear to order), its edge shining in a colour for each.
  - Asleep: eyes shut whatever his mood, slow breathing, and a blanket for a night's sleep but not for a nap.
  - His legs hang in front of every seat, and the TV no longer hides them when he talks in the kitchen.
  - Tests measure the real model: the spatula's blade in the pan, the sponge on the plate, the mop on the floor, the fork at his mouth, claws on the keys, his legs under the blanket.
  - Polish: the blanket follows his belly and feet, with its top folded over; his breathing shows, with or without it; talking while standing has three clear poses; he searches with a slow look each way, hands on hips; his nose stays clear of his phone; with nothing to do he shifts his weight and scratches his belly.
  - After the clips' review: his hands keep out of Kimi's place, the furniture and the walls, checked at every place he does each thing (`src/characters/mando-reach.test.ts`); watching TV, he taps a foot, tips his head and scratches his belly.

- Looks, round 2: Kimi (2026-12-12, reviewed and merged). Spec: `plans/2026-12-12-viewer-looks-kimi.md`; where we left it is in `decisions.md`.
  - All 14 of her actions look different. The four ways she talks to him differ in height, in which way she's turned, and by hearts or a grey cloud. The rest have her at work: writing with a pencil, fussing round the ring light until it flickers on, prepping a meal between the fridge and the island, carrying his clothes to the door, tidying low over the floor with a cloth in every room, and carrying off his phone or the controller.
  - How she moves for each is a gesture in the config (`KIMI_GESTURES`: how she's held, plus moves that repeat), added to her usual hovering by `src/characters/kimi-gestures.ts`. An action is a list of parts with a place each (`KIMI_LOOKS`); the next part waits until she has got to this one's place, so nothing is skipped at a fast speed.
  - What her work leaves (note card, plan sheet, idea square, work clothes, the ring light's soft glow) shows only while the state says so. A phone or controller she hides is in one place at a time: where it lay, under her, or hidden.
  - She flies round and over the furniture, the walls, the doors as they stand, and Mando (`src/characters/kimi-steer.ts`). Measured over about 1,000 trips between her spots and his, with the doors open, she used to clip something 365 times; now never (her work at a spot, right up against something, isn't counted). The test that stays flies her at every piece of furniture, wall and door, and on the trips that were hardest.
  - The made-up day plays all her actions, and still ends as it began.
  - The test that he never touches a door ran out of time once on a busy machine (30 s), and may be the failure without a name above. It and the other slow ones are quicker now: none took over 10 s in the last full viewer runs.
  - Walking beside him, she keeps out of his head: if a wall or a piece of furniture would push her into it, she goes over it.
  - No new lights. Tests check the order of every action's parts, that nothing shows twice, and that the audience can see her at every spot.
  - Known: her face is too small to read from the audience's camera, so only her shape and place tell her talks apart. If he's in the way of the fridge's door it stays shut, and she reaches at a shut fridge.

- Looks, round 4: how he gets from one thing to the next, and his moving boxes (2026-12-12, reviewed and merged). Spec: `plans/2026-12-12-viewer-room-and-flow.md`, part 1 and 2.2.
  - His feet stand still on the floor as he walks: over the whole made-up day, the standing foot moves at 0.14 m/s (middle value), down from 0.53. He's on the move for 173 s of it, down from 199.
  - He hops on and off everything he sits or lies on (`src/characters/mando-moves.ts`), and finishes a hop before he goes anywhere else. Tests walk him between every two spots: he's never inside the couch or bed at floor height, and never moves in jumps.
  - He takes things with him: his food from the fridge, the mop from room to room, the controller from the table. Moving out, each box lands on a pile by the front door.
  - The made-up day gives the shower, the fridge meal and the noodles more time, so he's seen doing them after the walk.
  - A closer view when someone asks for it (button or C key): `src/scene/closer-view.ts` and `src/ui/closer-button.ts`. Tests check that at every spot of every room his face and Kimi are in the window with nothing in front.
  - He hurries when he's short of time, in fast-forward say: up to 1.4 m/s instead of 1. Kimi keeps clear of him, the doors and the furniture at that speed too.
  - He makes his noodles at the stove first, then carries the steaming cup to the table.
  - Kimi keeps out from in front of his face as he walks and gets onto things. A test measures it from where the camera starts, for walks all over the home.
  - He keeps more room from what he walks past: an arm goes over 5 cm into something for 2% of his walking, down from 11%. The mop he carries stays just off the floor, its pole in his claws.
  - He cheers when a post did well or he has new followers, and slumps when it flopped or he has fewer, from the moment his phone bursts (`popReactions` in `visuals.ts`).
  - They look at each other: Kimi comes round to talk, he turns his head to her while a line shows, and he answers with a nod, a look away or a sinking head (`src/characters/mando-gaze.ts`).
  - Coming home, he looks at her if she's waiting by the door.
  - He holds up what he finds, the phone or the controller, and if he has caught Kimi he looks at her and she backs down. The studio page takes `found=phone` or `found=controller&caught`, with `mando=searchForItem`.
  - He reacts to his news in fast-forward too: he sits down first, then bursts and cheers or slumps, then goes on.
  - The closer view follows him from room to room as he walks in. He talks with empty hands, and his noodle cup is big enough to see.
  - Known: on the stools his back is to the audience for about half a second. Where he steps up to the stove or the sink, or sets off from there, an arm still swings into the island for a moment.
- Looks, round 4: the room (2026-12-12, reviewed and merged).
  - The room remembers: up to eight heaps of mess, by the world's mess number and off every way he walks, and the meals Kimi prepped, in the fridge.
  - Night, dawn, day and evening, by the shown game time (`src/scene/daylight.ts`), with three lamps and a window. The studio page takes `time=22:00`.
  - His phone bursts with hearts, arrows or a grey puff when his followers answer (`src/characters/event-pops.ts`), and he stays to see it. The made-up day has him check his stats at 21:20. The studio page takes `pop=viral` (or decent, flop, gained, noGain).
  - Small fixes: half as many dish bubbles, away from his face and the plate; Kimi's cloth right under her as she cleans.
  - Known: a burst is small from the audience's camera: its colour and shape read, not how many there are.
- Round 5, the words (2026-12-12, reviewed and merged).
  - One bubble at a time: the thought, then the line once he's where he says it, then a "…" puff that fades after 3 s (`src/ui/bubbles.ts`). A puff is on screen in 12% of the made-up day, down from 94%. Both show together only when time runs too fast for one after the other.
  - A line nobody heard says why, and a refused turn shows the world's reason under his thought.
  - The home is empty until the first update arrives. The pointer shows that a character can be clicked.
  - The change to when bubbles show is provisional: the old way is written down in `docs/decisions.md`.
- Round 5, the goodbye and the hello at the front door (2026-12-12, reviewed and merged).
  - He stops for the work clothes Kimi laid out and carries them out (`viaFor` in his looks). The made-up day gives his shift 14 s more for it.
  - Kimi sees him off, and is there when he's back, if she has nothing of her own to do (`door` in her config, `src/characters/kimi-flight.ts`).
  - In the made-up day she has done tidying at 12:30 and waits for him at the door, so the page without a live world shows the hello.

- Round 6, Kimi and the room (2026-12-12, reviewed and merged).
  - Kimi's plan is a white sheet with blue lines and her video idea a yellow square, so the two are told apart from the camera's first place. The wall lamp is a lamp on an arm.
  - A huff for the guilt trip, and calmer smoke for her frustrated mood.
  - The light goes over to a jumped time in about two seconds.
  - Kimi fidgets beside him now and then, where there's room for it.
  - Lines that used to go missing show now: one still waiting as the next turn comes, and his on a short way out.
  - Her three hellos at the front door are told apart from afar, and she's there in time, also after a pause.
  - She no longer gets stuck on her way (by the bathroom basin, or the fridge's open door). If she ever makes no headway for 2 s, she goes over everything instead.
  - Nor does she hang where the place she's heading for is taken: right up against the fridge while he's out, or where he has walked onto it as she tidies. She stops beside it and goes on.
  - Her list of his failures comes out only once she's beside him, and is put away as he walks off.
  - It stays out while he searches: his head sways, and it used to pop in and out.
  - After the last blind test (23 of Kimi's 27 pictures named, the bar is 90%): a list of red crosses for his failures, a play sign on her video idea, and wings and lines by her snout that show her talking. She also has hold of what she hides, and her pencil is beside her. A fresh person then named 26 of 27.

- After the last blind test (34 of Mando's 37 pictures named, 92%), its three misses (2026-12-12, tested again since: see the top of this file).
  - His follower numbers are a bar chart on his phone that the audience can see, and he counts along it.
  - Ordering takeout is a call: the phone flat on his ear, a menu in his other claws.
  - Instant noodles have their own pot, and the open cup stands beside the ring.
  - After a second test (35 of 37): posting a video is a swipe that sends Kimi's video card off his screen, and a bar that fills while he waits.
  - He answers the line he hears, and the closer view goes past a room he only cuts the corner of.
  - When he has lost followers, the chart on his phone turns red and falls.

- Two wishes of the author's (2026-12-12).
  - He showers without his clothes: plain fur, with the clothes in a heap on the floor (`src/characters/mando-clothes.ts`). He changes in a puff of steam on the tray. Tests jump the world about 150 times and check every frame that he's never undressed anywhere else.
  - The made-up day opens at 07:33, as he misses his phone: Kimi says good morning by name within 5 s, and he asks her about it by 15 s. The live view is as it was.
- The neon sign and the who's-who card (2026-12-12).
  - The sign hangs over the kitchen's island, where the wall lamp was: the time and what he's doing, or where he is and when he's back. Its words are in `src/ui/sign-words.ts`, its looks in `neonSign` in the config.
  - The studio page keeps the sign dark; add `sign` to its address to see it.
  - The card shows on a first visit, with a small "Who's who" button to bring it back. To see it as new again, clear the site's data in the browser.

- The little gags, first part (2026-12-12, waiting for review; `plans/2026-12-12-viewer-gags.md` has the whole list).
  - While he's out on a shift, he's in a soft cloud in the sky (`src/scene/cloud.ts`): waist up behind a pizza counter, in a red cap and an apron, tossing dough without looking. It has its own place in the window, so it stays put as the camera turns: right of the neon sign's place, or over the home on a phone. After dark it's lit from inside.
  - It puffs in after he has gone out of the door, and puffs away before he comes back in. Tests check every frame that he's never in both places.
  - His three starred gags at work: the dough spins on one claw and lands on his head; he throws it up and it never comes down; a slice for the box, a slice for him.
  - `src/characters/gag-turns.ts` picks whose turn it is and which one, for both of them: shuffled, one at a time, never during a line.
  - Kimi, home alone with nothing to do: a proud loop under the cloud, his spot on the couch (too big for her), and playing him in a shirt like his. She drops it at once when she gets something to do or he's on his way back.

**Next:** your call, from the ideas at the top of this file. All the milestones in `plans/2026-12-12-viewer-actions-design.md` are built. Mixamo isn't needed: both characters were made and animated without it.

**Open (viewer):**

- Moods: the world's replies have an optional `mood` (on main since the backend's step 6), but the agents only fill it once the author's prompts ask for it. Until then only the mock shows moods.
- Using the world's mood lists made the viewer import `@kimi-mando/shared` at run time, which brings Zod and the schemas into the page (about 24 KB more, gzipped). Marking `shared` as free of side effects (`"sideEffects": false` in its package.json) would let the build drop them; that's the backend's package, so it's been suggested to them.
- The scoreboard in `design/viewer.md` (weeks survived, evictions) isn't in the viewer brief's steps; the backend's step 6 adds `record { weeksSurvived, evictions }` to the world, so it can be shown once that's on main.
- `docs/README.md` doesn't list `design/art-style.md` yet (the brief limits edits to other docs).
- **Agreed with the backend session (it owns `shared` and the server):** the live feed will be `WorldUpdate { state, log }` with turn outcomes (started, rejected, invalid, failed), reasons and whether words were heard; the last game day of log entries on connect (late visitors); an optional `mood` on agent replies; samples in `docs/design/protocol-samples/`. The mock now starts from the sample world, so new shared fields reach it automatically.
- `docs/design/art-style.md` keeps the author's words (Mixamo auto-rigger). Mando was instead rigged and animated by a Blender script, with no Mixamo upload, as the author asked ("try do it all yourself first"); see `decisions.md` (Viewer). Update the art style's animation plan if the author agrees. If better clips are wanted later, the skeleton uses Mixamo's names, so Mixamo clips could be added with the author's account.
- Watching live: `npm run server -- --new --scripted --controls --speed fastForward --step-ms 500` is free (no AI) and good for trying the viewer; then open the viewer with `?live&controls`.
- Kimi's motion sets her body's and head's turn and size outright, so a new model of her must rest those unturned and at full size (`kimi-glb.test.ts` checks it).
- **Before step 8 (moods):** the mock's state never changes beyond rooms and actions: coins, needs and Kimi's help stay at their starting values even after a shift. Moods need a cause; until the design gives one, beats could carry mood or state changes as script data.

## Still open, for later steps

- **Wants:** the list of things Mando can buy, their costs and effects (in `open-questions.md`).

## Notes from the last session

- **Step 5 live day** (`logs/2026-12-11-224118-24h-seed276955605.log`): 58 AI calls (before: 74 to 96), no rejected or invalid replies, no failed calls, no rules broken, the key not in the log, 3 minutes 53 seconds of real time.
  - Kimi laid out his work clothes at 7am and made a plan. **He took a shift on the first nudge** ("Yeah alright, one shift. But only because you made it a whole thing.") and a second one after lunch. He filmed one video with her camera set-up (a flop, +1 coin), and was in bed by 8pm. He ended on 91 coins.
  - She spent 14 points and waited 32 times. Overnight she checked in 3 times instead of about 12.
  - Worth watching: he gave in easily twice in one day. Whether that's luck or the prompt needs a few more runs.
  - This run used the old shared dice, so repeating its seed now gives different luck.
- **Making Mando harder to convince** (the author's request). Each version ran on the same three seeds (101, 202, 303), 24 game hours each. "Lines" counts what Kimi said before his first shift:

  | `prompts/mando.md` version | Kimi's lines before his first shift | Shifts started that day |
  | --- | --- | --- |
  | Before (4 runs) | 1, 1, 3, 3 | 2 every time |
  | v1: "first answer is always no", "never two in a day" | 3, 7, 14 | 1 |
  | v2: "first few answers are always no", "rent doesn't feel real early in the week" | 5, 8, 9 (no shift on one day) | 0 or 1 |
  | v3, kept: the same ideas worded as tendencies, plus "it's still your call every time" | 4, 5, 5 | 1 |

  - The author asked that it not be hard-coded and that Mando keep free choice, so v3 swaps the "always" and "never" for tendencies. That made him slightly easier than v2.
  - He also no longer echoes the old example line ("only because you made a whole plan… kind of sweet"), which he'd copied almost word for word. It's replaced by a refusal.
  - **A week to the rent deadline with v3** (`logs/…-113h-seed404.log`, 318 AI calls, 21 minutes): he worked 7 shifts and 1 late-night grind, 3 of them on Sunday with rent hours away. He still ended on **95 coins, 5 short of rent**, because he ordered takeout 11 times (15 coins each, against 8 for a whole grocery run). That's an economy question for the weekly-cycle step.
  - **Shift limit and softened early-week line, three game weeks** (seeds 404, 505, 606, `logs/2026-12-11-233819-113h-*.log`). Per day, Wednesday to Saturday: one shift each day, after Kimi talked to him 3 to 9 times. Sunday: two shifts (the new limit) and 0 to 3 late-night grinds. He ended on 76, 107 and 107 coins at the deadline. No rules broken; 274 to 307 AI calls and 18 to 23 minutes a week; about $0.15 a week. Kimi always has to convince him, and it never comes down to Sunday alone, but early shifts are the usual outcome, not "quite unlikely" (see `prompt-suggestions.md` #3).
  - In that week Kimi tried to speak with `wait` 16 times, which was refused each time (speaking costs a point). The "silent" hint on `wait` hasn't stopped it.
- Step 5 was reviewed by a fresh reviewer: no critical problems. Fixed:
  - The world's dice and Kimi's check-in dice were one stream, so the same seed didn't give the same luck once the AI did anything differently.
  - A lasting rule break with changing numbers (a need drifting past 100) would have printed every tick and counted hundreds of times.
  - The rule checks missed NaN.
  - The saved log showed the full path to the home folder; it now shows `logs/…`.
  - Also: real time could read "5m 60s"; seeds above 4294967295 gave the same dice as smaller ones.
- From the step 5 review, left for later:
  - Rule-break lines print just before that tick's events, rather than after them.
  - The away and phone action lists in `rules.ts` are copied from the catalogue; a new away action would need adding there too.
  - The summary counts shifts and videos started, so one still running at the end counts as done.
  - If a run crashes, the saved log stops with no summary or reason.
  - One error path in the AI client (reading the reply body) isn't passed through the key redaction. Low risk: that error doesn't include the key today.
  - The `onTick` test checks the time but not the events it receives.
  - Kimi can still talk once every 15 minutes during his TV time, up to the cap: slower than before, but still a monologue.

- Step 3 was reviewed by a fresh reviewer: no critical problems. Fixed: the API key could leak into the log through a malformed-key error; an unusual reply shape could crash the run; options now say lengths go in steps of 5; OpenRouter must use hosts that honour JSON mode.
- **Cost to watch:** about 100 AI calls a game day when Mando idles, as designed. If he chains many 5-minute actions it can reach about 290, because every finished action triggers a turn.
- `prompts/mando.md` is in place (added at the author's request, with two approved changes to the `minutes` line: adding it, then showing it as a number, because the first live run sent `"20"` as text). The code fills its placeholders and accepts its answer shape.
- First live run (3 game hours, 7 calls) cost about $0.002. The key lives in the git-ignored `.env`.
- Full-day live runs: with the first prompt he took a shift unprompted, so the author made his prompt say he never works on his own. The rerun (33 calls) had no shifts: he scrolled, filmed and posted three videos, and ended on 47 coins. Two of 33 replies were rejected (an unknown action with `minutes: 0`, and a reply missing `thought`). He corrected himself the next turn. The log doesn't keep the raw reply, so the exact text is unknown.
- Content rebalance: posts pay about 2 coins and filming costs 25 energy. With the numbers alone he still filmed 5 videos in a day, quoting "filming doesn't feel like work" from his prompt. The author approved changing that line to "the fun kind of work, but it takes it out of you". The next run had 2 videos on Wednesday, then gaming and sleep, and 1 on Thursday morning. No shifts; he ended on 35 coins. The author then asked for him to be excited to film while still being drained by it. The line became "the best part of your day … buzzing … the next idea can wait till tomorrow". The next run had one video a day, pitched with real enthusiasm, and no shifts. One reply was rejected for `minutes: 0` on a fixed-length action; this is the second time a model has written 0 for "not applicable". With the author's OK, `minutes: 0` now counts as not given, like `null`.
- **Before the first live run:** copy `.env.example` to `.env` and add an OpenRouter key. `npm run live -- --show-prompt mando` shows exactly what he'll receive. Not verified yet: whether a zero-data-retention host serves DeepSeek V4.1 Flash. If none does, every turn logs "AI request failed".
- Step 4 was reviewed by a fresh reviewer: no critical problems. Fixed:
  - The fridge could show more prepped meals than meals (he ate or cooked the meal she was prepping).
  - A failed AI call with speech waiting retried every tick instead of waiting for the heartbeat.
- **Live day with both agents** (96 AI calls, no rejected replies or failed calls, the key not in the log):
  - Kimi staged everything overnight (clothes, camera, idea, plan), waited until he woke, then nudged once. He worked a shift. He also filmed 3 videos and ended on 37 coins.
  - She waited 47 times. While he slept she checked in about every 40 minutes, repeating nearly the same thought each time, which uses calls but no points.
- After telling Kimi that videos almost never pay (74 AI calls, no failures):
  - She spent nothing on content (before: 5 points on ideas and the camera). She backed his filming in words while steering him to a shift, and he worked one. He ended on 61 coins and she on 39 points.
  - Once she tried to say "Deal…" with `wait`, which was refused because waiting is silent, so he never heard it.
- From the step 4 review, left for later:
  - ~~**Kimi's monologues**~~ fixed in step 5.
  - **Kimi's memory fills up:** her 10 action slots fill with his routine ("started", "finished", what he said), so she forgets her own earlier attempts.
  - ~~**Dials out of step with the code**~~ fixed in step 5.
  - **At 0 points, Kimi can't answer him:** talking costs a point and waiting must be silent.
- Small things left for later (decide when they matter):
  - Each action uses two of the 10 memory slots (started and finished), so he remembers about 5 actions. Is "about 10 actions" meant as 10 lines or 10 actions?
  - No length cap on thoughts and speech; a runaway model could make prompts very long.
  - Rejection reasons are in the third person ("He doesn't have his phone").
  - No request timeout; a stalled provider pauses a fast-forward run for minutes.
  - Extra fields in a reply are silently dropped rather than rejected.
  - From earlier steps: time-unit constants, "Sept" label width, a daylight-saving sweep test.
