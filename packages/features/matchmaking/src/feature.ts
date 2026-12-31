import { z } from "zod";
import type { Feature, Next, ParticipantId, RoomEvent } from "@workspace/room";
import { DEFAULT_SOUNDS, SoundChoicesSchema } from "@workspace/room-sounds/settings";
import type { SoundChoices } from "@workspace/room-sounds/settings";
import { DEFAULT_CONFIG, MatchConfigSchema } from "./config.ts";
import type { MatchConfig } from "./config.ts";
import { assignCues, CUE_TYPES } from "./cues/cueTypes.ts";
import type { Cue, CueTypeId } from "./cues/cueTypes.ts";
import { algorithmBlocker, match } from "./matching/match.ts";
import type { Algorithm } from "./matching/match.ts";
import { datasetOf, DataInputsSchema, seededRng, vectorsFor } from "@workspace/datasets";
import type { DataInput } from "@workspace/datasets";
import { startBlocker } from "./matching/split.ts";

export type { MatchConfig } from "./config.ts";

/** `lobby` between rounds, `round` while groups look for each other, `activity` once they've moved on to what follows. */
export type Phase = "lobby" | "round" | "activity";

/**
 * Where a participant is: `joined` (connected, still on the start screen), `waiting` (ready for the
 * next round), `late` (ready, but joined after this round's groups were made), `matched` (in a group,
 * looking for it), `found` (in a group, and ticked "Found them") or `activity` (in a group, now doing
 * the activity that follows matching).
 */
export type ParticipantStatus = "joined" | "waiting" | "late" | "matched" | "found" | "activity";

/** The statuses of someone in a group, whose view carries the group's cue and progress. */
export type GroupedStatus = "matched" | "found" | "activity";

const GROUPED: ReadonlySet<ParticipantStatus> = new Set<GroupedStatus>([
  "matched",
  "found",
  "activity",
]);

export function isGroupedStatus(status: ParticipantStatus): status is GroupedStatus {
  return GROUPED.has(status);
}

/** Someone the room has seen. Whether they're here now is the room's `present`, not kept here. */
export interface Member {
  id: ParticipantId;
  /** Past the start screen. Only ready participants are matched. */
  ready: boolean;
  /** Index into `MatchmakingState.groups` this round, or null. */
  group: number | null;
  found: boolean;
}

/** The whole room. Plain data, so the room keeps it with `setState` and it outlasts the room sleeping. */
export interface MatchmakingState {
  phase: Phase;
  /** Rounds started so far. A round undone with Back doesn't count. */
  round: number;
  config: MatchConfig;
  /** The config this round's groups were made with, or null in the lobby. `config` may have changed since. */
  roundConfig: MatchConfig | null;
  /** Everyone here, and anyone in this round's groups who has left, in case they come back. */
  participants: Array<Member>;
  /** This round's groups, by their cue. Who's in each is on `participants`. */
  groups: Array<Cue>;
  /** The data a diversity algorithm picks its fields from. Kept through a reset. */
  inputs: Array<DataInput>;
  /** `DEFAULT_SOUNDS` until the emcee changes it. Kept through a reset. */
  sounds?: SoundChoices;
}

/** How many are in a group now, and how many of them have ticked "Found them". */
export interface GroupProgress {
  size: number;
  found: number;
}

/** What one participant's screen shows. */
export type ParticipantView =
  | { status: "joined" | "waiting" | "late" }
  | { status: GroupedStatus; cue: Cue; group: GroupProgress };

/**
 * A participant's screen: what it shows now, the cue type the next round will use (so a waiting
 * screen can say to turn the sound up before it's needed), and whether to show how many in the
 * group have found each other.
 */
export interface PhoneView {
  me: ParticipantView;
  nextCue: CueTypeId;
  showFoundCount: boolean;
}

export interface ParticipantSummary {
  id: ParticipantId;
  status: ParticipantStatus;
  /** Index into `groups`, or null when not in one. */
  group: number | null;
}

export interface GroupSummary extends GroupProgress {
  cue: Cue;
}

/** Everything the emcee and the front see: the whole room, as it is now, leaving out anyone gone. */
export interface RoomSnapshot {
  phase: Phase;
  round: number;
  config: MatchConfig;
  roundConfig: MatchConfig | null;
  participants: Array<ParticipantSummary>;
  groups: Array<GroupSummary>;
  inputs: Array<DataInput>;
  /** The sounds for what happens in the room. */
  sounds: SoundChoices;
}

export const ParticipantActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("found"), found: z.boolean() }),
]);
export type ParticipantAction = z.infer<typeof ParticipantActionSchema>;

/**
 * `start` carries the seed its groups and cues are drawn from, so `reduce` stays a pure function
 * of what it's given.
 */
