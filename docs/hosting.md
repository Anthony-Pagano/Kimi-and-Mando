# Hosting the site

How to put the apartment online for people to watch. Nothing here has been done yet: it's the recipe for when the author decides to.

## How it fits together

```
a visitor's browser  --https-->  the front door (Caddy)  -->  npm run server  -->  the AI (OpenRouter)
                                 on the same machine          127.0.0.1:8787
```

- **One program is the whole site.** `npm run server` gives out the page and the live world, both on port 8787.
- **It can't be reached from outside by itself.** It listens on its own machine only. The front door, [Caddy](https://caddyserver.com), takes visitors in, does the secure connection (it gets and renews the certificate by itself), and passes them on. So there's no security code of ours to get wrong.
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
- [ ] **A small rented server** that's always on, with Node.js 22.12 or newer and Caddy. 1 GB of memory is enough for 200 viewers.
- [ ] **A name** (a domain) that points at it.
- [ ] **A look on a real phone.**

## On the server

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

## Updating it later

Their story is in `data/`, and it isn't in git. So:

1. `sudo systemctl stop kimi-mando`
2. Copy the `data` folder somewhere safe.
3. Get the new code, then `npm ci` and `npm run build`.
4. `sudo systemctl start kimi-mando`, and look at what it says: `journalctl -u kimi-mando -n 20`.

If it says it can't use the save, go back to the code from before. Don't use `--new`, though the message suggests it: that starts another story. And never run `git clean -x` there: it deletes `data/`, as git doesn't know it.

## What protects it

The numbers are in `SERVER_SETTINGS` (`packages/server/src/settings.ts`).

| If | Then |
| --- | --- |
| The AI costs more than $0.25 in a day (a usual day is about $0.05) | The world waits until midnight in Sydney, then catches up. `--dollars-a-day N` changes the limit. The count is in `data/spending.json`, so restarting doesn't reset it |
| More than 200 people watch at once | The next one is told it's full, and their page tries again every 30 seconds |
| Someone's connection can't keep up | They're cut off; their page comes back by itself and starts from now |
| Someone's computer disappears without a goodbye | They're let go within a minute |
| The disk is full, or `data/` can't be written | It doesn't start, so it can't pay for the AI without counting it |
| The AI is down | The server tries again after 5 seconds, then longer each time, up to 5 minutes |
| The server restarts | It carries on from its save, and everyone's page connects again by itself |

## Not covered

- **One person taking all 200 places** with a script. The server can't tell visitors apart behind the front door. If it ever happens, a service like Cloudflare in front can.
- **Two servers on one save.** Nothing stops you starting a second one on another port; don't.
- **A backup of the save.** If the machine is lost, so is their story. Copying `data/` somewhere else each night would do.
