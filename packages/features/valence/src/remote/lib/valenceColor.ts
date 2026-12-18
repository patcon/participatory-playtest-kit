/** Each end's colour in OKLCH: red at −1 and green at +1, as Tailwind's red-600 and green-600. */
const LOW = { l: 0.577, c: 0.215, h: 27 };
const HIGH = { l: 0.627, c: 0.17, h: 149 };
/** The lightness at 0: a dark grey rather than black, so a valence near 0 still shows its hue, in dark mode too. */
const FLOOR = 0.42;
const UNKNOWN = "rgb(115 115 115)";
/** The idle badge's dot colour, as the playtest kit's Kumo theme has it. */
const IDLE = "oklch(81.5% 0.197 76)";

/**
 * The fill for a valence: from a dark grey at 0 out to red at −1 and green at +1, its lightness
 * and saturation eased in fast (`1 − (1 − |v|)^2.2`) so a small valence already reads as a hue;
 * grey when it can't tell. When `idle`, the idle badge's yellow whatever the valence (a bar's
 * length or a readout still shows it).
 */
export function valenceColor(v: number | null, idle = false): string {
  if (idle) {
    return IDLE;
  }
  if (v === null) {
    return UNKNOWN;
  }
  const clamped = Math.max(-1, Math.min(1, v));
  const end = clamped < 0 ? LOW : HIGH;
  const e = 1 - (1 - Math.abs(clamped)) ** 2.2;
  const l = FLOOR + (end.l - FLOOR) * e;
  const c = end.c * Math.min(1, e * 1.4);
  return `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${end.h})`;
}

/** A valence as a signed number with two decimals, or `---` when it can't tell (three hyphens, so it doesn't read as a minus sign). */
export function formatValence(v: number | null): string {
  if (v === null) {
    return "---";
  }
  return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`;
}
