# Hosting the site

How the apartment is put online for people to watch. **It's live at https://kimi-and-mando.fly.dev,** since 14 December 2026.

**The plan: [Fly.io](https://fly.io).** Their world never stops, so it needs a machine that's always on, with a disk that keeps their story. Vercel can't do that: it starts a program when someone visits, stops it after at most 5 minutes (on the free plan), and keeps no files.

## How it fits together

```
a visitor's browser  --https-->  the front door  -->  the server  -->  the AI (OpenRouter)
                                 (Fly's own)          port 8787
```

- **One program is the whole site.** `npm run server` gives out the page and the live world, both on port 8787.
- **The secure connection isn't ours.** The front door takes visitors in, does https (it gets and renews the certificate by itself), and passes them on. So there's no security code of ours to get wrong.
- **By itself it can't be reached from outside.** It listens on its own machine only, unless it's started with `--open`, which the Fly setup does. `--open` refuses to start together with `--controls`.
- **Visitors only watch.** The server ignores everything they send.

## First: a private week on your own computer

```sh
npm run build                 # the page, into packages/viewer/dist
npm run server -- --new       # a new game, in real time, with the AI (needs the key in .env)
```

Watch at http://127.0.0.1:8787/. `?demo` after the address shows the made-up day. Only this computer can open it.

To try something else meanwhile, give it a folder of its own, so it can't touch the real story: `npm run server -- --data data/try-out --scripted --port 8800`.

Ctrl+C stops and saves; `npm run server` (without `--new`) carries on. While it's stopped, or the computer is asleep, the world waits, and afterwards it catches up with everything it missed. After changing the page, build it again and restart the server.

What to look at: is it still interesting at real speed, does it come back well after a stop, and what does a day cost (the server says today's spending when it starts).

## Before it goes online

- [ ] **Its own AI key.** Make a new one on OpenRouter just for the site, with a credit limit that resets weekly (a dollar is plenty). Then no mistake here can cost more, and the other projects' keys aren't touched.
- [ ] **A Fly.io account, with a card on it.** It should cost about $3.85 a month, plus $0.02 to $0.06 for each GB visitors load (a first visit is about 5 MB). Fly's free plan covers up to $5 a month, only in your personal organization. **Go over $5 and the whole month is charged, not just the part above it,** and the plan changes to Pay As You Go. Fly emails you when $1 is left. Without a card, Fly stops the machine every 5 minutes.
- [ ] **A look on a real phone.**

## On Fly.io

Three files in the repo describe the site: `Dockerfile` (how it's packed), `.dockerignore` (what may go in: never a key or a saved game) and `fly.toml` (one small machine in Virginia, Fly's cheapest place, always on, with a 1 GB disk).

1. Get Fly's tool, and sign in (it opens your browser):

   ```sh
   curl -L https://fly.io/install.sh | sh
   fly auth login
   ```

2. In the repo's folder, take the site's name. If someone has it already, pick another, and change `app` in `fly.toml` to match:

   ```sh
   fly apps create kimi-and-mando
   ```

3. Give Fly the site's AI key. This asks for it without showing it, and it isn't kept in your terminal's history:

   ```sh
   read -rsp "Key: " KEY && echo "OPENROUTER_API_KEY=$KEY" | fly secrets import; unset KEY
   ```

   For Mando to look things up on the web, do the same with a free key from https://app.tavily.com, as `TAVILY_API_KEY`. Without it he isn't offered it, and everything else works.

4. Put it online. `--ha=false` matters: without it Fly starts two machines, so two worlds, each paying for its own AI.

   ```sh
   fly deploy --ha=false
   ```

5. Watch at https://kimi-and-mando.fly.dev. `fly logs` shows what they're up to, and `fly status` should show exactly one machine.

It starts a new story. The one on your computer isn't sent, and goes on separately.

**Updating it:** get the new code, then `fly deploy --ha=false`. It saves, stops, and carries on with the new code. Viewers' pages connect again by themselves; they see the new page after a reload.

**Taking it offline:** `fly scale count 0` removes the machine and keeps the disk, so their story stays, and the world catches up when it's back (each missed day costs the AI's usual price). **Never** `fly volumes destroy` or `fly apps destroy`: that deletes their story.

**Backups:** Fly copies the disk every day and keeps each copy for 5 days.

## The video worker

Making one of Mando's videos keeps a big computer busy for about 7 minutes, and longer for a long one. The site's small machine can't do that, so another computer does: the **worker**. The site holds the video to make, the worker fetches it with a key, makes it, and sends it back. A practice game on the site makes no videos (he still films, writes, edits and posts; the dice say how it does), so this is only needed for posting for real, or with `--videos`.

There are two ways to have one:

- **Your own computer, free, no account.** It looks for work every minute. A video he posted waits up to a day for it (after a restart of the site it can be longer), then he gets it back as "the upload failed". In the repo's folder, after `npm ci` and `npx playwright-core install chromium-headless-shell`:

  ```sh
  VIDEO_WORKER_KEY=the-same-key npm run video-worker -- --site https://kimi-and-mando.fly.dev --wait
  ```

- **Modal, which rents out a big computer for as long as a video takes** (chosen on 14 December; works while your computer is off). The site calls `VIDEO_WORKER_WAKE_URL`, with `VIDEO_WORKER_WAKE_KEY` as its key, and `packages/video/modal_worker.py` then runs the command above there, without `--wait`. A 24-second video took 7 minutes and cost 3 cents, and Modal gives $30 of use free every month. The site starts it at most 60 times a month (`SERVER_SETTINGS.video.worker.perMonth`), the most he could ever post, so about $2. When this month's share is used, he's told Instagram isn't working at the moment.

**Setting Modal up** (done on 14 December; only needed again for a new account). `modal` is their tool: `uv tool install modal`.

1. `modal token new` logs this computer in. On their Usage & Billing page, set the spend limit to $0 or the lowest it takes: that's what you'd pay after the free $30.
2. On their Secrets page, make one called `mando-video-worker` with `VIDEO_WORKER_KEY` in it, the same as the site's.
3. `modal deploy packages/video/modal_worker.py`, from the repo's folder. It prints the address for `VIDEO_WORKER_WAKE_URL`. **Do this again after changing how his videos look or are made:** Modal keeps its own copy of the code.
4. `modal workspace proxy-tokens create` makes the key that may start it, and `modal workspace proxy-tokens allow <its wk- part> main` lets it in. `VIDEO_WORKER_WAKE_KEY` is both parts with a dot between them: `wk-….ws-…`.

`modal run packages/video/modal_worker.py` makes one example video there and saves it in `data/videos`, without the site. `modal app logs mando-videos` shows what went wrong, and `modal billing summary` what it has cost.

The key is one you make up, the same on both sides: `openssl rand -hex 32`. On Fly it's a secret, like the AI key (step 3 above, with `VIDEO_WORKER_KEY`).

The finished videos wait for Instagram on the site itself, at a random address under `/videos/`, and are deleted a week after he posted them. The ones a practice game makes with `--videos` are never deleted, so don't leave that on there: the disk is small.

## The things in his flat

When Mando asks for something for a hobby, the AI writes a script for it in Blender, a program for 3D models. A program on Modal, the **item maker**, checks the script and runs it in a closed box, and you say yes or no to what comes out. The building costs a few seconds of Modal's free $30, and the AI's part is about a tenth of a cent for each thing.

**How Kimi feels about him,** night by night, is at `/author/kimi`, with the same password.

**Saying yes or no:** open `/author` on the site (https://kimi-and-mando.fly.dev/author) and give the password. Each thing waits there with its picture. A yes puts it in the flat, a no gives him his coins back. Neither can be taken back. Nobody tells you that something is waiting: look there now and then.

**Setting it up.** Three secrets on Fly, as in step 3 above:

| Secret | What it is |
| --- | --- |
| `ITEM_MAKER_URL` | The address that `modal deploy packages/items/modal_items.py` prints. Do that again after changing the Python files in `packages/items`; `modal run packages/items/try_the_shapes.py` then shows whether the checks still hold |
| `ITEM_MAKER_KEY` | A Modal key of the form `wk-….ws-…`, made as for the video worker (its step 4). The same one will do for both |
| `AUTHOR_PASSWORD` | One you make up, at least 16 characters. After a few wrong ones the page stops answering for a while |

It takes all three. Without them he isn't offered to ask for things, and his hobbies work without.

## Instead of Fly: a rented server of your own

You'd need a small server that's always on, with Node.js 22.12 or newer and [Caddy](https://caddyserver.com) as the front door, and a name (a domain) that points at it. 1 GB of memory is enough for 200 viewers. Don't use `--open` there: Caddy is on the same machine.

1. Get the code there, then `npm ci` and `npm run build`.
2. Put the new key in `.env` (see `.env.example`), readable only by the user the site runs as: `chmod 600 .env`.
3. Let the system start it, and start it again if it ever stops. In `/etc/systemd/system/kimi-mando.service`, with your own user name and folder:

   ```ini
   [Unit]
   Description=Kimi and Mando
   After=network-online.target

   [Service]
   User=kimi
   WorkingDirectory=/home/kimi/Kimi-and-Mando
   # Not "npm run server": that passes the stop signal on twice, which means "stop at once, without saving this turn".
   ExecStart=/usr/bin/node --import tsx packages/server/src/main.ts
   Restart=always
   RestartSec=30
   # Time to finish the turn it's on, and save.
   TimeoutStopSec=120

   [Install]
   WantedBy=multi-user.target
   ```

   Then `sudo systemctl enable --now kimi-mando`. `journalctl -u kimi-mando -f` shows what they're up to.
4. The front door, in `/etc/caddy/Caddyfile`, with your own name:

   ```
   kimi.example.com {
       reverse_proxy 127.0.0.1:8787
   }
   ```

   Then `sudo systemctl reload caddy`.
5. Only ports 80 and 443 (Caddy) and your own way in (SSH) should be open in the firewall.

**Never use `--controls` there.** It lets anyone watching change the speed. To change it yourself, stop the service and start the server once with `--speed`.

**Never start it with `sudo`.** The files it saves would belong to the administrator, and the service couldn't write them any more. Use the service's own user.

### Updating it later

Their story is in `data/`, and it isn't in git. So:

1. `sudo systemctl stop kimi-mando`
2. Copy the `data` folder somewhere safe.
3. Get the new code, then `npm ci` and `npm run build`.
4. `sudo systemctl start kimi-mando`, and look at what it says: `journalctl -u kimi-mando -n 20`.

A save from older code is brought up to date by itself, and the old file is kept beside it (`game.json.v7`, say, by its version). If it says it can't use the save, go back to the code from before. Don't use `--new`, though the message suggests it: that starts another story. And never run `git clean -x` there: it deletes `data/`, as git doesn't know it.

## What protects it

The numbers are in `SERVER_SETTINGS` (`packages/server/src/settings.ts`).

| If | Then |
| --- | --- |
| The AI costs more than $0.25 in a day (a usual day is about $0.05) | The world waits until midnight in Sydney, then catches up. `--dollars-a-day N` changes the limit. The count is in `data/spending.json`, so restarting doesn't reset it |
| The site has used today's share of its data: 15 GB a month, shared equally over the days left, so about 100 first visits a day, more after quiet days and never fewer than 50 | New visitors see "Full house today, come back tomorrow"; whoever is watching goes on, and so does the world. Data is the only cost on Fly that grows with visitors, and this keeps a month within the free $5. The count is in `data-sent.json`, beside the save. To change it: `dataPerMonth`, then deploy again |
| More than 200 people watch at once | The next one is told it's full, and their page tries again every 30 seconds |
| Someone's connection can't keep up | They're cut off; their page comes back by itself and starts from now |
| Someone's computer disappears without a goodbye | They're let go within a minute |
| The disk is full, or `data/` can't be written | It doesn't start, so it can't pay for the AI without counting it |
| The video worker breaks, or its service costs more than expected | It's started at most twice for each video, and 60 times a month, and Modal has a spend limit of its own. A video that's sent back broken isn't used. The count is in `video-worker.json`, beside the save |
| Someone without the worker's key asks for a video to make, or sends one | They're told there's nothing here, and nothing changes |
| The AI is down | The server tries again after 5 seconds, then longer each time, up to 5 minutes |
| Another site tries to show ours inside its own, or something nasty gets into the page | The browser refuses: every file of the page carries rules (`SAFETY` in `page.ts`) that allow only this site's own files |
| The server restarts | It carries on from its save, and everyone's page connects again by itself |

## Not covered

- **A flood of requests on purpose.** Even the "full" answer is a little data, and Fly has no spending limit, only an email alert (set one at $4 on its Billing page). If it ever happens, take the site offline for a while.
- **One person taking all 200 places** with a script. The server can't tell visitors apart behind the front door. If it ever happens, a service like Cloudflare in front can.
- **Two servers on one save.** Nothing stops you starting a second one on another port; don't.
- **A backup of the save, on a server of your own** (Fly makes one every day). If the machine is lost, so is their story. Copying `data/` somewhere else each night would do.
