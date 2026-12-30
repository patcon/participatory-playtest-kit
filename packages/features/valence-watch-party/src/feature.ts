import type { Feature, RoomContext } from "@workspace/room";
import {
  AGREEMENT,
  DEFAULT_VALENCE_CURSORS,
  valenceCanvas,
  ValenceCursorSettingsSchema,
} from "@workspace/valence-canvas/feature";
import type { TouchStreams, ValenceCursorSettings } from "@workspace/valence-canvas/feature";
import { DEFAULT_SETTINGS, ValenceSettingsSchema } from "@workspace/valence/feature";
import type { AxisLabels } from "@workspace/valence/feature";
import { z } from "zod";
import { PlayerReportSchema } from "./player/report.ts";
import type { PlayerReport } from "./player/report.ts";
import { VIDEO_ID } from "./videoId.ts";

/** How finely every phone sends its valence: the emcee has no say in it here. */
export const LEVELS = DEFAULT_SETTINGS.levels;

/** The least and the most the emcee can ask for, in percent of the people here. */
export const THRESHOLD = { min: 5, max: 100 };

/** How many times its own speed the video can play at, in the order the emcee steps through them. */
export const SPEEDS = [1, 1.5, 2] as const;

export type Speed = (typeof SPEEDS)[number];

/** What the emcee has the video do whoever's touching, or null for touch to decide. */
export type Override = "play" | "pause" | null;

export interface WatchPartyState {
  /** YouTube's id for the video. */
  videoId: string;
  /** How many of the people here must be touching for the video to play. A whole number, so that 7% of 100 people is 7. */
  thresholdPercent: number;
  override: Override;
  /** Every jump so far, in seconds, added up: each front applies what's been added since it last looked, so quick taps all count. */
  jumped: number;
  canvasOnFront: boolean;
  /** Whether the video has its captions, if it has any. */
  captions: boolean;
  speed: Speed;
  /** The words in the canvas's corners, if any. */
  axisLabels: AxisLabels | null;
  cursors: ValenceCursorSettings;
}

/** What the front and the emcee see. */
export interface HostView extends WatchPartyState {
  /** How many people are here, each counted once whatever their devices. */
  here: number;
}

export interface ParticipantView {
  axisLabels: AxisLabels | null;
  cursors: ValenceCursorSettings;
}

export type EmceeAction =
  | { type: "override"; override: Override }
  /** Shows another video, with touch deciding again. */
  | { type: "video"; videoId: string }
  | { type: "threshold"; thresholdPercent: number }
  /** Moves the video on by `seconds`, or back when it's below 0. */
  | { type: "jump"; seconds: number }
  | { type: "canvasOnFront"; canvasOnFront: boolean }
  | { type: "captions"; captions: boolean }
  | { type: "speed"; speed: Speed }
  | { type: "axisLabels"; axisLabels: AxisLabels | null }
  | { type: "cursors"; cursors: ValenceCursorSettings };

export interface ValenceWatchPartyTypes {
  state: WatchPartyState;
  actions: { participant: never; emcee: EmceeAction };
  views: { participant: ParticipantView; emcee: HostView; front: HostView };
  streams: TouchStreams;
  /** What each front's player is doing. */
  hostStreams: { player: PlayerReport };
}

function onHost(state: WatchPartyState, action: EmceeAction): WatchPartyState {
  switch (action.type) {
    case "video":
      return action.videoId === state.videoId
        ? state
        : { ...state, videoId: action.videoId, override: null };
    case "jump":
      return { ...state, jumped: state.jumped + action.seconds };
    default: {
      const { type: _, ...change } = action;
      return { ...state, ...change };
    }
  }
}

/** `cursors`, as a view has them: a room saved before one of their settings gets the default. */
const cursorsView = ({ cursors }: WatchPartyState): ValenceCursorSettings => ({
  ...DEFAULT_VALENCE_CURSORS,
  ...cursors,
});

const hostView = (state: WatchPartyState, { present }: RoomContext): HostView => ({
  ...state,
  cursors: cursorsView(state),
  here: present.size,
});

/**
 * One YouTube video on the front that plays only while enough people keep a finger on their phones'
 * corner canvas. The room keeps what the emcee sets; whether to play is the front's to work out, as
 * it has everyone's touches and the player.
 */
export const valenceWatchParty: Feature<ValenceWatchPartyTypes> = {
  name: "valence-watch-party",
  initial: {
    videoId: "irc6creOFGs",
    thresholdPercent: 80,
    override: null,
    jumped: 0,
    canvasOnFront: true,
    captions: false,
    speed: 1,
    axisLabels: AGREEMENT,
    cursors: DEFAULT_VALENCE_CURSORS,
  },
  actions: {
    participant: z.never(),
    emcee: z.discriminatedUnion("type", [
      z.object({
        type: z.literal("override"),
        override: z.enum(["play", "pause"]).nullable(),
      }),
      z.object({ type: z.literal("video"), videoId: z.string().regex(VIDEO_ID) }),
      z.object({
        type: z.literal("threshold"),
        thresholdPercent: z.number().int().min(THRESHOLD.min).max(THRESHOLD.max),
      }),
      z.object({ type: z.literal("jump"), seconds: z.number().int() }),
      z.object({ type: z.literal("canvasOnFront"), canvasOnFront: z.boolean() }),
      z.object({ type: z.literal("captions"), captions: z.boolean() }),
      z.object({ type: z.literal("speed"), speed: z.literal(SPEEDS) }),
      z.object({
        type: z.literal("axisLabels"),
        axisLabels: ValenceSettingsSchema.shape.axisLabels,
      }),
      z.object({ type: z.literal("cursors"), cursors: ValenceCursorSettingsSchema }),
    ]),
  },
  reduce: (state, event) => ({
    state: event.type === "acted" && event.role === "emcee" ? onHost(state, event.action) : state,
  }),
  views: {
    participant: (state) => ({ axisLabels: state.axisLabels, cursors: cursorsView(state) }),
    emcee: hostView,
    front: hostView,
  },
  streams: valenceCanvas.streams,
  hostStreams: { player: PlayerReportSchema },
  participantStreams: ({ cursors }) => (cursors.cursorsOnPhones ? ["touch", "valence"] : []),
};
