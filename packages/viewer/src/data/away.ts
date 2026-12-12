// Coming back to a page that has been out of sight (another tab, or a phone in
// a pocket). The browser stops drawing it meanwhile, but the world goes on and
// its updates keep coming, so without this the page would start by playing
// what happened while nobody was looking.

/** The parts of the browser's document this uses, so tests can pass a stand-in. */
export interface Page extends Pick<EventTarget, "addEventListener"> {
  readonly hidden: boolean;
}

/** Calls `back` whenever the page is in sight again after at least this many seconds out of it. */
export function onBack(page: Page, seconds: number, back: () => void, realNow: () => number = () => performance.now()): void {
  let hiddenAt: number | null = page.hidden ? realNow() : null;
  page.addEventListener("visibilitychange", () => {
    if (page.hidden) {
      hiddenAt = realNow();
      return;
    }
    if (hiddenAt !== null && realNow() - hiddenAt >= seconds * 1000) back();
    hiddenAt = null;
  });
}