export const EmceeActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("config"), config: MatchConfigSchema }),
  z.object({
    type: z.literal("start"),
    seed: z
      .int()
      .min(0)
      .max(2 ** 32 - 1),
  }),
  z.object({ type: z.literal("inputs"), inputs: DataInputsSchema }),
  z.object({ type: z.literal("sounds"), sounds: SoundChoicesSchema }),
  z.object({ type: z.enum(["moveOn", "back", "reset"]) }),
]);
export type EmceeAction = z.infer<typeof EmceeActionSchema>;

export interface MatchmakingTypes {
  state: MatchmakingState;
  actions: { participant: ParticipantAction; emcee: EmceeAction };
  views: { participant: PhoneView; emcee: RoomSnapshot; front: RoomSnapshot };
}

type Present = ReadonlySet<ParticipantId>;

function withMember(
  state: MatchmakingState,
  id: ParticipantId,
  change: (p: Member) => Member,
): MatchmakingState {
  if (!state.participants.some((p) => p.id === id)) {
    return state;
  }
  return { ...state, participants: state.participants.map((p) => (p.id === id ? change(p) : p)) };
}

/** A known id coming back keeps its place; a new one starts on the start screen. */
function join(state: MatchmakingState, id: ParticipantId): MatchmakingState {
  if (state.participants.some((p) => p.id === id)) {
    return state;
  }
  const joined: Member = { id, ready: false, group: null, found: false };
  return { ...state, participants: [...state.participants, joined] };
}

/** Someone in this round's groups is kept, out of the counts, in case they come back; anyone else is forgotten. */
function leave(state: MatchmakingState, id: ParticipantId): MatchmakingState {
  const leaving = state.participants.find((p) => p.id === id);
  if (!leaving || (state.phase !== "lobby" && leaving.group !== null)) {
    return state;
  }
  return { ...state, participants: state.participants.filter((p) => p.id !== id) };
}

/** Ticks or unticks "Found them" for someone in a group, during a round only. */
function setFound(state: MatchmakingState, id: ParticipantId, found: boolean): MatchmakingState {
  const finder = state.participants.find((p) => p.id === id);
  return state.phase === "round" && finder && finder.group !== null && finder.found !== found
    ? withMember(state, id, (p) => ({ ...p, found }))
    : state;
}

/**
 * Each of `ids`' vector over the fields a diversity algorithm picked from `inputs`, or none for
 * random. The emcee reads it from a snapshot to say why Start is off, as the reducer does to refuse it.
 */
export function vectorsOf(
  inputs: ReadonlyArray<DataInput>,
  algorithm: Algorithm,
  ids: ReadonlyArray<ParticipantId>,
) {
  if (algorithm.by !== "diversity") {
    return new Map<ParticipantId, null>();
  }
  const datasets = inputs.map(({ id, source }) => ({ id, dataset: datasetOf(source, ids) }));
  return vectorsFor(datasets, algorithm.fields, ids);
}

/**
 * The next round: new groups for everyone here and ready, each group with its own cue, and anyone
 * gone forgotten. Lobby only, and does nothing while `startBlocker` or `algorithmBlocker` refuses it.
 */
function start(state: MatchmakingState, seed: number, present: Present): MatchmakingState {
  const ids = state.participants.filter((p) => present.has(p.id) && p.ready).map((p) => p.id);
  const { maxDistinct } = CUE_TYPES[state.config.cue];
  const vectors = vectorsOf(state.inputs, state.config.algorithm, ids);
  if (
    state.phase !== "lobby" ||
    (startBlocker(ids.length, state.config.grouping, maxDistinct) ??
      algorithmBlocker(state.config.algorithm, vectors)) !== null
  ) {
    return state;
  }
  const rng = seededRng(seed);
  const groups = match(ids, state.config, rng, vectors);
  const groupOf = new Map(groups.flatMap((members, g) => members.map((id) => [id, g] as const)));
  return {
    ...state,
    groups: assignCues(state.config.cue, groups.length, rng),
    participants: state.participants
      .filter((p) => present.has(p.id))
      .map((p) => ({ ...p, found: false, group: groupOf.get(p.id) ?? null })),
    phase: "round",
    round: state.round + 1,
    roundConfig: state.config,
  };
}

/** Back to the lobby: groups gone, everyone still here waiting, anyone gone forgotten. */
function toLobby(state: MatchmakingState, round: number, present: Present): MatchmakingState {
  return {
    ...state,
    groups: [],
    participants: state.participants
      .filter((p) => present.has(p.id))
      .map((p) => ({ ...p, found: false, group: null })),
    phase: "lobby",
    round,
    roundConfig: null,
  };
}

/** From a round, groups move on to the activity, keeping their cue; from the activity, back to the lobby. */
function moveOn(state: MatchmakingState, present: Present): MatchmakingState {
  switch (state.phase) {
    case "lobby":
      return state;
    case "round":
      return { ...state, phase: "activity" };
    case "activity":
      return toLobby(state, state.round, present);
  }
}

