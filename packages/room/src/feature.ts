import type { z } from "zod";

/**
 * Who a participant is, across reconnects, reloads and devices: the `pid` its screens connect
 * with, or the connection id when they send none. Not branded: it arrives as JSON object keys
 * and query strings, where a brand would only be a cast.
 */
export type ParticipantId = string;

/**
 * The screens a feature renders. Participants and the emcee act; the front only shows, unless its
 * feature gives it actions too.
 */
export type Role = "participant" | "emcee" | "front";

/** What `R` can do in `T`: never for a front its feature gives no actions. */
export type ActionOf<T extends FeatureTypes, R extends Role> = T["actions"][R & keyof T["actions"]];

/**
 * The types one feature is made of: its state, what each acting role can do, what each role sees,
 * any streams (each channel's sample, a value a participant sends many times a second), any host
 * streams (the same, sent by the emcee's and the front's screens), and any derived channels (each
 * one's value per participant, which the room computes from the participants' streams).
 */
export interface FeatureTypes {
  state: unknown;
  /** The front's only if the feature lets it act. */
  actions: { participant: unknown; emcee: unknown; front?: unknown };
  views: { participant: unknown; emcee: unknown; front: unknown };
  /** By channel name, each channel's sample. */
  streams?: object;
  /** By channel name, the sample of each channel the emcee and the front send on. Names apart from `streams`'. */
  hostStreams?: object;
  /** By channel name, each derived channel's value for one participant. Names apart from both streams'. */
  derived?: object;
}

/** A feature's stream channels, each to its sample's type; none when it declares no `streams`. */
export type StreamsOf<T extends FeatureTypes> = T extends {
  streams: infer S extends object;
}
  ? S
  : Record<never, never>;

/** The channels a feature's emcee and front send on, each to its sample's type; none when it declares no `hostStreams`. */
export type HostStreamsOf<T extends FeatureTypes> = T extends {
  hostStreams: infer H extends object;
}
  ? H
  : Record<never, never>;

/** The channels a screen in role `R` sends samples on: a participant's streams, or for the others, the host streams. */
export type SentBy<T extends FeatureTypes, R extends Role> = R extends "participant"
  ? StreamsOf<T>
  : HostStreamsOf<T>;

/** A feature's derived channels, each to its value's type; none when it declares no `derived`. */
export type DerivedOf<T extends FeatureTypes> = T extends {
  derived: infer D extends object;
}
  ? D
  : Record<never, never>;

/** Every channel the emcee and the front read: the streams, the host streams and the derived channels. */
export type ChannelsOf<T extends FeatureTypes> = StreamsOf<T> & HostStreamsOf<T> & DerivedOf<T>;

/** One sample as the room received it, with when it arrived (ms since the epoch). */
export interface TimedSample<V> {
  at: number;
  value: V;
}

/**
 * The room's recent samples on stream channels `S`, by channel and participant, oldest first: those
 * within the window, and the one before it, which says what the value was when the window opened.
 */
export type StreamHistory<S> = {
  readonly [C in keyof S]?: ReadonlyMap<ParticipantId, ReadonlyArray<TimedSample<S[C]>>>;
};

/** How the room computes one derived channel, whose value for a participant is a `V`. */
export interface Derivation<S, V> {
  /** The stream channels whose history `run` reads. Each is in the history it gets. */
  from: ReadonlyArray<keyof S & string>;
  /** How far back the history it gets goes, in ms. */
  windowMs: number;
  /** The least time between two runs, in ms. */
  everyMs: number;
  /**
   * Each participant's value now, or none for one that has none. Must be pure: the same history,
   * `now` and `previous` give the same result. `previous` is the last run's, without anyone who
   * has left since, so a feature can keep its values stable from one run to the next.
   */
  run(
    history: StreamHistory<S>,
    now: number,
    previous: ReadonlyMap<ParticipantId, V>,
  ): ReadonlyMap<ParticipantId, V>;
}

/**
 * A schema for each of `T`'s host streams. A name shared with a participants' stream makes this type
 * a message instead, so the feature's `hostStreams` doesn't compile.
 */
export type HostStreamSchemas<T extends FeatureTypes> = [
  keyof HostStreamsOf<T> & keyof StreamsOf<T>,
] extends [never]
  ? { [C in keyof HostStreamsOf<T>]: z.ZodType<HostStreamsOf<T>[C]> }
  : {
      "host streams can't share a stream channel's name": keyof HostStreamsOf<T> &
        keyof StreamsOf<T>;
    };

/**
 * How the room computes each of `T`'s derived channels. A name shared with a stream channel, a
 * participant's or a host's, makes this type a message instead, so the feature's `derive` doesn't
 * compile.
 */
export type Derivations<T extends FeatureTypes> = [
  keyof DerivedOf<T> & (keyof StreamsOf<T> | keyof HostStreamsOf<T>),
] extends [never]
  ? { [C in keyof DerivedOf<T>]: Derivation<StreamsOf<T>, DerivedOf<T>[C]> }
  : {
      "derived channels can't share a stream channel's name": keyof DerivedOf<T> &
        (keyof StreamsOf<T> | keyof HostStreamsOf<T>);
    };

