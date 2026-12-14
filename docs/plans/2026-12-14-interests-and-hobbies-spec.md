# Mando interests and hobbies spec

The author's plan, 14 December 2026, as written. What's being built, and where it differs, is in `../design/interests.md`.

## Overview

Mando researches topics, keeps the ones he enjoys as interests, and turns the ones he sticks with into hobbies. Each hobby grows through mastery levels, unlocks new actions, and is shown by one item in his apartment that upgrades as he improves.

The loop: research a topic, rate it, keep it as an interest or drop it, research interests further until they become hobbies, gain mastery XP from research, doing the hobby and posting, then request the next version of that hobby's item.

The goal is a personality that visibly grows over time, in the apartment, on Instagram and in a view of each interest's history, without the list or the apartment filling with clutter.

&#91;embedded content: topic lifecycle · research to hobby\]

Most topics end in the meh log; only a few become interests, and fewer still are kept up long enough to become hobbies.

## Research

Mando can research a topic he chooses, or ask for a random one; either way he rates it afterwards.

**Choosing a topic**

- **His own pick:** anything he's curious about, often a side branch of a current interest ("surfing" leads to "how surfboards are shaped").
- **News:** he skims a few headlines once a game day from a news API or RSS feeds (Sydney local news, science, sport, the internet), and picks any that catch his eye to research. This keeps his interests tied to the real world and gives him things to post about while they're current.
- **Random:** drawn from a starter list of broad, everyday topics. Used early on, and whenever he's bored or has no interests yet.
- **Already rated topics:** if a topic is in the meh log, he is told so and asked whether he really wants to try it again.

News needs one guardrail: skip or filter tragedies, crime and politics, so a laid-back character doesn't end up "enjoying" a disaster or posting hot takes.

**What a research session does**

1. Runs a web search and takes the top 3 to 5 results.
2. Condenses them into a short summary in Mando's voice, plus up to 3 short facts saved to the topic's notes.
3. Costs energy and takes game time, like his other actions.
4. Ends with a rating step.

**The rating step**

- A separate model call with his personality, the summary and his current interests.
- Returns a score from 0 to 10 and a one-line reason in his voice.
- The prompt tells him to be picky: most topics should land between 3 and 6.
- A score of 7 or more makes the topic eligible to become an interest. Below that it goes in the meh log with its reason.
- If the topic is already an interest, the score is a fresh reading: it's stored in that interest's history and moves its current score.

## Interests

Mando holds at most 5 interests, and choosing what goes on the list is his decision.

**Adding an interest**

- After a topic scores 7 or more, Mando decides whether to add it. A high score makes a topic eligible; it doesn't add it automatically.
- With a free slot, he adds it with his reason.
- With all 5 slots full, he either drops the topic or replaces an existing interest.

**Replacing an interest is deliberately hard**

- The prompt frames replacement as a big decision: he's giving up something he chose and invested time in.
- He must name what he's dropping and why the new topic is worth more, in his own voice.
- He can only replace an interest whose current score is lower than the new topic's score.
- An interest that is already a hobby at level 2 or higher needs a much stronger case: the new topic must score 9 or 10.
- There's a cooldown: at most one replacement every few game days.
- A replaced interest isn't deleted. It's marked "dropped" with his reason, so it still appears in its history and he can mention it.

**The meh log**

- Every topic that scores under 7, or that he chose not to keep, goes here with its score and reason.
- It stops him researching the same thing over and over, and gives him material for conversation ("tried birdwatching once, yeah nah").

**Fading**

- An interest he hasn't researched or practised for a while slowly loses score.
- Below a threshold, it becomes "faded": it leaves the list, frees a slot and stays in the history.

## Hobbies and mastery

An interest becomes a hobby once Mando has kept researching it, and from then on it earns mastery XP that unlocks new actions and item upgrades.

**Becoming a hobby**

An interest is promoted to a hobby (mastery level 1) when all of these hold:

- It has been researched at least 5 times.
- Its current score is 8 or more.
- It has been on his list for at least 3 game days.

**Earning XP**

