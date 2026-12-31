import { z } from "zod";
import { pokeStream } from "@workspace/room";
import type {
  ActedEvent,
  Feature,
  Next,
  ParticipantId,
  PokeStream,
  RoomContext,
  RoomEvent,
} from "@workspace/room";
import { DEFAULT_SOUNDS, SoundChoicesSchema } from "@workspace/room-sounds/settings";
import type { SoundChoices } from "@workspace/room-sounds/settings";
import { DEFAULT_SCRUB, PointerSchema, ScrubSchema, StepSchema } from "./scrub.ts";
import type { Pointer, Scrub, Step } from "./scrub.ts";
import { findCorners, flipped, placesOf, sameCorners, turned } from "./spread.ts";
import type { Corners, Place } from "./spread.ts";

export type { Corners, Scrub, Step };

/** A participant's 4-digit code, shown on their phone for a neighbour to enter. */
export type Code = string;

/** An undirected link between two neighbours, sorted so `a < b`. */
export type Link = readonly [ParticipantId, ParticipantId];

/** A link as one word, to look it up by. */
export const linkKey = ([a, b]: Link) => `${a}|${b}`;

/** What entering a code did: made a link, found one already there, was your own, or matched no one. */
export type Outcome = "linked" | "already" | "self" | "unknown";

/** A participant's last entry. `n` counts their entries, so a repeated outcome still reads as new. */
export interface Entry {
  code: Code;
  outcome: Outcome;
  n: number;
}

export interface SeatMapState {
  /** Issued on first join, and kept across leaves until a reset drops the absent. */
  codes: Record<ParticipantId, Code>;
  /** Codes handed out so far, so the next one is new. */
  issued: number;
  /** Unique, in the order made. */
  links: Array<Link>;
  entries: Record<ParticipantId, Entry>;
  /** Who's in the map's corners, and so which way round it is, once it's been spread out. */
  corners?: Corners;
  /** Who a press has found for the corners, until a front, which sees the map, says which way round. */
  found?: Corners;
  /** People who were away when the emcee cleared them from the front, until they're back. Their codes and links stay, but the map is laid out as if they had none. */
  cleared?: Array<ParticipantId>;
  /** Mapping if there's none, as in rooms stored before there were steps. */
  step?: Step;
  /** `DEFAULT_SCRUB` until the emcee changes it. */
  scrub?: Scrub;
  /** `DEFAULT_SOUNDS` until the emcee changes it. */
  sounds?: SoundChoices;
}

export const CodeSchema = z.string().regex(/^\d{4}$/);

export const ParticipantActionSchema = z.object({ type: z.literal("enter"), code: CodeSchema });
/** Spreading the map out, and turning it to match the real room: the emcee's say, and the front's. */
export const ArrangeActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("spread") }),
  z.object({ type: z.literal("flip"), axis: z.enum(["horizontal", "vertical"]) }),
  z.object({ type: z.literal("turn") }),
]);
/** A front's answer to `found`: those corners, the way round nearest where they're drawn. */
export const FaceActionSchema = z.object({
  type: z.literal("face"),
  corners: z.tuple([z.string(), z.string(), z.string(), z.string()]).readonly(),
});
export const FrontActionSchema = z.discriminatedUnion("type", [
  FaceActionSchema,
  ...ArrangeActionSchema.options,
]);
export const EmceeActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("reset") }),
  z.object({ type: z.literal("clear") }),
  z.object({ type: z.literal("step"), step: StepSchema }),
  z.object({ type: z.literal("scrub"), scrub: ScrubSchema }),
  z.object({ type: z.literal("sounds"), sounds: SoundChoicesSchema }),
  ...ArrangeActionSchema.options,
]);
export type ParticipantAction = z.infer<typeof ParticipantActionSchema>;
export type ArrangeAction = z.infer<typeof ArrangeActionSchema>;
export type FrontAction = z.infer<typeof FrontActionSchema>;
export type EmceeAction = z.infer<typeof EmceeActionSchema>;

export interface ParticipantView {
  code: Code | undefined;
  links: number;
  last: Entry | undefined;
  /** Only while scrubbing: what a phone does under the circle, and where on the map this one is, if it's on it. */
  scrubbing?: Scrub & { place: Place | undefined };
}

export interface FrontView {
  /** Everyone but those cleared. */
  nodes: Array<{ id: ParticipantId; present: boolean }>;
  /** Those between people shown: a cleared person's are kept, but not here. */
  links: Array<Link>;
  /** Undefined until the map's been spread out. */
  corners: Corners | undefined;
  /** Corners for this front to say which way round, if any. */
  found: Corners | undefined;
  /** Only while scrubbing. */
  scrub?: Scrub;
  /** The sounds for what happens in the room. */
  sounds: SoundChoices;
}

