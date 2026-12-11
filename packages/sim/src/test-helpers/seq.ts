/**
 * Test helper: a stand-in for Math.random that returns the given numbers in
 * order, so a test can choose exactly how a random roll turns out.
 */
export function seq(...values: number[]): () => number {
  let i = 0;
  return () => {
    const value = values[i++];
    if (value === undefined) throw new Error("seq ran out of numbers");
    return value;
  };
}
