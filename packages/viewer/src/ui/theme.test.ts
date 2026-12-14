import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { themeVariables } from "./theme";

// The style sheets' text, read with Node's file reader. (Tests hand CSS
// imports over empty, and the viewer's types are the browser's, so Node's
// reader is loaded by name with just the type it needs.)
const fs = (await import("node:fs" as string)) as { readFileSync(path: URL, encoding: "utf8"): string };
const css = ["./ui.css", "./map.css"].map((file) => fs.readFileSync(new URL(file, import.meta.url), "utf8")).join("\n");

describe("the bubble and panel theme", () => {
  it("gives the style sheet every variable it reads, and nothing it doesn't", () => {
    const read = new Set([...css.matchAll(/var\((--[a-z-]+)\)/g)].map((match) => match[1]!));
    // Set inside the style sheet itself: per character, per need (how good it is), per topic (how he stands with it), and by how wide the window is.
    for (const own of ["--fill", "--edge", "--thought-fill", "--thought-edge", "--ink", "--band", "--standing", "--picture", "--bar", "--rent-bar", "--line", "--half", "--left", "--right"]) read.delete(own);
    expect([...read].sort()).toEqual(Object.keys(themeVariables(VISUALS)).sort());
  });

  it("uses the art style's colours: coral for Mando, blue and purple for Kimi", () => {
    const variables = themeVariables(VISUALS);
    expect(variables["--mando-speech-edge"]).toBe("#F28C5B");
    expect(variables["--kimi-speech-edge"]).toBe("#5C7FE8");
    expect(variables["--kimi-thought-edge"]).toBe("#8B6BDA");
  });

  it("has no colours of its own in the style sheet, apart from see-through shadows", () => {
    expect(css.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull();
  });

  it("hides a hidden bubble with a rule stronger than any bubble's own display", () => {
    // Two classes and an attribute beat any ".bubble.<kind>" rule (two classes).
    expect(css).toMatch(/\.bubble-stack > \.bubble\[hidden\]\s*\{\s*display: none;/);
    expect(css).not.toMatch(/^\.bubble\[hidden\]/m);
  });

  it("fades an unheard line's letters, but not the label that says why", () => {
    expect(css).toMatch(/\.bubble\.speech\.unheard,[^{]*\{[^}]*color: color-mix\(in srgb, var\(--ink\) var\(--bubble-unheard-text\), transparent\);/);
    expect(css).toMatch(/\.bubble\.speech\.unheard \.tag\s*\{\s*color: var\(--ink\);/);
  });

  it("makes the display along the top small in the same windows as the cloud and the bubbles count on", () => {
    const { narrow, low } = VISUALS.cloud.place.corners;
    // An em is 16 pixels in a media query.
    expect(css).toContain(`@media (max-width: ${narrow / 16}em), (max-height: ${low / 16}em) {\n  .needs,\n  .counts {`);
  });

  it("keeps the author's line away while a banner or the who's-who card is in its place", () => {
    expect(css).toMatch(/\.who-card:not\(\[hidden\]\) ~ \.behind-scenes,\n\.moments:not\(:empty\) ~ \.behind-scenes \{\s*display: none;/);
  });

  it("shows a dot of its colour for a need that's low, however little is left", () => {
    expect(css).toMatch(/\.needs :is\(\.warning, \.bad\) \.fill \{\s*min-width: var\(--stats-bar-height\);/);
  });

  it("keeps bubbles inside their own layer, so they can't cover the history panel", () => {
    const layer = css.match(/\.bubble-layer\s*\{[^}]*\}/)![0];
    expect(layer).toMatch(/isolation:\s*isolate;/);
  });
});
