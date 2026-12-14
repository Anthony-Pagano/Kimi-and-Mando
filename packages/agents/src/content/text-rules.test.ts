import { expect, test } from "vitest";
import { whyNotSay } from "./text-rules";

test("says what's wrong with a text, worded to follow \"it can't go up:\"", () => {
  expect(whyNotSay("more at www.mandoscouch.com")).toBe("it has a link in it");
  expect(whyNotSay("thanks @some.mate")).toBe("it tags another account");
  expect(whyNotSay("what a FUCKING day")).toBe("it has a word in it they don't allow");
});

test("has nothing against ordinary words", () => {
  for (const words of ["", "Dinner @ 6", "I live in Scunthorpe", "he wants a cocker spaniel", "Wait... what? No."]) expect(whyNotSay(words)).toBeNull();
});

test("sees through an address that's spelled out, or written with a comma", () => {
  for (const link of ["go to mando dot xyz now", "mando(dot)com", "mando [dot] net", "visit example,com today", "see sloths . com"]) expect(whyNotSay(link), link).toBe("it has a link in it");
  for (const fine of ["a polka dot shirt", "I connected every dot on me", "chips, common sense and me"]) expect(whyNotSay(fine), fine).toBeNull();
});

test("sees through a banned word in disguise", () => {
  for (const word of ["what a sh1t day", "$hit happens", "f-u-c-k this", "f.u.c.k", "s h i t"]) expect(whyNotSay(word), word).toBe("it has a word in it they don't allow");
  for (const fine of ["455 likes", "the 1st of 10", "a 1970s TV", "A B C D", "it costs $5", "U.S.A."]) expect(whyNotSay(fine), fine).toBeNull();
});
