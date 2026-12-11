// Writes docs/design/protocol-samples/hello.json and updates.jsonl from the
// scripted sample run: `npm run protocol-samples`. No AI calls.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sampleRun } from "./samples";

const SAMPLES = fileURLToPath(new URL("../../../../docs/design/protocol-samples/", import.meta.url));

const { hello, updates } = await sampleRun();
writeFileSync(`${SAMPLES}hello.json`, `${JSON.stringify(hello, null, 2)}\n`);
writeFileSync(`${SAMPLES}updates.jsonl`, `${updates.map((u) => JSON.stringify(u)).join("\n")}\n`);
console.log(`Wrote hello.json and ${updates.length} updates to docs/design/protocol-samples/.`);
