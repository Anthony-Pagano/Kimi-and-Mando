// Whose turn it is for a gag, and which one: the same rules for Mando in his
// cloud and Kimi in the home (plans/2026-12-12-viewer-gags.md). Each of them
// goes through their gags in a shuffled order, so every one comes round
// before any comes again, and never the same one twice in a row. Only one of
// the two has a gag at a time, with a pause after it. None starts while a
// line is being said, nor one there isn't the time for. It only picks: the
// cloud (scene/cloud.ts) and Kimi's flight (kimi-flight.ts) show them.

export type GagWho = "mando" | "kimi";
type Seconds = readonly [from: number, to: number];

/** The numbers it goes by (VISUALS.gags has the real ones), in real seconds. */
export interface GagRules {
  /** Every gag by name, his and hers, and how long it lasts. */
  readonly gags: Readonly<Record<string, { readonly seconds: number }>>;
  /** How long after they could first have one the first comes: somewhere from one to the other. */
  readonly first: Readonly<Record<GagWho, Seconds>>;
  /** The same for the next one, after their last. */
  readonly gap: Readonly<Record<GagWho, Seconds>>;
  /** The pause after any gag before the other one may have theirs. */
  readonly between: number;
  /** How long they may take to get to their place for it. */
  readonly getsThere: number;
}

/** What one of them could do right now. */
export interface Chance {
  /** The gags that fit where they are. */
  readonly gags: readonly string[];
  /** The real seconds they have for one. */
  readonly seconds: number;
  /** Whether one may start at this very moment (he finishes his toss first). */
  readonly mayStart: boolean;
  /** Whether they're in their place for the one that's on: its time only counts from then. */
  readonly ready: boolean;
  /** One that's on goes on through the line being said. Left out: the line breaks it off. */
  readonly throughLines?: boolean;
}

export interface GagMoment {
  /** A line is being said. */
  readonly speaking: boolean;
  /** Null: no gags for them now, and one that's on breaks off. */
  readonly mando: Chance | null;
  readonly kimi: Chance | null;
}

export interface GagTurns {
  /** The gag that's on: whose, which, and how many seconds into it they are. */
  readonly on: { readonly who: GagWho; readonly name: string; readonly seconds: number } | null;
  /** Moves on by `seconds` (call every frame). */
  update(seconds: number, moment: GagMoment): void;
  /** For the studio page: only this one from now on, over and over. */
  only(name: string): void;
}

export function createGagTurns(rules: GagRules, random: () => number): GagTurns {
  const { gags, first, gap, between, getsThere } = rules;
  let on: { readonly who: GagWho; readonly name: string; seconds: number; gettingThere: number } | null = null;
  let onlyThis: string | null = null;
  let time = 0;
  /** Nobody's next gag comes before this. */
  let quietUntil = 0;
  /** When each of them is due one; null while they can't have any. */
  const due: Record<GagWho, number | null> = { mando: null, kimi: null };
  /** What's left of each one's shuffled gags, and the last they had. */
  const left: Record<GagWho, string[]> = { mando: [], kimi: [] };
  const last: Record<GagWho, string | null> = { mando: null, kimi: null };

  const somewhereIn = ([from, to]: Seconds): number => from + random() * (to - from);

  function shuffled(names: readonly string[]): string[] {
    const order = [...names];
    for (let index = order.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [order[index], order[other]] = [order[other]!, order[index]!];
    }
    return order;
  }

  /** Their next gag, if there's one that fits: the first in their order, shuffled anew once none is left. */
  function nextFor(who: GagWho, chance: Chance): string | null {
    const travel = who === "kimi" ? getsThere : 0;
    const fits = (name: string): boolean => chance.gags.includes(name) && name !== last[who] && gags[name]!.seconds + travel <= chance.seconds;
    if (onlyThis !== null) return chance.gags.includes(onlyThis) ? onlyThis : null;
    if (!left[who].some(fits)) left[who] = shuffled(chance.gags);
    return left[who].find(fits) ?? null;
  }

  function stop(who: GagWho): void {
    on = null;
    quietUntil = time + between;
    due[who] = time + (onlyThis === null ? somewhereIn(gap[who]) : 0);
  }

  return {
    get on() {
      return on;
    },
    update(seconds, moment) {
      time += seconds;
      if (on) {
        const chance = moment[on.who];
        if (!chance || (moment.speaking && !chance.throughLines) || !chance.gags.includes(on.name)) stop(on.who);
        else if (chance.ready) on.seconds += seconds;
        else on.gettingThere += seconds;
        if (on && (on.seconds >= gags[on.name]!.seconds || on.gettingThere >= getsThere)) stop(on.who);
      }
      for (const who of ["mando", "kimi"] as const) {
        if (!moment[who]) due[who] = null;
        else due[who] ??= time + (onlyThis === null ? somewhereIn(first[who]) : 0);
      }
      if (on || moment.speaking || time < quietUntil) return;
      // Whoever has waited longest goes first.
      const inTurn = (["mando", "kimi"] as const).toSorted((one, other) => (due[one] ?? Infinity) - (due[other] ?? Infinity));
      for (const who of inTurn) {
        const chance = moment[who];
        if (!chance?.mayStart || due[who] === null || due[who] > time) continue;
        const name = nextFor(who, chance);
        if (name === null) continue;
        on = { who, name, seconds: 0, gettingThere: 0 };
        last[who] = name;
        left[who] = left[who].filter((each) => each !== name);
        return;
      }
    },
    only(name) {
      if (!gags[name]) throw new Error(`There's no gag called "${name}". Try one of: ${Object.keys(gags).join(", ")}`);
      onlyThis = name;
    },
  };
}
