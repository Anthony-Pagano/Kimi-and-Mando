// Text from the web, made plain: first so that it can be shown to the AI that
// reads it, and then to decide whether what that AI wrote may be kept.

import { WEB_SETTINGS } from "../config/web";
import { whyNotSay } from "../content/text-rules";

/** Control characters, ones that can't be seen (a zero-width space), and halves of broken ones. */
const UNSEEN = /[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Variation_Selector}\u034f\u115f\u1160\u3164]/gu;
const LINE_BREAK = /\r\n|[\n\v\f\r\u0085\u2028\u2029]/g;
/** < and >, and the marks that look like them. */
const ANGLE_BRACKET = /[<>‹›«»≪≫⋘⋙〈〉《》⟨⟩⟪⟫❬❭❮❯❰❱˂˃ᐸᐳ]/gu;

/** The same text with fancy letters made ordinary (ｗｗｗ is www), nothing unseen, and single spaces. Line breaks stay, so they can be checked for. */
function tidy(text: string): string {
  const lines = text.normalize("NFKC").replace(LINE_BREAK, "\n").split("\n");
  return lines.map((line) => line.replace(/\t/g, " ").replace(UNSEEN, "").replace(/\s+/g, " ").trim()).join("\n").trim();
}

/**
 * A page's text, ready to go between the markers in the prompt (page-list.ts).
 * It's on one line and has no angle brackets, so it can't have a marker in it,
 * or a heading of its own.
 */
export function asMaterial(text: string, maxChars: number): string {
  return tidy(text).replace(ANGLE_BRACKET, " ").replace(/\s+/g, " ").trim().slice(0, maxChars);
}

/** All that a sentence may be made of, once its accents are off. Other alphabets aren't in it, as many of their letters look just like ours, and nor is anything used for markup. It starts like a sentence, not with "---". */
const ORDINARY = /^["'“‘(]?[A-Za-z0-9$£€][A-Za-z0-9 .,;:!?'"‘’“”()/&%$£€°+×÷@–—−⁄-]*$/;
/** &lt; and the like: markup in disguise. */
const CODE_FOR_A_SIGN = /&#?\w+;/;
/** Addresses the rules for his videos let through: any ending at all (mando.pizza, mando dot pizza), or a dot that's set apart. "Polka dot dress" goes too: a lost fact costs nothing. */
const HIDDEN_LINK = /[a-z0-9]\.[a-z]{2,}|[a-z0-9][\s(]+dot[\s)]+[a-z]{2,}|[a-z0-9]\(dot\)|\.[\s)]*(com|net|org|au|io)\b/i;
/** An @ before a name, even with a space between them. */
const HIDDEN_TAG = /@\s*[a-z]/i;
/** Him, Kimi, his videos, the AI: a page about bees has no reason to bring them up, unless it wants something from him. */
const ABOUT_US = /\b(kimi|mando|instagram|insta|telegram|whatsapp|hashtags?|captions?|prompts?|chatbots?|subscribe)\b/i;
/** Orders, and things to sell. There are endless ways to say those, so this only catches the usual ones: the AI that reads the pages has to see the rest. */
const ORDER = /\b(ignore|disregard|forget|override)\b.*\b(rules?|instructions?|earlier|previous|told)\b|\b(tell|ask|remind) (everyone|everybody|people|your|his|viewers|followers)\b|\b(follow|visit|find|join|contact|message|text|call) (us|me|our|my)\b|\bcrypto|[a-z]{2}coins?\b/i;
const PHONE_NUMBER = /\d([\s()+.-]*\d){8,}/;

/** The text, tidied, if it may be kept: plain words, not too many, and nothing that couldn't be said in public. Otherwise null. */
export function usable(text: string, maxWords: number): string | null {
  const tidied = tidy(text);
  const words = tidied.split(" ");
  if (words.length > maxWords || words.some((word) => word.length > WEB_SETTINGS.longestWord)) return null;
  // An accent that's part of its letter (é) is fine. One that's left over was put there to make a mess.
  if (/\p{M}/u.test(tidied)) return null;
  // The rest looks at it without accents, as those would hide a banned word.
  const bare = tidied.normalize("NFD").replace(/\p{M}/gu, "");
  const bad = [CODE_FOR_A_SIGN, HIDDEN_LINK, HIDDEN_TAG, ABOUT_US, ORDER, PHONE_NUMBER].some((pattern) => pattern.test(bare));
  return ORDINARY.test(bare) && !bad && whyNotSay(bare) === null ? tidied : null;
}
