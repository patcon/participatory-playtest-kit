import type { ActedEvent, EventContext, Feature, Next, RoomEvent } from "@workspace/room";
import { valence, ValenceSettingsSchema } from "@workspace/valence/feature";
import type {
  EmceeAction as ValenceEmceeAction,
  EmceeView as ValenceEmceeView,
  FrontView as ValenceFrontView,
  ValenceSettings,
  ValenceTypes,
} from "@workspace/valence/feature";
import { z } from "zod";
import { AVATAR_STYLES } from "./canvas/avatarStyles.ts";
import type { AvatarStyle } from "./canvas/avatarStyles.ts";
import type { TouchStreams } from "./report.ts";

/** What sims need to touch the canvas as a phone does. */
export { pointFor } from "./geometry.ts";
export { createReporter } from "./report.ts";
export type { Point } from "./geometry.ts";
export type { Touch, TouchStreams } from "./report.ts";

/** The canvas, as the emcee sets it for every screen. */
export interface CanvasSettings {
  /** Whether the front shows the canvas, or else valence's display, as the Front tool picks. */
  onFront: boolean;
  /** Whether phones see everyone else's cursors, and not only their own. */
  cursorsOnPhones: boolean;
  /** An avatar on each cursor, or null for a plain dot. */
  avatars: AvatarStyle | null;
  /** An image to touch, by its https URL, whose shape the canvas takes; or null. */
  image: string | null;
}

export const CanvasSettingsSchema = z.object({
  onFront: z.boolean(),
  cursorsOnPhones: z.boolean(),
  avatars: z.enum(AVATAR_STYLES).nullable(),
  image: z
    .url({ protocol: /^https$/ })
    .max(2000)
    .nullable(),
}) satisfies z.ZodType<CanvasSettings>;

export const DEFAULT_CANVAS: CanvasSettings = {
  onFront: true,
  cursorsOnPhones: true,
  avatars: null,
  image: null,
};

/** What the emcee can do: set the canvas, and all valence's emcee can. */
export type EmceeAction = { type: "canvas"; canvas: CanvasSettings } | ValenceEmceeAction;

/** Valence's settings, as its own phones get them, and the canvas's. */
export type ParticipantView = ValenceSettings & { canvas: CanvasSettings };

export const ParticipantViewSchema = ValenceSettingsSchema.extend({
  canvas: CanvasSettingsSchema,
}) satisfies z.ZodType<ParticipantView>;

/** Valence's own state, streams and groups, with a canvas beside them, whose touches are its valences. */
export interface ValenceCanvasTypes {
  state: { valence: ValenceTypes["state"]; canvas: CanvasSettings };
  actions: {
    participant: never;
    emcee: EmceeAction;
    front: ValenceTypes["actions"]["front"];
  };
  views: {
    participant: ParticipantView;
    emcee: { valence: ValenceEmceeView; canvas: CanvasSettings };
    front: { valence: ValenceFrontView; canvas: CanvasSettings };
  };
  streams: TouchStreams;
  derived: ValenceTypes["derived"];
}

type State = ValenceCanvasTypes["state"];
type Context = EventContext<ValenceCanvasTypes>;

/** Valence's own reducer, on its part of the state. */
function reduceValence(state: State, event: RoomEvent<ValenceTypes>, room: Context): Next<State> {
  const next = valence.reduce(state.valence, event, room);
  return { ...next, state: { ...state, valence: next.state } };
}

function onEmcee(
  state: State,
  { action, ...event }: ActedEvent<ValenceCanvasTypes, "emcee">,
  room: Context,
): Next<State> {
  if (action.type === "canvas") {
    return { state: { ...state, canvas: action.canvas } };
  }
  // Picking one of valence's displays shows it.
  const canvas = action.type === "show" ? { ...state.canvas, onFront: false } : state.canvas;
  return reduceValence({ ...state, canvas }, { ...event, action }, room);
}

/**
 * One canvas everyone's finger is on: live on the front and, unless the emcee says otherwise, on
 * every phone. Its corners are the ends and the middle of valence's axis, so where a finger is is
 * a valence too, and all of valence's displays, groups and sound follow it.
 */
export const valenceCanvas: Feature<ValenceCanvasTypes> = {
  name: "valence-canvas",
  initial: {
    valence: {
      settings: { axisLabels: { negative: "disagree", neutral: "pass", positive: "agree" } },
    },
    canvas: DEFAULT_CANVAS,
  },
  actions: {
    participant: z.never(),
    emcee: z.union([
      z.object({ type: z.literal("canvas"), canvas: CanvasSettingsSchema }),
      valence.actions.emcee,
    ]),
    front: valence.actions.front,
  },
  reduce: (state, event, room) =>
    event.type === "acted" && event.role === "emcee"
      ? onEmcee(state, event, room)
      : reduceValence(state, event, room),
  views: {
    participant: (state, me, room) => ({
      ...valence.views.participant(state.valence, me, room),
      canvas: state.canvas,
    }),
    emcee: (state, room) => ({
      valence: valence.views.emcee(state.valence, room),
      canvas: state.canvas,
    }),
    front: (state, room) => ({
      valence: valence.views.front(state.valence, room),
      canvas: state.canvas,
    }),
  },
  streams: {
    valence: valence.streams!.valence,
    activity: valence.streams!.activity,
    touch: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).nullable(),
  },
  derive: valence.derive,
  participantStreams: ({ canvas }) => (canvas.cursorsOnPhones ? ["touch"] : []),
};