export interface EmceeView {
  nodes: Array<{ id: ParticipantId; code: Code; present: boolean; links: number }>;
  links: Array<Link>;
  corners: Corners | undefined;
  /** How many are away and still on the front. */
  inactive: number;
  step: Step;
  scrub: Scrub;
  sounds: SoundChoices;
}

export interface SeatMapTypes {
  state: SeatMapState;
  actions: { participant: ParticipantAction; emcee: EmceeAction; front: FrontAction };
  views: { participant: ParticipantView; emcee: EmceeView; front: FrontView };
  streams: PokeStream;
  /** Where each front has its circle. */
  hostStreams: { pointer: Pointer };
}

const CODES = 10_000;

/**
 * The `n`th code issued: an affine bijection mod 10000, so the first 10000 are all different and
 * look scattered, and `reduce` stays pure.
 */
export function nthCode(n: number): Code {
  return String((n * 7919 + 4271) % CODES).padStart(4, "0");
}

function linkOf(a: ParticipantId, b: ParticipantId): Link {
  return a < b ? [a, b] : [b, a];
}

function linksOf(links: ReadonlyArray<Link>, id: ParticipantId): number {
  return links.filter(([a, b]) => a === id || b === id).length;
}

function outcomeOf(
  links: ReadonlyArray<Link>,
  from: ParticipantId,
  owner: ParticipantId | undefined,
): Outcome {
  if (owner === undefined) {
    return "unknown";
  }
  if (owner === from) {
    return "self";
  }
  const [a, b] = linkOf(from, owner);
  return links.some(([x, y]) => x === a && y === b) ? "already" : "linked";
}

function enter(state: SeatMapState, from: ParticipantId, code: Code): SeatMapState {
  const owner = Object.keys(state.codes).find((id) => state.codes[id] === code);
  const outcome = outcomeOf(state.links, from, owner);
  const n = (state.entries[from]?.n ?? 0) + 1;
  return {
    ...state,
    links: outcome === "linked" ? [...state.links, linkOf(from, owner!)] : state.links,
    entries: { ...state.entries, [from]: { code, outcome, n } },
  };
}

/** The links between people on the front: without those of anyone cleared, who mustn't shape a map they aren't on. */
function shownLinks({ links, cleared = [] }: SeatMapState): Array<Link> {
  const hidden = new Set(cleared);
  return links.filter(([a, b]) => !hidden.has(a) && !hidden.has(b));
}

/**
 * Takes those away off the front. If that takes a corner of the map, or parts them, it's spread out
 * again among those left.
 */
function clear(state: SeatMapState, present: ReadonlySet<ParticipantId>): SeatMapState {
  const next = { ...state, cleared: Object.keys(state.codes).filter((id) => !present.has(id)) };
  const links = shownLinks(next);
  const lost = state.corners !== undefined && placesOf(links, state.corners).size === 0;
  return {
    ...next,
    corners: lost ? undefined : state.corners,
    found: lost || state.found ? findCorners(links) : undefined,
  };
}

/** Finds the map's corners, takes a front's word for which way round they are, or flips or turns them. */
function arrange(state: SeatMapState, action: ArrangeAction | FrontAction): SeatMapState {
  const { corners, found } = state;
  switch (action.type) {
    case "spread":
      return { ...state, found: findCorners(shownLinks(state)) };
    case "face":
      return found && sameCorners(found, action.corners)
        ? { ...state, corners: action.corners, found: undefined }
        : state;
    case "flip":
      return { ...state, corners: corners && flipped(corners, action.axis) };
    case "turn":
      return { ...state, corners: corners && turned(corners) };
  }
}

/** Forgets the codes, links and last entries of anyone not here, and any corners with one of theirs. */
function prune(state: SeatMapState, present: ReadonlySet<ParticipantId>): SeatMapState {
  const here = <V>(record: Record<ParticipantId, V>) =>
    Object.fromEntries(Object.entries(record).filter(([id]) => present.has(id)));
  const stillHere = (corners: Corners | undefined) =>
    corners?.every((id) => present.has(id)) ? corners : undefined;
  return {
    ...state,
    codes: here(state.codes),
    links: state.links.filter(([a, b]) => present.has(a) && present.has(b)),
    entries: here(state.entries),
    corners: stillHere(state.corners),
    found: stillHere(state.found),
    cleared: state.cleared?.filter((id) => present.has(id)),
  };
}

/**
 * The state to keep after an event. Scrubbing needs a map that's spread out, so asking for it without
 * corners is refused, and it ends once they're gone for good; while others are being found in place of
 * a corner that was cleared, it goes on.
 */
function settled(before: SeatMapState, next: SeatMapState): SeatMapState {
  const spread =
    next.corners !== undefined || (before.step === "scrubbing" && next.found !== undefined);
  return next.step === "scrubbing" && !spread ? { ...next, step: "mapping" } : next;
}

