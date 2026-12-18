import { z } from "zod";
import type { Feature } from "@workspace/room";
import type { AxisLabels } from "./remote/lib/axisLabels.ts";
import { DETECTIONS } from "./remote/lib/valence.ts";
import type { Detection } from "./remote/lib/valence.ts";

/** A phone's valence, from −1 to +1, or null when it can't tell (a lifted finger, a lost reading). */
export type Valence = number | null;

/** How every phone runs the remote, as the emcee sets it. */
export interface ValenceSettings {
  /** Words for the axis's ends (and middle) on every screen, or none: −1 and +1. */
  axisLabels: AxisLabels | null;
  /** The detection every phone uses, its picker hidden; null lets each phone pick its own. */
  detection: Detection | null;
}

const label = z.string().min(1);

export const ValenceSettingsSchema = z.object({
  axisLabels: z
    .object({ negative: label, neutral: label.optional(), positive: label })
    .nullable() satisfies z.ZodType<AxisLabels | null>,
  detection: z.enum(DETECTIONS).nullable() satisfies z.ZodType<Detection | null>,
}) satisfies z.ZodType<ValenceSettings>;

export const DEFAULT_SETTINGS: ValenceSettings = { axisLabels: null, detection: null };

/**
 * The emcee's settings in state, each phone's valence a stream beside it. Phones can't act; the
 * emcee replaces the settings whole.
 */
export interface ValenceTypes {
  /** No settings until the emcee sets some, as rooms saved before there were any have none. */
  state: { settings?: ValenceSettings };
  actions: { participant: never; emcee: { type: "configure"; settings: ValenceSettings } };
  views: {
    participant: ValenceSettings;
    emcee: ValenceSettings;
    front: Pick<ValenceSettings, "axisLabels">;
  };
  streams: { valence: Valence };
}

/** Each phone's valence, live, to the emcee and the front, and the emcee's settings for every phone. */
export const valence: Feature<ValenceTypes> = {
  name: "valence",
  initial: {},
  actions: {
    participant: z.never(),
    emcee: z.object({ type: z.literal("configure"), settings: ValenceSettingsSchema }),
  },
  reduce: (state, event) =>
    event.type === "acted" && event.role === "emcee"
      ? { state: { settings: event.action.settings } }
      : { state },
  views: {
    participant: ({ settings = DEFAULT_SETTINGS }) => settings,
    emcee: ({ settings = DEFAULT_SETTINGS }) => settings,
    front: ({ settings = DEFAULT_SETTINGS }) => ({ axisLabels: settings.axisLabels }),
  },
  streams: { valence: z.number().min(-1).max(1).nullable() },
};
