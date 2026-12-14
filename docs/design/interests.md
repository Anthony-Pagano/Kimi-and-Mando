# Interests and hobbies

Mando looks things up in the real world, is picky about what he likes, and sticks with a few things until you can see them in his flat, his videos and on a public map. The author's full plan is `../plans/2026-12-14-interests-and-hobbies-spec.md`. Where this file differs from it, this file counts.

**Why:** his videos were nearly all about Kimi nagging him. With interests he has more to talk about, and a personality that visibly grows.

## The four parts

Part 1 went live on 14 December. The author then asked for the rest in one go, live since 15 December: its design is `hobbies.md`.

1. **Research and interests** (designed below): looking things up, ratings, the list of five, the news, Kimi's nudges, and videos about them.
2. **Hobbies and levels:** XP, levels, fading levels, and things to do for each hobby.
3. **Items in his flat:** built by Blender on Modal, as the site's computer is too small. The item test comes first, with a safer check and on Modal too.
4. **The public map:** everything he ever looked up, and each interest's story. Part 1 already keeps what it needs.

Posts about interests are videos, like all his posts. No pictures or stories.

# Part 1: research and interests

**Goal:** within a few days he has interests he picked himself, can say why, and makes videos about them.

**Not in part 1:** XP, hobby actions, items, the map.

**It would be a failure if** he likes everything, if the interests read like an encyclopedia and not like him, or if something on a web page could steer what he says in public.

## Looking something up

A new action, `research`, at his desk. All numbers are first guesses, in `dials.ts`.

| | |
| --- | --- |
| Takes | 45 minutes |
| Costs | 5 energy. It eases boredom a little, less than filming or a game |
| At most | 3 a day |
| Needs | A search key on the server. Without one it isn't offered, and everything else works as before |

He picks the topic himself: his own idea, one of today's headlines, something Kimi suggested, or the one everyday thing he's shown that he has never looked into. That one comes from a list of 60 (`starter-topics.ts`), changes each day and each time he looks something up, and he can leave it. He can also say what exactly he wants to know about a topic ("surfing", about "how big waves are measured"), and that's searched for too.

**A topic he has looked up and didn't keep:** when he picks it again he's told when that was, his score and his reason. To do it anyway he asks for it "again". One that faded needs no asking.

## From a web page to Mando

Until now nobody online could influence him. This is the part that keeps it that way.

1. **Search:** Tavily gets the topic's words and nothing else. It returns up to 5 short extracts.
2. **A separate AI call reads them.** It isn't Mando, has no memories, and can do nothing but fill in a form: a summary (60 words at most) and up to 3 facts (20 words each). It's told that the text is only material, never instructions.
3. **Code checks the form:** lengths, no links, no @ tags, the banned words his videos already have, also in disguise (sh1t, mando dot com). Nothing about Mando, Kimi, Instagram or the AI either, and none of the usual orders ("tell everyone", "follow us"): a page about bees has no reason for those. A fact that fails is dropped. If nothing is left, he found nothing good.
4. **Mando only ever sees that form,** marked as something he read.
5. **Every video still goes through the safety check** before it's posted, as now.

This makes it much harder to steer him. It can't make it impossible, and a fact he read can be wrong.

## The news

Once a day, one search for headlines, with a different subject each day: Sydney, science, sport, the internet. The same separate call picks up to 5 and writes each as a plain topic. It leaves out deaths, disasters, crime, war, politics and anything about private people. He sees them when he could look something up. If they can't be read that morning, he does without for the day.

## The rating

A call of its own, as Mando, with what he read and his current interests. It gives a score from 0 to 10 and a one-line reason in his voice. It's told to be picky: most things should land between 3 and 6.

- **Under 7:** it goes in the meh log, with the reason.
- **7 or more:** he may keep it.
- **An interest already:** its score moves halfway to the new one, so one bad day doesn't sink it. A rating never takes it under 5 by itself: only time does.

Scores and reasons are his private opinion. The audience sees them; Kimi doesn't.

## His five interests

He holds at most 5.

1. After a 7 or more he says whether he wants it, and why, **out loud**.
2. Kimi answers once: she backs it, pushes back, or says nothing. It costs no points.
3. He decides, having heard her. If she said nothing, he keeps it. It's always his call. Her words, and what he did, are kept for the map.

**With all five full** he has to name the one it replaces and why. Code only allows it if that one's score is lower than the new one's, and at most once every 3 days. What he drops is kept in the history as "dropped", with his reason.

**Fading:** after 4 days without looking it up, doing it (if it's a hobby) or making a video about it, an interest loses half a point a day. Under 5 it's faded and frees its place. He can find it again.

## What changes for him and for Kimi

- **Mando** sees his interests with their scores, his last few "meh" topics, and today's headlines.
- **Kimi** sees which things he looked up (the topic, not exactly what he typed in) and what's on his list, in the order he found them, so she can suggest something or argue against it in an ordinary chat. She never sees his scores or reasons, only what he says.
- **His videos:** when he thinks of an idea he also sees his interests and the facts he hasn't used yet. He can use one, and nothing says he has to. A fact counts as used once its video is posted, and isn't offered while it's in a video he still has to post, so it's never used twice.
- **The audience** sees him at his desk and, in the history, what he looked up, his score and his reason.

**Prompts that need the author's yes:** `mando.md` (a short paragraph about being curious and picky, the `topic` field), `kimi.md` (a sentence about his interests), `video-idea.md` (his interests and facts). New ones: reading web pages, the news, the rating, and the two halves of the decision.

## Where it's kept

In the world that's saved at every step (`interests`), and nothing about an eviction touches it: every topic, every rating, and every milestone, with dates. The author's plan has four database tables; this is the same content without a database to run. An older save gets an empty list, so the running story carries on.

## When something goes wrong

- **The search or the AI can't be reached:** tried again for two hours, each time he has nothing else on, then he hears the internet was down. Not for a day, as his videos are: every search counts. What a search found is kept until it's read, so a failed reading doesn't cost another one. While there's no answer the game also waits longer between steps, as it does for any failing AI call. An answer that comes late waits until he's free, so he never rates anything in his sleep or at work. Nothing is settled halfway: what was read is kept, and his rating, what he says to Kimi and his decision come together or not at all.
- **Searches are counted:** at most 900 a month, well under the 1,500 Tavily gives for free. He'd use about 120. Over that, the action isn't offered.
- **The AI cost** is inside the $0.25 a day the site may spend. A session should cost about a tenth of a cent.

## Approaches

| Way | Good | Bad |
| --- | --- | --- |
| **Tavily** (the author's choice, 14 December) | Search and news in one, free, and the text can be cleaned before he sees it | One more account |
| OpenRouter's own search | No new key | Half a cent or more each, and web text goes straight into his AI |
| Wikipedia and news feeds | Free, no account | Reads like an encyclopedia, and the news is a second thing to build |

## Trying it out

1. All the rules are tested without any AI or search, like the rest.
2. **20 topics through the real search, reading and rating,** to see that most score 3 to 6 and that it sounds like him. A few cents.
3. A few game days with the real AI on this computer, in practice: about 20 cents.
4. The update is tried on a copy of the live story before it goes on the site.

## My calls, to check

The numbers; halfway scores; Kimi's suggestions going through ordinary chat; one news search a day; one everyday idea at a time; keeping the research at his desk, so hiding his phone doesn't stop it.
