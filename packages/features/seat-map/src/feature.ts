import { z } from "zod";
import { pokeStream } from "@workspace/room";
import type { Feature, ParticipantId, PokeStream, RoomContext } from "@workspace/room";
import { findCorners, flipped, turned } from "./spread.ts";
import type { Corners } from "./spread.ts";

export type { Corners };

/** A participant's 4-digit code, shown on their phone for a neighbour to enter. */
export type Code = string;

/** An undirected link between two neighbours, sorted so `a < b`. */
export type Link = readonly [ParticipantId, ParticipantId];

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
}

export const CodeSchema = z.string().regex(/^\d{4}$/);

export const ParticipantActionSchema = z.object({ type: z.literal("enter"), code: CodeSchema });
/** Spreading the map out, and turning it to match the real room: the emcee's say, and the front's. */
export const ArrangeActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("spread") }),
  z.object({ type: z.literal("flip"), axis: z.enum(["horizontal", "vertical"]) }),
  z.object({ type: z.literal("turn") }),
]);
export const EmceeActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("reset") }),
  ...ArrangeActionSchema.options,
]);
export type ParticipantAction = z.infer<typeof ParticipantActionSchema>;
export type ArrangeAction = z.infer<typeof ArrangeActionSchema>;
export type EmceeAction = z.infer<typeof EmceeActionSchema>;

export interface ParticipantView {
  code: Code | undefined;
  links: number;
  last: Entry | undefined;
}

export interface FrontView {
  nodes: Array<{ id: ParticipantId; present: boolean }>;
  links: Array<Link>;
  /** Undefined until the map's been spread out. */
  corners: Corners | undefined;
}

export interface EmceeView {
  nodes: Array<{ id: ParticipantId; code: Code; present: boolean; links: number }>;
  links: Array<Link>;
  corners: Corners | undefined;
}

export interface SeatMapTypes {
  state: SeatMapState;
  actions: { participant: ParticipantAction; emcee: EmceeAction; front: ArrangeAction };
  views: { participant: ParticipantView; emcee: EmceeView; front: FrontView };
  streams: PokeStream;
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

/** Spreads the map out, or flips or turns it once it has been. */
function arrange(corners: Corners | undefined, links: ReadonlyArray<Link>, action: ArrangeAction) {
  switch (action.type) {
    case "spread":
      return findCorners(links, corners) ?? corners;
    case "flip":
      return corners && flipped(corners, action.axis);
    case "turn":
      return corners && turned(corners);
  }
}

/** Forgets the codes, links and last entries of anyone not here, and the corners if one was theirs. */
function prune(state: SeatMapState, present: ReadonlySet<ParticipantId>): SeatMapState {
  const here = <V>(record: Record<ParticipantId, V>) =>
    Object.fromEntries(Object.entries(record).filter(([id]) => present.has(id)));
  return {
    ...state,
    codes: here(state.codes),
    links: state.links.filter(([a, b]) => present.has(a) && present.has(b)),
    entries: here(state.entries),
    corners: state.corners?.every((id) => present.has(id)) ? state.corners : undefined,
  };
}

function frontView(state: SeatMapState, { present }: RoomContext): FrontView {
  return {
    nodes: Object.keys(state.codes).map((id) => ({ id, present: present.has(id) })),
    links: state.links,
    corners: state.corners,
  };
}

export const seatMap: Feature<SeatMapTypes> = {
  name: "seat-map",
  initial: { codes: {}, issued: 0, links: [], entries: {} },
  actions: {
    participant: ParticipantActionSchema,
    emcee: EmceeActionSchema,
    front: ArrangeActionSchema,
  },
  streams: pokeStream,
  reduce(state, event, { present }) {
    switch (event.type) {
      case "joined":
        return event.id in state.codes
          ? { state }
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
        if (event.role === "participant") {
          return { state: enter(state, event.from, event.action.code) };
        }
        if (event.action.type === "reset") {
          return { state: { ...state, links: [], entries: {}, corners: undefined }, prune: true };
        }
        return {
          state: { ...state, corners: arrange(state.corners, state.links, event.action) },
        };
    }
  },
  views: {
    participant: (state, me) => ({
      code: state.codes[me],
      links: linksOf(state.links, me),
      last: state.entries[me],
    }),
    front: frontView,
    emcee: (state, { present }) => ({
      nodes: Object.entries(state.codes).map(([id, code]) => ({
        id,
        code,
        present: present.has(id),
        links: linksOf(state.links, id),
      })),
      links: state.links,
      corners: state.corners,
    }),
  },
};