| Action | XP | Limit |
| --- | --- | --- |
| Researching the hobby | +10 | Full XP for the first session a day, half for the second, none after |
| Doing the hobby (needs its item) | +25 | Once per game day |
| Posting about the hobby | +15, plus a bonus based on likes and comments a day later | Full XP for the first post a day, half for the second, none after |
| Kimi encouraging it | +5 | Once per game day |

**Levels**

| Level | Name | Total XP | Unlocks |
| --- | --- | --- | --- |
| 1 | Curious | 0 | Hobby status. No item yet |
| 2 | Hobbyist | 60 | First item request, and the hobby's first action |
| 3 | Into it | 180 | Item upgrade and a new action |
| 4 | Obsessed | 400 | Item upgrade and "expert" posts |
| 5 | Master | 800 | Final item upgrade and a title on his profile |

The target pace: a few game days to reach level 2, and a couple of weeks of steady effort to reach Master.

**New functionality**

- Each hobby defines its own actions, unlocked by level: level 2 might be "practise", level 3 "go out and do it", level 4 "teach Kimi".
- Actions only work while the hobby's item is in the apartment.
- Actions use energy and give fun, so hobbies compete with earning rent.

**Losing mastery**

- A hobby he neglects loses a little XP each game day and can drop a level.
- Dropping a level doesn't take his item away, but its actions are locked until he levels back up.
- If the interest fades or is replaced entirely, the hobby ends and its item goes to storage.

## Items

Each hobby has exactly one item in the apartment, and each new mastery level lets Mando request its next version, so the apartment shows how far each hobby has come.

**Requesting an item**

- Mando calls `request_item` when a hobby reaches a level that unlocks an item and that level's request hasn't been used.
- The request names the hobby, the level, a short description of the item and why he wants it, in his voice ("a beat-up foam longboard, because I keep watching surf videos").
- Each version costs more coins than the last, and the request is refused if paying would leave him short of rent.
- At most one item request across all hobbies every few game days.
- The apartment has a limited number of item spots. When they're full, he has to send a hobby's item to storage before a new hobby can have one.

**Building the item**

Items are built automatically on the server, with Blender running without a screen. Nothing depends on a Claude subscription or on a computer being switched on.

- **Item scripts (most items):** a small library of parameterised Blender scripts, one per kind of item (boards, instruments, plants, books, tools). Each takes inputs such as level, length and colour, so an upgrade is the same script with new inputs. These are written once and cost nothing to run.
- **One-off scripts (new kinds of item):** when no script fits, the AI model that already runs Mando writes a Blender script for the item, using the previous version as a reference. Once approved, it's saved to the library as a new item script.
- **Swappable model:** any model that can write Python can fill this role, so the pipeline doesn't depend on one provider.

1. The request is saved as "pending".
2. A server job picks an item script from the library, or asks Mando's model to write a one-off script.
3. Blender runs the script on the server, exports a GLB file, and renders a preview picture.
4. Review: at first, you approve or redo it from a simple page on your phone. Later, an automated check (a vision model comparing the preview with the request and the previous version) approves it, and only flagged items come to you.
5. Once approved, it is marked "ready", and a new one-off script is saved to the library.

**Placing the item**

- A new hobby's first item goes into a free item spot.
- An upgrade replaces the previous version in the same spot.
- When it appears, Mando gets a short reaction moment ("oh sweet, the board's here"), which is a natural post.

**Item history**

- Replaced versions are kept as the hobby's item history, in order, with the date and level each arrived at.
- They're shown in the interest evolution view, and Mando can mention them ("still got my first board, it's terrible").
- When a hobby ends, its current item goes to storage and its spot is freed.

## Item quality

Mando's model (DeepSeek V4.1 Flash) writes the one-off item scripts, so its prompt, the checks on its output and a test before launch decide how good items look.

**What the model is told**

Every item request sends the model a fixed style guide and an example script, then the item to build.

