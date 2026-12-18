import type { OrientationStatus } from "../../hooks/effects/useDeviceOrientation.ts";
import type { AxisLabels } from "./axisLabels.ts";
import type { Detection } from "./valence.ts";

/** Flip mode's instruction, in the axis labels' words when there are some. */
export function flipInstruction(labels: AxisLabels | null = null): string {
  const { positive, negative } = labels ?? { negative: "−1", positive: "+1" };
  return `Face up for ${positive}, face down for ${negative}`;
}

/** What to do with the phone, for each detection. */
export const INSTRUCTIONS: Record<Detection, string> = {
  flip: flipInstruction(),
  invert: "Upright for +1, upside down for −1",
  spin: "Screen to you, steer upright for +1, upside down for −1",
  touch: "Touch higher for +1, lower for −1",
};

/** What to tell someone about reading tilt, or null when there's nothing to say. */
export const ORIENTATION_NOTES: Record<OrientationStatus, string | null> = {
  denied: "Motion access was refused. Reload to ask again.",
  insecure: "Tilt needs a secure (https) page.",
  live: null,
  "needs-permission": "Motion access is needed. Reload and tap start again.",
  "no-signal": "No tilt readings from this device. Try ?detection=touch.",
  unsupported: "This browser can't read tilt. Try ?detection=touch.",
  waiting: "Waiting for tilt readings…",
};

/** Each detection's short name, for a picker, and in full for its tooltip. */
export const DETECTION_NAMES: Record<Detection, { label: string; title: string }> = {
  flip: { label: "Flip", title: "Flip (face up / down)." },
  invert: { label: "Invert", title: "Invert (upright / upside down)." },
  spin: { label: "Spin", title: "Spin (steering wheel)." },
  touch: { label: "Touch", title: "Touch (finger height)." },
};
