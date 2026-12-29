import { z } from "zod";
import type { Place } from "./spread.ts";

/** What the room is doing: linking up into a map, or having it scrubbed over, which lights up the phones under the circle. */
export const StepSchema = z.enum(["mapping", "scrubbing"]);
export type Step = z.infer<typeof StepSchema>;

/**
 * The sounds a room can make. The first two are plain, for testing. The rest are made so phones that
 * hear of the circle a little late, and never play in time with each other, sound like one thing moving.
 */
export const SOUNDS = {
  tone: { label: "Steady tone", pitched: true },
  pulse: { label: "Soft pulse", pitched: true },
  chimes: { label: "Wind chimes", pitched: false },
  glass: { label: "Singing glass", pitched: false },
  wind: { label: "Wind", pitched: false },
  drops: { label: "Water drops", pitched: false },
  birds: { label: "Birdsong", pitched: false },
  crickets: { label: "Crickets", pitched: false },
} as const satisfies Record<string, { label: string; pitched: boolean }>;
export type SoundKind = keyof typeof SOUNDS;

// `Object.keys` forgets its object's keys.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
export const SOUND_KINDS = Object.keys(SOUNDS) as Array<SoundKind>;

/** The range of each setting. The circle is kept small enough to lie on the floor wherever `PointerSchema` lets it. */
export const LIMITS = {
  hz: { min: 110, max: 1760 },
  maxVolume: { min: 0, max: 1 },
  radius: { min: 0.05, max: 0.6 },
  fade: { min: 0, max: 1 },
  glideMs: { min: 0, max: 1000 },
} as const;

const within = ({ min, max }: { min: number; max: number }) => z.number().min(min).max(max);

/** What a phone under the circle does. */
export const ScrubSchema = z.object({
  colour: z.object({ on: z.boolean(), hex: z.string().regex(/^#[\da-f]{6}$/i) }),
  sound: z.object({
    on: z.boolean(),
    kind: z.enum(SOUND_KINDS),
    /** Its pitch, for those that are `pitched`. */
    hz: within(LIMITS.hz),
    maxVolume: within(LIMITS.maxVolume),
  }),
  haptics: z.object({ on: z.boolean() }),
  /** The circle's, as a share of the map's side. */
  radius: within(LIMITS.radius),
  /** How much of the way in from the rim a circle fades over: 0 is a hard edge, 1 fades from the centre. */
  fade: within(LIMITS.fade),
  /** About how long a phone takes to follow. */
  glideMs: within(LIMITS.glideMs),
});
export type Scrub = z.infer<typeof ScrubSchema>;

export const DEFAULT_SCRUB: Scrub = {
  colour: { on: true, hex: "#ff9500" },
  sound: { on: false, kind: "chimes", hz: 440, maxVolume: 0.8 },
  haptics: { on: false },
  radius: 0.25,
  fade: 0.25,
  glideMs: 150,
};

/** The least light a colour gives, as a share of white's: enough for pure red and blue to be lifted a little. */
const LEAST_LIGHT = 0.25;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/**
 * `hex`, as bright as its hue goes, and mixed with white if that's still dim: a phone is there to light
 * up a dark room. Black, which has no hue, comes out white.
 */
export function brightened(hex: string): string {
  const rgb = [1, 3, 5].map((i) => toLinear(Number.parseInt(hex.slice(i, i + 2), 16) / 255));
  const most = Math.max(...rgb);
  const [r = 1, g = 1, b = 1] = most === 0 ? [] : rgb.map((c) => c / most);
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const white = light < LEAST_LIGHT ? (LEAST_LIGHT - light) / (1 - light) : 0;
  const channel = (c: number) =>
    Math.round(fromLinear(c + (1 - c) * white) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

/**
 * Where a screen's circle is centred, on the flat map; null while it has none. It can be off the map, as
 * far as the front's stage shows floor: furthest at the top, where the floor's far away.
 */
export const PointerSchema = z
  .object({ x: within({ min: -1.5, max: 2.5 }), y: within({ min: -1, max: 1.3 }) })
  .nullable();
export type Pointer = z.infer<typeof PointerSchema>;

/** `at` as a pointer: null once it's too far off the map. */
export const pointerAt = (at: Place): Pointer => PointerSchema.safeParse(at).data ?? null;

/**
 * How lit a place is: 1 at a circle's centre, falling evenly to 0 at its rim over the outer `fade` of
 * its radius; the most of any circle's.
 */
export function levelAt(
  place: Place,
  pointers: Iterable<Pointer>,
  { radius, fade }: Pick<Scrub, "radius" | "fade">,
): number {
  let level = 0;
  for (const pointer of pointers) {
    if (pointer) {
      const inside = 1 - Math.hypot(place.x - pointer.x, place.y - pointer.y) / radius;
      if (inside > 0) {
        level = Math.max(level, Math.min(1, inside / fade));
      }
    }
  }
  return level;
}