function byEmcee(
  state: SeatMapState,
  action: EmceeAction,
  present: ReadonlySet<ParticipantId>,
): Next<SeatMapState> {
  switch (action.type) {
    case "reset":
      return {
        state: {
          ...state,
          links: [],
          entries: {},
          corners: undefined,
          found: undefined,
          cleared: undefined,
        },
        prune: true,
      };
    case "clear":
      return { state: clear(state, present) };
    case "step":
      return { state: { ...state, step: action.step } };
    case "scrub":
      return { state: { ...state, scrub: action.scrub } };
    case "sounds":
      return { state: { ...state, sounds: action.sounds } };
    default:
      return { state: arrange(state, action) };
  }
}

const NO_PLACES: ReadonlyMap<ParticipantId, Place> = new Map();
/** The last map with these corners, and the links and the cleared it was made from. */
const maps = new WeakMap<
  Corners,
  Pick<SeatMapState, "links" | "cleared"> & { places: ReadonlyMap<ParticipantId, Place> }
>();

/** Everyone's place on the spread map, worked out only when it changes, as every phone's view asks at every event. */
function mapOf(state: SeatMapState): ReadonlyMap<ParticipantId, Place> {
  const { corners, links, cleared } = state;
  if (!corners) {
    return NO_PLACES;
  }
  const known = maps.get(corners);
  if (known?.links === links && known.cleared === cleared) {
    return known.places;
  }
  const places = placesOf(shownLinks(state), corners);
  maps.set(corners, { links, cleared, places });
  return places;
}

/** With the default of any setting newer than the room. */
const scrubOf = ({ scrub }: SeatMapState): Scrub => ({ ...DEFAULT_SCRUB, ...scrub });

/** Whether they're away, and still shown on the front. */
const inactive = (state: SeatMapState, { present }: RoomContext, id: ParticipantId) =>
  !present.has(id) && state.cleared?.includes(id) !== true;

function frontView(state: SeatMapState, room: RoomContext): FrontView {
  const { present } = room;
  return {
    nodes: Object.keys(state.codes)
      .filter((id) => present.has(id) || inactive(state, room, id))
      .map((id) => ({ id, present: present.has(id) })),
    links: shownLinks(state),
    corners: state.corners,
    found: state.found,
    sounds: state.sounds ?? DEFAULT_SOUNDS,
    ...(state.step === "scrubbing" && { scrub: scrubOf(state) }),
  };
}

function actedBy(
  state: SeatMapState,
  event: ActedEvent<SeatMapTypes>,
  present: ReadonlySet<ParticipantId>,
): Next<SeatMapState> {
  switch (event.role) {
    case "participant":
      return { state: enter(state, event.from, event.action.code) };
    case "emcee":
      return byEmcee(state, event.action, present);
    case "front":
      return { state: arrange(state, event.action) };
  }
}

function reduce(
  state: SeatMapState,
  event: RoomEvent<SeatMapTypes>,
  { present }: RoomContext,
): Next<SeatMapState> {
  switch (event.type) {
    case "joined":
      return event.id in state.codes
        ? { state: { ...state, cleared: state.cleared?.filter((id) => id !== event.id) } }
        : {
            state: {
              ...state,
              codes: { ...state.codes, [event.id]: nthCode(state.issued) },
              issued: state.issued + 1,
            },
          };
    case "left":
    case "timer":
      return { state };
    case "pruned":
      return { state: prune(state, present) };
    case "acted":
      return actedBy(state, event, present);
  }
}

export const seatMap: Feature<SeatMapTypes> = {
  name: "seat-map",
  initial: { codes: {}, issued: 0, links: [], entries: {} },
  actions: {
    participant: ParticipantActionSchema,
    emcee: EmceeActionSchema,
    front: FrontActionSchema,
  },
  streams: pokeStream,
  hostStreams: { pointer: PointerSchema },
  participantStreams: ({ step }) => (step === "scrubbing" ? ["pointer"] : []),
  reduce(state, event, room) {
    const next = reduce(state, event, room);
    return { ...next, state: settled(state, next.state) };
  },
  views: {
    participant: (state, me) => ({
      code: state.codes[me],
      links: linksOf(state.links, me),
      last: state.entries[me],
      ...(state.step === "scrubbing" && {
        scrubbing: { ...scrubOf(state), place: mapOf(state).get(me) },
      }),
    }),
    front: frontView,
    emcee: (state, room) => ({
      nodes: Object.entries(state.codes).map(([id, code]) => ({
        id,
        code,
        present: room.present.has(id),
        links: linksOf(state.links, id),
      })),
      links: shownLinks(state),
      corners: state.corners,
      inactive: Object.keys(state.codes).filter((id) => inactive(state, room, id)).length,
      step: state.step ?? "mapping",
      scrub: scrubOf(state),
      sounds: state.sounds ?? DEFAULT_SOUNDS,
    }),
  },
};
