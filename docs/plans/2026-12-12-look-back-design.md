# Looking back over the last day (design)

Status: approved by the author on 2026-12-13. Built: part 1 (plan: `2026-12-13-look-back-1-server-day.md`), and parts 2 and 3 (plans in `packages/viewer/plans/`).

## Why

A visitor who arrives, or comes back, can't tell what led up to what they see. The author wants a slider to go back "to understand what was happening and see previous action", with the page always starting at the current time.

## What it looks like

```
 Looking back · Sat 18:40 · Mando is cooking a meal · "She's going to love this"
 ◀ ▶  ────┃──┃─┃────●────┃──┃┃──────┃────────────  [ Back to live ]
      24 h ago                                now
```

- **A slider along the bottom** covers the last 24 game hours and ends at now. The page opens on now and stays there until someone moves it.
- **One line for both of them** (the author's choice): every action that started, Mando's or Kimi's, is a mark on the same track. Kimi choosing to wait isn't one.
- **◀ ▶** go to the previous or next action. Dragging goes to any 5-minute step.
- **Looking back, the whole page is at that moment:** where they were, what they were doing, thinking and saying, the light, the sign, his needs, coins and rent. It stays there until the visitor moves on. Their movements loop, but game time stands still.
- **A "Looking back" label and "Back to live"** show the whole time, so nobody mistakes the past for now. The world carries on meanwhile; looking back changes nothing in it.

## Not included

- Playing the past back like a video. In real time one action can take an hour; stepping is quicker.
- Going back further than 24 game hours, or to before the new server first ran. The slider takes a game day to fill.
- Anything that reaches Mando or Kimi. Snapshots go to viewers only, and a viewer still can't send anything but a speed change.

## Approaches

| Where the past comes from | Trade-off |
| --- | --- |
| The page keeps what it has seen | Viewer only, but a visitor who has just arrived has nothing to look back at |
| **The server keeps the last game day (chosen)** | Works for every visitor. Needs small changes outside the viewer |
| The server keeps the whole week, or the whole game | More to load, too many actions for one slider, and a week that empties on Monday loses rent night just after it happens |

The author first suggested the week, then chose the previous day.

## How it works

### 1. The server remembers the day

- **`packages/shared`:** a new type, `PastMoment`: the `state`, `clock` and `log` of one update. `hello` gains `past`, a list of them, oldest first. `backlog` stays: just after the upgrade there's a day of history but no snapshots yet. The protocol stays at version 1, since a viewer that doesn't know `past` can ignore it.
- **`packages/agents` (`protocol/feed.ts`):** keeps each finished update for `viewer.backlogHours` (24), the same limit as the history. That's 289 moments, since both ends of the day count. A speed change isn't a step, so it isn't kept.
- **`packages/server`:** saves them to `data/past-day.json`, apart from `data/game.json`. The server refuses a save whose format has changed, so adding them to `game.json` would stop the current game from loading.
  - It's written just before the game's save. On loading, anything later than the game's own time is dropped, so a crash between the two does no harm. What's left has to end at exactly the saved world; otherwise it's another game's day and is left out.
  - Damaged, unreadable or impossible to save, it only gets a line in the console. It never stops the game.
  - `--new` starts it empty, once the port is taken, like the game's save.
- **Size:** an update is about 1.1 KB in the recorded samples, so a day is roughly 300 KB (313 KB in a scripted run). Compression is turned on for the WebSocket, which made that 10 KB; an AI's lines repeat less, so a real day will be bigger.

### 2. The viewer can show any moment

- **A recorder (`src/data/look-back.ts`)** wraps the live or made-up source and is itself a `WorldSource`, so everything on the page follows it without knowing. Live, it passes updates on and keeps them. Looking back, it keeps collecting live updates but sends the chosen moment instead.
- **A jump** is an update marked `jump`, with the history up to then, his needs over the day before it, and no pace. Going back to live is a jump too.
- **Everything starts afresh on a jump**, as if the page had just been opened at that moment, which the page can already do:
  - The characters are put straight in their places, with the moods they had. Nobody walks there, cheers at old news or greets anyone.
  - Bubbles still waiting are dropped. The turn behind the chosen action shows its thought and its line together, and they stay. Between actions it's the latest turn.
  - The history panel and need graphs end at that moment.
  - The numbers change without a "+15" floating off them, and the light changes at once.
- **If the server starts a new game,** the recorder empties and goes back to live. **If the connection drops,** the visitor stays where they are.

### 3. The slider

- A standard range input (`src/ui/look-back-bar.ts`), so the keyboard, touch and screen readers work. It reads out the time and the action.
- Until a day is recorded, it starts at the oldest moment there is, and says so instead of "24 h ago".
- It covers neither the bubbles, the who's-who card, the "Closer" button, the stats panel nor the open history, on a phone, a tablet or a desktop.
- The made-up day records itself from before the page opens, so the slider works without a server.
- Sizes, colours and the 24 hours are in `visuals.ts`.

## My calls, for the author to check

- Paying the rent and being evicted get marks too, in their own colour, and ◀ ▶ stop there. They aren't actions, but they're what people will look for.
- A turn the world refused gets no mark, because nothing happened. It's still in the history panel.
- Two actions in the same 5-minute step are two stops for ◀ ▶, at the same place on the line.

## Testing

- **Server:** the 24-hour limit; the past surviving a restart; a missing, damaged or too-new file; today's `game.json` still loading; the privacy test still passing.
- **Viewer:** after a jump, the characters are exactly as on a page opened at that moment; nothing reacts to old news; live updates are kept while looking back; "Back to live" shows the newest one; a new game and a dropped connection.
- **By eye:** screenshots at phone, tablet and desktop sizes, and a run against the scripted server (no AI, free).

## Order

1. The server remembers the day.
2. The viewer can show any moment. It waits until `viewer-need-graphs` is merged: both change `feed.ts`, the mock and the need graphs.
3. The slider.

Tests first, a review after each part. The design docs (`server-protocol.md`, `viewer.md`, `dials.md`) and `decisions.md` are updated with the part that changes them.
