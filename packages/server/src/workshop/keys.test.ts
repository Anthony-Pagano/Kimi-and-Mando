import { describe, expect, it } from "vitest";
import { readWorkshopKeys } from "./keys";

const ALL = { ITEM_MAKER_URL: "https://someone--mando-items-make.modal.run", ITEM_MAKER_KEY: "wk-abc.ws-def", AUTHOR_PASSWORD: "a long enough password" };
const read = (env: Record<string, string | undefined>) => readWorkshopKeys(env, 16);

describe("the workshop's keys", () => {
  it("are read from the environment", () => {
    expect(read(ALL)).toEqual({ maker: { url: ALL.ITEM_MAKER_URL, key: ALL.ITEM_MAKER_KEY }, password: ALL.AUTHOR_PASSWORD, problems: [] });
  });

  it("may be missing, all or some, which is no problem", () => {
    expect(read({})).toEqual({ maker: null, password: null, problems: [] });
    expect(read({ ITEM_MAKER_URL: " ", ITEM_MAKER_KEY: "", AUTHOR_PASSWORD: "" })).toEqual({ maker: null, password: null, problems: [] });
    expect(read({ AUTHOR_PASSWORD: ALL.AUTHOR_PASSWORD })).toEqual({ maker: null, password: ALL.AUTHOR_PASSWORD, problems: [] });
  });

  it("that can't be right are named and not used, and their value is never said", () => {
    const wrong: [Record<string, string>, string][] = [
      [{ AUTHOR_PASSWORD: "hunter2" }, "AUTHOR_PASSWORD"],
      [{ ITEM_MAKER_URL: "http://example.org/make" }, "ITEM_MAKER_URL"],
      [{ ITEM_MAKER_URL: "" }, "ITEM_MAKER_URL"],
      [{ ITEM_MAKER_KEY: "" }, "ITEM_MAKER_KEY"],
      [{ ITEM_MAKER_KEY: "wk-abc.ws-d\nef" }, "ITEM_MAKER_KEY"],
    ];
    for (const [change, name] of wrong) {
      const { maker, password, problems } = read({ ...ALL, ...change });
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(name);
      for (const value of Object.values(change)) if (value !== "") expect(problems[0]).not.toContain(value);
      expect(name === "AUTHOR_PASSWORD" ? password : maker).toBeNull();
    }
  });
});
