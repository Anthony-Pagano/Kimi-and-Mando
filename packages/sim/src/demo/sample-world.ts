// Prints a new world as JSON: docs/design/protocol-samples/world.json is made
// with `npm run --silent sample-world > docs/design/protocol-samples/world.json`.
// The viewer starts its mock from that file, so new fields reach it for free.

import { createWorld } from "../world/create-world";

/** Wed 16 Dec 2026, 08:00 Sydney: the same start as the live runs' tests. */
const SAMPLE_START = Date.parse("2026-12-15T21:00:00Z");

console.log(JSON.stringify(createWorld(SAMPLE_START), null, 2));
