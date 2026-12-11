import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createWorld } from "../world/create-world";

const SAMPLE = fileURLToPath(new URL("../../../../docs/design/protocol-samples/world.json", import.meta.url));

describe("docs/design/protocol-samples/world.json", () => {
  it("is a new world exactly as createWorld makes it (regenerate with npm run --silent sample-world)", () => {
    expect(JSON.parse(readFileSync(SAMPLE, "utf8"))).toEqual(createWorld(Date.parse("2026-12-15T21:00:00Z")));
  });
});
