import { z } from "zod";
import { DataInputsSchema } from "@workspace/datasets";
import type { DataInput } from "@workspace/datasets";
import type { Feature, ParticipantId, StreamHistory } from "@workspace/room";
import { AudioChoiceSchema } from "@workspace/valence-audio/settings";
import type { AudioChoice } from "@workspace/valence-audio/settings";
import { AudioSettingsSchema, DEFAULT_AUDIO } from "./audio.ts";
import type { AudioSettings } from "./audio.ts";
import { DEFAULT_DISPLAY, FrontDisplaySchema, inputsFor } from "./display.ts";
import type { FrontDisplay } from "./display.ts";
import { DEFAULT_GROUP_OPTIONS, groupPhones } from "./groups/index.ts";
import { ACTIVITIES } from "./remote/lib/activity.ts";
import type { Activity } from "./remote/lib/activity.ts";
import type { AxisLabels } from "./remote/lib/axisLabels.ts";
import { DEFAULT_LEVELS } from "./remote/lib/levels.ts";
import type { Levels } from "./remote/lib/levels.ts";

/** How a phone snaps its valence to the emcee's levels, for sims to snap theirs the same way. */
export { createQuantizer } from "./remote/lib/levels.ts";
export type { AxisLabels, Levels };
import { DETECTIONS } from "./remote/lib/valence.ts";
import type { Detection } from "./remote/lib/valence.ts";

export type { Activity, AudioSettings, FrontDisplay };

/** A phone's valence, from −1 to +1, or null when it can't tell (a lifted finger, a lost reading). */
export type Valence = number | null;

/** How every phone runs the remote, as the emcee sets it. */
export interface ValenceSettings {
  /** Words for the axis's ends (and middle) wherever a screen has the axis, or none: −1 and +1. */
  axisLabels: AxisLabels | null;
  /** The detection every phone uses, its picker hidden; null lets each phone pick its own. */
  detection: Detection | null;
  /** How finely every phone sends its valence: as many evenly spaced values from −1 to +1, or null for full precision. */
  levels: Levels;
  /** Whether a phone turns its screen the idle yellow while idle, as the front and emcee show it. */
  tintWhenIdle: boolean;
}

const label = z.string().min(1);

export const ValenceSettingsSchema = z.object({
  axisLabels: z
    .object({ negative: label, neutral: label.optional(), positive: label })
    .nullable() satisfies z.ZodType<AxisLabels | null>,
  detection: z.enum(DETECTIONS).nullable() satisfies z.ZodType<Detection | null>,
  levels: z.number().int().min(2).nullable() satisfies z.ZodType<Levels>,
  tintWhenIdle: z.boolean(),
}) satisfies z.ZodType<ValenceSettings>;

export const DEFAULT_SETTINGS: ValenceSettings = {
  axisLabels: null,
  detection: null,
  levels: DEFAULT_LEVELS,
  tintWhenIdle: true,
};

/** The settings in state, each one missing (saved before it existed) read as its default. */
function settingsOf({ settings }: ValenceTypes["state"]): ValenceSettings {
  return { ...DEFAULT_SETTINGS, ...settings };
}

/**
 * A phone's live group, by how its valence moved over the last 30 s, and its neighbours in the kNN
 * graph that grouped it, each with the edge's weight (0 to 1, to two decimals, none at 0).
 */
export interface Cluster {
  group: number;
  neighbours: Array<[pid: ParticipantId, weight: number]>;
}

/** How often the room regroups phones, at most. */
export const CLUSTER_EVERY_MS = 2000;

/** The emcee's whole say: the phones' settings, what the front shows, the data loaded, and the audio. */
export interface EmceeView {
  settings: ValenceSettings;
  front: FrontDisplay;
  inputs: Array<DataInput>;
  audio: AudioSettings;
}

/** The front's: the axis's words, what it shows, the inputs that reads a column of, and the audio. */
export interface FrontView {
  axisLabels: AxisLabels | null;
  display: FrontDisplay;
  inputs: Array<DataInput>;
  audio: AudioSettings;
}

export type EmceeAction =
  | { type: "configure"; settings: ValenceSettings }
  | { type: "show"; front: FrontDisplay }
  | { type: "inputs"; inputs: Array<DataInput> }
  | { type: "audio"; audio: AudioSettings };

