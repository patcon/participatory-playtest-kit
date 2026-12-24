import { valenceRgb } from "../remote/lib/valenceColor.ts";

type ColourOptions = NonNullable<Parameters<typeof valenceRgb>[1]>;
type Rgb = ReturnType<typeof valenceRgb>;

/** What a dot shows now, on its way to its phone's colour. */
export interface Shown {
  /** The valence its colour is at; its last while its phone has none. */
  v: number;
  rgb: Rgb;
}

/** Each of the two easings' time constant (s): together, a colour is mostly there in about 0.3 s. */
const TAU = 0.06;

/**
 * `shown` moved `dt` seconds on towards `v`'s colour, or that colour at once for a dot not seen
 * before. The valence eases, so a jump from −1 to +1, as a coarse resolution makes, passes through
 * 0's colour rather than the brown between red and green; then the colour itself eases, so going
 * idle or losing a valence fades too.
 */
export function fade(
  shown: Shown | undefined,
  v: number | null,
  dt: number,
  options: ColourOptions,
): Shown {
  if (!shown) {
    return { v: v ?? 0, rgb: valenceRgb(v, options) };
  }
  const by = 1 - Math.exp(-dt / TAU);
  const next = v === null ? shown.v : shown.v + (v - shown.v) * by;
  const to = valenceRgb(v === null ? null : next, options);
  const [r, g, b] = shown.rgb;
  return {
    v: next,
    rgb: [r + (to[0] - r) * by, g + (to[1] - g) * by, b + (to[2] - b) * by],
  };
}
