import type { Visual } from "../../shared/arrivals.ts";

/** A colour as red, green and blue, each 0 to 255. */
export type Rgb = readonly [number, number, number];

/** `[fill, colour]` stops, in rising fill: straight lines between them, held flat beyond the ends. */
type Gradient = ReadonlyArray<readonly [number, Rgb]>;

const DARK_TO_LIGHT: Gradient = [
  [0, [0, 0, 0]],
  [1, [255, 255, 255]],
];

/** The sky from mid-sunset, through crimson, into dusk and night. */
const SUNDOWN: Gradient = [
  [0, [238, 122, 60]],
  [0.3, [184, 64, 94]],
  [0.6, [61, 42, 92]],
  [0.85, [21, 26, 58]],
  [1, [7, 9, 18]],
];

const GRADIENTS: Record<Visual, Gradient> = {
  darkToLight: DARK_TO_LIGHT,
  sundownLightning: SUNDOWN,
};

function mix([r0, g0, b0]: Rgb, [r1, g1, b1]: Rgb, t: number): Rgb {
  const at = (from: number, to: number) => Math.round(from + (to - from) * t);
  return [at(r0, r1), at(g0, g1), at(b0, b1)];
}

function gradientAt(gradient: Gradient, fill: number): Rgb {
  const after = gradient.findIndex(([at]) => at >= fill);
  const last = gradient.at(-1);
  const [x1, c1] = gradient[after] ?? last ?? [0, [0, 0, 0]];
  const before = gradient[after - 1];
  return after <= 0 || !before ? c1 : mix(before[1], c1, (fill - before[0]) / (x1 - before[0]));
}

/** The screen's colour at `fill` (0 to 1): black to white, or the sky going down into night. */
export function backgroundAt(visual: Visual, fill: number): Rgb {
  return gradientAt(GRADIENTS[visual], fill);
}

/** Black on a light screen, white on a dark one, so the numbers stay readable. */
export function inkOn([r, g, b]: Rgb): Rgb {
  return 299 * r + 587 * g + 114 * b >= 128_000 ? [0, 0, 0] : [255, 255, 255];
}

export function cssColor([r, g, b]: Rgb): string {
  return `rgb(${r} ${g} ${b})`;
}
