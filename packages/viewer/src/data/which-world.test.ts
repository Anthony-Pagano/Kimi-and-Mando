import { describe, expect, it } from "vitest";
import { whichWorld } from "./which-world";

const DEV = "ws://127.0.0.1:8787/";
const developing = (href: string) => whichWorld({ built: false, href, developmentUrl: DEV });
const built = (href: string) => whichWorld({ built: true, href, developmentUrl: DEV });

describe("which world the page shows", () => {
  it("while developing: the made-up day, or the live one with ?live, at another address if it's given", () => {
    expect(developing("http://localhost:5173/")).toBeNull();
    expect(developing("http://localhost:5173/?live")).toBe(DEV);
    expect(developing("http://localhost:5173/?live=ws://127.0.0.1:9000/")).toBe("ws://127.0.0.1:9000/");
  });

  it("on the built page: the live world at the page's own address, secure when the page is", () => {
    expect(built("https://kimi.example/")).toBe("wss://kimi.example/");
    expect(built("https://kimi.example/index.html?stats#top")).toBe("wss://kimi.example/");
    expect(built("http://127.0.0.1:8787/")).toBe("ws://127.0.0.1:8787/");
  });

  it("on the built page, ?demo is the made-up day", () => {
    expect(built("https://kimi.example/?demo")).toBeNull();
  });

  it("on the built page, a link can't point it at someone else's world", () => {
    expect(built("https://kimi.example/?live=wss://elsewhere.example/")).toBe("wss://kimi.example/");
  });
});