- **Style:** soft, chunky, toy-like shapes built from simple primitives and extruded outlines, bevelled so nothing has sharp edges. Readable from a distance: a few clear parts beat lots of small detail.
- **Colour:** flat, matte colours from the apartment's palette only: cream, sand, warm wood, sage green, sky blue, teal, peach, coral, butter yellow, soft brown and charcoal, each given as exact RGB values. No image textures, text or logos.
- **Materials:** Principled BSDF with a base colour and roughness around 0.8.
- **Size and placement:** real-world size in metres, Z up, standing or lying on the floor at Z = 0, centred on the origin.
- **Structure:** an empty object named "Item", with every part parented to it. Bevel and weighted-normal modifiers rather than dense meshes. Under 6,000 triangles.
- **Allowed code:** only `bpy`, `bmesh`, `math`, `mathutils` and `random`. No file access, exporting, importing, rendering or settings changes.
- **Example:** one complete, good script in the house style (the foam surfboard), so the model copies its structure and helper functions.
- **Upgrades:** the previous version's script is included, with an instruction to keep the item recognisable and roughly the same size.
- **Output:** one Python code block with the whole script, and nothing else.

**Checks on every script**

1. **Safety check:** the script is rejected before running if it imports anything else, or uses file, command, export or settings calls.
2. **Blender run:** the script runs in an isolated container with no network or secrets. If it fails, the error goes back to the model for a fix, up to 3 attempts.
3. **Shape checks:** at least one mesh, a root named "Item", under 6,000 triangles, and a size in the expected range for its kind of item.
4. **Preview:** Blender renders a standard preview from a fixed camera angle.
5. **Vision check:** the model scores the preview from 1 to 10 for matching the request and for fitting the style. Below 7 on either, it's flagged for you or retried.
6. **Your approval:** while the pipeline is new, every item comes to you for approval. Later, only flagged ones do.

**Test before launch**

Run the item test (`mando-item-test`) on 6 sample items, two of them upgrades, before switching the pipeline on. It's ready to launch when:

- at least 5 of 6 items build within 3 attempts,
- you'd put at least 5 of 6 in the apartment as they are,
- upgrades are clearly recognisable as the next version of the previous item,
- the vision check agrees with your judgement on most items, so automatic approval can be trusted, and
- the cost per item stays under 1 cent.

**Improving quality**

- If items are off-style, tighten the style guide and improve the example script first, then rerun the test.
- Add a second or third example script for kinds of item it gets wrong (plants, instruments).
- Every approved one-off script joins the item script library and becomes a further example, so quality improves over time.
- Rerun the test after any prompt change, or if DeepSeek updates the model.

## Posting

Mando can always post about his day, and a post about a hobby also earns that hobby XP.

- **Always available:** `post` works from day one, with or without hobbies.
- **About a hobby:** the hobby gets the XP in the Hobbies and mastery table, with a bonus a day later based on likes and comments.
- **About his day:** no hobby XP, but it can earn followers and fun.
- **No repeats:** he can't post the same fact twice. Facts are checked against the hobby's notes.
- **Daily cap:** a few posts per game day at most. Instagram also limits how many posts an app can publish a day.

**Every post needs a picture.** Instagram doesn't allow text-only posts, so each one carries one of these:

- A screenshot of the apartment at that moment, showing Mando with the hobby's current item.
- A caption card in the site's style: the fact he learned, with his face in a corner.
- Stories for small everyday moments, keeping feed posts for bigger ones such as an item arriving or a level up.

## Interest evolution view

Clicking an interest on the website opens its whole history: how it started, how much he's liked it over time, what branched off it, and what he thought at each step. The map and every detail view are public on the site, so anyone watching can follow his interests.

**Interests map (the entry point)**

- A map of everything he has ever researched, drawn as a tree: each topic is a node, linked to the interest it branched from.
- Node size shows how much time he's spent on it; colour shows its status: active interest, hobby, faded, dropped or meh.
- Hobbies show their mastery level as a small badge.
- Clicking any node opens that interest's detail view.

**Interest detail view**

- **Score over time:** a line chart of his rating at each research session, from the first rating to today.
- **Events on the same timeline:** marks for when it became an interest, became a hobby, levelled up, got an item, faded or was replaced.
- **His thoughts:** the reason he gave at each rating, shown as short quotes in date order, so you can read how his opinion changed.
- **Mastery:** current level, XP towards the next one, and the actions it has unlocked.
- **Item history:** each version of the hobby's item in order, with the date and level it arrived at.
- **Posts:** the Instagram posts he made about it, with their likes.
- **Branches:** the topics that grew out of it, each linking to its own detail view.

