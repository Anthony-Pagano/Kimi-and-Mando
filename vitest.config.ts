import { defineConfig } from "vitest/config";

// One Vitest run covers every package. Tests live next to the code they test,
// named *.test.ts.
export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts"],
  },
});
