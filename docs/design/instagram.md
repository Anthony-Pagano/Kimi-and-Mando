# Mando's real Instagram

**Status: approved by the author on 2026-12-12.** All five build steps are built; the author is happy with the first and chose the voice (`am_puck`). Steps 4 and 5 have only ever talked to a stand-in for Instagram, and posting is still locked. Lines marked **(proposed)** were the builder's suggestions, approved with the rest; they're the first to revisit if something doesn't work.

## What it is and why

Mando makes real videos, starring his own 3D figure in his own apartment, and posts them to a real Instagram account. He writes the script, edits the video, and writes the title and caption himself. Real views and followers come back into his world.

**Why:** he already comes up with video ideas all the time, and the author wants to see how they'd actually do with real people. How he takes real flops and real wins is part of the experiment.

## Goals

- He makes every creative choice: idea, script, shots, edits, title, caption, when to post, or whether to bin it.
- It's cheap: the picture costs nothing to make, and the voice is free, or about a cent or less a video if a paid one is chosen.
- Once the branch is complete and the server is up, it runs by itself. The author approves nothing and looks after nothing.
- Nothing is posted to Instagram until the deployed server is up.

## Not part of this

- Reading or answering comments, messages or tags. Only numbers are ever read from Instagram, so nobody online can talk to either agent.
- Any platform other than Instagram.
- AI-generated video clips.
- Deploying the server. This branch only makes sure posting stays off until that's done.

## What would make it a failure

- A video reaches Instagram from a development computer, a test or a fast-forward.
- The same video is posted twice.
- A problem with a video, Instagram or the voice stops or slows the world.
- The author has to step in during a normal week.

## Making a video

1. **Film** (2 hours, as today). When it finishes, Mando writes a **shot list**, which is saved as a draft. Kimi's content idea, if he has one, is shown to him as he writes. (Today her words are thrown away when filming starts, so they need to be kept with the filming.)
2. **Edit** (a new action, as often as he likes). He reads the draft back as text with timings, then sends back a changed shot list: lines rewritten, shots cut or reordered, angles, words on screen, sounds and speed changed. He can also leave it as it is, or bin it. The timings are a guess from how much he says. The same list sent back counts as leaving it.
   - **(proposed)** 30 to 60 minutes (he chooses), at the bedroom desk, energy −5, boredom −5 an hour, a small action. In the viewer he types at the laptop, which already exists.
3. **Post** (5 minutes, as today). He picks which draft. It's checked, made into a video and uploaded in the background while the world carries on.

He can't truly watch his video: the model reads text. He gets it read back, shot by shot.

### The shot list

An example (made up here, not from his prompt):

```
TITLE    I got evicted and learned nothing
SHOT 1   desk, close-up, smug     "So. Funny story."
SHOT 2   living room, vlog pose   "Turns out rent is every week."
         on screen: EVERY. WEEK.  slow zoom, record scratch
SHOT 3   couch, lying down        "Anyway, follow for tips."
CAPTION  day 1 of my comeback #sydney
```

