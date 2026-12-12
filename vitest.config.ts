import { defineConfig } from "vitest/config";

// One Vitest run covers every package. Tests live next to the code they test,
// named *.test.ts.
export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts"],
    // Some tests play whole game days, or every little gag in every room. They
    // take seconds alone, but many times that when the machine is busy (a live
    // run, two test runs, Blender), so a short limit would fail them for being
    // slow, not wrong.
    testTimeout: 180_000,
    // The same for what runs before the tests, like loading the character models.
    hookTimeout: 60_000,
    env: {
      // Run tests on a time zone that isn't Sydney's. The author's computer is on
      // Sydney time, so code that wrongly used the computer's own clock would
      // otherwise pass here and break on a server running UTC.
      TZ: "America/New_York",
    },
  },
});
