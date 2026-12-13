// `npm run video-worker -- --site https://… [--wait]`: makes the video the site
// wants made and ends; with --wait it stays, and looks for another every
// minute. The key comes from VIDEO_WORKER_KEY, the same as on the server.

import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { VIDEO_SETTINGS } from "./config/settings";
import { makeHere } from "./make-here";
import { workOnce } from "./worker";

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { site: { type: "string" }, wait: { type: "boolean", default: false } } });
  const key = process.env.VIDEO_WORKER_KEY?.trim();
  if (values.site === undefined || !key) throw new Error("Use: npm run video-worker -- --site https://your-site [--wait], with VIDEO_WORKER_KEY set.");
  const site = values.site;
  const look = () =>
    workOnce({ site, key, fetch, retryMs: VIDEO_SETTINGS.worker.retryMs, say: console.log, make: async ({ list, time, mess }, out) => void (await makeHere({ list, time, mess, out })) });

  if (!values.wait) {
    if ((await look()) === "nothing") console.log("There's no video to make.");
    return;
  }
  console.log(`Waiting for videos to make for ${site}. Ctrl+C stops.`);
  for (;;) {
    // The site being away for a while is nothing to stop for.
    const did = await look().catch((error: unknown) => (console.log(error instanceof Error ? error.message : String(error)), "nothing"));
    if (did === "nothing") await sleep(VIDEO_SETTINGS.worker.lookEveryMs);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