/** One sample on one of `T`'s channels, as a sim's policy says it. */
export type StreamSample<T extends FeatureTypes> = {
  [C in keyof StreamsOf<T> & string]: { channel: C; value: StreamsOf<T>[C] };
}[keyof StreamsOf<T> & string];

/**
 * What the room tells a feature. A participant joins when its first screen connects and
 * leaves when its last one closes. `pruned` follows a `prune`: the feature forgets anyone not
 * in `present`. `timer` comes once the time the feature's `timerAt` asked for has passed.
 */
export type RoomEvent<T extends FeatureTypes> =
  | { type: "joined"; id: ParticipantId }
  | { type: "left"; id: ParticipantId }
  | { type: "pruned" }
  | { type: "timer" }
  | ActedEvent<T>;

/** An action from a screen in role `R`, checked against its schema; a front's only in a feature that lets it act. */
export type ActedEvent<T extends FeatureTypes, R extends Role = Role> = {
  [K in R]: { type: "acted"; role: K; from: ParticipantId; action: ActionOf<T, K> };
}[R];

/** What the room knows that a feature can read but doesn't own. */
export interface RoomContext {
  /** Participants with a screen connected now. */
  present: ReadonlySet<ParticipantId>;
  /** The room's clock, in ms since the epoch: when this event came, or this view was made. */
  now: number;
}

/**
 * What `reduce` can read besides: each stream channel's latest sample by participant, as of this
 * event, such as to save them; the participants' only, not the host streams'. Views don't get it, as
 * a sample sends no view.
 */
export interface EventContext<T extends FeatureTypes> extends RoomContext {
  latest: { readonly [C in keyof StreamsOf<T>]?: ReadonlyMap<ParticipantId, StreamsOf<T>[C]> };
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
  /** What a new room starts with, and where a room saved before the state had one of its keys gets it from. */
  initial: T["state"];
  /** A schema for each role's actions: the front's only, and then always, if `T` gives it actions. */
  actions: {
    participant: z.ZodType<ActionOf<T, "participant">>;
    emcee: z.ZodType<ActionOf<T, "emcee">>;
    front?: z.ZodType<ActionOf<T, "front">>;
  };
  reduce(state: T["state"], event: RoomEvent<T>, room: EventContext<T>): Next<T["state"]>;
  /**
   * When, on the room's clock, the feature next wants a `timer` event, read from its state after every
   * event; undefined for never. Changing the state so it says otherwise reschedules or cancels it.
   * `timer` can come late, if the room was down at that time, and comes once for each time asked.
   */
  timerAt?(state: T["state"]): number | undefined;
  views: {
    participant(state: T["state"], me: ParticipantId, room: RoomContext): T["views"]["participant"];
    emcee(state: T["state"], room: RoomContext): T["views"]["emcee"];
    front(state: T["state"], room: RoomContext): T["views"]["front"];
  };
  /**
   * A schema for each stream channel's sample. Only participants send these; the room keeps each
   * one's latest per channel and passes changes on to the emcee and the front, and to participants
   * on the channels `participantStreams` shares, never through `reduce` or the views, and never saved.
   */
  streams?: { [C in keyof StreamsOf<T>]: z.ZodType<StreamsOf<T>[C]> };
  /**
   * A schema for the sample of each channel the emcee's and the front's screens send on, such as where
   * one is pointing. Passed on as `streams`' are, but by the sending screen's connection id, so two
   * screens never overwrite each other, and forgotten once that screen closes.
   */
  hostStreams?: HostStreamSchemas<T>;
  /**
   * Channels the room computes from the history of the streams, each a value per participant, sent
   * to the emcee and the front alongside the samples. Never saved and never through `reduce`.
   */
  derive?: Derivations<T>;
  /**
   * The channels every participant reads too, such as each other's cursors, by the state now; none
   * when left out. Each one shared costs a frame per batch to every participant, so share only what
   * phones show. A change of state that shares more or fewer reaches them at once.
   */
  participantStreams?(state: T["state"]): ReadonlyArray<keyof ChannelsOf<T> & string>;
}

/**
 * `saved`, with what it lacks of `initial`'s own keys: a room saved before its feature had a setting
 * gets that setting's default. `saved` itself when it lacks none. What's nested in a key it has is
 * left as it is, since a feature may keep only part of a setting on purpose.
 */
export function withDefaults<S>(initial: S, saved: S): S {
  const whole = Object.assign({}, initial, saved);
  const had = Object.keys(Object.assign({}, saved));
  return Object.keys(whole).length === had.length ? saved : whole;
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
  room: EventContext<T>,
): Next<T["state"]> {
  const next = feature.reduce(state, event, room);
  if (next.prune !== true || event.type === "pruned") {
    return { state: next.state };
  }
  return { state: feature.reduce(next.state, PRUNED, room).state, prune: true };
}
