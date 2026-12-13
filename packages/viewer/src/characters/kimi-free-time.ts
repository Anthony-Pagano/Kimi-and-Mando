// What Kimi does with her free time while Mando is home: a while beside him,
// then a few things of her own (flying about, sitting somewhere, a nap), and
// back beside him. Only for show: she has no action then, and nothing of this
// reaches the world or either of their minds. It only picks: kimi-flight.ts
// takes her there. The list is `characters.kimi.freeTime` in the config.

type Seconds = readonly [from: number, to: number];

/** The numbers it goes by (the config has the real ones), in real seconds. */
export interface FreeTimeRules {
  /** How long she's beside him before the first, once she's free. */
  readonly first: Seconds;
  /** How long she's back beside him in between. */
  readonly beside: Seconds;
  /** How many things she does, one after another, before she's back beside him. */
  readonly inARow: number;
  /** Each by name, and how long she stays at it once she's there. */
  readonly pastimes: Readonly<Record<string, { readonly stays: Seconds }>>;
}

export interface FreeMoment {
  /** She has nothing to do, and nobody is talking. */
  readonly free: boolean;
  /** She has got to where she's doing it: the time only counts from then. */
  readonly there: boolean;
  /** She's in the middle of a gag beside him, so she doesn't leave yet. */
  readonly busy: boolean;
  /** Whether a pastime can be done right now. */
  readonly fits: (name: string) => boolean;
}

export interface FreeTime {
  /** Moves on by `seconds` (call every frame). Returns the pastime she's at, or null: beside him. */
  update(seconds: number, moment: FreeMoment): string | null;
  /** The next time she's free, it all begins again. */
  startOver(): void;
  /** For the studio page: only this one, from now on; or null for none, so she stays beside him. */
  only(name: string | null): void;
}

export function createFreeTime({ first, beside, inARow, pastimes }: FreeTimeRules, random: () => number): FreeTime {
  const names = Object.keys(pastimes);
  let onlyThis: string | null = null;
  let none = false;
  /** What she's at, or null beside him; and how long she still stays at it. */
  let now: string | null = null;
  let left = 0;
  /** Whether she was free a moment ago. */
  let wasFree = false;
  /** How many she has done since she was last beside him. */
  let done = 0;
  /** The ones still to come before any comes again, in order; and the last she did. */
  let order: string[] = [];
  let last: string | null = null;

  const somewhereIn = ([from, to]: Seconds): number => from + random() * (to - from);

  function shuffled(): string[] {
    const all = [...names];
    for (let index = all.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [all[index], all[other]] = [all[other]!, all[index]!];
    }
    return all;
  }

  /** The next one that fits, or null if none does. What doesn't fit keeps its turn for later. */
  function next(fits: FreeMoment["fits"]): string | null {
    if (onlyThis !== null) return fits(onlyThis) ? onlyThis : null;
    const good = (name: string): boolean => name !== last && fits(name);
    if (!order.some(good)) order = shuffled();
    return order.find(good) ?? null;
  }

  function goTo(name: string | null): void {
    now = name;
    if (name === null) {
      done = 0;
      left = somewhereIn(beside);
      return;
    }
    done += 1;
    last = name;
    order = order.filter((each) => each !== name);
    left = somewhereIn(pastimes[name]!.stays);
  }

  return {
    update(seconds, { free, there, busy, fits }) {
      if (!free || none) {
        wasFree = false;
        return (now = null);
      }
      if (!wasFree) {
        wasFree = true;
        goTo(null);
        left = onlyThis !== null ? 0 : somewhereIn(first);
      }
      if (there) left -= seconds;
      const over = now !== null && !fits(now);
      if (over || (left <= 0 && !busy)) {
        const onward = now !== null && done >= inARow && onlyThis === null ? null : next(fits);
        goTo(onward);
      }
      return now;
    },
    startOver() {
      wasFree = false;
      now = null;
    },
    only(name) {
      if (name !== null && !pastimes[name]) throw new Error(`She has no pastime called "${name}". Try one of: ${names.join(", ")}`);
      onlyThis = name;
      none = name === null;
      wasFree = false;
    },
  };
}
