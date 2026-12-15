// The line under every caption on Instagram (docs/design/instagram.md,
// "Posting"). He writes his caption; this is added after it, on the way up
// only, so his world, Kimi and the safety check only ever see his own words.

import { DIALS } from "@kimi-mando/sim";
import { SERVER_SETTINGS } from "../settings";

/** The line, naming the site by its bare address: "https://kimi-and-mando.fly.dev/" is "kimi-and-mando.fly.dev". */
export function captionEnd(siteUrl: string): string {
  const site = siteUrl.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return SERVER_SETTINGS.instagram.captionEnd.replace("{site}", site);
}

/** His caption with the line after it (none for ""). Should the two be too long for Instagram, his words are cut short, never the line. */
export function withEnd(caption: string, end: string): string {
  if (end === "") return caption;
  const his = caption.trim();
  if (his === "") return end;
  const room = DIALS.video.captionMaxChars - end.length - "…\n\n".length;
  const fits = his.length + "\n\n".length + end.length <= DIALS.video.captionMaxChars;
  if (fits) return `${his}\n\n${end}`;
  const cut = his.slice(0, room + 1);
  const atSpace = cut.search(/\s\S*$/); // the last whole word that fits
  return `${(atSpace > 0 ? cut.slice(0, atSpace) : cut.slice(0, room)).trimEnd()}…\n\n${end}`;
}
