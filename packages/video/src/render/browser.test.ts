import { expect, test } from "vitest";

test("says how to install the browser when there isn't one", async () => {
  // Playwright reads this as it loads, so it has to be set first.
  process.env.PLAYWRIGHT_BROWSERS_PATH = "/nowhere";
  const { browserFilmer } = await import("./browser");
  await expect(browserFilmer()).rejects.toThrow("No browser to draw with. Install it with: npx playwright-core install chromium-headless-shell");
});
