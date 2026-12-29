/** Where the page sends what it's up to as it renders, for `scripts/render.ts`. */
export const STATUS_PATH = "/render/status";

export const FINISHED = "Render finished";
const FAILED = "Render failed";
const FRAME = "Rendering";

export const failedStatus = (error: unknown) => `${FAILED}: ${String(error)}`;
export const frameStatus = (frame: number, frames: number) => `${FRAME} ${frame} of ${frames}`;

/** What the page's words mean. */
export function statusOf(words: string): "frame" | "finished" | "failed" | "working" {
  if (words === FINISHED) {
    return "finished";
  }
  if (words.startsWith(FAILED)) {
    return "failed";
  }
  return words.startsWith(FRAME) ? "frame" : "working";
}
