// Whose turn it is for a gag, and which one: the same rules for Mando and
// Kimi, out in his cloud or at home (plans/2026-12-12-viewer-gags.md). Each of
// them goes through their gags in a shuffled order, so every one comes round
// before any comes again, and never the same one twice in a row. Only one of
// the two has a gag at a time, with a pause after it: with both of them at
// home it's a long one, that they share. None starts while a line is being
// said, nor one there isn't the time for. It only picks: the cloud
// (scene/cloud.ts), the director (director.ts) and Kimi's flight
// (kimi-flight.ts) show them.

export type GagWho = "mando" | "kimi";
type Seconds = readonly [from: number, to: number];

/** The numbers it goes by (VISUALS.gags has the real ones), in real seconds. */
export interface GagRules {
  /** Every gag by name, his and hers, and how long it lasts. */
  readonly gags: Readonly<Record<string, { readonly seconds: number }>>;
  /** With him out: how long after they could first have one the first comes: somewhere from one to the other. */
  readonly first: Readonly<Record<GagWho, Seconds>>;
  /** The same for the next one, after their last. */
  readonly gap: Readonly<Record<GagWho, Seconds>>;
  /** The pause after any gag before the other one may have theirs. */
  readonly between: number;
  /** With him at home: how long one of them is at something before a gag in it, and the gap after any gag, whoever's it was. */
  readonly atHome: { readonly first: Seconds; readonly gap: Seconds };
  /** How long they may take to get to their place for it, or to the moment when it may start, before it's somebody else's turn. */
  readonly getsThere: number;
  /** One only starts with at least this much time to spare after it. */
  readonly spare: number;
}

/** What one of them could do right now. */
export interface Chance {
  /** The gags that fit where they are. */
  readonly gags: readonly string[];
  /** The real seconds they have for one. */
  readonly seconds: number;
  /** Whether one may start at this very moment (he finishes his toss first). */
  readonly mayStart: boolean;
  /** Whether they're in their place for the one that's on: its time only counts from then. With none on: whether they'd need no time to get there. */
  readonly ready: boolean;
  /** What they're at, if a gag is a moment inside that: any other word here breaks off the one that's on. */
  readonly doing?: string;
  /** It's now or never (he's only stopping on his way): they needn't be at it for a while first. */
  readonly atOnce?: boolean;
  /** One that's on goes on through the line being said. Left out: the line breaks it off. */
  readonly throughLines?: boolean;
}

export interface GagMoment {
  /** A line is being said. */
  readonly speaking: boolean;
  /** He's at home, so they share the long gap. Left out: he's out. */
  readonly atHome?: boolean;
  /** Null: no gags for them now, and one that's on breaks off. */
  readonly mando: Chance | null;
  readonly kimi: Chance | null;
}

export interface GagTurns {
  /** The gag that's on: whose, which, how many seconds into it they are, and what they were at (`Chance.doing`) as it began. */
  readonly on: { readonly who: GagWho; readonly name: string; readonly seconds: number; readonly doing: string | undefined } | null;
  /** Moves on by `seconds` (call every frame). */
  update(seconds: number, moment: GagMoment): void;
  /** Everything they were at is gone, and the gag that was on with it: whatever they're at next, they're at that for a while before the first. Their shuffled orders go on, so it isn't the same one again. */
  startOver(): void;
  /** For the studio page: only this one from now on, over and over. */
  only(name: string): void;
}

