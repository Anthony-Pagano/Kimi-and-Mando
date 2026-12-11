# Viewer: Mando's stats panel

**Goal:** a small panel, for the author only, that shows Mando's stats live through the day, so the author can see why he does each action: his four needs as bars with a little line of each over the last game day, the other numbers that drive him (belief, coins, followers, unposted videos, mess, fridge meals, shifts today, Kimi's points, fortune, the record), and what he's doing with how long it has left.

**Branch:** `viewer-stats-panel`, from `main`.

## Decisions (the author's; recorded in `docs/decisions.md`)

- **Only with `?stats` in the address.** It's for the author, not the audience, like `?controls`.
- **Updates on every world update,** from the mock and the live source alike: every update already carries the whole `WorldState`, so no server or protocol change.
- **Needs as small labelled bars,** coloured by how good each one is, so boredom's direction is unmistakable: its label says "Boredom (high = bad)" and a high boredom is coloured as bad. The other numbers are plain labelled values. The activity shows with its time left in game time.
- **A little line per need over the last 24 game hours,** from the states the page has received since it opened. It starts empty; samples older than a game day are dropped, and there's a cap on how many are kept.

## Choices made here (with reasons)

- **Colours follow the design's thresholds** (`docs/design/needs-and-actions.md`, the Thresholds column): a bar turns yellow when Mando starts to feel it (hungry below 40, wants a shower below 40, tired below 30, restless above 50) and coral when it's bad (starving below 15, exhausted below 15, resists work above 75; above 90 boredom's word becomes "unbearable", still coral), with the feeling's word beside the number so colour is never the only sign. These are the moments his prompt changes, which is what explains his choices. The numbers are copied into `visuals.ts`; the viewer can't read the simulation's dials, so they have to be kept in step by hand.
- **Colours from the art style's palette:** good is the leaf green `#4FA37A`; so-so and bad are deeper steps of the hibiscus yellow and Mando's coral (`#E9A93A`, `#E0603A`). The palette's own yellow `#F2C14E` and coral `#F28C5B` were too alike to tell apart at a glance and the yellow too pale on the cream panel (the dataviz skill's palette checker flagged both); the deeper pair pass. Panel colours are the history panel's.
- **The little lines** (following the dataviz guidance for a sparkline): one fixed scale, 0 to 100 for every need, so they can be compared; a fixed 24-hour window ending now, so a fresh page draws a short line at the right edge rather than stretching a few minutes across; the line in the muted grey and today's value as a dot in its band's colour; a faint box behind it marks the whole day, so a line that has only just started shows how much is to come; no axes or labels (the number beside it carries the value). Plain SVG, no new packages.
- **If the world's time goes backwards** (a new game on the server), the lines start over; a re-sent update at the same time replaces its sample.
- **Bottom left:** the history panel slides in from the right and the live status is top left. The panel lets clicks and drags through to the camera, since there's nothing to click on it. On a narrow screen it steps aside while the history is open, like the live status.

## Files

- `src/ui/need-samples.ts`: the last game day of needs, in memory.
- `src/ui/stats-panel.ts`: the panel, the bands, the time left and the little lines; `addStatsPanel` adds it only with `?stats`.
- `src/ui/ui.css`, `src/ui/theme.ts`: its look, from the config (`theme.test.ts` allows the style sheet's own `--band`, set per colour band).
- `src/config/visuals.ts`: `stats { … }`.
- `src/main.ts`: adds it.

## Tasks

- [x] Tests first: samples (drop older than a day, cap, time going back, same time replaced).
- [x] Tests first: the panel (hidden without the flag, bars and values from a state, boredom's label and direction, updates on a new state, old samples off the line, the activity's time left).
- [x] Build the samples and the panel until the tests pass; config and theme.
- [x] Hook it into `main.ts`; check by eye with `?stats` (mock day and the scripted server), screenshots.
- [x] Record the decisions and progress; checks; commit.
- [x] After review: boredom's "unbearable" above 90; mess and fridge meals (with prepped) as values, the fridge on a line of its own; the two non-palette colours recorded in the decision; tests for the title's clock and clamped bars; the Sydney date built from its parts.
