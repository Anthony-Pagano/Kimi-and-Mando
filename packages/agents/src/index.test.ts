import { describe, expect, it } from "vitest";
import { PACKAGE_NAME } from "./index";

// Setup check only: proves Vitest finds this package's tests and can import its code.
describe("@kimi-mando/agents setup", () => {
  it("exports its package name", () => {
    expect(PACKAGE_NAME).toBe("@kimi-mando/agents");
  });
});
