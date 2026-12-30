import { z } from "zod";
import type { AxisLabels } from "../../../../packages/features/valence/src/remote/lib/axisLabels.ts";
import type { Point } from "../thumb-arc.ts";

/** How far across or down a phone, with a little over for a thumb at its edge. */
const part = z.number().min(-0.1).max(1.1);

export const DOES = ["keep", "again", "replay"] as const;
export type Does = (typeof DOES)[number];

/**
 * What a phone sends: a button pressed on it, or its thumb since it last did. That's where it was, or
 * null for up, and when, by this computer's clock in ms.
 */
export const FromPhoneSchema = z.union([
  z.object({ does: z.enum(DOES) }),
  z.object({
    thumbs: z.array(z.object({ when: z.number(), at: z.object({ x: part, y: part }).nullable() })),
  }),
]);
export type FromPhone = z.infer<typeof FromPhoneSchema>;
export type Thumb = Extract<FromPhone, { thumbs: unknown }>["thumbs"][number];

/** What a phone shows. */
export interface ToPhone {
  ask: string;
  says: string;
  /** Whether there's a take to keep. */
  ready: boolean;
  starts?: Point;
  words: AxisLabels;
}

/** The event the dev server passes on what a phone sends as. */
export const PHONE_EVENT = "takes:phone";
