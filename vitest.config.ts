import { defineConfig } from "vitest/config";

// One Vitest run covers every package. Tests live next to the code they test,
// named *.test.ts.
export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts"],
    env: {
      // Run tests on a time zone that isn't Sydney's. The author's computer is on
      // Sydney time, so code that wrongly used the computer's own clock would
      // otherwise pass here and break on a server running UTC.
      TZ: "America/New_York",
    },
  },
});
