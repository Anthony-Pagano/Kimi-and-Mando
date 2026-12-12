import { expect, test } from "vitest";
import { wavBytes } from "./wav";

test("writes a 16-bit mono WAV file", () => {
  const bytes = wavBytes({ rate: 24_000, samples: Float32Array.from([0, 1, -1, 2]) });
  const view = new DataView(bytes.buffer);
  expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("RIFF");
  expect(view.getUint32(24, true)).toBe(24_000);
  expect(bytes).toHaveLength(44 + 8);
  // Too loud is held at the loudest there is, not wrapped round to noise.
  expect([0, 1, 2, 3].map((i) => view.getInt16(44 + 2 * i, true))).toEqual([0, 32767, -32767, 32767]);
});