export function createGagTurns(rules: GagRules, random: () => number): GagTurns {
  const { gags, first, gap, between, atHome, getsThere, spare } = rules;
  let on: { readonly who: GagWho; readonly name: string; readonly doing: string | undefined; seconds: number; gettingThere: number } | null = null;
  let onlyThis: string | null = null;
  let time = 0;
  /** Nobody's next gag comes before this. */
  let quietUntil = 0;
  /** When each of them is due one; null while they can't have any. */
  const due: Record<GagWho, number | null> = { mando: null, kimi: null };
  /** What each of them was last at. */
  const doing: Record<GagWho, string | undefined> = { mando: undefined, kimi: undefined };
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

  /** Their next gag, if there's one that fits: the first in their order, with the ones for what they're at shuffled anew once none of those is left. */
  function nextFor(who: GagWho, chance: Chance): string | null {
    const way = chance.ready ? 0 : getsThere;
    // Asked for once: working out which ones fit can take a moment.
    const { gags: fitting } = chance;
    const inTime = (name: string): boolean => fitting.includes(name) && gags[name]!.seconds + way + spare <= chance.seconds;
    if (onlyThis !== null) return inTime(onlyThis) ? onlyThis : null;
    const fits = (name: string): boolean => name !== last[who] && inTime(name);
    if (!fitting.some(fits)) return null;
    // Those for other things they do keep their place in the order.
    if (!left[who].some(fits)) left[who] = [...left[who].filter((name) => !fitting.includes(name)), ...shuffled(fitting)];
    return left[who].find(fits)!;
  }

  /** Whether the one that's on can't go on: they're at something else, a line is being said, or it couldn't be finished. */
  function breaksOff({ name, seconds, doing: begunIn }: NonNullable<typeof on>, chance: Chance | null, speaking: boolean): boolean {
    if (!chance || !chance.gags.includes(name) || chance.doing !== begunIn) return true;
    if (speaking && !chance.throughLines) return true;
    return gags[name]!.seconds - seconds > chance.seconds;
  }

  function stop(who: GagWho, home: boolean): void {
    on = null;
    quietUntil = time + (home && onlyThis === null ? somewhereIn(atHome.gap) : between);
    due[who] = onlyThis !== null ? time : home ? quietUntil : time + somewhereIn(gap[who]);
  }

  return {
    get on() {
      return on;
    },
    update(seconds, moment) {
      const { speaking, atHome: home = false } = moment;
      time += seconds;
      if (on) {
        const chance = moment[on.who];
        if (breaksOff(on, chance, speaking)) stop(on.who, home);
        else if (chance!.ready) on.seconds += seconds;
        else on.gettingThere += seconds;
        if (on && (on.seconds >= gags[on.name]!.seconds || on.gettingThere >= getsThere)) stop(on.who, home);
      }
      for (const who of ["mando", "kimi"] as const) {
        const chance = moment[who];
        // At something new, they're at that for a while first.
        if (!chance || chance.doing !== doing[who]) due[who] = null;
        doing[who] = chance?.doing;
        if (chance) due[who] ??= time + (chance.atOnce ? 0 : onlyThis !== null ? between : somewhereIn(home ? atHome.first : first[who]));
      }
      if (on || speaking || time < quietUntil) return;
      // Whoever has waited longest goes first.
      const inTurn = (["mando", "kimi"] as const).toSorted((one, other) => (due[one] ?? Infinity) - (due[other] ?? Infinity));
      for (const who of inTurn) {
        const chance = moment[who];
        const since = due[who];
        if (!chance || since === null || since > time) continue;
        const name = nextFor(who, chance);
        if (name === null) continue;
        if (!chance.mayStart) {
          // The right moment will come round: the other one doesn't go before them, unless it takes too long.
          if (time < Math.max(since, quietUntil) + getsThere) return;
          continue;
        }
        on = { who, name, doing: chance.doing, seconds: 0, gettingThere: 0 };
        last[who] = name;
        left[who] = left[who].filter((each) => each !== name);
        return;
      }
    },
    startOver() {
      on = null;
      quietUntil = time;
      due.mando = due.kimi = null;
      doing.mando = doing.kimi = undefined;
    },
    only(name) {
      if (!gags[name]) throw new Error(`There's no gag called "${name}". Try one of: ${Object.keys(gags).join(", ")}`);
      onlyThis = name;
    },
  };
}
