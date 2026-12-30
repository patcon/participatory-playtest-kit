import { SPEEDS } from "../feature.ts";
import type { Speed } from "../feature.ts";

/** The speeds as a control's options. */
export const SPEED_OPTIONS = SPEEDS.map((speed) => ({ label: `×${speed}`, value: String(speed) }));

/** The speed an option's value is for. */
export function speedOf(value: string): Speed {
  return SPEEDS.find((speed) => String(speed) === value) ?? 1;
}
