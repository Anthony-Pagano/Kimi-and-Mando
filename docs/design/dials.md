# Dials

These are starting values to tune in fast-forward mode before launch. Need rates, content payout odds and luck events have their own tables in those sections.

| Dial | Starting value | Controls |
| --- | --- | --- |
| Rent | 100 coins / week | Overall difficulty |
| Shift pay | 30 coins | Shifts needed per week |
| Shifts per day | At most 2 (Sydney day) | How much a late panic can rescue; the late-night grind doesn't count |
| Side gig pay | 15 coins | Value of the late-night grind |
| Luck baseline weight | 0.1 | How fast the track record changes luck |
| Typical weekly luck | 10 to 25% of rent | How easy normal weeks are |
| Weekly luck cap | 30 + 50 × fortune (about 60 at start) | How right Mando's philosophy feels |
| Spike frequency | 20% of weeks (about 1 in 5) | How often Mando gets proven right |
| Drought frequency | 15% of weeks | How often Kimi gets proven right |
| Small luck event | 20% chance per day | How lucky a typical week is |
| Luck event hours | 08:00 to 22:00 (Sydney) | When events land, so he's usually awake to notice |
| Spike event window | First 6 days of a spike week | When a spike week's big windfall can land |
| Kimi's weekly points | 35 + 25 × fortune (about 50 at start) | How much she can do |
| Starting fortune | 0.6 | Where points, persuadability and the luck cap begin |
| Mando's persuadability | 1.5 − fortune (0.9× at start) | Recovery strength (must outweigh lost points) |
| Short-term memory | About 10 actions, 50 thoughts | What they remember right now |
| Viewer backlog | 24 game hours | How much history a viewer gets when it connects late, and how far back it can look |
| Long-term memory in a prompt | The last 8 weekly reflections, 15 key moments and 5 routine ones (all are kept) | How far back they look each turn |
| Weekly reflection length | Up to 600 characters (2 to 3 sentences) | Longer replies are rejected |
| Heartbeat | Every 15 minutes | Cost vs responsiveness |
| What Kimi's actions cost | Talking and praise 0, a note 2, help 3, guilt trip or past failures 4, hiding something 6 | How much she can do in a week; she can always talk |
| Kimi's own fun (provisional) | Free, 30 minutes each, only while Mando is out | How much of her time alone isn't about him |
| Kimi's check while alone | Every 30 to 60 minutes | Cost while Mando is out or busy |
| Kimi's check while he sleeps | Every 2 to 3 hours | Cost overnight |
| Conversation cap | 6 lines of speech | Prevents ping-pong loops |
| Need decay rates | See the Needs section | How fast hunger, energy, cleanliness and boredom change |
| Clock tick | 5 game minutes | Smallest step of time |
| Fast-forward wait between ticks | 0 ms | No wait: the AI's answers set the pace. The server's `--step-ms` default |
| Fast-forward reading time | 1000 ms for each thought and line, plus 60 ms a letter | With `--step-ms` set, a tick where somebody thinks or speaks lasts long enough to read it |
| Grocery run | 8 coins for a full fridge (12 meals) | Cost of eating at home |
| Beach (provisional) | Free, 1 to 2 hours; boredom −20 an hour, energy −8, cleanliness −15 | How good free fun is, and what it costs him in showers and energy |
| Shopping for fun (provisional) | 10 coins, 1 hour; boredom −35 an hour, energy −5, hunger +35 (lunch) | What the quickest fun costs him in rent |
| Arcade (provisional) | 6 coins, 1 to 2 hours; boredom −30 an hour, energy −8, hunger +20 (a snack) | How much hiding the controller is worth |
| Looking things up (provisional) | 45 minutes, at most 3 a day; energy −5, boredom −8 an hour | How fast he finds new interests |
| Interests (provisional) | At most 5; a 7 out of 10 or more to keep one; one swap every 3 days | How picky he is, and how much his interests change |
| Fading interests (provisional) | After 4 days alone, half a point a day; off the list under 5 | How long he stays into something he doesn't touch |
| Becoming a hobby | Came back 8 times (look-ups and videos), a 6 or more, 3 days on his list | How long he has to stick with something |
| Hobby points | Looking it up 10 then 5, doing it 25, a video 15 then 8, Kimi cheering 5, each per day; a video's result adds 0 to 40 | How fast he gets better |
| Hobby levels | 0, 60, 180, 400 and 800 points | How long it takes to become a Master |
| Neglected hobby (provisional) | After 3 days without points, 10 a day | How fast he gets worse |
| Things for his hobbies (provisional) | 10, 15, 25, 40 coins for levels 2 to 5; 3 places; 3 days between two; at most 15 words | How fast his flat fills up, and what it costs him |
| Outings: setting off (provisional hours) | Between 8:00 and 17:00 | Keeps going out for fun a daytime thing; evenings are for home |
| Takeout | 15 coins | Cost of being lazy about food |
| Mess | +0.5 per hour at home, meals +3 to +6; dishes −25 | How often chores come up |
| Belief | Starts at 60; see the Belief table | How sure Mando is it'll work out |
| Confidence weight | 40 | How strongly persuadability changes Mando's confidence |
| Hidden item | 40% per search, 3% per hour by chance | How long hiding things works |
| Eviction: followers lost | 20% | How embarrassing an eviction is |
| Eviction: moving out | 4 hours, energy −30, cleanliness −20, boredom +15 an hour | How much of the next week an eviction costs |
| Instant noodles | Free, 10 minutes, +20 hunger, when the fridge is empty and he's under 8 coins | The food floor |
| Catching Kimi | 60% when searching, 30% by chance | How risky hiding things is |
| Starting values | See premise-and-world.md | Where a new game begins |
| Posts a day, in a live game | 2, by the Sydney day | His natural limit, and it keeps the account from looking like a spammer |
| Videos waiting | Up to 5, counting the ones going up | How many he can film ahead before he has to post or bin one |
| Deciding a live video | 48 hours after it went up; after 7 days without any numbers it's dead | Instagram's numbers can be two days late |
| Coins from videos | At most 60 from one rent deadline to the next | Videos alone never pay the rent |
| Dead videos in a row | 5 | When a dry spell becomes something they both remember |
| Past videos | His last 10 when he writes; Kimi sees the last 3 | How much each has to go on, and what each turn costs |
| His note on a video | Up to 200 characters | One lesson, not an essay |
| How often Kimi is asked how she feels | 3 times a night | One answer is noisy: her score is the average |
| Kimi's reason for an answer about how she feels | Up to 300 characters | One sentence. It isn't scored |
| Video length | 1 to 12 shots, 5 to 60 seconds | How much he can put in one video |
| Guessing the length | 2.5 words a second, plus half a second a shot; a silent shot is 2 seconds | Stops him writing a video that's too long to make. Measured on his first two |
| Reason for a refusal | Up to 120 characters | A checker that goes on is cut short |
| Video words | Title and words on screen up to 60 characters each; caption up to 2,200 characters and 5 hashtags | What fits on screen, and Instagram's limits |
| Too much alike | 0.55, from 0 (nothing to do with each other) to 1 (the same) | When a new video is too much like one he already has. Lower, and he's sent back more often |
| Another idea | Once | How many times he starts again when it is. Then he keeps it, with a warning |
| Lessons per video | Up to 3 | How much advice he takes at once; more makes his videos alike and costs more |
| Waiting for the AI | 24 hours | How long a video can wait to be written, edited or checked. Then footage is lost, and a draft stays as it was, so he's never stuck behind it |
| Asking again | Once, when a reply can't be used | One bad reply doesn't waste a filming |
