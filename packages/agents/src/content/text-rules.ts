// The fixed rules for any text that may end up in public: no links, no tags of
// other accounts, no banned words. Used for his videos (check-video.ts) and for
// what he reads on the web (web/plain-text.ts).

import { BANNED_ANYWHERE, BANNED_ENDINGS, BANNED_WORDS, HARMLESS_PHRASES } from "../config/banned-words";

/** An address: one that starts like one, ends in a usual ending, or has a page after it (linktr.ee/mando). */
const LINK = /https?:\/\/|\bwww\.|\b[\w-]+\.(com|net|org|io|co|tv|me|gg|ly|app|shop|au|xyz|info|biz|link|site|online|store)\b|\b[\w-]+\.[a-z]{2,}\/\w/i;
/** An address in disguise: "mando dot com", "mando . com", "mando,com". Only with a usual ending, as "a polka dot shirt" is fine. */
const DISGUISED_LINK = /[a-z0-9][\s()[\]]*(\bdot\b|\s\.|\(\.)[\s()[\]]*(com|net|org|io|au|co|tv|gg|ly|xyz|biz|info)\b|[a-z0-9],(com|net|org|io|au|xyz)\b/i;
/** An @ and a name, but not a time: "@3am", "@6", "@11:59pm". */
const TAG = /@(?!\d{1,2}(:\d\d)?\s?([ap]m)?\b)\w/i;
/** A banned word, standing alone. An underscore doesn't make it another word: #like_this. */
const BANNED = new RegExp(`(?<![a-z0-9])(${BANNED_WORDS.join("|")})(${BANNED_ENDINGS.join("|")})?(?![a-z0-9])`, "i");
const ANYWHERE = new RegExp(BANNED_ANYWHERE.join("|"), "i");
const HARMLESS = new RegExp(HARMLESS_PHRASES.join("|"), "gi");

/** Signs that stand in for a letter in a disguised word (sh1t). */
const LOOKS_LIKE: Readonly<Record<string, string>> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "$": "s", "!": "i" };
/** The text with disguises taken off: signs made letters in words that have letters too (so 455 stays a number), and spelled-out words (f-u-c-k) put together. */
const undisguised = (text: string): string =>
  text
    .replace(/(?<![a-z])[a-z](?:[-. *_]{1,2}[a-z](?![a-z])){2,}/gi, (letters) => letters.replace(/[^a-z]/gi, ""))
    .replace(/[a-z0-9$!]*[a-z][a-z0-9$!]*/gi, (word) => word.replace(/[013457$]|!(?=[a-z])/gi, (sign) => LOOKS_LIKE[sign] ?? sign));

const isBanned = (text: string): boolean => ANYWHERE.test(text) || BANNED.test(text.replace(HARMLESS, ""));

/** What's wrong with the text, or null. Worded to follow "Instagram wouldn't take it:". */
export function whyNotSay(text: string): string | null {
  if (LINK.test(text) || DISGUISED_LINK.test(text)) return "it has a link in it";
  if (TAG.test(text)) return "it tags another account";
  if (isBanned(text) || isBanned(undisguised(text))) return "it has a word in it they don't allow";
  return null;
}
