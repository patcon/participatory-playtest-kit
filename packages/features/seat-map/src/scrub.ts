import { z } from "zod";
import type { Place } from "./spread.ts";

/** What the room is doing: linking up into a map, or having it scrubbed over, which lights up the phones under the circle. */
export const StepSchema = z.enum(["mapping", "scrubbing"]);
export type Step = z.infer<typeof StepSchema>;

/** The range of each setting. The circle is kept small enough to lie on the floor wherever `PAST` lets it. */
export const LIMITS = {
  hz: { min: 110, max: 1760 },
  maxVolume: { min: 0, max: 1 },
  radius: { min: 0.05, max: 0.6 },
  glideMs: { min: 0, max: 1000 },
} as const;

const within = ({ min, max }: { min: number; max: number }) => z.number().min(min).max(max);

/** What a phone under the circle does. */
export const ScrubSchema = z.object({
  colour: z.object({ on: z.boolean(), hex: z.string().regex(/^#[\da-f]{6}$/i) }),
  tone: z.object({ on: z.boolean(), hz: within(LIMITS.hz), maxVolume: within(LIMITS.maxVolume) }),
  /** The circle's, as a share of the map's side. */
  radius: within(LIMITS.radius),
  /** About how long a phone takes to follow. */
  glideMs: within(LIMITS.glideMs),
});
export type Scrub = z.infer<typeof ScrubSchema>;

export const DEFAULT_SCRUB: Scrub = {
  colour: { on: true, hex: "#f58231" },
  tone: { on: false, hz: 440, maxVolume: 0.5 },
  radius: 0.25,
  glideMs: 150,
};

/** How far past the map's sides the circle's centre can go, so its rim can still sweep the edge rows. */
const PAST = 0.3;

const along = within({ min: -PAST, max: 1 + PAST });

/** Where a screen's circle is centred, on the flat map; null while it has none. */
export const PointerSchema = z.object({ x: along, y: along }).nullable();
export type Pointer = z.infer<typeof PointerSchema>;

/** `at` as a pointer: null once it's too far off the map. */
export const pointerAt = (at: Place): Pointer => PointerSchema.safeParse(at).data ?? null;

/** How lit a place is: 1 at a circle's centre, falling evenly to 0 at its rim; the most of any circle's. */
export function levelAt(place: Place, pointers: Iterable<Pointer>, radius: number): number {
  let level = 0;
  for (const pointer of pointers) {
    if (pointer) {
      const distance = Math.hypot(place.x - pointer.x, place.y - pointer.y);
      level = Math.max(level, 1 - distance / radius);
    }
  }
  return level;
}
