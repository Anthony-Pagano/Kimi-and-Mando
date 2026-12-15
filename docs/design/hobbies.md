# Hobbies, items and the public map

Parts 2, 3 and 4 of `interests.md`. The author's full plan is `../plans/2026-12-14-interests-and-hobbies-spec.md`. Where this file differs from it, this file counts. The author asked for all of it to be built in one go (14 December); every choice marked **(provisional)** is the builder's and theirs to change.

# Part 2: hobbies and mastery

**Goal:** something he sticks with becomes a hobby you can watch him get better at.

## Becoming a hobby

An interest becomes a hobby by itself, at level 1, once all of these hold: he has come back to it 8 times (looked it up, the first time included, or put up a video about it), he gives it a 6 or more by now, and it has been on his list for 3 days. It's checked at every step. It stays one of his five interests.

The plan had 5 times and an 8. But he never gives an 8: in 63 real scores for things already on his list there were 36 sevens, 24 sixes and 3 fives. A 7 would hardly help, as a single 6 takes a 7 to 6.5 and it never gets all the way back. And in about eight real game days he looked up something already on his list only twice, once under another name: he goes back to things by making videos about them, mostly about one favourite. So videos count, the score only keeps out what he's cooling off on, and having to come back 8 times is what keeps hobbies rare.

A video Instagram turned down that he then changes to get it past counts for what it was about only if what he wrote still names it (title, caption, what he says or shows on screen), as code can't tell otherwise; if not, it gives that topic nothing at all: in a test, two refused lock picking videos came back as one about cooking and one about returning a parcel, and both still counted.

## Points

He and Kimi never see numbers of points, only the level's name. The audience sees both.

| What | Points | Limit |
| --- | --- | --- |
| Looking it up | 10 | Full the first time in a Sydney day, half the second, then nothing |
| Doing it | 25 | Once a day |
| A video about it that goes up | 15 | Full the first time in a day, 8 the second, then nothing |
| How that video did | dead 0, eh 5, decent 10, big 20, viral 40 (provisional) | Once, when its result is settled |
| Kimi cheering him on about it | 5 | Once a day |

| Level | Name | Points | What's new |
| --- | --- | --- | --- |
| 1 | Curious | 0 | It's a hobby. He can practise it |
| 2 | Hobbyist | 60 | His first item (part 3) |
| 3 | Into it | 180 | He can go out and do it. A better item |
| 4 | Obsessed | 400 | He can teach Kimi. He makes videos about it as someone who knows. A better item |
| 5 | Master | 800 | A title by his name. The last item |

## Doing it

Three new actions, the same for every hobby **(provisional)**: the hobby gives them their words ("practising lock picking"). He names the hobby in `topic`.

| Action | From level | Where | Minutes | Effects |
| --- | --- | --- | --- | --- |
| `practiseHobby` | 1 | living area | 60 | energy -10, boredom -15 an hour |
| `hobbyTrip` | 3 | away, by day | 120 | energy -20, boredom -25 an hour |
| `teachKimi` | 4 | living area | 30 | energy -5, boredom -15 an hour |

Once part 3 is in, all three need the hobby's item to be in the flat. That's a rule of the plan; until then they work without. At level 1 nothing is made for it yet, so he practises without.

The plan had practising from level 2. But coming back 8 times is what makes it a hobby, and that uses up his first rush for it: lock picking would have had about 73 points in its first five days, and once it was a hobby he left it alone. With only look-ups (which he rarely does for what he knows) and videos (mostly dead, so 15 points each), a new hobby would hardly ever reach 60. When he could practise, he did: 5 times in 3 days with yo-yos.

## Kimi cheering him on

Her reply gets one more field, `cheer`: the hobby she's encouraging, if she is. It only counts when she's talking to him and he can hear her. Code can't tell encouragement from nagging by the words, so she says so herself.

## Letting it slide

After 3 days without any points a hobby loses 10 a day (Kimi cheering him on gives points, but doesn't start the 3 days again **(provisional)**: he'd get better by doing nothing), and it can drop a level. What that level gave him is locked until he's back. If it leaves his list (faded, or given up for another), it's no longer a hobby; its points are gone, and its story is kept.

Giving up a hobby for something new works as for any interest: his list is full, he likes the new thing more, and it's at most once every 3 days. From level 4 (Obsessed) it takes a 9 or a 10 (the plan had that from level 2, but he never gives a 9, so he could only lose a hobby by leaving it alone).

