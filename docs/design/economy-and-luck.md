# Economy, luck and Kimi's points

## Economy

Rent is 100 coins a week, and a normal week needs three or four shifts: three cover rent and food only with some luck, four are safe. The pizza shop gives at most two shifts a day, so a week left to the last day can't be fully rescued on Sunday. Mando chooses each week between Kimi's safe path and his own risky dream.

- **Kimi's way, steady work:** a shift pays about 30 coins, reliably.
- **Mando's way, content:** filmed and posted content rarely pays, but occasionally pays big. His dream is itself an "it'll work itself out" bet.
- **Social platform:** the dice in a practice game, the real Instagram in a live one (`instagram.md`).

### Content payouts

There are five results. Each pays the same in both kinds of game. In a practice game each posted video rolls once, straight away. In a live game its real views decide, once, 48 hours after it went up.

| Result | Coins | Belief | Practice: chance | Practice: followers | Live: views |
| --- | --- | --- | --- | --- | --- |
| Dead | 0 | No change | 75% (72% with Kimi's content idea) | +0 to 10 | Under 1,000 |
| Eh | 1 | +2 | 17% | +10 to 50 | 1,000 |
| Decent | 5 | +5 | 5% | +50 to 200 | 10,000 |
| Big | 15 | +10 | 2.5% (5.5% with Kimi's content idea) | +200 to 500 | 100,000 |
| Viral | 40 | +20 | 0.5% | +500 to 2,000 | 1,000,000 |

With Kimi's content idea the extra 3% for a big one comes out of the dead ones. In a live game her idea helps only if it's good.

**At most 60 coins a week from videos**, from one rent deadline to the next, so they can never pay the rent by themselves.

A post earns about 1 coin on average in a practice game, against 7.5 an hour for a shift: it's the dream, not an income. The rare hit keeps that dream alive. A test keeps filming below a fifth of a shift's hourly pay. Content earnings come from his own action, so they don't count toward the weekly luck cap.

Both agents can see the follower count, and it moves Mando's mood when he checks his stats: fewer than 10 new followers since his last check feels flat, 50 or more feels like a surge. Whether followers should raise payouts over time is a later decision.

### When rent is paid

Rent is taken automatically at 12am Monday. If Mando has at least 100 coins, it's paid.

- The week counts as survived.
- Money left over stays with him for wants: things for the apartment he can use, such as a gaming chair (designed later).
- What they buy becomes a visible record of their progress. Choosing what to buy is its own argument.

### When rent is missed

An eviction resets the apartment and adds to the fail count, shown as a running scoreboard ("Weeks survived: 7 · Evictions: 3"). Memories carry over, so evictions become shared history. It hurts both of them:

- **Mando:** can't afford things like food, and his luck baseline drops.
- **Kimi:** her points budget drops for the following weeks.

What an eviction does, all at 12am Monday:

| What | After an eviction | Why |
| --- | --- | --- |
| Coins | All taken as back rent; he starts the week at 0 | The next week starts urgent, which is Kimi's opening |
| Wants | Everything he bought is left behind | They're the visible record of progress, so losing them hurts most |
| Fridge | Emptied | Moving out; food becomes the first worry |
| Followers | 20% lost, but none in a live game, where they're real people | Getting evicted is embarrassing; his audience shrinks but his dream survives |
| Moving day | He starts the week with a forced 4-hour "moving out" big action: energy −30, cleanliness −20, boredom +15 an hour | Turns the eviction into something viewers watch, and costs him the first morning |
| Mess, hidden items | New place: mess back to the starting level, and anything hidden turns up in the boxes | It's a new apartment |
| Unposted videos | Kept | They're on his phone |
| Belief and fortune | Belief −30; fortune moves as in "Baseline" | Already designed |

**Rent day, step by step** (built in step 6) (provisional: made while the author was away):

1. At 12am Monday the rent is taken, or he's evicted. An action that ends exactly at midnight finishes and pays first, except a post: its money comes after the rent, as the video has to be checked first.
2. Fortune moves with the week's result.
3. Kimi's points reset from the new fortune, so her budget follows the result.
4. The new week's luck is rolled.

- **The scoreboard:** both agents see it in their perception ("Weeks you've made rent: 7. Times evicted: 3.").
- **Moving out:** if he's asleep or busy at midnight, it starts when he's next free. While it's pending he can't start anything else.
- **Kimi's help:** her help in place (a note, a plan, a set-up camera, an idea, laid-out clothes) is left behind in the move.
- **Wants:** they aren't designed yet, so leaving them behind does nothing for now.

**Food floor: instant noodles.** Whenever the fridge is empty and he has fewer coins than a grocery run costs (8), he can eat instant noodles: free, 10 minutes, +20 hunger (a fridge meal gives +35). It's always there when he's broke, not just after an eviction, so a poverty spiral can never trap them with no money and no food.

## Luck

Luck has two layers: a slow baseline set by their track record, and fast random spikes and droughts on top. Mando doesn't know luck exists; he just experiences lucky events.

### Baseline: a moving average

Each week nudges the baseline a little, and old weeks fade out:

```
luck_new = 0.9 * luck_old + 0.1 * result_week
```

The week's result is 1 for a survived week and 0 for an eviction. A higher weight on the new week makes recent weeks matter more. The luck baseline and fortune are the same number.

### Weekly randomness

- **Typical weeks:** luck covers about 10 to 25% of rent.
- **Spikes:** rare jackpot weeks approach the cap, roughly once every 4 to 6 weeks. Rare big wins reinforce Mando's belief more than steady small ones.
- **Droughts:** dry spells, ideally landing when Kimi's warnings are most justified.
- Spikes and droughts are pure chance, independent of the baseline.

Each Monday the week is rolled: a spike week (20%, about 1 in 5), a drought week (15%) or a typical week.

In typical and spike weeks, each day has a 20% chance of a small event, which averages about 16% of rent a week. A spike week also gets one spike event. A drought week has no positive events, and each day has a 15% chance of a cost event. Positive luck stops once it reaches the weekly cap.

How the events land (step 6) (provisional: made while the author was away):
- **Timing:** each day is rolled at Sydney midnight, and an event that comes up happens at a random 5-minute mark between 08:00 and 22:00, so he's usually awake to notice. A spike week's spike event lands in a waking hour of its first six days.
- **The first week:** a new game's first, partial week is a typical one.
- **The cap:** an event worth more than what's left under the weekly cap pays only what's left, and one with nothing left doesn't happen.
- **Costs:** a drought cost takes what he has; coins never go below 0.
- **Who knows:** neither agent is told what kind of week it is. Mando hears each event as something that happened ("found 7 coins down the back of the couch"), and Kimi sees the same about him.

### Luck events

| Event | Kind | Coins |
| --- | --- | --- |
| Finds money in the couch | Small | +5 to 10 |
| Friend pays back a debt | Small | +10 to 15 |
| Sells an old item online | Small | +10 to 15 |
| Scratchie win | Small | +5 to 20 |
| Gift money from family | Spike | +30 to 50 |
| Tax refund | Spike | +40 to 50 |
| Parking fine | Drought | −10 |
| Cracked phone screen | Drought | −15 |
| Surprise phone bill | Drought | −10 to 20 |

Positive events count toward the weekly cap. During a drought, positive luck stops and small costs can appear, which proves Kimi right. Mando hears each event as something that just happened, never as "luck".

### Weekly cap

Total luck in a week is always less than the rent, so Mando must take at least one real action. The cap also follows the fortune baseline, so it drifts gradually: 30 + 50 × fortune, rounded down, 60 coins at the start and never more than 80.

### Belief

Luck feeds Mando's belief that "it'll work itself out", which makes him harder to convince. After an eviction his belief drops and Kimi's advice lands again. This loop self-corrects and produces boom-and-bust arcs.

Belief runs from 0 to 100 and starts at 60. Big wins move it far more than small ones:

| Event | Belief |
| --- | --- |
| Small luck event | +3 |
| Spike luck event | +15 |
| Drought cost | −5 |
| Decent post | +2 |
| Viral post | +20 |
| Rent paid | +5 |
| Eviction | −30 |

His prompt shows confidence as a feeling, not belief directly. Confidence = belief − (persuadability − 1) × 40, kept between 0 and 100. Low fortune raises persuadability, which lowers his confidence, so Kimi's words land better. Bands: certain above 80, confident above 60, relaxed above 40, worried above 20, panicking at 20 or below.

## Kimi's points and the recovery rule

Kimi gets a weekly points budget, about 50 to start, that resets every week. Talking to him is free, so she can always make her case; the points are for what she does, and allow about 12 to 16 actions a week, or 2 a day. She can see her balance; Mando can't.

- **Linked to fortune:** her budget comes from the same moving-average baseline as Mando's luck. One number, their overall fortune, drives both.
- **No carry-over:** unused points are lost at the end of the week, so she has to pick her battles. Within the week she chooses whether to spend early or save points for the Sunday-night panic.
- **Anger is not a mechanic:** it shows only in her thoughts and tone.

### Recovery rule

Kimi's points and Mando's persuadability both follow the slow fortune baseline, so they drift a little each week instead of jumping after an eviction. As fortune falls, two effects pull in opposite directions:

- Kimi has fewer points, which pushes toward a spiral.
- Mando is easier to convince, so each point goes further, which pushes toward recovery.

**As fortune falls, the persuadability boost slightly outweighs the lost points.** Starting formulas, with fortune between 0 and 1 (starting at 0.6):

- Kimi's weekly points = 35 + 25 × fortune, rounded down, so between 35 and 60.
- Mando's persuadability = 1.5 − fortune, so between 0.5× and 1.5×.

One eviction moves fortune by only about 10%. At the start, Kimi drops from 50 points to about 48, not to 35, and Mando becomes slightly easier to convince. Each week feels similar to the last, while a run of bad weeks slowly tilts the balance toward recovery.
