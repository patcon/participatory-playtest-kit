import { z } from "zod";
import type { Feature } from "@workspace/room";
import { ACTIVITIES } from "./remote/lib/activity.ts";
import type { Activity } from "./remote/lib/activity.ts";
import type { AxisLabels } from "./remote/lib/axisLabels.ts";
import { DETECTIONS } from "./remote/lib/valence.ts";
import type { Detection } from "./remote/lib/valence.ts";

export type { Activity };

/** A phone's valence, from −1 to +1, or null when it can't tell (a lifted finger, a lost reading). */
export type Valence = number | null;

/** How every phone runs the remote, as the emcee sets it. */
export interface ValenceSettings {
  /** Words for the axis's ends (and middle) on every screen, or none: −1 and +1. */
  axisLabels: AxisLabels | null;
  /** The detection every phone uses, its picker hidden; null lets each phone pick its own. */
  detection: Detection | null;
  /** Whether a phone turns its screen the idle yellow while idle, as the front and emcee show it. */
  tintWhenIdle: boolean;
}

const label = z.string().min(1);

export const ValenceSettingsSchema = z.object({
  axisLabels: z
    .object({ negative: label, neutral: label.optional(), positive: label })
    .nullable() satisfies z.ZodType<AxisLabels | null>,
  detection: z.enum(DETECTIONS).nullable() satisfies z.ZodType<Detection | null>,
  tintWhenIdle: z.boolean(),
}) satisfies z.ZodType<ValenceSettings>;

export const DEFAULT_SETTINGS: ValenceSettings = {
  axisLabels: null,
  detection: null,
  tintWhenIdle: true,
};

/** The settings in state, each one missing (saved before it existed) read as its default. */
function settingsOf({ settings }: ValenceTypes["state"]): ValenceSettings {
  return { ...DEFAULT_SETTINGS, ...settings };
}

/**
 * The emcee's settings in state, each phone's valence and activity streams beside it. Phones
 * can't act; the emcee replaces the settings whole.
 */
export interface ValenceTypes {
  /**
   * No settings until the emcee sets some, as rooms saved before there were any have none; settings
   * saved before one of them existed lack it.
   */
  state: { settings?: Partial<ValenceSettings> };
  actions: { participant: never; emcee: { type: "configure"; settings: ValenceSettings } };
  views: {
    participant: ValenceSettings;
    emcee: ValenceSettings;
    front: Pick<ValenceSettings, "axisLabels">;
  };
  streams: { valence: Valence; activity: Activity };
}

/**
 * Each phone's valence and what its holder is doing, live, to the emcee and the front, and the
 * emcee's settings for every phone.
 */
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
    participant: settingsOf,
    emcee: settingsOf,
    front: (state) => ({ axisLabels: settingsOf(state).axisLabels }),
  },
  streams: { valence: z.number().min(-1).max(1).nullable(), activity: z.enum(ACTIVITIES) },
};
