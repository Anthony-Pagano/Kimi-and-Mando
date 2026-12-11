import { defineConfig } from "vitest/config";

// One Vitest run covers every package. Tests live next to the code they test,
// named *.test.ts.
export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts"],
    // Some tests play whole game days. They take a second or two alone, but
    // several times that when the machine is busy (a live run, two test runs),
    // so the default 5 s would fail them for being slow, not wrong.
    testTimeout: 30_000,
    // The same for what runs before the tests, like loading the character models.
    hookTimeout: 30_000,
    env: {
      // Run tests on a time zone that isn't Sydney's. The author's computer is on
      // Sydney time, so code that wrongly used the computer's own clock would
      // otherwise pass here and break on a server running UTC.
      TZ: "America/New_York",
    },
  },
});
