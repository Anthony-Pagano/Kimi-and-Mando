import { describe, expect, test } from "vitest";
import type { Sound } from "../sound/sound";
import { sayInPieces, speakable } from "./voice";

describe("speakable", () => {
  test("turns typed marks into ones the voice knows, and drops emoji", () => {
    expect(speakable("So… “funny” story 😂")).toBe('So... "funny" story');
    expect(speakable("Yeah nah, I’m good 👍🏽 mate")).toBe("Yeah nah, I'm good mate");
  });

  test("leaves nothing of a line with no words in it", () => {
    expect(speakable("😂😂")).toBe("");
    expect(speakable("...!")).toBe("");
  });

  test("says a hashtag as its word", () => {
    expect(speakable("#sydney is #1")).toBe("sydney is 1");
  });

  test("keeps numbers, money and accents", () => {
    expect(speakable("Rent's $100 at the café")).toBe("Rent's $100 at the café");
  });
});

describe("sayInPieces", () => {
  /** Says a sample for each character, and remembers what it was asked to say. */
  function sayer() {
    const said: string[] = [];
    const say = async (piece: string): Promise<Sound> => {
      said.push(piece);
      return { rate: 24_000, samples: new Float32Array(piece.length).fill(said.length) };
    };
    return { said, say };
  }

  test("says a short line in one go", async () => {
    const { said, say } = sayer();
    await sayInPieces("So. Funny story.", 20, say);
    expect(said).toEqual(["So. Funny story."]);
  });

  test("says a long line a few sentences at a time, joined in order", async () => {
    const { said, say } = sayer();
    const sound = await sayInPieces("One. Two! Three four? Five.", 12, say);
    expect(said).toEqual(["One. Two!", "Three four?", "Five."]);
    expect([...sound.samples]).toEqual([...Array(9).fill(1), ...Array(11).fill(2), ...Array(5).fill(3)]);
    expect(sound.rate).toBe(24_000);
  });

  test("breaks a sentence that's too long between words, and a word that's too long inside it", async () => {
    const { said, say } = sayer();
    await sayInPieces("rent is due again abcdefghijklmno", 12, say);
    expect(said).toEqual(["rent is due", "again", "abcdefghijkl", "mno"]);
  });
});
