# Needs and actions

## Needs

Mando has four needs. Boredom rises fastest, which is what makes him lazy.

All needs run from 0 to 100. Hunger, energy and cleanliness are 100 when fully satisfied; boredom is 0 when he's content. These are starting rates to tune in fast-forward.

| Need | Awake | Asleep | Action effects | Thresholds |
| --- | --- | --- | --- | --- |
| Hunger | −10 per hour | −4 per hour | Eat from fridge +35, cook or takeout +60, shopping for fun +35, arcade +20 | Hungry below 40, starving below 15 |
| Cleanliness | −4 per hour | −1 per hour | Shift −20, deep clean −15, beach −15, shower resets to 100 | Wants a shower below 40 |
| Energy | −1.5 per hour | +10 per hour | Shift −30, late-night grind −30, filming −25, deep clean −15, gaming −10, beach −8, arcade −8, grocery run −5, shopping for fun −5, editing −5, nap +15 | Tired below 30, exhausted below 15 |
| Boredom | +12 per hour when idle | Resets to about 45 on waking | Per hour: shift +15, deep clean +20, shopping for fun −35, arcade −30, gaming −25, beach −20, TV −20, scrolling −15, filming −10, editing −5. Dishes and cooking +5 once | Restless above 50, resists work above 75, unbearable above 90 |

**How a typical day plays out:**

- **Hunger:** he needs a meal about every 5 hours. Dinner at 7pm leaves him around 58 at 11pm, and he wakes around 26, hungry.
- **Cleanliness:** after a morning shower he's around 36 by bedtime and 28 by morning, so one shower a day. Shift days may need a second.
- **Energy:** mostly driven by actions. A day with a shift and filming ends around 20 (tired), and 8 hours of sleep refills it. Filming is fun but draining: two videos cost more energy than a shift, so a video or two a day is his natural limit.
- **Boredom:** he wakes around 45, already reaching for his phone, and hits restless within about 30 idle minutes, which is why he's lazy. A 4-hour shift adds 60, so he comes home desperate for fun: the rebound. A 3-hour gaming session brings him back to about 25.

**How effects combine:**

- Action effects are added on top of the normal hourly rates. A shift costs 30 energy on top of −1.5 an hour awake, which is how a day with a shift and filming ends around 20.
- Hunger keeps dropping at its normal rate during shifts and gaming; that's the "hunger down" in the action table.
- An action's own boredom rate replaces the idle +12 an hour while he does it. Small actions without one (eating, showering, talking) count as idle. Sleep, naps and grocery runs hold boredom steady.
- Asleep rates apply during sleep and naps. A nap gives a flat +15 energy instead of the per-hour sleep gain, and doesn't reset boredom.
- Costs (coins, fridge meals) are paid when an action starts; every other effect arrives when it finishes. After a shift, a grocery run or an outing, he arrives home in the living area.
- Thresholds are strict: "below 40" means under 40, "above 50" means over 50. All needs stay between 0 and 100.

**Morning grogginess:** for the first hour after waking, productive actions feel harder, and his prompt describes him as groggy. Scrolling in bed is the easy default, so mornings are Kimi's hardest and most important battle.

Work and chores that Kimi talks him into also raise boredom, so his urge to slack off rebounds every time she wins. The resistance comes from the numbers, not from a script.

Needs are shown to the agents as feelings ("you're exhausted"), not raw numbers. Words vs numbers in the prompt is still to be tested.

Kimi has no physical needs. Her limit is her weekly points budget.

## Actions

Every action is labelled big or small in code. Big actions take hours, can't be interrupted, and go into long-term memory. Small actions take minutes and only sit in short-term memory.

### Mando: big actions

