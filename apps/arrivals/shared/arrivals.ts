import { z } from "zod";
import type { Feature, Next, ParticipantId, RoomContext, RoomEvent } from "@workspace/room";

export const LIMITS = {
  durationS: { max: 600, min: 1 },
  people: { max: 1000, min: 1 },
  threshold: { max: 1000, min: 1 },
} as const;

export const PhaseSchema = z.enum(["arriving", "activity"]);
export type Phase = z.infer<typeof PhaseSchema>;

export const DataSourceSchema = z.enum(["connected", "ready"]);
export type DataSource = z.infer<typeof DataSourceSchema>;

export const SoundSchema = z.enum(["deepNote", "jungle"]);
export type Sound = z.infer<typeof SoundSchema>;

export const VisualSchema = z.enum(["darkToLight", "sundownLightning"]);
export type Visual = z.infer<typeof VisualSchema>;

export const ParticipantActionSchema = z.object({ type: z.literal("ready") });

export const EmceeActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("phase"), phase: PhaseSchema }),
  z.object({
    type: z.literal("threshold"),
    threshold: z.int().min(LIMITS.threshold.min).max(LIMITS.threshold.max),
  }),
  z.object({ type: z.literal("source"), source: DataSourceSchema }),
  z.object({ type: z.literal("sound"), sound: SoundSchema }),
  z.object({ type: z.literal("soundBeforeJoin"), soundBeforeJoin: z.boolean() }),
  z.object({ type: z.literal("visual"), visual: VisualSchema }),
  z.object({ type: z.literal("showNumbers"), showNumbers: z.boolean() }),
  z.object({ type: z.literal("reset") }),
]);
export type ParticipantAction = z.infer<typeof ParticipantActionSchema>;
export type EmceeAction = z.infer<typeof EmceeActionSchema>;

interface Look {
  sound: Sound;
  /** Whether phones play the sound's opening, quietly, before anyone has arrived; off, they start silent. */
  soundBeforeJoin: boolean;
  visual: Visual;
  showNumbers: boolean;
}

export interface ArrivalsState extends Look {
  phase: Phase;
  finales: number;
  threshold: number;
  ready: Array<ParticipantId>;
  source: DataSource;
}

export interface ArrivalView extends Look {
  phase: Phase;
  count: number;
  threshold: number;
  finales: number;
}

export interface EmceeView extends Look {
  phase: Phase;
  threshold: number;
  source: DataSource;
  count: number;
  connected: number;
  ready: number;
}

export interface ArrivalsTypes {
  state: ArrivalsState;
  actions: { participant: ParticipantAction; emcee: EmceeAction };
  views: { participant: ArrivalView; emcee: EmceeView; front: ArrivalView };
}

function readyHere(ready: ReadonlyArray<ParticipantId>, present: ReadonlySet<ParticipantId>) {
  return ready.filter((id) => present.has(id));
}

function countOf(state: ArrivalsState, present: ReadonlySet<ParticipantId>): number {
  return state.source === "connected" ? present.size : readyHere(state.ready, present).length;
}

function movedOn(state: ArrivalsState): ArrivalsState {
  return { ...state, finales: state.finales + 1, phase: "activity" };
}

function emcee(
  state: ArrivalsState,
  action: EmceeAction,
  present: ReadonlySet<ParticipantId>,
): Next<ArrivalsState> {
  switch (action.type) {
    case "phase":
      if (action.phase === state.phase) {
        return { state };
      }
      return {
        state: action.phase === "activity" ? movedOn(state) : { ...state, phase: "arriving" },
      };
    case "threshold":
      return { state: { ...state, threshold: action.threshold } };
    case "source":
      return { state: { ...state, source: action.source } };
    case "sound":
      return { state: { ...state, sound: action.sound } };
    case "soundBeforeJoin":
      return { state: { ...state, soundBeforeJoin: action.soundBeforeJoin } };
    case "visual":
      return { state: { ...state, visual: action.visual } };
    case "showNumbers":
      return { state: { ...state, showNumbers: action.showNumbers } };
    case "reset":
      return {
        state: { ...state, phase: "arriving", ready: readyHere(state.ready, present) },
        recheck: true,
      };
  }
}

function step(
  state: ArrivalsState,
  event: RoomEvent<ArrivalsTypes>,
  present: ReadonlySet<ParticipantId>,
): Next<ArrivalsState> {
  switch (event.type) {
    case "joined":
      return { state };
    case "left":
      return event.dropped
        ? { state: { ...state, ready: state.ready.filter((id) => id !== event.id) } }
        : { state };
    case "acted":
      if (event.role === "emcee") {
        return emcee(state, event.action, present);
      }
      return state.ready.includes(event.from)
        ? { state }
        : { state: { ...state, ready: [...state.ready, event.from] } };
  }
}

function arrivalView(state: ArrivalsState, { present }: RoomContext): ArrivalView {
  const { phase, threshold, finales, sound, soundBeforeJoin, visual, showNumbers } = state;
  return {
    phase,
    count: countOf(state, present),
    threshold,
    finales,
    sound,
    soundBeforeJoin,
    visual,
    showNumbers,
  };
}

export const arrivals: Feature<ArrivalsTypes> = {
  name: "arrivals",
  initial: {
    phase: "arriving",
    finales: 0,
    threshold: 20,
    ready: [],
    source: "ready",
    sound: "deepNote",
    soundBeforeJoin: true,
    visual: "darkToLight",
    showNumbers: true,
  },
  actions: { participant: ParticipantActionSchema, emcee: EmceeActionSchema },
  reduce(state, event, { present }) {
    const next = step(state, event, present);
    const full =
      next.state.phase === "arriving" && countOf(next.state, present) >= next.state.threshold;
    return full ? { ...next, state: movedOn(next.state) } : next;
  },
  views: {
    participant: (state, _me, room) => arrivalView(state, room),
    front: arrivalView,
    emcee: (state, { present }) => ({
      phase: state.phase,
      threshold: state.threshold,
      source: state.source,
      sound: state.sound,
      soundBeforeJoin: state.soundBeforeJoin,
      visual: state.visual,
      showNumbers: state.showNumbers,
      count: countOf(state, present),
      connected: present.size,
      ready: readyHere(state.ready, present).length,
    }),
  },
};