/** The front's say: starting or stopping the emcee's sound, wherever it plays, and which sound it is. */
export type FrontAction =
  | { type: "playing"; playing: boolean }
  | { type: "choice"; choice: AudioChoice };

/**
 * The emcee's settings, front display, data inputs and audio in state, each phone's valence and
 * activity streams beside it, and each phone's live group derived from its valence. Phones can't
 * act; the emcee replaces each of the four whole, and the front can only start or stop the
 * sound and pick which it is.
 */
export interface ValenceTypes {
  /**
   * Each missing until the emcee sets it, as rooms saved before it existed lack it; settings saved
   * before one of them existed lack that one.
   */
  state: {
    settings?: Partial<ValenceSettings>;
    front?: FrontDisplay;
    inputs?: Array<DataInput>;
    audio?: AudioSettings;
  };
  actions: { participant: never; emcee: EmceeAction; front: FrontAction };
  views: {
    participant: ValenceSettings;
    emcee: EmceeView;
    front: FrontView;
  };
  streams: { valence: Valence; activity: Activity };
  derived: { cluster: Cluster };
}

function emceeView(state: ValenceTypes["state"]): EmceeView {
  return {
    settings: settingsOf(state),
    front: state.front ?? DEFAULT_DISPLAY,
    inputs: state.inputs ?? [],
    audio: state.audio ?? DEFAULT_AUDIO,
  };
}

/** Each phone's group and neighbours from one run of `groupPhones`, its codes kept from `previous`. */
function clusterPhones(
  history: StreamHistory<ValenceTypes["streams"]>,
  now: number,
  previous: ReadonlyMap<ParticipantId, Cluster>,
): Map<ParticipantId, Cluster> {
  const { groups, neighbours } = groupPhones(
    history.valence ?? new Map(),
    now,
    DEFAULT_GROUP_OPTIONS,
    new Map([...previous].map(([pid, { group }]) => [pid, group])),
  );
  return new Map(
    [...groups].map(([pid, group]) => [
      pid,
      {
        group,
        neighbours: (neighbours.get(pid) ?? []).flatMap(([other, weight]) => {
          const rounded = Math.round(weight * 100) / 100;
          return rounded > 0 ? [[other, rounded] as [string, number]] : [];
        }),
      },
    ]),
  );
}

/**
 * Each phone's valence and what its holder is doing, live, to the emcee and the front, with each
 * phone's group every 2 s; the emcee's settings for every phone, what the front shows, and data.
 */
export const valence: Feature<ValenceTypes> = {
  name: "valence",
  initial: {},
  actions: {
    participant: z.never(),
    emcee: z.discriminatedUnion("type", [
      z.object({ type: z.literal("configure"), settings: ValenceSettingsSchema }),
      z.object({ type: z.literal("show"), front: FrontDisplaySchema }),
      z.object({ type: z.literal("inputs"), inputs: DataInputsSchema }),
      z.object({ type: z.literal("audio"), audio: AudioSettingsSchema }),
    ]),
    front: z.discriminatedUnion("type", [
      z.object({ type: z.literal("playing"), playing: z.boolean() }),
      z.object({ type: z.literal("choice"), choice: AudioChoiceSchema }),
    ]),
  },
  reduce(state, event) {
    if (event.type !== "acted" || event.role === "participant") {
      return { state };
    }
    if (event.role === "front") {
      const { type: _, ...change } = event.action;
      return { state: { ...state, audio: { ...(state.audio ?? DEFAULT_AUDIO), ...change } } };
    }
    const { action } = event;
    switch (action.type) {
      case "configure":
        return { state: { ...state, settings: action.settings } };
      case "show":
        return { state: { ...state, front: action.front } };
      case "inputs":
        return { state: { ...state, inputs: action.inputs } };
      case "audio":
        return { state: { ...state, audio: action.audio } };
    }
  },
  views: {
    participant: settingsOf,
    emcee: emceeView,
    front: (state) => {
      const { settings, front, inputs, audio } = emceeView(state);
      return {
        axisLabels: settings.axisLabels,
        display: front,
        inputs: inputsFor(front, inputs),
        audio,
      };
    },
  },
  streams: { valence: z.number().min(-1).max(1).nullable(), activity: z.enum(ACTIVITIES) },
  derive: {
    cluster: {
      from: ["valence"],
      windowMs: DEFAULT_GROUP_OPTIONS.windowMs,
      everyMs: CLUSTER_EVERY_MS,
      run: clusterPhones,
    },
  },
};
