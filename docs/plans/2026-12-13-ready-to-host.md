# Ready to host

**Goal:** the world server and the page can go online safely, for people to watch. Nothing goes online in this step.

**Agreed with the author (2026-12-13):** fix the four things that stand in the way, on a branch, then a private week in real time before any link is shared. Watch-only: no comments, no Instagram.

**How it will be hosted:** one Node process gives out both the page and the live world, on one port, and still listens on its own machine only. A ready-made "front door" (Caddy on a rented server, or a tunnel) stands before it and does the secure connection (https). So there's no security code of ours, and the page always knows where its world is: at its own address.

Considered and left out: the page on a free static host with the server elsewhere (two addresses to keep in step, and the server has to be rented anyway); a password for the speed buttons (the author can restart the server with `--speed`).

## Tasks

Each: test first, smallest code, `npm test` and `npm run typecheck`, commit.

- [x] **1. Visitors can't change the speed.** `startViewerServer` obeys `setSpeed` only if it's given `onSetSpeed`; `npm run server` gives it one only with the new option `--controls`. Off by default, so forgetting it is safe.
- [x] **2. A daily spending limit.** The AI client reports what each reply cost (`usage.cost`, which OpenRouter always sends). `packages/server/src/spending.ts` adds it up for the Sydney day and keeps it in `data/spending.json`, so restarting doesn't start the count again. Once the day's limit is reached the world waits for the next day and then catches up. Default `SERVER_SETTINGS.dollarsPerDay`, option `--dollars-a-day`. A reply with no price counts as `assumedDollarsPerReply`, so the limit never fails to work in silence. A damaged count stops the server at startup.
- [x] **3. The server gives out the page, and the page finds its world.** `packages/server/src/page.ts` reads the built page into memory at startup and serves only those files, zipped, so no address can reach another file. In a built page, `which-world.ts` picks the live world at the page's own address; `?demo` is the made-up day. `?live=…` works only while developing: otherwise a link could make the site show someone else's words.
- [x] **4. Crowds and bad connections.** At most `maxViewers` at once; one more is told it's full and tries again later. A viewer too far behind (`maxBehindBytes`) is cut off and gets a fresh hello when it comes back. Every `pingMs` each connection is checked, so dead ones go and the front door doesn't close quiet ones.
- [x] **5. How to host:** `docs/hosting.md`, with the decisions, the protocol doc and progress brought up to date.
- [x] **6. Check it for real:** build, run scripted, open the page in a browser through the server, and connect a crowd. One review of the branch.

## Watch for

- The real key must never be in the page, a reply or the console.
- A catch-up after a long stop must stay under the limit too.
- A clock that says yesterday must not reset the count.
