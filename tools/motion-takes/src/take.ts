import { z } from "zod";

/** A place on the pad, from 0 to 1 across it and down it. */
const part = z.number().min(-0.5).max(1.5);
const PointSchema = z.object({ x: part, y: part });
export type Point = z.infer<typeof PointSchema>;

const PadSchema = z.object({ width: z.number().positive(), height: z.number().positive() });
/** How big the pad is, in CSS pixels, which is what a point is a share of. */
export type Pad = z.infer<typeof PadSchema>;

/** Which finger, `at` seconds in, and the video's own time then, if there's one. */
const when = { at: z.number(), id: z.number().int(), video: z.number().optional() };

/** A finger being somewhere, or being lifted. One that's held still says so again now and then. */
const TouchSchema = z.union([
  z.object({ ...when, ...PointSchema.shape }),
  z.object({ ...when, up: z.literal(true) }),
]);
export type Touch = z.infer<typeof TouchSchema>;

/** What's kept of one recording. What else a phone can sense goes beside `touches`. */
export const TakeSchema = z.object({
  name: z.string(),
  made: z.iso.datetime(),
  seconds: z.number(),
  source: z.enum(["mouse", "phone"]),
  pad: PadSchema,
  videoId: z.string().optional(),
  touches: z.array(TouchSchema),
});
export type Take = z.infer<typeof TakeSchema>;

const MarkSchema = z.object({ at: z.number(), name: z.string() });
/** A moment in a video to hop to. */
export type Mark = z.infer<typeof MarkSchema>;
export const MarksSchema = z.record(z.string(), z.array(MarkSchema));
/** Every video's, by its id. */
export type Marks = z.infer<typeof MarksSchema>;

/** Which take a file's for: by when it was made, less what a file's name can't have. */
export const keyOf = ({ made }: Take) => made.replaceAll(/\D/g, "");

/** What a phone sends: its fingers since it last did, by this computer's clock in ms, or a press on its button. */
export const FromPhoneSchema = z.union([
  z.object({ press: z.literal("record") }),
  z.object({
    pad: PadSchema,
    touches: z.array(
      z.object({ when: z.number(), id: z.number().int(), at: PointSchema.nullable() }),
    ),
  }),
]);
export type FromPhone = z.infer<typeof FromPhoneSchema>;

/** The dev server's events: what a phone sent, and that the last one's gone. */
export const PHONE_SENT = "motion:phone";
export const PHONE_GONE = "motion:phone-gone";

/** A line for each time a finger was down between two times, through where it's been, in the pad's pixels. */
export function linesOf(
  touches: ReadonlyArray<Touch>,
  { width, height }: Pad,
  from = -Infinity,
  to = Infinity,
): string {
  const lines: Array<string> = [];
  /** Which line each finger that's down is on. */
  const on = new Map<number, number>();
  for (const touch of touches) {
    if (touch.at < from || touch.at > to) {
      continue;
    }
    if ("up" in touch) {
      on.delete(touch.id);
      continue;
    }
    const place = `${touch.x * width} ${touch.y * height}`;
    const line = on.get(touch.id);
    if (line === undefined) {
      // No length, so that a tap's still a dot.
      on.set(touch.id, lines.push(`M${place}h0`) - 1);
    } else {
      lines[line] += `L${place}`;
    }
  }
  return lines.join("");
}

/** A dot where each finger that's down at a time is, in the pad's pixels. */
export function dotsOf(touches: ReadonlyArray<Touch>, { width, height }: Pad, at: number): string {
  const down = new Map<number, Point>();
  for (const touch of touches) {
    if (touch.at > at) {
      break;
    }
    if ("up" in touch) {
      down.delete(touch.id);
    } else {
      down.set(touch.id, touch);
    }
  }
  return [...down.values()].map(({ x, y }) => `M${x * width} ${y * height}h0`).join("");
}