/** One step back: from the activity to its round, groups and ticks kept; from a round to the lobby, as if it hadn't started. */
function back(state: MatchmakingState, present: Present): MatchmakingState {
  switch (state.phase) {
    case "lobby":
      return state;
    case "round":
      return toLobby(state, state.round - 1, present);
    case "activity":
      return { ...state, phase: "round" };
  }
}

function emcee(
  state: MatchmakingState,
  action: EmceeAction,
  present: Present,
): Next<MatchmakingState> {
  switch (action.type) {
    case "config":
      return { state: { ...state, config: action.config } };
    case "inputs":
      return { state: { ...state, inputs: action.inputs } };
    case "sounds":
      return { state: { ...state, sounds: action.sounds } };
    case "start":
      return { state: start(state, action.seed, present) };
    case "moveOn":
      return { state: moveOn(state, present) };
    case "back":
      return { state: back(state, present) };
    case "reset":
      return { state: toLobby(state, 0, present), prune: true };
  }
}

function participant(
  state: MatchmakingState,
  from: ParticipantId,
  action: ParticipantAction,
): MatchmakingState {
  return action.type === "ready"
    ? withMember(state, from, (p) => ({ ...p, ready: true }))
    : setFound(state, from, action.found);
}

/**
 * The room's next state after `event`. Pure: the same state, event and room always give the same
 * result, and an event that doesn't apply returns `state` itself.
 */
function reduce(
  state: MatchmakingState,
  event: RoomEvent<MatchmakingTypes>,
  present: Present,
): Next<MatchmakingState> {
  switch (event.type) {
    case "joined":
      return { state: join(state, event.id) };
    case "left":
      return { state: leave(state, event.id) };
    case "timer":
      return { state };
    case "pruned":
      return {
        state: state.participants
          .filter((p) => !present.has(p.id))
          .reduce((next, p) => leave(next, p.id), state),
      };
    case "acted":
      return event.role === "emcee"
        ? emcee(state, event.action, present)
        : { state: participant(state, event.from, event.action) };
  }
}

function statusOf(state: MatchmakingState, p: Member): ParticipantStatus {
  if (!p.ready) {
    return "joined";
  }
  if (state.phase === "lobby") {
    return "waiting";
  }
  if (p.group === null) {
    return "late";
  }
  if (state.phase === "activity") {
    return "activity";
  }
  return p.found ? "found" : "matched";
}

/** A group's progress, counting only those here now. */
function progressOf(state: MatchmakingState, group: number, present: Present): GroupProgress {
  const members = state.participants.filter((p) => present.has(p.id) && p.group === group);
  return { found: members.filter((p) => p.found).length, size: members.length };
}

/** What participant `id`'s screen shows. Someone the room doesn't know is treated as just joined. */
export function viewFor(
  state: MatchmakingState,
  id: ParticipantId,
  present: Present,
): ParticipantView {
  const p = state.participants.find((candidate) => candidate.id === id);
  if (!p) {
    return { status: "joined" };
  }
  const status = statusOf(state, p);
  const cue = p.group === null ? undefined : state.groups[p.group];
  if (isGroupedStatus(status)) {
    return p.group !== null && cue
      ? { cue, group: progressOf(state, p.group, present), status }
      : { status: "late" };
  }
  return { status };
}

/** The whole room as the emcee and the front see it, leaving out anyone not here. */
export function snapshotOf(state: MatchmakingState, present: Present): RoomSnapshot {
  return {
    config: state.config,
    groups: state.groups.map((cue, g) => ({ cue, ...progressOf(state, g, present) })),
    inputs: state.inputs,
    participants: state.participants
      .filter((p) => present.has(p.id))
      .map((p) => ({ group: p.group, id: p.id, status: statusOf(state, p) })),
    phase: state.phase,
    round: state.round,
    roundConfig: state.roundConfig,
    sounds: state.sounds ?? DEFAULT_SOUNDS,
  };
}

/**
 * Matchmaking: the room splits into small groups at random, each group gets a cue (a colour, an
 * avatar, a birdsong or a vibration), and people find the others with the same one.
 */
export const matchmaking: Feature<MatchmakingTypes> = {
  name: "matchmaking",
  initial: {
    config: DEFAULT_CONFIG,
    groups: [],
    inputs: [],
    participants: [],
    phase: "lobby",
    round: 0,
    roundConfig: null,
  },
  actions: { participant: ParticipantActionSchema, emcee: EmceeActionSchema },
  reduce: (state, event, { present }) => reduce(state, event, present),
  views: {
    participant: (state, me, { present }) => ({
      me: viewFor(state, me, present),
      nextCue: state.config.cue,
      showFoundCount: state.config.showFoundCount,
    }),
    emcee: (state, { present }) => snapshotOf(state, present),
    front: (state, { present }) => snapshotOf(state, present),
  },
};
