# Kimi's free time at home

**Why:** with Mando home and nothing to do, Kimi only hovered at his shoulder, and it looked dull. In a five-day test run she had no action for about 87% of the time (with him home or out). The author asked for her to chill and fly around the house while she has no action.

**What was wrong as well:** her six gags for `wait` (bored, copying him, upside down…) could never come in a real game. The simulation never stores `wait` as an action (it "changes nothing and has no event"), so the viewer sees no action at all, and looked for gags for that.

**How:** only for show, in the viewer, like her wandering while he's out. No AI calls, no change to the world, the history or what either of them knows.

- `visuals.ts`, `characters.kimi.freeTime`: how long she stays beside him, how many things she does in a row, and the list of pastimes (a place, a gesture, how long, and whether it's for while he's awake or asleep).
- `characters/kimi-free-time.ts`: picks what's next. Shuffled, so each comes round before any comes again. Pure: it's told what fits and gives a name back.
- `kimi-flight.ts`: while she's free, the pastime's stage takes the place of "beside him". No action counts as waiting, for her gags.
- She's back beside him at once when either of them thinks or says something, he searches for what she hid, she gets something to do, he finds what she hid, he sets off, or he comes too close to where she is.
- Not her secret fun (his game, dancing, his pillow): that stays for while he's out.
- Less motion asked for: she stays beside him, as now.

- [x] The picker, with tests
- [x] No action counts as waiting, with a test through the director
- [x] The pastimes in the config and in her flight, with tests (clear of the furniture, back at once, only while free)
- [x] `free=NAME` on the studio page; look at each one
- [x] Docs: decisions, progress, art style
- [x] Whole suite, typecheck, one review
