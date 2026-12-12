/** The text in lines no wider than `maxWidth`, as `measure` sees them. Breaks between words, or inside one that's too wide alone. */
export function wrapText(text: string, maxWidth: number, measure: (text: string) => number): string[] {
  const letters = new Intl.Segmenter("en", { granularity: "grapheme" });
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line !== "" && measure(`${line} ${word}`) <= maxWidth) {
      line = `${line} ${word}`;
      continue;
    }
    if (line !== "") lines.push(line);
    line = "";
    for (const { segment } of letters.segment(word)) {
      if (line !== "" && measure(line + segment) > maxWidth) {
        lines.push(line);
        line = "";
      }
      line += segment;
    }
  }
  if (line !== "") lines.push(line);
  return lines;
}

/** The text in at most `mostLines` lines, with letters as big as `size` if they fit and `smaller` times that at each try if not. `measure` gives a text's width in letters of a size. */
export function fitText(
  text: string,
  size: number,
  maxWidth: number,
  mostLines: number,
  smaller: number,
  measure: (text: string, size: number) => number,
): { readonly size: number; readonly lines: readonly string[] } {
  for (let letters = size; ; letters *= smaller) {
    const lines = wrapText(text, maxWidth, (words) => measure(words, letters));
    if (lines.length <= mostLines) return { size: letters, lines };
  }
}
