/** Makes text safe to put in HTML: what they and the AI wrote is shown as it is, and never becomes part of the page. */
const SAFE: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const safeText = (value: string): string => value.replace(/[&<>"']/g, (character) => SAFE[character] ?? "");
