// The words over the picture: the title at the start, the words he puts on
// screen, and the captions of what he says.

import type { FilmJob } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { fitText } from "./wrap-text";

/** Draws the words that show `seconds` into the shot. */
export function drawWords(canvas: CanvasRenderingContext2D, job: FilmJob, seconds: number, visuals: Visuals): void {
  const { font, weight, width, mostLines, smaller, lineHeight, outline, outlineColor, title, onScreen, caption } = visuals.film.text;

  function write(text: string, { y, size, color }: { readonly y: number; readonly size: number; readonly color: string }): void {
    const measure = (words: string, letters: number): number => {
      canvas.font = `${weight} ${letters}px ${font}`;
      // The outline goes round the letters on both sides.
      return canvas.measureText(words).width + letters * outline;
    };
    const { size: letters, lines } = fitText(text, size * job.width, job.width * width, mostLines, smaller, measure);
    canvas.font = `${weight} ${letters}px ${font}`;
    canvas.textAlign = "center";
    canvas.textBaseline = "middle";
    canvas.lineJoin = "round";
    canvas.lineWidth = letters * outline;
    canvas.strokeStyle = outlineColor;
    canvas.fillStyle = color;
    lines.forEach((line, i) => {
      const at = job.height * y + (i - (lines.length - 1) / 2) * letters * lineHeight;
      canvas.strokeText(line, job.width / 2, at);
      canvas.fillText(line, job.width / 2, at);
    });
  }

  if (job.title !== null && seconds < job.title.until) write(job.title.text, title);
  if (job.shot.onScreen !== "") write(job.shot.onScreen, onScreen);
  const now = job.captions.find(({ from, to }) => seconds >= from && seconds < to);
  if (now) write(now.text, caption);
}
