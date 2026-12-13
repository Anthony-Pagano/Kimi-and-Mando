// Which world the page shows: the live one or the made-up day, and where the
// live one is. It depends on whether this is the built page, as visitors see
// it, or the author's while developing.

export interface PageAddress {
  /** Whether this is the built page (`npm run build`), not the development one. */
  readonly built: boolean;
  /** The page's whole address, as in the browser. */
  readonly href: string;
  /** Where the world server is while developing. */
  readonly developmentUrl: string;
}

/**
 * The live world's address, or null for the made-up day.
 *
 * - Built: the world server gives out the page too, so it's at the page's own
 *   address, and secure (wss) when the page is (https). `?demo` in the address
 *   shows the made-up day. Nothing in a link can name another server: the site
 *   would show whatever that server says, as if it were ours.
 * - Developing: the made-up day, unless `?live` is in the address
 *   (`?live=ws://host:port/` for a server somewhere else).
 */
export function whichWorld({ built, href, developmentUrl }: PageAddress): string | null {
  const page = new URL(href);
  if (!built) {
    const live = page.searchParams.get("live");
    return live === null ? null : live || developmentUrl;
  }
  if (page.searchParams.has("demo")) return null;
  return `${page.protocol === "https:" ? "wss:" : "ws:"}//${page.host}/`;
}
