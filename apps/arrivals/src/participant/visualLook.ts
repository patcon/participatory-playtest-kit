import type { Visual } from "../../shared/arrivals.ts";

export type Rgb = readonly [number, number, number];

type Gradient = ReadonlyArray<{ at: number; color: Rgb }>;

const DARK_TO_LIGHT: Gradient = [
  { at: 0, color: [0, 0, 0] },
  { at: 1, color: [255, 255, 255] },
];

const SUNDOWN: Gradient = [
  { at: 0, color: [238, 122, 60] },
  { at: 0.3, color: [184, 64, 94] },
  { at: 0.6, color: [61, 42, 92] },
  { at: 0.85, color: [21, 26, 58] },
  { at: 1, color: [7, 9, 18] },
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
  const after = gradient.findIndex(({ at }) => at >= fill);
  const stop = gradient[after] ?? gradient.at(-1) ?? { at: 0, color: [0, 0, 0] };
  const before = gradient[after - 1];
  return after <= 0 || !before
    ? stop.color
    : mix(before.color, stop.color, (fill - before.at) / (stop.at - before.at));
}

export function backgroundAt(visual: Visual, fill: number): Rgb {
  return gradientAt(GRADIENTS[visual], fill);
}

export function inkOn([r, g, b]: Rgb): Rgb {
  return 299 * r + 587 * g + 114 * b >= 128_000 ? [0, 0, 0] : [255, 255, 255];
}

export function cssColor([r, g, b]: Rgb): string {
  return `rgb(${r} ${g} ${b})`;
}