| Action | Where | Time | Effects |
| --- | --- | --- | --- |
| Work a shift | Away | 4h | +30 coins, energy down a lot, hunger down, boredom up a lot. At most 2 a Sydney day (a lunch and a dinner shift): after that the shop has nothing for him until tomorrow |
| Late-night grind (side gig) | Bedroom | 2h | +15 coins, energy down heavily, boredom +15 per hour |
| Film content | Bedroom or living area | 2h | He writes the video he filmed, and it waits with the others (up to 5) to be posted; energy down, boredom down (he enjoys it) |
| Gaming marathon | Living area | 3 to 5h | Boredom down a lot, energy down, hunger down |
| Sleep | Bedroom | 6 to 9h, Mando chooses | Energy up a lot |
| Deep clean | Whole apartment | 1.5h | Mess −60, boredom up |
| Grocery run | Away | 1h | Costs 8 coins, fills the fridge (12 meals) |
| Go to the beach (`beachTrip`) | Away | 1 to 2h, Mando chooses | Free. Boredom −20 per hour, energy −8, cleanliness −15 (sand) |
| Go shopping for fun (`shoppingSpree`) | Away | 1h | Costs 10 coins. Boredom −35 per hour, energy −5. Lunch is in the price: hunger +35. Nothing else he buys lasts |
| Go to the arcade (`arcadeTrip`) | Away | 1 to 2h, Mando chooses | Costs 6 coins. Boredom −30 per hour, energy −8. A snack is in the price: hunger +20. Needs no controller |
| Moving out (forced) | Living area | 4h | Never chosen: starts the moment he's free after an eviction (usually when he wakes on Monday). Energy −30, cleanliness −20, boredom +15 per hour |

**Outings** (the numbers are provisional). The beach, shopping for fun and the arcade follow the same rules as a grocery run: he pays as he sets off and needs the coins, Kimi can't talk to him but can leave a note, no mess builds up at home, and he comes home to the living area. They're for the daytime: he can set off between 8:00 and 17:00 (Sydney time), so he's home before dark. Nothing about them is random, and they earn no money or followers.

### Mando: small actions

