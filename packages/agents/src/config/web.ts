// Fixed settings for looking things up on the web (docs/design/interests.md,
// "From a web page to Mando" and "The news"). How much he gets to see of it is
// in packages/sim/src/config/dials.ts, under `interests`.

/** One day's news: what's searched for, and the only sites it may come from. */
export interface NewsSubject {
  readonly query: string;
  readonly sites: readonly string[];
}

/** The words say what kind of story it should be: just "Sydney local news" finds court cases. */
const NEWS_SUBJECTS: readonly NewsSubject[] = [
  {
    query: "Sydney and Australia: animals, beaches, food, weather",
    sites: ["au.news.yahoo.com", "abc.net.au", "theguardian.com", "timeout.com", "broadsheet.com.au", "sbs.com.au", "australiangeographic.com.au"],
  },
  {
    query: "strange animal discovery scientists surprised",
    sites: ["livescience.com", "sciencealert.com", "newscientist.com", "phys.org", "popsci.com", "smithsonianmag.com", "theconversation.com"],
  },
  {
    query: "quirky race or record: runners, swimmers, cyclists and surfers in a fun challenge",
    sites: ["bbc.com", "cnn.com", "upi.com", "npr.org", "apnews.com", "theguardian.com", "goodnewsnetwork.org"],
  },
  {
    query: "weird internet story: viral trend, meme, YouTuber, odd video game",
    sites: ["mashable.com", "kotaku.com", "polygon.com", "buzzfeed.com", "boingboing.net", "mentalfloss.com", "atlasobscura.com", "dailydot.com", "knowyourmeme.com"],
  },
];

export const WEB_SETTINGS = {
  /** The most pages one search gives back. The news gets more, as most of it is left out. */
  maxResults: { topic: 5, news: 10 },
  /** The longest a search may take, in milliseconds. */
  longestSearchMs: 20_000,
  /** The most that's kept of a page's text, and of its title. */
  pageMaxChars: 1_500,
  titleMaxChars: 150,
  /** A longer word is nonsense, or a way around the limit on words. */
  longestWord: 30,
  /** One a day, in this order. */
  newsSubjects: NEWS_SUBJECTS,
} as const;
