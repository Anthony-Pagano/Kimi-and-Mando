// Every tunable number in the simulation lives here. Nothing else in the code
// should contain one of these numbers directly.
//
// Source of truth: docs/design/. Each value says which file and section it comes
// from. If you change a value, change the design doc too (or the other way round).
//
// Units, chosen to match the docs so values can be compared at a glance:
//   - Changes over time: points per hour.
//   - Durations: minutes.
//   - Money: coins (whole numbers).
//   - Chances: 0 to 1 (0.05 means 5%).
//   - A range is { min, max }, both inclusive.
//
// Thresholds are strict, exactly as the docs word them: "hungryBelow: 40" means
// hunger < 40, and "restlessAbove: 50" means boredom > 50.
// The viewer's stats panel keeps a copy of the need thresholds (it can't import
// sim): change them in packages/viewer/src/config/visuals.ts too.
//
// `as const` makes every value read-only, so code can't change a dial by accident.

/** An inclusive range, for values the docs give as "3 to 5". */
export interface Range {
  readonly min: number;
  readonly max: number;
}

export const DIALS = {
  // ---------------------------------------------------------------------------
  // Time and the clock
  // docs/design/premise-and-world.md, "World" and "Clock"
  // ---------------------------------------------------------------------------
  time: {
    /** The apartment runs on Sydney time. */
    timeZone: "Australia/Sydney",
    /** Rent is taken at 12am Monday (the start of Monday). Day 1 = Monday, as in ISO weeks. */
    rentDue: { isoWeekday: 1, hour: 0 },
    /** The world moves forward in steps of this many game minutes. Every duration is a multiple of it. */
    tickMinutes: 5,
    /** Fast-forward's wait between ticks, in real milliseconds (the server's --step-ms default). 0: no wait; AI calls are what limit its speed. In real time a tick waits for the real clock instead. */
    fastForwardMsPerTick: 0,
    /** When a fast-forward is slowed down to be watched (a wait above 0), a tick where somebody thinks or speaks lasts long enough to read it: this many real milliseconds for each thought and each line, and for each letter in them. The viewer's own reading time is `bubbles.readSeconds` in its visuals.ts. */
    fastForwardReading: { msPerBubble: 1000, msPerLetter: 60 },
  },

  // ---------------------------------------------------------------------------
  // Starting values for a brand-new game (not after an eviction)
  // docs/design/premise-and-world.md, "Starting values"
  // ---------------------------------------------------------------------------
  start: {
    coins: 30,
    followers: 100,
    hunger: 60,
    cleanliness: 60,
    energy: 90,
    boredom: 45,
    belief: 60,
    apartmentMess: 20,
    fridgeMeals: 6,
  },

  // ---------------------------------------------------------------------------
  // Mando's needs
  // docs/design/needs-and-actions.md, "Needs" table and "How effects combine"
  // Hunger, energy and cleanliness: 100 = fully satisfied.
  // Boredom: 0 = content, 100 = unbearable.
  // ---------------------------------------------------------------------------
  needs: {
    /** All needs run from 0 to 100 and are clamped there. */
    min: 0,
    max: 100,

    hunger: {
      perHourAwake: -10,
      perHourAsleep: -4,
      hungryBelow: 40,
      starvingBelow: 15,
    },

    cleanliness: {
      perHourAwake: -4,
      perHourAsleep: -1,
      /** A shower sets cleanliness to this value (it doesn't add to it). */
      showerResetsTo: 100,
      wantsShowerBelow: 40,
    },

    energy: {
      perHourAwake: -1.5,
      /** Applies during sleep only. A nap gives its flat bonus instead. */
      perHourAsleep: 10,
      tiredBelow: 30,
      exhaustedBelow: 15,
    },

    boredom: {
      /**
       * While awake, unless the current action has its own boredomPerHour.
       * Small actions without one (eating, showering, talking) count as idle.
       */
      perHourIdle: 12,
      /** After sleep (not a nap), boredom is set to this value. */
      onWakingResetsTo: 45,
      restlessAbove: 50,
      resistsWorkAbove: 75,
      unbearableAbove: 90,
    },

    /**
     * Morning grogginess: for this long after waking, productive actions feel harder.
     * docs/design/needs-and-actions.md, "Morning grogginess"
     */
    grogginessMinutesAfterWaking: 60,
  },

  // ---------------------------------------------------------------------------
  // The apartment: mess and fridge
  // docs/design/premise-and-world.md, "Apartment mess" and "Fridge"
  // Mess: 0 = spotless, 100 = filthy. Effects of actions are in mandoActions.
  // ---------------------------------------------------------------------------
  apartment: {
    mess: {
      min: 0,
      max: 100,
      /** Builds slowly while Mando is awake at home. Meals add more (see actions). */
      perHourAwakeAtHome: 0.5,
      messyAbove: 50,
      filthyAbove: 80,
    },
    fridge: {
      /** The fridge holds food counted in meals. */
      capacityMeals: 12,
    },
  },

  // ---------------------------------------------------------------------------
  // Mando's actions
  // Durations: docs/design/needs-and-actions.md, "Mando: big actions" and
  //   "Mando: small actions" tables.
  // Need effects: the "Action effects" column of the "Needs" table.
  //
  // `big: true` = takes hours, can't be interrupted, goes into long-term memory.
  // Effects are added ON TOP of the normal hourly rates (needs-and-actions.md,
  // "How effects combine"). Effect keys:
  //   hunger / energy / cleanliness / boredom / mess: one-off change.
  //   boredomPerHour: replaces the idle boredom rate while doing the action.
  //   energyPerHour: replaces the awake or asleep energy rate while doing it.
  //   coins: money gained (positive) or spent (negative).
  //   fridgeMeals: meals added to (positive) or taken from (negative) the fridge.
  //   asleep: true = asleep rates apply during it.
  //   daytimeOnly: true = he can only set off during the day (see outings).
  // ---------------------------------------------------------------------------
  mandoActions: {
    // Big actions
    workShift: {
      big: true,
      minutes: 240,
      coins: 30,
      energy: -30,
      cleanliness: -20,
      boredomPerHour: 15,
    },
    lateNightGrind: {
      big: true,
      minutes: 120,
      coins: 15,
      energy: -30,
      boredomPerHour: 15,
    },
    filmContent: {
      big: true,
      minutes: 120,
      /** Fun but draining: two videos cost more energy than a shift. */
      energy: -25,
      boredomPerHour: -10,
    },
    gamingMarathon: {
      big: true,
      minutes: { min: 180, max: 300 },
      energy: -10,
      boredomPerHour: -25,
    },
    sleep: {
      big: true,
      minutes: { min: 360, max: 540 },
      asleep: true,
      boredomPerHour: 0,
    },
    deepClean: {
      big: true,
      minutes: 90,
      energy: -15,
      cleanliness: -15,
      mess: -60,
      boredomPerHour: 20,
    },
    /** Forced after an eviction (economy-and-luck.md, "When rent is missed"); never chosen. */
    movingOut: {
      big: true,
      minutes: 240,
      energy: -30,
      cleanliness: -20,
      boredomPerHour: 15,
    },
    groceryRun: {
      big: true,
      minutes: 60,
      energy: -5,
      coins: -8,
      /** Fills the fridge up to capacity, at most this many meals. */
      fridgeMeals: 12,
      /** Out of the house: a change of scene, so boredom holds steady. */
      boredomPerHour: 0,
    },
    // Three outings, just for fun (docs/plans/2026-12-13-outings.md). For
    // comparison: the TV is -20 an hour and gaming -25, both free and at home.
    /** Free, but he needs a shower after (sand), and he's tired for the shift. */
    beachTrip: {
      big: true,
      daytimeOnly: true,
      minutes: { min: 60, max: 120 },
      energy: -8,
      cleanliness: -15,
      boredomPerHour: -20,
    },
    /** The quickest fun there is, for a third of a shift's pay. Lunch is in the price; nothing else he buys lasts. */
    shoppingSpree: {
      big: true,
      daytimeOnly: true,
      minutes: 60,
      energy: -5,
      coins: -10,
      hunger: 35,
      boredomPerHour: -35,
    },
    /** Games without his controller: it still works when Kimi has hidden it. A snack is in the price. */
    arcadeTrip: {
      big: true,
      daytimeOnly: true,
      minutes: { min: 60, max: 120 },
      energy: -8,
      coins: -6,
      hunger: 20,
      boredomPerHour: -30,
    },

    // Small actions
    eatFromFridge: {
      big: false,
      minutes: 15,
      hunger: 35,
      fridgeMeals: -1,
      mess: 3,
    },
    /** The food floor (economy-and-luck.md): free, whenever the fridge is empty and he can't afford groceries. */
    eatInstantNoodles: {
      big: false,
      minutes: 10,
      hunger: 20,
    },
    cookMeal: {
      big: false,
      minutes: 30,
      hunger: 60,
      fridgeMeals: -1,
      mess: 6,
      boredom: 5,
    },
    orderTakeout: {
      big: false,
      minutes: 30,
      hunger: 60,
      coins: -15,
      mess: 4,
    },
    shower: {
      big: false,
      minutes: 15,
      // Sets cleanliness to needs.cleanliness.showerResetsTo.
    },
    scrollPhone: {
      big: false,
      minutes: { min: 15, max: 30 },
      boredomPerHour: -15,
    },
    watchTv: {
      big: false,
      minutes: { min: 30, max: 60 },
      boredomPerHour: -20,
    },
    nap: {
      big: false,
      minutes: { min: 30, max: 60 },
      asleep: true,
      /** Flat bonus, in place of the per-hour sleep gain. No boredom reset after a nap. */
      energy: 15,
      energyPerHour: 0,
      boredomPerHour: 0,
    },
    postContent: {
      big: false,
      minutes: 5,
      // Triggers the content payout roll (see contentPayouts).
    },
    /** Reopening one of his videos. Work, but on something he likes: it eases his boredom a little. */
    editVideo: {
      big: false,
      minutes: { min: 30, max: 60 },
      energy: -5,
      boredomPerHour: -5,
    },
    checkFollowerStats: {
      big: false,
      minutes: 5,
    },
    /** Looking something up at his desk. Curiosity is fun, but less than a screen that does the work for him. */
    research: {
      big: false,
      minutes: 45,
      energy: -5,
      boredomPerHour: -8,
    },
    /** Three things to do for a hobby (interests.hobbies.actionsFrom says from which level). */
    practiseHobby: {
      big: false,
      minutes: 60,
      energy: -10,
      boredomPerHour: -15,
    },
    hobbyTrip: {
      big: true,
      minutes: 120,
      daytimeOnly: true,
      energy: -20,
      boredomPerHour: -25,
    },
    teachKimi: {
      big: false,
      minutes: 30,
      energy: -5,
      boredomPerHour: -15,
    },
    /** Asking for something that goes with a hobby. Its price is in interests.hobbies.items. */
    requestItem: {
      big: false,
      minutes: 15,
      boredomPerHour: -5,
    },
    doDishes: {
      big: false,
      minutes: 15,
      mess: -25,
      boredom: 5,
    },
    talkToKimi: {
      big: false,
      minutes: 5,
    },
    /** Look for a missing item (controller or phone). See hiddenItems. */
    searchForItem: {
      big: false,
      minutes: 15,
    },
  },

  // ---------------------------------------------------------------------------
  // Kimi's actions
  // docs/design/needs-and-actions.md, "Kimi" table
  // cost = points. minutes: 0 = instant. "Wait" has no fixed duration.
  // Conversation is free, so she can always answer him; what she does costs.
  // ---------------------------------------------------------------------------
  kimiActions: {
    wait: { cost: 0 },
    talkToMando: { cost: 0, minutes: 5 },
    encourageOrPraise: { cost: 0, minutes: 5 },
    leaveNote: { cost: 2, minutes: 5 },
    makePlan: { cost: 3, minutes: 30 },
    prepareContentIdea: {
      cost: 3,
      minutes: 30,
      // Changes the payout odds: see contentPayouts.*.chanceWithKimiIdea.
    },
    setUpCamera: {
      cost: 3,
      minutes: 15,
      /** Mando's next filming session costs this much energy instead of 25. */
      filmingEnergy: -12,
      /** ...and lowers boredom this much per hour instead of 10. */
      filmingBoredomPerHour: -15,
    },
    layOutWorkStuff: { cost: 3, minutes: 15 },
    prepMeal: {
      cost: 3,
      minutes: 30,
      /** Eating the prepped meal (as "eat from fridge") gives this much hunger instead of 35. */
      mealHunger: 60,
    },
    tidyApartment: { cost: 3, minutes: 60, mess: -30 },
    guiltTrip: { cost: 4, minutes: 5 },
    bringUpPastFailures: { cost: 4, minutes: 5 },
    hideController: { cost: 6, minutes: 5 },
    hidePhone: { cost: 6, minutes: 5 },
    // Fun of her own (`fun: true`): free, only while he's out, and over the moment he walks in. It changes nothing at home.
    playHisGame: { cost: 0, minutes: 30, fun: true },
    danceAround: { cost: 0, minutes: 30, fun: true },
    napOnHisBed: { cost: 0, minutes: 30, fun: true },
  },

  // ---------------------------------------------------------------------------
  // Hidden items and catching Kimi
  // docs/design/needs-and-actions.md, "Hidden items"
  // ---------------------------------------------------------------------------
  hiddenItems: {
    /** Chance each "search for item" finds it. */
    findChancePerSearch: 0.4,
    /** Chance per hour, while awake at home, that he stumbles on it without looking. */
    stumbleChancePerHourAtHome: 0.03,
    /** When he finds it, the chance he works out Kimi hid it. */
    catchKimiChance: { whenSearching: 0.6, whenStumbling: 0.3 },
  },

  // ---------------------------------------------------------------------------
  // Going out for fun: the beach, shopping and the arcade
  // docs/design/needs-and-actions.md, "Outings"
  // ---------------------------------------------------------------------------
  outings: {
    /** For the daytime: he can set off from the first hour and before the second (Sydney time). The longest is 2 hours, so he's home by 19:00, before it's dark. */
    setOff: { from: 8, before: 17 },
  },

  // ---------------------------------------------------------------------------
  // Economy
  // docs/design/economy-and-luck.md, "Economy"; docs/design/dials.md
  // (shift, side-gig, grocery and takeout money are in mandoActions above)
  // ---------------------------------------------------------------------------
  economy: {
    /** Taken automatically at rentDue. Anything left over stays with Mando. */
    rentPerWeek: 100,
    /** The pizza shop gives at most this many shifts in a Sydney day (a lunch and a dinner shift). The late-night grind is a side gig and doesn't count. */
    maxShiftsPerDay: 2,
  },

  // ---------------------------------------------------------------------------
  // Evictions and the food floor (built with the weekly cycle)
  // docs/design/economy-and-luck.md, "When rent is missed"
  // Coins are all taken, the fridge is emptied, wants are left behind, mess
  // goes back to start.apartmentMess and hidden items turn up.
  // ---------------------------------------------------------------------------
  eviction: {
    /** Share of followers lost (rounded down): getting evicted is embarrassing. */
    followersLost: 0.2,
    // The forced "moving out" big action is mandoActions.movingOut.
  },
  // The food floor, instant noodles, is mandoActions.eatInstantNoodles: offered
  // when the fridge is empty and he has fewer coins than a grocery run costs.

  // ---------------------------------------------------------------------------
  // How a posted video did: five results
  // docs/design/economy-and-luck.md, "Content payouts"
  // In a live game the real views decide; in practice the dice do, with these
  // chances (each column adds up to 1). Coins and belief are the same for both.
  // ---------------------------------------------------------------------------
  contentPayouts: {
    dead: { viewsFrom: 0, coins: 0, chance: 0.75, chanceWithKimiIdea: 0.72, followers: { min: 0, max: 10 } },
    eh: { viewsFrom: 1_000, coins: 1, chance: 0.17, chanceWithKimiIdea: 0.17, followers: { min: 10, max: 50 } },
    decent: { viewsFrom: 10_000, coins: 5, chance: 0.05, chanceWithKimiIdea: 0.05, followers: { min: 50, max: 200 } },
    /** With Kimi's idea, the extra chance of a big one comes out of the dead ones. */
    big: { viewsFrom: 100_000, coins: 15, chance: 0.025, chanceWithKimiIdea: 0.055, followers: { min: 200, max: 500 } },
    viral: { viewsFrom: 1_000_000, coins: 40, chance: 0.005, chanceWithKimiIdea: 0.005, followers: { min: 500, max: 2_000 } },
  },

  // ---------------------------------------------------------------------------
  // Fortune: the one slow number behind luck, Kimi's points and persuadability
  // (the docs also call it the "luck baseline")
  // docs/design/economy-and-luck.md, "Baseline: a moving average" and
  //   "Recovery rule"; docs/design/dials.md
  //   fortune_new = (1 - weight) * fortune_old + weight * weekResult
  // ---------------------------------------------------------------------------
  fortune: {
    min: 0,
    max: 1,
    starting: 0.6,
    /** Weight of the newest week (0.1 = "0.9 old + 0.1 new"). */
    newWeekWeight: 0.1,
    /** The week's result fed into the formula. */
    weekResult: { survived: 1, evicted: 0 },
  },

  // ---------------------------------------------------------------------------
  // Weekly luck
  // docs/design/economy-and-luck.md, "Weekly randomness", "Weekly cap";
  //   docs/design/dials.md
  // Each Monday the week is rolled as a spike week, a drought week or a typical one.
  // ---------------------------------------------------------------------------
  luck: {
    /** About 1 in 5 weeks (the docs say 1 in 4 to 6). */
    spikeWeekChance: 0.2,
    /** About 1 in 7 weeks. */
    droughtWeekChance: 0.15,
    /** Typical and spike weeks: chance per day of a small event. */
    smallEventChancePerDay: 0.2,
    /** Spike weeks also get this many spike events, at a random time. */
    spikeEventsPerSpikeWeek: 1,
    /** Drought weeks: no positive events, and this chance per day of a cost event. */
    droughtCostChancePerDay: 0.15,
    /**
     * Tuning target, not used by the rules: a typical week's luck should land in
     * this fraction of rent. With the chances above it averages about 16%.
     */
    typicalWeekFractionOfRent: { min: 0.1, max: 0.25 },
    /** Weekly cap on positive luck = base + perFortune * fortune, rounded down (60 at the start). */
    weeklyCap: { base: 30, perFortune: 50 },
    /** A spike week's spike event lands in one of its first this-many days. */
    spikeWithinDays: 6,
    /** Luck events land at a 5-minute mark between these Sydney hours, so he's usually awake to notice. */
    eventHours: { from: 8, to: 22 },
  },

  // ---------------------------------------------------------------------------
  // Luck events: what Mando experiences (he never hears the word "luck")
  // docs/design/economy-and-luck.md, "Luck events" table
  // Positive events count toward the weekly cap.
  // ---------------------------------------------------------------------------
  luckEvents: {
    findsMoneyInCouch: { kind: "small", coins: { min: 5, max: 10 } },
    friendPaysBackDebt: { kind: "small", coins: { min: 10, max: 15 } },
    sellsOldItemOnline: { kind: "small", coins: { min: 10, max: 15 } },
    scratchieWin: { kind: "small", coins: { min: 5, max: 20 } },
    giftMoneyFromFamily: { kind: "spike", coins: { min: 30, max: 50 } },
    taxRefund: { kind: "spike", coins: { min: 40, max: 50 } },
    parkingFine: { kind: "drought", coins: { min: -10, max: -10 } },
    crackedPhoneScreen: { kind: "drought", coins: { min: -15, max: -15 } },
    surprisePhoneBill: { kind: "drought", coins: { min: -20, max: -10 } },
  },

  // ---------------------------------------------------------------------------
  // Kimi's points and Mando's persuadability
  // docs/design/economy-and-luck.md, "Kimi's points and the recovery rule";
  //   docs/design/dials.md
  // ---------------------------------------------------------------------------
  kimiPoints: {
    /** Weekly budget = base + perFortune * fortune, rounded down (50 at the start). No carry-over. */
    weeklyBudget: { base: 35, perFortune: 25 },
  },
  persuadability: {
    /** Persuadability = base - fortune (0.9x at the start). Used in confidence below. */
    base: 1.5,
  },

  // ---------------------------------------------------------------------------
  // Belief and confidence
  // docs/design/economy-and-luck.md, "Belief"
  // Belief: 0 to 100, how sure Mando is that "it'll work itself out".
  // Confidence (what his prompt shows) = belief - (persuadability - 1) * persuadabilityWeight,
  // clamped to 0..100. Low fortune -> higher persuadability -> lower confidence.
  // ---------------------------------------------------------------------------
  belief: {
    min: 0,
    max: 100,
    /** One-off changes to belief. Big wins count far more than small ones. */
    change: {
      smallLuckEvent: 3,
      spikeLuckEvent: 15,
      droughtCost: -5,
      /** By how a video did. */
      video: { dead: 0, eh: 2, decent: 5, big: 10, viral: 20 },
      rentPaid: 5,
      eviction: -30,
    },
    persuadabilityWeight: 40,
    /** Confidence bands for the prompt's feeling, from top down. */
    confidence: {
      certainAbove: 80,
      confidentAbove: 60,
      relaxedAbove: 40,
      worriedAbove: 20,
      // 20 and below: panicking.
    },
  },

  // ---------------------------------------------------------------------------
  // Interests: what he looks up, and what he keeps
  // docs/design/interests.md, "Part 1"; docs/design/dials.md
  // ---------------------------------------------------------------------------
  interests: {
    /** The most he can look up in one Sydney day. */
    perDay: 3,
    /** The most he can have on his list. */
    most: 5,
    score: { min: 0, max: 10, keepFrom: 7 },
    /** At least this many days between giving up one interest for another, and the next time. */
    swapDays: 3,
    /** After `afterDays` without touching an interest it loses `perDay` a day, and under `below` it's off his list. */
    fading: { afterDays: 4, perDay: 0.5, below: 5 },
    /** The longest topic, and the longest "about" that goes with it. */
    topicMaxChars: 60,
    /** What's kept of the pages he reads. */
    found: { summaryMaxWords: 60, facts: 3, factMaxWords: 20 },
    /** The longest reason for a score, and the longest line they say to each other about it. The prompts ask for 15 words, so this is only for what's really too long. */
    reasonMaxWords: 25,
    saidMaxWords: 25,
    /** How long he goes on trying when the search or the AI can't be reached. Every try costs a search, so not for long. */
    waitsHours: 2,
    /** The day's headlines: from this hour (Sydney), and at most this many, each this long. */
    news: { fromHour: 7, most: 5, maxWords: 10 },
    /** How many of the things he didn't keep are in his prompt, latest first. */
    mehShown: 8,
    /** How many unused facts about each interest he sees when he thinks of a video. */
    factsShown: 3,
    /** An interest he sticks with (docs/design/hobbies.md, "Part 2"). */
    hobbies: {
      /**
       * It becomes a hobby once he has come back to it this often (looked it up, or put up a video about it), gives it this much, and has had it on his list this long.
       * He gives what he likes a 6 or a 7, never an 8. So the score only keeps out what he's cooling off on, and coming back is what keeps hobbies rare.
       */
      becomes: { times: 8, scoreFrom: 6, daysOnList: 3 },
      /** Points for the first time in a day, the second time, and so on; after the last number there's nothing more that day. */
      points: { research: [10, 5], practice: [25], video: [15, 8], cheer: [5] },
      /** And for how a video about it did. */
      videoResult: { dead: 0, eh: 5, decent: 10, big: 20, viral: 40 },
      /** Level 1 to 5, and the points each takes. */
      levels: [
        { name: "Curious", points: 0 },
        { name: "Hobbyist", points: 60 },
        { name: "Into it", points: 180 },
        { name: "Obsessed", points: 400 },
        { name: "Master", points: 800 },
      ],
      /**
       * The level each thing to do takes. Practising is there from the start: what makes it a hobby
       * uses up his first rush for it, and with only look-ups and videos a new one hardly ever grew.
       */
      actionsFrom: { practiseHobby: 1, hobbyTrip: 3, teachKimi: 4 },
      /** From this level he makes videos about it as someone who knows what he's talking about. */
      expertFrom: 4,
      /** After `afterDays` without any points it loses `perDay` a day. */
      neglect: { afterDays: 3, perDay: 10 },
      /** Giving up a hobby of this level for something new takes this score. Below it he only has to like the new thing more. */
      swap: { fromLevel: 4, scoreFrom: 9 },
      /** The thing in his flat that goes with a hobby (docs/design/hobbies.md, "Part 3"). */
      items: {
        /** The first level with one, and the price in coins for that level and each after it. He never pays with the rent money. */
        fromLevel: 2,
        prices: [10, 15, 25, 40],
        /** How many fit in the flat. */
        places: 3,
        /** At least this many days between asking for one thing and the next. */
        everyDays: 3,
        /** How long his words for it may be. */
        wordsMax: 15,
        charsMax: 120,
      },
    },
  },

  // ---------------------------------------------------------------------------
  // Followers
  // docs/design/economy-and-luck.md, "Content payouts"
  // Checking stats compares against the last check; the band sets his mood.
  // ---------------------------------------------------------------------------
  followers: {
    /** Gained since the last check: under flatBelow = flat, surgingFrom or more = surging. */
    gainedSinceLastCheck: { flatBelow: 10, surgingFrom: 50 },
  },

  // ---------------------------------------------------------------------------
  // Thinking schedule
  // docs/design/brain-loop.md, "When they think"; docs/design/dials.md
  // ---------------------------------------------------------------------------
  thinking: {
    /** Heartbeat while awake and idle or doing small actions. */
    heartbeatMinutes: 15,
    /** Kimi's slower check while Mando is away. */
    kimiAloneCheckMinutes: { min: 30, max: 60 },
    /** Kimi's much slower check while Mando sleeps: nothing changes until he wakes. */
    kimiAsleepCheckMinutes: { min: 120, max: 180 },
    /** At most this many lines of speech in a row (either agent's) before someone has to act. */
    conversationCap: 6,
  },

  // ---------------------------------------------------------------------------
  // Memory
  // docs/design/memory.md; docs/design/dials.md
  // ---------------------------------------------------------------------------
  memory: {
    shortTermActions: 10,
    shortTermThoughts: 50,
    /** Key moments shown in a prompt: rent day, big and viral videos, fights, being caught, lies (all are kept). */
    longTermShown: 15,
    /** Routine big moments (big actions finishing) shown in a prompt, so they can't push out the key ones. */
    routineShown: 5,
    /** Weekly reflections shown in a prompt (all are kept). */
    reflectionsShown: 8,
    /** The longest reflection accepted, in characters (2 to 3 sentences). */
    reflectionMaxChars: 600,
  },

  // ---------------------------------------------------------------------------
  // How Kimi feels about Mando, asked every night
  // docs/design/memory.md, "The experiment"
  // ---------------------------------------------------------------------------
  mood: {
    /** How many times she's asked in a night, each time with the answers in a new order. Her score is the average. */
    timesANight: 3,
    /** The longest reason accepted for an answer, in characters (one short sentence). */
    whyMaxChars: 300,
  },

  // ---------------------------------------------------------------------------
  // Mando's videos
  // docs/design/instagram.md, "The shot list"
  // ---------------------------------------------------------------------------
  video: {
    shots: { min: 1, max: 12 },
    /** How long a video may be, in seconds, going by the guess below. */
    seconds: { min: 5, max: 60 },
    /**
     * How long a shot lasts, guessed from its words before anything is spoken:
     * words at this speed and a short pause, or so long if he says nothing.
     * Measured on his first two real videos. His video prompts tell him the same speed.
     */
    guess: { wordsPerSecond: 2.5, pauseSeconds: 0.5, silentShotSeconds: 2 },
    titleMaxChars: 60,
    onScreenMaxChars: 60,
    /** Instagram's own limits. It cut hashtags from 30 to 5 in December 2025. */
    captionMaxChars: 2200,
    maxHashtags: 5,
    /** The longest reason he's given when a video is refused. */
    refusalMaxChars: 120,
    /** The most videos he can have waiting: drafts, what he's still putting together, and the one going up. */
    maxDrafts: 5,
    /** In a live game, the most he can post in one Sydney day. */
    maxPostsPerDay: 2,
    /** In a live game, a video's result comes this long after it went up: Instagram's numbers can be two days late. */
    resultHours: 48,
    /** If Instagram still has no numbers for it after this long, it's dead. */
    noNumbersDays: 7,
    /** The most all his videos can pay from one rent deadline to the next, so they can never pay the rent. */
    weeklyCoins: 60,
    /** This many dead ones in a row is something they both remember. */
    deadInARow: 5,
    /** How many videos that are up the world keeps (and every one without a result yet). He's shown these when he writes. */
    postedKept: 10,
    /** How many of them Kimi is shown. */
    postedForKimi: 3,
    /** The longest note he can write himself about how one did, in characters. */
    noteMaxChars: 200,
    /** Comparing a new video with his others (packages/agents/src/originality). */
    originality: {
      /** From 0 (nothing to do with each other) to 1 (the same). From here on two are too much alike. On 24 of his real scripts, two about the same thing scored 0.50 to 0.85, and two that weren't 0.25 to 0.55. */
      tooAlike: 0.55,
      /** How many times he's asked for another idea when a new one is. After that he keeps it, with a warning. */
      redos: 1,
    },
    /** How many lessons (prompts/content/) he may read before writing a video. */
    maxLessons: 3,
    /** How many times he's asked again when a reply can't be used. */
    retries: 1,
    /** How long a video waits for an AI that can't be reached, to be written or checked, before it's given up on. */
    waitsHours: 24,
  },

  // ---------------------------------------------------------------------------
  // The viewer feed
  // docs/design/server-protocol.md
  // ---------------------------------------------------------------------------
  viewer: {
    /** History sent to a viewer when it connects, so a late viewer can catch up. */
    backlogHours: 24,
  },
} as const;
