// The moving pictures on the TV, painted as plain numbers.

import { describe, expect, it } from "vitest";
import { VISUALS, type PictureName } from "../config/visuals";
import { createPicture, type Picture } from "./pictures";

const colours = (picture: Picture): number[] => Array.from(picture.texture.image.data as Uint8Array).filter((_, index) => index % 4 !== 3);
/** The average change of each colour value (0 to 255) over `gap` seconds, over several moments. */
function change(name: PictureName, gap: number): number {
  const picture = createPicture(VISUALS);
  const moments = [0.3, 1.7, 4.1, 6.4, 9.9];
  let total = 0;
  for (const at of moments) {
    picture.paint(name, at);
    const before = colours(picture);
    picture.paint(name, at + gap);
    const after = colours(picture);
    total += before.reduce((sum, value, index) => sum + Math.abs(value - after[index]!), 0) / before.length;
  }
  return total / moments.length;
}
/** How far apart a picture's reddest, greenest and bluest are, on average: grey is 0. */
function colourfulness(name: PictureName): number {
  const picture = createPicture(VISUALS);
  picture.paint(name, 2);
  const values = colours(picture);
  let total = 0;
  for (let index = 0; index < values.length; index += 3) {
    const [r, g, b] = [values[index]!, values[index + 1]!, values[index + 2]!];
    total += Math.max(r, g, b) - Math.min(r, g, b);
  }
  return total / (values.length / 3);
}

describe("the TV's pictures", () => {
  it("move: gently in the show he watches, fast in the game", () => {
    expect(change("show", 0.1)).toBeGreaterThan(0);
    expect(change("game", 0.1)).toBeGreaterThan(change("show", 0.1) * 5);
  });

  it("are much more colourful in the game than in the show", () => {
    expect(colourfulness("game")).toBeGreaterThan(colourfulness("show") * 1.4);
  });

  it("give the average colour of what was painted", () => {
    const picture = createPicture(VISUALS);
    picture.paint("game", 1);
    const values = colours(picture);
    const red = values.filter((_, index) => index % 3 === 0);
    // The average is in the light's own (linear) numbers; turned back to a screen colour it's near the plain average.
    const { r } = picture.average.clone().convertLinearToSRGB();
    expect(Math.abs(r * 255 - red.reduce((sum, value) => sum + value, 0) / red.length)).toBeLessThan(40);
  });

  it("are the same every time for the same moment", () => {
    const [one, two] = [createPicture(VISUALS), createPicture(VISUALS)];
    one.paint("game", 1);
    one.paint("game", 3.25);
    two.paint("game", 3.25);
    expect(colours(one)).toEqual(colours(two));
  });
});
