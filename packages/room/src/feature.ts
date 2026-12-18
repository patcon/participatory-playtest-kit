import type { z } from "zod";

/**
 * Who a participant is, across reconnects, reloads and devices: the `pid` its screens connect
 * with, or the connection id when they send none. Not branded: it arrives as JSON object keys
 * and query strings, where a brand would only be a cast.
 */
export type ParticipantId = string;

/** The screens a feature renders. Only participants and the emcee can act; the front only shows. */
export type Role = "participant" | "emcee" | "front";
export type ActingRole = Exclude<Role, "front">;

/**
 * The types one feature is made of: its state, what each acting role can do, what each role sees,
 * and any streams: each channel's sample, a value a participant sends many times a second.
 */
export interface FeatureTypes {
  state: unknown;
  actions: { participant: unknown; emcee: unknown };
  views: { participant: unknown; emcee: unknown; front: unknown };
  /** By channel name, each channel's sample. */
  streams?: object;
}

/** A feature's stream channels, each to its sample's type; none when it declares no `streams`. */
export type StreamsOf<T extends FeatureTypes> = T extends {
  streams: infer S extends object;
}
  ? S
  : Record<never, never>;

/** One sample on one of `T`'s channels, as a sim's policy says it. */
export type StreamSample<T extends FeatureTypes> = {
  [C in keyof StreamsOf<T> & string]: { channel: C; value: StreamsOf<T>[C] };
}[keyof StreamsOf<T> & string];

/**
 * What the room tells a feature. A participant joins when its first screen connects and
 * leaves when its last one closes. `pruned` follows a `prune`: the feature forgets anyone not
 * in `present`.
 */
export type RoomEvent<T extends FeatureTypes> =
  | { type: "joined"; id: ParticipantId }
  | { type: "left"; id: ParticipantId }
  | { type: "pruned" }
  | {
      [R in ActingRole]: { type: "acted"; role: R; from: ParticipantId; action: T["actions"][R] };
    }[ActingRole];

/** What the room knows that a feature can read but doesn't own. */
export interface RoomContext {
  /** Participants with a screen connected now. */
  present: ReadonlySet<ParticipantId>;
}

/**
 * A feature's next state. `prune` asks the room to have the feature forget whoever isn't here:
 * the room sends `pruned` at once, then pings every participant, drops those that don't answer
 * (connections the runtime never saw close), and sends `pruned` again. A `pruned` can't prune.
 */
export interface Next<S> {
  state: S;
  prune?: boolean;
}

/**
 * One experience: pure, so it runs in the Worker, the browser and tests alike. The room owns
 * connections, identity, storage and the wire; the feature only folds events into state and
 * says what each screen shows.
 */
export interface Feature<T extends FeatureTypes> {
  /** The path segment its room is reached at, `/agents/<name>/<session>`. */
  name: string;
  initial: T["state"];
  actions: { [R in ActingRole]: z.ZodType<T["actions"][R]> };
  reduce(state: T["state"], event: RoomEvent<T>, room: RoomContext): Next<T["state"]>;
  views: {
    participant(state: T["state"], me: ParticipantId, room: RoomContext): T["views"]["participant"];
    emcee(state: T["state"], room: RoomContext): T["views"]["emcee"];
    front(state: T["state"], room: RoomContext): T["views"]["front"];
  };
  /**
   * A schema for each stream channel's sample. Only participants send samples; the room keeps each
   * one's latest per channel and passes changes on to the emcee and the front, never through
   * `reduce` or the views, and never saved.
   */
  streams?: { [C in keyof StreamsOf<T>]: z.ZodType<StreamsOf<T>[C]> };
}

const PRUNED = { type: "pruned" } as const;

/**
 * The state the room keeps after `event`: `reduce`'s, and when that asks to prune, `pruned`'s
 * straight after. `prune` is left set when the room should go on to ping. Pure, so a feature's
 * tests fold events the way its room does.
 */
export function applyEvent<T extends FeatureTypes>(
  feature: Feature<T>,
  state: T["state"],
  event: RoomEvent<T>,
  room: RoomContext,
): Next<T["state"]> {
  const next = feature.reduce(state, event, room);
  if (next.prune !== true || event.type === "pruned") {
    return { state: next.state };
  }
  return { state: feature.reduce(next.state, PRUNED, room).state, prune: true };
}