## Kimi's role

Kimi can nudge Mando towards topics or try to talk him out of them, but every decision stays his.

- **Topics:** before he researches, she can suggest something ("look up how people make money online") or argue against his pick ("you've got rent due, not another sloth fact").
- **Interests:** when he wants to add or replace an interest, she can back it or push back. A strong replacement case has to survive her objection in the same exchange.
- **Items:** she can argue against an item request, especially when coins are tight for rent.
- **No veto:** Mando hears her out and then decides. Her nudge goes into his prompt as part of the decision, so a good argument can change his mind, but she can never block him.
- **XP:** her encouragement of a hobby gives +5 XP once per game day, as in the XP table.
- **Record:** her nudge and whether he listened are saved with the rating or event, so the evolution view can show moments like "Kimi talked him out of it".

## Tools and data model

Mando gets six tools, backed by four tables.

**Tools**

| Tool | Inputs | What it does |
| --- | --- | --- |
| `research` | topic, or `random` | Searches, summarises, saves notes, then runs the rating step |
| `add_interest` | topic, reason, topic to replace (optional) | Adds a topic scored 7+ to his list, or replaces one under the replacement rules |
| `list_interests` | none | Returns his interests and hobbies with scores, levels and XP |
| `do_hobby` | hobby, action | Runs an unlocked hobby action; needs the hobby's item |
| `request_item` | hobby, description, reason | Queues the next version of the hobby's item, if a request is unlocked and affordable |
| `post` | caption, picture type, hobby (optional) | Publishes to Instagram and awards XP |

**`topics`**: every topic he has researched.

- id, name, parent topic id
- status: meh, interest, hobby, faded or dropped
- current score, times researched, first and last researched
- notes (short facts), replacement or drop reason
- mastery level, XP, unlocked actions (hobbies only)

**`ratings`**: one row per rating, which drives the score chart and the thoughts timeline.

- topic id, date, score, reason

**`events`**: one row per milestone shown on the timeline.

- topic id, date, type (became interest, became hobby, level up, item arrived, faded, dropped, replaced), details

**`items`**: every version of every hobby item.

- topic id, level, description, reason
- status: pending, building, review, ready, current, retired or stored
- GLB file link, apartment spot, coin cost, date requested, date placed

Posts reuse whatever the Instagram integration already stores, with a topic id added.

## Build order

Build it in this order, so each step works and can be tested before the next depends on it.

1. **Storage:** the `topics`, `ratings` and `events` tables, with functions to add, update and list topics. Test by hand.
2. **Research:** the `research` tool with a search API and a summary in Mando's voice.
3. **Rating:** the rating call and the meh log. Run 15 to 20 topics through it and tune the prompt until most score 3 to 6.
4. **Interests:** `add_interest` with the 5-slot cap and the replacement rules, plus `list_interests`. Put his interests in his system prompt.
5. **Posting:** the `post` tool with apartment screenshots. This tests the Instagram connection early.
6. **Fading:** a daily job that lowers neglected scores and marks interests as faded.
7. **Hobbies and mastery:** promotion to hobby, XP, levels, decay, and the XP hooks in research and posting.
8. **Hobby actions:** `do_hobby` and the first unlockable action per hobby.
9. **Items:** `request_item`, the queue, coin costs, and placing and replacing items in the apartment. Run the item test and meet its launch bar first, then switch on the server pipeline with your approval on every item.
10. **Evolution view:** the interests map and the detail view on the website.

Steps 1 to 4 are the core: if research, rating and the interests list feel right, the rest is wiring.

## Open questions

- [ ] Which search API to use, and does its free tier cover how often Mando researches?
- [ ] Which news API or RSS feeds to use for headlines?
- [ ] How many research sessions per game day?
- [ ] How many item spots does the apartment have?
- [ ] Coin cost of each item level, set against the 100-coin rent.
- [ ] Cost and quality of Mando's model writing one-off item scripts (to be tested).
- [ ] Should Mando's Instagram show the AI-generated label?