# Part 3: items in his flat

**Goal:** each hobby has one thing in the flat that gets better as he does.

## Asking for one

A new action, `requestItem`: at his desk, 15 minutes. Offered when a hobby has reached a level whose item he hasn't asked for, he can pay for it, and he hasn't asked for one in the last 3 days. He says which hobby (`topic`) and what it should be (`about`, at most 15 words).

- **Price:** level 2: 10 coins, 3: 15, 4: 25, 5: 40 **(provisional)**. Refused if paying leaves him with less than the rent, counted as the plan has it.
- **Places:** 3 in the flat **(provisional)**. A hobby that ended gives its place back, and its item goes to storage. With no place free he can't ask for a new hobby's first item.
- **One at a time.** The coins are paid when he asks, and come back if it can't be made or the author turns it down. The 3 days count from when he asked, also when it came to nothing. If the hobby ends before it's there, he gets the coins back too, and it's no longer made.
- **What it's for:** once things can be made, he needs the one for a hobby in the flat before he can practise it (from level 2: at level 1 there's nothing to make yet), go out for it or teach it. An older version will do, and while a new one is on its way he makes do without.
- **His words** for it keep to the same rules as his videos, as everyone can read them.

## Making it

1. The request waits in the saved game, and the server asks the item maker.
2. The AI that plays Mando writes a Blender script, given a style guide, one good example, and for an upgrade the script of the item it replaces. It plans first: a list of the parts and what each one touches, so nothing floats. It writes without thinking first: thinking cost nine times as much and sometimes left no room for the script.
3. **Safety:** a check on the script's structure (not on its text, which can be tricked) only lets through the allowed modules and calls. Then Blender runs it on Modal in a box of its own with no internet, no keys and a time limit. Nothing written by the AI ever runs on the author's computer or on the site's.
4. **Shape checks:** something is there, it has a root called "Item", under 6,000 triangles, at most 100 parts, a sensible size, and nothing that floats: every part stands on the floor or is joined to one that does, with at most 2 cm between. Code puts it in the middle of the floor by itself. On a mistake the AI gets the error and tries again, 3 times at most.
5. **The author says yes or no** to every item, on a page with its picture, behind a password. Nothing turns up in the flat without that.
6. It appears in its place, replacing the one before. Mando notices and can say something about it.

The plan also has a library of ready-made scripts. Every script the author says yes to is kept, so that library fills up by itself; picking from it comes later **(provisional)**.

## Who does what

- **The simulation** (`packages/sim`): who may ask, the price, the places, when one arrives or is packed away. It never waits for the making.
- **The server** (`packages/server/src/workshop/`): has the script written, sends it to the item maker on Modal, shows the result to the author, and gives out models at `/items/<askedAt>.glb`: those in the flat, the ones they replaced, and a few more for looking back, six in all. Everything about one item is kept in a folder of its own under `data/items/`, so a restart carries on.
- **The item maker** (`packages/items`): checks a script, runs it in its box, and gives back the model, a picture and some numbers.
- **The page** (`packages/viewer`): shows the items that are in the flat, each in its place.

While nobody can make items (no item maker set up), he isn't offered to ask, and his hobbies work without.

## Before it's switched on

The plan's own test: 6 items, at least 5 built within 3 tries, at least 5 that the author would put in the flat, and under 1 cent each. It runs on Modal.

# Part 4: the public map

**Goal:** anyone watching can see everything he ever got into, and how it went.

A button on the site opens it. It's fetched when it's opened and not sent with every step, as it grows for ever.

- **The map:** every topic he has looked up, as a tree: each hangs from the interest it grew out of. Bigger for what he has spent more time on, coloured by how it stands: interest, hobby, faded, dropped, meh. Hobbies show their level.
- **One topic:** his scores over time with what happened marked on them, what he said each time, what Kimi said, the facts he picked up, his level and items, his videos about it, and what grew out of it.
- **What isn't shared:** the addresses of the pages he read **(provisional)**: nobody checks those. His videos that aren't up yet aren't mentioned either.
- **Kimi never gets any of it.** It's for the audience, like his thoughts.

# When an older story is loaded

It carries on. Everything he looked up counts towards a hobby, as each look-up was kept with its date.