| Action | Where | Time | Effects |
| --- | --- | --- | --- |
| Eat from fridge | Kitchen | 15m | Hunger +35 (+60 for Kimi's prepped meal), uses 1 meal, mess +3 |
| Eat instant noodles | Kitchen | 10m | Hunger +20, free. Only when the fridge is empty and he has fewer coins than a grocery run costs (the food floor) |
| Cook a meal | Kitchen | 30m | Hunger +60, uses 1 meal, mess +6, boredom +5 |
| Order takeout | Anywhere | 30m | Hunger +60, costs 15 coins, mess +4 |
| Shower | Bathroom | 15m | Cleanliness restored |
| Scroll phone | Anywhere | 15 to 30m | Boredom down slightly |
| Watch TV | Living area | 30 to 60m | Boredom down |
| Nap | Bedroom or couch | 30 to 60m | Energy up slightly |
| Post content | Anywhere | 5m | He picks one of his videos. It's checked, then the payout is rolled; a refused one pays nothing, and he gets it back with the reason. In a live game there are no dice: it goes up to the real Instagram (`instagram.md`), at most 2 a day, and its result comes 48 hours later |
| Edit a video | Bedroom (his desk) | 30 to 60m | He reopens one of his videos and changes it, leaves it or bins it; energy −5, boredom down a little. One that Instagram refused can't be posted until he changes it |
| Check follower stats | Anywhere | 5m | Mood swings with the numbers. In a live game he also sees the real views and likes of his latest videos |
| Look something up | Bedroom (his desk) | 45m | He searches for a topic he picks, reads about it and decides how much he likes it (`interests.md`); energy −5, boredom down a little. At most 3 a day, and only while the server has a search |
| Practise a hobby | Living area | 1h | From level 2 of a hobby (`hobbies.md`); energy −10, boredom −15 an hour |
| Go out for a hobby | Out, by day | 2h | From level 3; energy −20, boredom −25 an hour |
| Teach Kimi a hobby | Living area | 30m | From level 4; energy −5, boredom −15 an hour |
| Ask for something for a hobby | Bedroom | 15m | From level 2; 10, 15, 25 or 40 coins by level, never the rent money; boredom −5 an hour |
| Do the dishes | Kitchen | 15m | Mess −25, boredom +5 |
| Talk to Kimi | Anywhere | 5m | Reply or start a conversation |
| Search for a missing item | Anywhere at home | 15m | 40% chance to find the controller or phone |

Posting is separate from filming, so Mando can film something and never post it, or edit it first.

### Kimi

| Action | Cost (points) | Time | Effect |
| --- | --- | --- | --- |
| Wait | 0 | Any | Says and does nothing; saves points for later in the week. Every turn already shows her his situation and asks for a thought, so there's no separate "observe" or "think" action |
| Talk to Mando | 0 | 5m | Speech he hears |
| Encourage or praise | 0 | 5m | Speech he hears; a good memory that can soften past grudges |
| Leave a note | 2 | 5m | Only when he's away; appears in his prompt when he gets back |
| Make a plan | 3 | 30m | Her plan appears in his prompt for that day |
| Prepare a content idea | 3 | 30m | The idea appears in his prompt; if he films it, in a practice game the chance of a big result rises from 2.5% to 5.5% |
| Set up the camera | 3 | 15m | His next filming session costs 12 energy instead of 25 and lowers boredom 15 per hour instead of 10 |
| Lay out work stuff | 3 | 15m | A line in his prompt: his work clothes are laid out by the door |
| Prep a meal ⚠️ | 3 | 30m | Turns one fridge meal into a prepped meal worth +60 hunger, no cooking needed (enabling: frees time he might waste) |
| Tidy the apartment ⚠️ | 3 | 1h | Mess −30 (enabling: removes his chores) |
| Guilt trip | 4 | 5m | Strong words he remembers; repeated use builds resentment in his memories |
| Bring up past failures | 4 | 5m | Quotes a long-term memory such as an eviction; strongest right after one, and he remembers being hit with it |
| Hide the controller | 6 | 5m | Gaming unavailable until he finds it |
| Hide his phone | 6 | 5m | Scrolling and stats unavailable until he finds it |
| Play his game (`playHisGame`) | 0 | 30m | Just for fun, only while he's out. Needs the controller in the living area |
| Dance around (`danceAround`) | 0 | 30m | Just for fun, only while he's out |
| Nap on his bed (`napOnHisBed`) | 0 | 30m | Just for fun, only while he's out |

**Rules for Kimi's actions:**

- **Mando never sees what an action cost her.**
- **Conversation is free, actions cost.** She can talk to him and praise him even at 0 points. Guilt trips and past failures are pressure, not conversation, so they cost (provisional). The conversation cap (6 lines in a row) still stops endless chat.
- **Trust and resentment are memories, not numbers.** Being guilt-tripped, catching Kimi hiding something, or catching her in a lie are saved as big events in his long-term memory, so they shape how he treats her later.
- **Catching her:** random chance, higher when he searches for a missing item. She can lie when asked, and a lie he uncovers later is saved as its own big event.
- **"Easier" means a prompt line.** Unless the table gives a number, Kimi's help works by adding a line to Mando's prompt describing what she did. The AI decides whether it sways him.
- **Repeating a lever** gets weaker because Mando remembers it, not because of a separate dial.
- **Speech:**
  - **Talking actions** (talk, encourage, guilt trip, bring up past failures) need words. Mando must be able to hear: at home, awake, and not in a big action.
  - **One answer as he gets going:** if he says something to her and starts a shift, sleep or another big action in the same turn, he still hears her answer, if she gives it there and then. Anything later has to wait until he's back or done. He remembers it, but doesn't reply until he next thinks.
  - **Note, plan and content idea:** her words are written down, not said aloud.
  - **Any other paid action:** her words are said aloud if he can hear, and go nowhere if he can't.
  - **Waiting** is silent and free.
- **Her own fun** (provisional) costs no points and changes nothing at home, so it never helps or harms him. It's over the moment he walks in, and then he remembers what he walked in on ("you walked in on Kimi playing your game"). If it ends before that, he never knows. Its end doesn't make her think again: her next check comes when it would have, so it adds no AI calls.
- **How long help lasts:**
  - A note: until he gets home and reads it.
  - A plan: the Sydney day it was made.
  - An idea or the camera set-up: until he films.
- **A content idea is for his next video.** She can't write one while he's filming or still has a video to post. It stays in his prompt until he films, so one about the video he already has ("it just needs posting") would outlive the post.
  - Laid-out clothes: until his next shift or late-night grind.
  - Prepped meals are eaten first.
- **Hiding:** the controller can't be hidden while he's gaming, and the phone only while it isn't on him or he's asleep.

### Hidden items

When Kimi hides the controller or phone, Mando can search for it (15 minutes, 40% chance each try, rolled for each missing item), or stumble on it by chance (3% an hour while awake at home and not searching). A found controller goes back to the living area; a found phone goes back to him. When he finds it, there's a chance he works out Kimi hid it: 60% if he was searching, 30% if he stumbled on it. Catching her is saved as a big event in his long-term memory; if she lied when he asked, the uncovered lie is saved too.