- **Each shot:** a place and pose, an angle, a face, the line he says (may be empty), words on screen, one camera move, one sound effect, and a speed. Everything but the words comes from a fixed menu, checked with Zod like every other AI reply. How long it will be is guessed from the words, and one that's too long is sent back to him, as it could never be made. The menu lives in one file so it can grow.
- **The first menu** uses movements he already has: talking at the desk, vlogging in the living room, lying on the bed or couch, gaming, cooking, scrolling, and cheering or slumping while seated.
- **(proposed) Limits:** 1 to 12 shots, 5 to 60 seconds in all, captions up to 2,200 characters and 5 hashtags (Instagram's own limits), at most 5 drafts at once.
- **The title** appears on screen at the start and on the cover. Instagram has no separate title for Reels.
- **A bad reply:** one retry. If filming still gives nothing usable, the footage was no good: no draft, and the energy is spent. If editing does, the draft stays as it was.

### Learning to make content

`prompts/content/` holds short lessons in plain text. Each teaches one thing about good Instagram videos that people might share, like stopping the scroll or writing a skit.

- **How he uses them:** before writing a video he sees only the list, one "read this when" line for each lesson. He says what he wants to make and picks up to 3, or none. Code then gives him those lessons, and he writes the shot list. That's one extra AI call a video.
- **Adding one:** drop a file in the folder; no code changes. The first line is its name, and the second says when to read it.
- **Only lessons for now:** no extra characters, costumes or voices. A skit is him alone, or him playing both sides.
- **They teach, they don't choose.** The idea, the script and whether to read anything are his.
- **His own notes**, in a live game: once a video has its result and he has a moment, he can write himself one short note (up to 200 characters) about what to do again or differently. That's one AI call a video. He sees his notes whenever he writes or edits. He may learn the wrong lesson, and that's fine. They're private, like his thoughts: not for Kimi, nor for viewers. In practice there are none, as the dice have nothing to teach him.

### Originality

Each video he writes, and each one he changes, is compared with every other video of his: all that ever went up, what's going up and his other drafts. What he binned doesn't count.

- **How:** by meaning, with plain arithmetic and no AI call. A word table gives every word 256 numbers, and words used alike have much the same ones. A text's numbers are its words' added up. Two texts are as alike as their numbers point the same way: 1 is the same, 0 has nothing to do with it. Half of a video is what he says it's about, and half its title and lines.
- **Too alike** (0.55 or more, a dial): he's told which one it's like, and starts again from a new idea, once. If that's too alike as well, he keeps it, with a warning. He can change it, bin it or post it anyway: what goes up is his to decide. The warning goes when he bins the other one, or makes that into another video.
- **What it can't do:** say why two are alike, or tell two good jokes on one subject from the same joke twice. On 24 of his real scripts it caught 47 of 48 pairs about the same thing, with one false alarm in 216 (`plans/2026-12-14-originality-check.md`).
- **The table** (`potion-base-8M`, MIT licence, 31 MB) is downloaded once into the data folder. Without it nothing is compared, and the world carries on.
- Kimi never hears of it, and viewers aren't sent what a video is about before it's up.

### His prompts

He needs new prompts (one each for choosing an idea and lessons, writing a shot list, editing, checking a video before it goes up, and his note on how one did), plus the new action in `prompts/mando.md`. The author has given permission to edit the prompts for this feature, so the builder writes them straight into `prompts/`, in Mando's existing voice, and shows the author what changed at each step's review.

His prompt said one of his videos once got 40,000 views, which isn't true of the new account, so that's now on an old account he can't get back into.

### The finished video

- Upright 9:16, 720 × 1280, 24 frames a second, MP4 (H.264 video, AAC sound).
- Made from the viewer's own apartment and figure. The studio page (`packages/viewer/src/studio`) already plays any action from any angle, one step at a time, which is the starting point.
- The desk camera, ring light, neon sign and interface (bubbles, stats) are hidden. From the desk camera's spot they block the shot. The apartment's little gags are off too: they'd break into what he's saying.
- The apartment looks as it did when he filmed: time of day and mess.
- Kimi is never in the picture: only he can see her. Viewers hear about her from him, and can wonder whether she's real.
- **Voice:** a stock synthetic voice, never a copy of a real person's. The author picks it from samples in build step 1. The samples come from free voices that run on the computer itself, following the viewer's "free only" rule. Paid voices are tried only if none of those suit, and only after asking. The provider and voice are one setting. Each shot lasts as long as its line, plus a short pause.
- **Mouth:** opens and closes with the loudness of his voice. He has no such movement today.
- **Captions:** what he says, always on screen.

**How long it takes:** in a test on the author's computer without a graphics card, one 720 × 1280 frame took about 3 seconds, so a 30-second video would take about 37 minutes. That's fine in the background: videos are made one at a time, only when posted, and go up when ready. **(proposed)** Aim for within 2 hours of him posting. One that takes over 4 hours is given up on.

## Posting is off until the server is up

There are two modes, and **practice** is the default.

| | Practice | Live |
| --- | --- | --- |
| When | Always, unless every condition on the right is met | The server's environment has `INSTAGRAM_POSTING=live`, the game runs in real time, and the agents are the real AI |
| Videos | Saved to `data/videos/` to watch. None are made in fast-forward unless asked for | Uploaded to Instagram |
| Results | The dice, as today, straight away | Real numbers |
| Everything else: the safety check, the limits, refused drafts | The same | The same |

- `INSTAGRAM_POSTING=live` is set only on the deployed server. It's never in the repo or in `.env.example` as a live value, and a `.env` file can't set it: it's read before that file is.
- **The last lock:** live mode refuses to start while `instagram.ready` in the server's settings is `false`. The author opened it on 14 December.
- **Neither kind of save starts as the other.** A live save refuses to run anywhere without the switch, and a practice save refuses to run with it.
- Practice mode makes no request to Instagram at all, and a test checks this.
- **Going live starts a new game:** no memories, drafts or coins carried over, so everything he remembers about his videos is true.
- **A game is practice or live for good**, set when it starts and stored in its save. A live game never falls back to dice, and viewers can't change its speed.
- **Catching up** after the server was off replays the missed time quickly. He can film and edit then, but posting isn't offered until the game is back at real time, so old posts never go up in a burst.
- Videos from practice are never uploaded later. Only what he posts after the switch goes up.
- The posting code is built and tested against a fake Instagram. The first real post happens on the deployed server.

**Where the server runs:** on Fly.io (`../hosting.md`). The plan was Vercel, but its programs stop after a few minutes, and this one runs all the time.

## Uploading

The author's three steps, v27.0 of Instagram's API. There are two ways in, with the same calls, and the key says which (`mode.ts`):

| | Facebook's side | Instagram's own login |
| --- | --- | --- |
| Who can have it | **What the author's app uses.** Newer apps are only offered this ("Unified login") | Only older apps |
| The key starts with | `EAA` | `IG` |
| Where | `graph.facebook.com` | `graph.instagram.com` |
| Also needs | The account's number, `INSTAGRAM_ACCOUNT_ID` | Nothing |
| Permissions | `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights` | The same three, starting `instagram_business_` |
| How long it lasts | Depends how it was made: some never end, others last an hour or 60 days. The server can't renew it | 60 days, renewed every week |


1. `POST /<IG_USER_ID>/media` with `media_type: REELS`, `video_url`, `caption`, `share_to_feed: true`, and `is_ai_generated: true`, Instagram's AI label.
2. `GET /<CONTAINER_ID>?fields=status_code` once a minute (Meta asks for no more) until `FINISHED` or `ERROR`.
3. `POST /<IG_USER_ID>/media_publish` with the `creation_id`.

- **`video_url` must be public**, so the video first goes to online storage, with a random name. **(changed while building, for the author to confirm)** That's the site itself, under `/videos/`, deleting each file a week after it's posted. It was going to be Cloudflare R2, which needs one more account, with a card.
- **What to upload** is the list of videos that the saved world says are on their way up, so nothing else can ever go up. Each one's progress is written down after every step, in `data/instagram/videos/`.
- **The account** is a professional one whose bio says Mando is an AI character. An app that only serves its owner's account needs no Meta app review. The site goes in the profile's website link, by hand in the app: Instagram's API can't change the profile.
- **A line under every caption,** after his own words: "Mando is an AI. Watch him live, and read what he's really thinking, at kimi-and-mando.fly.dev (link in bio)", with the site taken from `SITE_URL`. The author asked for it (15 December), so that people on Instagram know there's a site where you can watch him and read his thoughts. It's added only on the way up (`packages/server/src/instagram/caption.ts`, the words in `settings.ts`): his world, Kimi and the safety check only ever see his own caption, and he still writes every word of it. A link in a caption can't be tapped, hence "link in bio". If the two are too long for Instagram, his words are cut short, never the line.
- **(proposed) At most 2 uploads in a real Sydney day**, his natural limit. After that the action isn't offered until tomorrow.

## Running by itself

- **Safety check before every upload**, since nobody reviews posts. It covers the title, caption, lines and words on screen:
  - fixed rules in code: lengths, a list of banned words, no links and no @ tags;
  - a separate AI call with a checklist: hate, sexual content, violence, self-harm, anything illegal, real people, attacks on real companies, politics, medical or money advice, asking for money, and claiming to be a real human.
  - If it fails, the video isn't made. The draft goes back to Mando with the reason, as "Instagram wouldn't take it", and he can't post it again until he has changed it. If the check can't be reached, nothing is posted and it tries again at every tick, for up to a game day; then he has it back as it was, as "the upload failed". If it answers with nonsense twice, that's a no.
  - It lowers the risk but can't remove it. Some posts the author wouldn't have chosen may go up.
- **The login:** a key from Facebook's side has to be one that never ends, as the server can't renew it. Instagram's own lasts 60 days, and the server renews it every week.
- **Failures:** each step is retried with growing waits for up to 24 hours, then the draft goes back to him as "the upload failed". The world never waits for any of it.
- **Restarts:** each video's progress is saved, so a restart carries on. If the server doesn't know whether a publish went through, it asks Instagram what became of it, and looks at the account's latest posts, before doing anything else, so nothing is posted twice. Until that's known the video isn't given up on either, even after the 24 hours, and no other video goes up. So nobody should post on his account by hand.
- **No spending cap here.** The design had one of $3 a month for the checks, but a check costs about a hundredth of a cent and the voice is free, so it could never be reached. A credit limit on the OpenRouter key covers these and every other AI call.
- **A blocked account:** if Instagram says the account or login may not post, posting stops. The login is checked every hour, and every 5 minutes while Instagram doesn't answer or refuses it. He can't post meanwhile. After a block it's tried again when a waiting video's next try is due, or after 6 hours if none is waiting.
- **While posting is stopped**, for whatever reason, the action isn't offered and he's told "Instagram isn't working at the moment". He can still film and edit, up to his 5 drafts. Results he's waiting for arrive when the numbers can be read again.
- **What can't fix itself:** Meta locking the account, or a login that expired while the server was off for weeks. Posting then stops, the server says so once in its log, and the world carries on.

**The author's one-time setup**, at deployment, once they've opened the last lock. All keys stay in the server's environment:

1. **The server:** an always-on computer with Node and the project. The computer that makes the videos also needs a font with emoji (on Linux, `fonts-noto-color-emoji`), or the emoji in his videos come out as empty boxes.
2. **Instagram:** a professional account whose bio says Mando is an AI character. In the Meta app's dashboard, add the account and generate its login, with three permissions: read the account (`instagram_basic`), publish (`instagram_content_publish`) and read the numbers (`instagram_manage_insights`). That's `INSTAGRAM_ACCESS_TOKEN`. The account's number is `INSTAGRAM_ACCOUNT_ID`.
3. **The site's address,** where Instagram fetches his videos: `SITE_URL`, like `https://kimi-and-mando.fly.dev`. And **the video worker** and its key, as the site's machine is too small to make them (docs/hosting.md, "The video worker").
4. **The AI:** `OPENROUTER_API_KEY`, with a credit limit set on it at OpenRouter.
5. **Start it once** with `INSTAGRAM_POSTING=live` and `--new`, and from then on without `--new`, which would start his life over. It says "LIVE", and then whose account it posts as.

If Instagram ever ends the login for good, put a new one in `INSTAGRAM_ACCESS_TOKEN` and restart: it replaces the old one.

## Real numbers in his world

In live mode, real numbers replace the dice. In practice mode the dice stay, with the new tiers below, and so does losing 20% of his followers in an eviction.

- **Followers** are the account's real count, read every hour. He'll probably start from 0. An eviction no longer costs him 20% of them.
- **Checking his stats** shows real followers and each recent video's real views and likes. He sees views only then, and when a result comes.
- **Coins:** five results, each needing ten times the views of the one before. The author asked for more tiers and harder scaling, and set dead at 0 and eh at 1; **(proposed)** the other amounts and the view counts are the builder's picks. Each video is decided once, 48 hours after posting, because Meta's numbers can be up to 48 hours late:

  | Result | Views after 48 hours | Coins | Belief |
  | --- | --- | --- | --- |
  | Dead | Under 1,000 | 0 | No change |
  | Eh | 1,000 to 9,999 | 1 | +2 |
  | Decent | 10,000 to 99,999 | 5 | +5 |
  | Big | 100,000 to 999,999 | 15 | +10 |
  | Viral | 1,000,000 or more | 40 | +20 |

- **Weekly cap: 60 coins from videos**, counted from one rent deadline to the next. A video past the cap pays only what's left, and he's told why. So videos alone can never pay the 100-coin rent, even with faked views, and Kimi always has something to push for.
- **Practice uses the same tiers, coins and cap (proposed)**, so what we learn about the balance in practice holds when it's live. The dice pick the result. A post then earns about 1 coin on average, down from about 2:

  | Result | Chance | With Kimi's idea | Followers |
  | --- | --- | --- | --- |
  | Dead | 75% | 72% | +0 to 10 |
  | Eh | 17% | 17% | +10 to 50 |
  | Decent | 5% | 5% | +50 to 200 |
  | Big | 2.5% | 5.5% | +200 to 500 |
  | Viral | 0.5% | 0.5% | +500 to 2,000 |

- **No numbers:** if Instagram answers but has none for a video after 7 days, it counts as dead. The same goes for one that's no longer on the account, if the account's own list agrees. No answer, an error or a missing permission isn't that: it's asked again every hour for as long as it takes, the server says so once, and he can go on posting.
- **The 48 hours** have to have passed for his world and for the real clock, so catching up after a stop never decides a video early. They count from when it really went up, even if his world was standing still then.
- **After that its views go on growing**, and he sees them, but the result stays. If the two no longer fit, he's told so: "dead when it was settled, though by now it has 40,000 views".
- **What follows from that:** a video posted on Saturday or Sunday can't help with that week's rent.
- **The result is a new event.** It makes each of them think if they're free, as rent day does; if he's busy or asleep, he hears it when he's next free. (Posting itself wakes neither of them today.) A big or viral one is a big memory.
- **Kimi's content ideas** no longer raise the viral chance. They help only if they're good.
- **Kimi sees** his titles, lines, captions and results, because they're public: the last 3 videos, and every word of the newest. She never sees his thoughts, and the script-writing call, like any of his, holds only his own memories.
- **His own past videos and how they did** are shown to him when he writes and edits, so he can learn from them: the last 10, each with its title, length, first line, result and his note.

## What changes in the project

- **World state:** drafts and posted videos replace the `unpostedVideos` and `ideaVideos` counts. A save from before is brought up to date when it's opened, as a practice game: a video he was counted as having becomes footage he hasn't written yet.
- **What `main` already does about videos** (`de48a52`, `fa10ce3`), which drafts must keep:
  - Kimi can't write a content idea while he's filming or has a video waiting to be posted, so the same goes for a draft waiting to be posted.
  - In both memories, "filmed and posted a video" takes the place of the filming. With drafts it must follow the draft he chose, and a binned draft is no longer remembered as waiting.
  - Posting is remembered straight away, and the result is added to it 48 hours later. Otherwise he'd go on thinking about a video he has already posted.
  - Of the five results, big and viral are key moments; the rest are routine.
  - Five dead videos in a row are a key moment too, as one line ("your last 5 videos all died"): a dead one alone is too common, and would push evictions and fights out of his memory. The 5 is a dial. **(proposed)** It's remembered once per streak, counted as results arrive, and Kimi gets the same line in her words.
- **World rules** stay free of AI and network calls. Writing scripts belongs with the agents; making and uploading videos belongs with the server.
- **Viewer protocol:** new fields and events, so its version goes up, with new samples.
- **Numbers** go in `packages/sim/src/config/dials.ts` and `dials.md`. Addresses, retries and caps go in the server's settings.
- **Once approved,** `needs-and-actions.md`, `economy-and-luck.md`, `server-protocol.md`, `dials.md`, `tech-stack.md` and `roadmap.md` are updated to match, saying which mode each number is for. The account question leaves `open-questions.md`, and `decisions.md` records that posts go up without the author's approval, unlike the roadmap's early idea.

## Ways considered

**What's in the videos:** the author chose his own 3D figure in his apartment. AI-generated clips could show almost any idea, but cost $0.20 to $0.50 for 10 seconds, and he might look different each time. The cost of this choice: every video is him doing what he can already do, so a cooking idea becomes him talking about cooking.

**How he makes them:** the author chose the small studio.

| Way | Trade-off |
| --- | --- |
| One go: the shot list is final when filmed | Smallest to build, but he can't change his mind |
| **A small studio: drafts he can reopen and change** (chosen) | A few more AI calls a video, well under a cent each, and more to build. Every choice is his, from a menu that can grow |
| Total freedom: he writes real editing code | Breaks often, and runs code an AI wrote on the author's computer |

**What results count:** the author chose real numbers. Keeping the dice would leave the balance alone, but he might celebrate going viral on a video that got 9 views.

## Build order

Each one stops for the author's review, as `docs/workflow.md` says.

1. **One video:** a hand-written shot list becomes a video with voice, mouth and captions. The author picks the voice.
2. **Mando writes his own:** filming produces drafts, and posting runs the safety check and makes the video in practice mode.
3. **Editing:** the new action, and binning a draft.
4. **Instagram:** storage, upload, login renewal, retries and the lock, tested against a fake Instagram.
5. **Real numbers:** followers, views, the 48-hour result, his own notes on what works, and what changes for Kimi and evictions.

## Left to the builder

How frames become a video file, how the mouth shapes are drawn, the exact menu of angles, moves and sounds, the wording of what he reads back, how many past videos he's shown, and how he names a draft in his reply.
