// The pages a search found, as the part of a prompt that's only material.

import { WEB_SETTINGS } from "../config/web";
import { asMaterial } from "./plain-text";
import type { FoundPage } from "./search";

/** Each page under its number, between markers it can't have in it. Its address isn't shown, as there can be orders in that too. */
export function pageList(pages: readonly FoundPage[]): string {
  const { titleMaxChars, pageMaxChars } = WEB_SETTINGS;
  return pages
    .map(({ title, text }, i) => `<<<PAGE ${i + 1}>>>\n${asMaterial(title, titleMaxChars)}\n${asMaterial(text, pageMaxChars)}\n<<<END OF PAGE ${i + 1}>>>`)
    .join("\n\n");
}
