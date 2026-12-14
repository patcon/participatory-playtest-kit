import { z } from "zod";
import type { Feature, Next, ParticipantId, RoomEvent } from "room";

export const LIMITS = {
  durationS: { max: 600, min: 1 },
  people: { max: 1000, min: 1 },
  threshold: { max: 1000, min: 1 },
} as const;

/**
 * The emcee's steps, in order: people arriving, then the activity. Moving between them is the
 * phones' to play (the finale; see `src/participant/finale.ts`), so the room has no step for it.
 */
export const PhaseSchema = z.enum(["arriving", "activity"]);
export type Phase = z.infer<typeof PhaseSchema>;

/** Which phones the count includes: every one with the page open, or only those that tapped Ready. */
export const DataSourceSchema = z.enum(["connected", "ready"]);
export type DataSource = z.infer<typeof DataSourceSchema>;

/** What phones play as the room fills: the THX-style deep note, or the jungle building to a thunderclap. */
export const SoundSchema = z.enum(["deepNote", "jungle"]);
export type Sound = z.infer<typeof SoundSchema>;

/**
 * What phones' screens do as the room fills: black to white, or (to go with the jungle) a sky going
 * down through sunset into night, lit by a flash of lightning just before the thunderclap.
 */
export const VisualSchema = z.enum(["darkToLight", "sundownLightning"]);
export type Visual = z.infer<typeof VisualSchema>;

/** A participant: past the start screen, so count me in. */
export const ParticipantActionSchema = z.object({ type: z.literal("ready") });

/** The emcee's steps and settings, and resetting the room. */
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

/** What phones play and show, set by the emcee. */
interface Look {
  sound: Sound;
  /** Whether phones play the sound's opening, quietly, before anyone has arrived; off, they start silent. */
  soundBeforeJoin: boolean;
  visual: Visual;
  /** Whether screens show the count over the threshold; off, they show only the colour. */
  showNumbers: boolean;
}

/** The whole room. Plain data, so the room keeps it with `setState` and it outlasts hibernation. */
export interface ArrivalsState extends Look {
  phase: Phase;
  /** How many times the room has moved on from Arriving. Phones play the finale each time it goes up. */
  finales: number;
  /** How many arrivals fill the room, and move it on to the activity by itself. */
  threshold: number;
  /** The participants that tapped Ready. Kept when one leaves, so it counts again when it's back. */
  ready: Array<ParticipantId>;
  /**
   * Everyone who's arrived, by the source, among those here now. Derived, and recomputed after every
   * event, but kept because a participant's view gets no `RoomContext` to work it out from.
   */
  count: number;
  source: DataSource;
}

/** What a phone and the front see: the count, the phase, and the look. */
export interface ArrivalView extends Look {
  phase: Phase;
  count: number;
  threshold: number;
  finales: number;
}

/** What the emcee sees: the room's settings, the count, and the phones behind it. */
export interface EmceeView extends Look {
  phase: Phase;
  threshold: number;
  source: DataSource;
  count: number;
  /** Participants with `/participate` open. */
  connected: number;
  /** Of those, the ones that tapped Ready. */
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

/** The room moved on from Arriving to the activity, by itself or by the emcee: one more finale. */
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
      // Phones here stay ready, those who left are forgotten, and anyone the runtime never saw
      // close is found by the recheck.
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
      // One the room dropped was gone before the last reset, so it's forgotten like those who left.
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

function arrivalView({
  phase,
  count,
  threshold,
  finales,
  sound,
  soundBeforeJoin,
  visual,
  showNumbers,
}: ArrivalsState): ArrivalView {
  return { phase, count, threshold, finales, sound, soundBeforeJoin, visual, showNumbers };
}

/**
 * People arriving fill the room, and every phone's light and sound with it, until the count
 * reaches the threshold and the room moves on to the activity.
 */
export const arrivals: Feature<ArrivalsTypes> = {
  name: "arrivals",
  initial: {
    phase: "arriving",
    finales: 0,
    threshold: 20,
    ready: [],
    count: 0,
    source: "ready",
    sound: "deepNote",
    soundBeforeJoin: true,
    visual: "darkToLight",
    showNumbers: true,
  },
  actions: { participant: ParticipantActionSchema, emcee: EmceeActionSchema },
  /**
   * A full room never stays on Arriving: whatever leaves it there with the count at the threshold
   * (people arriving, the threshold dropping, Back onto a full room) moves it straight on to the
   * activity, so the finale plays, or plays again.
   */
  reduce(state, event, { present }) {
    const next = step(state, event, present);
    const count =
      next.state.source === "connected"
        ? present.size
        : readyHere(next.state.ready, present).length;
    const counted = { ...next.state, count };
    const full = counted.phase === "arriving" && counted.count >= counted.threshold;
    return { ...next, state: full ? movedOn(counted) : counted };
  },
  views: {
    participant: arrivalView,
    front: arrivalView,
    emcee: ({ ready, ...state }, { present }) => ({
      phase: state.phase,
      threshold: state.threshold,
      source: state.source,
      sound: state.sound,
      soundBeforeJoin: state.soundBeforeJoin,
      visual: state.visual,
      showNumbers: state.showNumbers,
      count: state.count,
      connected: present.size,
      ready: readyHere(ready, present).length,
    }),
  },
};
