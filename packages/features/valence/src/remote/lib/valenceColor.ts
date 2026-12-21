/** Each end's colour in OKLCH: red at −1 and green at +1, as Tailwind's red-600 and green-600. */
const LOW = { l: 0.577, c: 0.215, h: 27 };
const HIGH = { l: 0.627, c: 0.17, h: 149 };
/** The lightness at 0: a dark grey rather than black, so a valence near 0 still shows its hue, in dark mode too. */
const FLOOR = 0.42;
/** What a valence of 0 is: the dark grey, or white, to fade into a light background as a diverging scale does. */
export type ValenceZero = "grey" | "white";
const UNKNOWN = "rgb(115 115 115)";
/**
 * How a valence's colour runs from 0 out to each end: eased, already a clear hue at a small valence,
 * or linear, a straight blend that only reaches full colour at ±1, as the "Valence neighbourhoods"
 * sketch blends.
 */
export type ValenceEasing = "eased" | "linear";
/** The idle badge's dot colour, as the playtest kit's Kumo theme has it. */
const IDLE = { l: 0.815, c: 0.197, h: 76 };

/** A colour in OKLCH: lightness 0–1, chroma, and hue in degrees. */
interface Oklch {
  l: number;
  c: number;
  h: number;
}

/** A valence's colour in OKLCH, as `valenceColor` describes it; null for none. */
function valenceOklch(
  v: number | null,
  idle: boolean,
  zero: ValenceZero = "grey",
  easing: ValenceEasing = "eased",
): Oklch | null {
  if (idle) {
    return IDLE;
  }
  if (v === null) {
    return null;
  }
  const clamped = Math.max(-1, Math.min(1, v));
  const end = clamped < 0 ? LOW : HIGH;
  const linear = easing === "linear";
  const e = linear ? Math.abs(clamped) : 1 - (1 - Math.abs(clamped)) ** 2.2;
  const floor = zero === "white" ? 1 : FLOOR;
  return { l: floor + (end.l - floor) * e, c: end.c * Math.min(1, linear ? e : e * 1.4), h: end.h };
}

/**
 * The fill for a valence: from a dark grey at 0 out to red at −1 and green at +1, its lightness
 * and saturation eased in fast (`1 − (1 − |v|)^2.2`) so a small valence already reads as a hue;
 * grey when it can't tell. When `idle`, the idle badge's yellow whatever the valence (a bar's
 * length or a readout still shows it).
 */
export function valenceColor(v: number | null, idle = false): string {
  if (idle) {
    return "oklch(81.5% 0.197 76)";
  }
  const colour = valenceOklch(v, false);
  if (colour === null) {
    return UNKNOWN;
  }
  return `oklch(${colour.l.toFixed(3)} ${colour.c.toFixed(3)} ${colour.h})`;
}

/** One sRGB channel, 0–1, from linear light, gamma-encoded and clipped. */
function encode(x: number): number {
  const v = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, v)) * 255);
}

/** An OKLCH colour as sRGB, 0–255 a channel, clipped where it lies outside sRGB (Björn Ottosson's matrices). */
function toRgb({ l, c, h }: Oklch): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    encode(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    encode(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    encode(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S),
  ];
}

/**
 * `valenceColor`'s colour as sRGB, 0–255 a channel, for a canvas: rgb(115 115 115) when it can't
 * tell. When `idle`, the idle yellow. With `zero` white, a valence of 0 is white, lightness easing
 * to each end as before. With `easing` linear, the colour blends in a straight line to each end.
 */
export function valenceRgb(
  v: number | null,
  {
    idle = false,
    zero = "grey",
    easing = "eased",
  }: { idle?: boolean; zero?: ValenceZero; easing?: ValenceEasing } = {},
): [number, number, number] {
  const colour = valenceOklch(v, idle, zero, easing);
  return colour === null ? [115, 115, 115] : toRgb(colour);
}

/** A valence as a signed number with two decimals, or `---` when it can't tell (three hyphens, so it doesn't read as a minus sign). */
export function formatValence(v: number | null): string {
  if (v === null) {
    return "---";
  }
  return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`;
}
