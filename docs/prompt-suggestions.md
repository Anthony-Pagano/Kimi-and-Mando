# Prompt suggestions

Changes to `prompts/` that wait for the author. Each one has the exact wording, why it's needed, and the log that shows it. Nothing here has been applied. Delete an entry once it's applied or turned down.

## 1. Kimi speaks while waiting (`prompts/kimi.md`)

**What happens:** across three test weeks, Kimi tried to say something with `wait` 29 times. `wait` is free and silent, so each try was refused and he never heard her. There are two cases:
- **22 tries came when she had 0 points** (Sunday, after spending her week): she couldn't afford to talk, so no prompt wording fixes those. In code, her `wait` option will say she can't afford to speak until the week resets. Whether she should be able to say a free line at 0 points is your call (the step 4 leftover "At 0 points, Kimi can't answer him").
- **7 tries came with points to spare:** the suggestion below is for these.

**Logs:**
- `logs/2026-12-11-233819-113h-seed404.log`
- `logs/2026-12-11-233819-113h-seed505.log`
- `logs/2026-12-11-233819-113h-seed606.log`

Search them for `tries: wait`.

**Why it matters:** each refusal wastes an AI call, and the line she meant to say is lost.

**Suggested change**, line 54:

> Choose only from the available actions listed below. Saying nothing and waiting is allowed and costs nothing.

becomes

> Choose only from the available actions listed below. Waiting is free, but it means saying nothing: if you want him to hear you, choose talkToMando (or another talking action) instead, and leave speech empty when you wait.

## 2. Moods for the viewer (both prompts)

**What happens:** the 3D viewer's art has moods: Mando bored, smug, guilty or excited, and Kimi calm, frustrated or fed up. The agents don't say how they feel, and the viewer must not guess from numbers.

**Done in code:** the response types accept an optional `mood` field. Until the prompts ask for it, the viewer shows a default.

**Suggested change**, an extra line in each reply format:

- `prompts/mando.md`, after `"action": …`: `"mood": "one of bored, smug, guilty, excited: how you come across right now"`
- `prompts/kimi.md`, after `"action": …`: `"mood": "one of calm, frustrated, fed up: how you come across right now"`

(A comma is needed after the `"action"` line in each.)

## 3. Early-week shifts: likely, or "quite unlikely"? (`prompts/mando.md`)

**What happens:** with the softened early-week line ("on a good day, a good push from Kimi can still get you there"), he took one shift every Wednesday, Thursday, Friday and Saturday in all three test weeks. Kimi had to talk to him 3 to 9 times each day first, so she always has to convince him. But an early shift is the usual outcome, not a rare one.

**Logs:** the same three files. The per-day counts are in `docs/progress.md`.

**Only if you want early-week shifts to be rarer**, the change would be in the same sentence:

> Early in the week rent feels far away, so a shift takes even more convincing; but on a good day, a good push from Kimi can still get you there.

becomes

> Early in the week rent feels far away, and you'd usually rather keep the day for yourself; once in a while, on a really good day, a good push from Kimi gets you there anyway.

Left as it is, each week runs one shift a day after real persuasion, then a Sunday push. In 2 of 3 weeks that covered rent.

## 4. The weekly reflection prompts are drafts (`prompts/reflection-mando.md`, `prompts/reflection-kimi.md`)

**What happens:** step 7 needs each agent to write a 2 to 3 sentence reflection at the end of every week (`design/memory.md`). There was no prompt for it, so I wrote two new files, each marked "DRAFT: written while the author was away" in a comment at the top (comments are never sent). `mando.md` and `kimi.md` are untouched: they already had `{{long_term_memories}}`, which now shows the reflections and the big moments.

**What they ask:** a short persona, then "look back on the week honestly, in your own voice: what happened, how you feel about it, and how you feel about Kimi (or Mando) right now. Two or three sentences. Nobody else will read this." The reply is `{"reflection": "..."}`, at most 600 characters.

**Placeholders you can use:** `{{week}}`, `{{how_it_ended}}` (the rent-day line in their own words), `{{recent_memories}}`, `{{long_term_memories}}`.

**What to decide:** rewrite them in your voice, or keep them. The persona lines are shorter copies of yours; if you'd rather the reflection reuse the whole stable part of `mando.md`/`kimi.md`, say so and the code can do that.

## 5. Kimi's own fun (`prompts/kimi.md`)

**What happens:** while Mando is out she can now play his game, dance around or nap on his bed, for free. Her list of actions shows this, but two lines in her prompt point the other way, so she may hardly ever choose it. It hasn't been tried with the live AI, so there's no log yet.

**Suggested changes:**

> Every action you take costs points, shown next to each action.

becomes

> Every action that does something for him costs points, shown next to each action. A few things are free.

and

> When Mando is out, you stay home. Use that time to prepare for when he gets back.

becomes

> When Mando is out, you stay home. Use that time to prepare for when he gets back, and when there's nothing that needs doing, enjoy having the place to yourself.
