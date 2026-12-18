type Rgb = [number, number, number];

const LOW: Rgb = [220, 38, 38];
const MID: Rgb = [0, 0, 0];
const HIGH: Rgb = [22, 163, 74];
const UNKNOWN = "rgb(115 115 115)";
/** The idle badge's dot colour, as the playtest kit's Kumo theme has it. */
const IDLE = "oklch(81.5% 0.197 76)";

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function mix([r1, g1, b1]: Rgb, [r2, g2, b2]: Rgb, t: number): Rgb {
  return [lerp(r1, r2, t), lerp(g1, g2, t), lerp(b1, b2, t)];
}

/**
 * The fill for a valence: red at −1, black at 0, green at +1; grey when it can't tell. When `idle`,
 * the idle badge's yellow whatever the valence (a bar's length or a readout still shows it).
 */
export function valenceColor(v: number | null, idle = false): string {
  if (idle) {
    return IDLE;
  }
  if (v === null) {
    return UNKNOWN;
  }
  const clamped = Math.max(-1, Math.min(1, v));
  const [r, g, b] = clamped < 0 ? mix(MID, LOW, -clamped) : mix(MID, HIGH, clamped);
  return `rgb(${r} ${g} ${b})`;
}

/** A valence as a signed number with two decimals, or `---` when it can't tell (three hyphens, so it doesn't read as a minus sign). */
export function formatValence(v: number | null): string {
  if (v === null) {
    return "---";
  }
  return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`;
}
