/** The lines of a pasted list that say anything, trimmed. */
export function linesOf(text: string): Array<string> {
  return text
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}
