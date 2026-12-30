import { Agent, callable, getCurrentAgent } from "agents";
import type { Connection, ConnectionContext, WSMessage } from "agents";
import { z } from "zod";
import { DerivedChannels } from "./derive.ts";
import type { AnyDerivation } from "./derive.ts";
import { applyEvent, withDefaults } from "./feature.ts";
import type {
  ActedEvent,
  ActionOf,
  EventContext,
  Feature,
  FeatureTypes,
  ParticipantId,
  Role,
  RoomContext,
  RoomEvent,
} from "./feature.ts";
import { ConnectQuery, PONG, RoleSchema, parseSample } from "./protocol.ts";
import type { ServerMessage, StreamMessage } from "./protocol.ts";

/** How long after a prune's ping a participant has to answer before it's dropped. */
const PONG_WINDOW_S = 3;

/** The most often stream changes go out: each batch holds what changed since the last. */
const STREAM_BATCH_MS = 50;

/**
 * What the room keeps on each connection, so it outlasts the room sleeping. Read back through the
 * schema: a connection that failed its query has none.
 */
const Screen = z.object({
  role: RoleSchema,
  pid: z.string(),
  /** Pinged by a prune and not yet answered. */
  pinged: z.boolean(),
  /** Closed by the room for not answering; its leaving is already told. */
  dropped: z.boolean(),
  /** Asked for no views. Optional, so connections from before it still parse. */
  views: z.literal("none").optional(),
  /** Asked for no streams. */
  streams: z.literal("none").optional(),
  /**
   * This screen's latest sample on each channel it sends on, and when it arrived. Kept here, not in
   * memory, so a room that sleeps still knows a phone held still: phones send only on change.
   */
  samples: z.record(z.string(), z.object({ value: z.unknown(), at: z.number() })).optional(),
});
type Screen = z.infer<typeof Screen>;
type Samples = StreamMessage["samples"];

/** Stream changes not yet sent: who left, then the latest samples since, by channel and sender. */
interface PendingStream {
  samples: Samples;
  /** Participants, whom the derived channels must drop too. */
  left: Set<ParticipantId>;
  /** The emcee's and the front's screens, by connection id. */
  hostsLeft: Set<string>;
}

/** Who sends samples: the participants, on `streams`, or the emcee and the front (`host`), on `hostStreams`. */
type Side = "participant" | "host";

const sideOf = ({ role }: Screen): Side => (role === "participant" ? "participant" : "host");

function screenOf(connection: Connection): Screen | undefined {
  return Screen.safeParse(connection.state).data;
}

/** Who a screen's samples are under: its participant, or for the emcee and the front, its own connection. */
function senderOf(connection: Connection, screen: Screen): string {
  return screen.role === "participant" ? screen.pid : connection.id;
}

/** Whether a screen gets stream frames; a participant still only for the channels its feature shares. */
function readsStreams({ views, streams }: Screen): boolean {
  return views !== "none" && streams !== "none";
}

/** What `featureRoom` returns: an Agent class to export, or to extend, as the feature's Durable Object. */
export type FeatureRoomClass<T extends FeatureTypes> = new (
  ...args: ConstructorParameters<typeof Agent<Cloudflare.Env, T["state"]>>
) => Agent<Cloudflare.Env, T["state"]> & {
  act(action: unknown): void;
  sweep(): void;
};

/**
 * The Durable Object class for `feature`: one room per session. It holds the feature's state with
 * `setState`, which saves it, but sends no Agents state frames; each screen gets its own view
 * instead. Live sockets are the source of truth for who's here.
 */
export function featureRoom<T extends FeatureTypes>(feature: Feature<T>): FeatureRoomClass<T> {
  const streams: Record<Side, Partial<Record<string, z.ZodType>>> = {
    participant: feature.streams ?? {},
    // `HostStreamSchemas<T>` is a message only for a feature that doesn't compile.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    host: (feature.hostStreams ?? {}) as Partial<Record<string, z.ZodType>>,
  };
  const streaming = feature.streams !== undefined || feature.hostStreams !== undefined;
  // `Derivations<T>` names each derivation's types; the room only passes values through them.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const derive = feature.derive as Record<string, AnyDerivation> | undefined;

  /** A screen's frame as samples on the channels its side sends on, each value parsed; those that don't parse are left out. */
  function streamSamples(
    side: Side,
    message: WSMessage,
  ): Array<{ channel: string; value: unknown }> {
    return Object.entries(parseSample(message)?.samples ?? {}).flatMap(([channel, value]) => {
      const parsed = streams[side][channel]?.safeParse(value);
      return parsed?.success ? [{ channel, value: parsed.data }] : [];
    });
  }

  /** The channels participants read, by `state`. */
  function sharedChannels(state: T["state"]): ReadonlyArray<string> {
    return feature.participantStreams?.(state) ?? [];
  }

  const schemas: { [R in Role]?: z.ZodType<ActionOf<T, R>> } = feature.actions;

  /** `action` from a screen in `role`, checked against what that role may do; a front acts only if its feature lets it. */
  function acted<R extends Role>(role: R, from: ParticipantId, action: unknown): ActedEvent<T, R> {
    const schema = schemas[role];
    if (!schema) {
      throw new Error("This screen can't act.");
    }
    const parsed = schema.safeParse(action);
    if (!parsed.success) {
      throw new Error(`Not a ${role} action: ${z.prettifyError(parsed.error)}`);
    }
    return { type: "acted", role, from, action: parsed.data };
  }

  class FeatureRoom extends Agent<Cloudflare.Env, T["state"]> {
    override initialState = feature.initial;

    /** Stream changes since the last batch went out. */
    #pending: PendingStream = noChanges();
    #batch: ReturnType<typeof setTimeout> | undefined;
    /** Made on first use, by `#derivedChannels`; lost when the room sleeps. */
    #derived: DerivedChannels | undefined;
    /** A batch to come once a derived channel skipped with unread samples is due. */
    #rerun: ReturnType<typeof setTimeout> | undefined;
    /** Connections already logged for sending a frame the room ignores, so a bad stream logs once. */
    #ignored = new Set<string>();
    /**
     * The last view frame each socket was sent, so one that hasn't changed isn't sent again. By socket,
     * not connection id, as a screen that reconnects keeps its id and needs its view. In memory: after
     * the room sleeps, each screen is sent its view once more.
     */
    #shown = new WeakMap<Connection, string>();
    /** The timer the feature asked for last, and when it's for. In memory: `onStart` sets it again. */
    #timer: { at: number; handle: ReturnType<typeof setTimeout> } | undefined;

    override onStart(): void {
      const state = withDefaults(feature.initial, this.state);
      if (state !== this.state) {
        this.setState(state);
      }
      this.#setTimer();
    }

    /** Views replace state sync, so no identity or state frames. */
    override shouldSendProtocolMessages(): boolean {
      return false;
    }

    override onConnect(connection: Connection, ctx: ConnectionContext): void {
      const query = ConnectQuery.safeParse(
        Object.fromEntries(new URL(ctx.request.url).searchParams),
      );
      if (!query.success) {
        // Never close with 1008 or 4000-4999: the agents client treats those as final.
        console.error(`${feature.name}: untracked connection, bad query`, ctx.request.url);
        return;
      }
      const { role, views, streams: reads } = query.data;
      const pid = query.data.pid ?? connection.id;
      connection.setState({ role, pid, pinged: false, dropped: false, views, streams: reads });
      // A reconnect can briefly hold two sockets for one participant: it joins only once.
      if (role === "participant" && this.#screensOf(pid) === 1) {
        this.#apply({ type: "joined", id: pid });
      } else {
        this.#sendViews([connection]);
      }
      this.#sendWhole([connection]);
    }

    override onClose(connection: Connection): void {
      // Answer the close frame; workerd leaves the handshake to us.
      if (connection.readyState !== WebSocket.READY_STATE_CLOSED) {
        connection.close();
      }
      const screen = screenOf(connection);
      if (screen?.role === "participant" && !screen.dropped) {
        if (this.#screensOf(screen.pid) === 0) {
          this.#apply({ type: "left", id: screen.pid });
        }
        this.#restream("participant", screen.pid);
      }
      if (screen?.role !== "participant" && screen?.samples) {
        this.#restream("host", connection.id);
      }
    }

    override onMessage(connection: Connection, message: WSMessage): void {
      const screen = screenOf(connection);
      if (!screen) {
        return;
      }
      if (message === PONG) {
        connection.setState({ ...screen, pinged: false });
        return;
      }
      const side = sideOf(screen);
      const samples = streamSamples(side, message);
      if (samples.length === 0) {
        this.#logIgnored(connection, screen, message);
        return;
      }
      const at = Date.now();
      const timed = Object.fromEntries(
        samples.map(({ channel, value }) => [channel, { value, at }]),
      );
      if (side === "participant") {
        // Before they're on the connection, which a first use of the derived channels starts from.
        const derived = this.#derivedChannels();
        for (const [channel, sample] of Object.entries(timed)) {
          derived?.record(channel, screen.pid, sample);
        }
      }
      const sender = senderOf(connection, screen);
      connection.setState({ ...screen, samples: { ...screen.samples, ...timed } });
      this.#queue((pending) => {
        for (const { channel, value } of samples) {
          (pending.samples[channel] ??= {})[sender] = value;
        }
      });
    }

    /** Logs a frame the room ignores, once per connection. */
    #logIgnored(connection: Connection, screen: Screen, message: WSMessage): void {
      if (!this.#ignored.has(connection.id)) {
        this.#ignored.add(connection.id);
        console.error(`${feature.name}: ignored a frame from a ${screen.role}`, message);
      }
    }

    /** Every action, from any acting screen, checked against what its role may do. */
    act(action: unknown): void {
      const { connection } = getCurrentAgent();
      const screen = connection && screenOf(connection);
      if (!screen) {
        throw new Error("This screen can't act.");
      }
      this.#apply(acted(screen.role, screen.pid, action));
    }

    /** Drops the participants that didn't answer the last prune's ping, then prunes again. Run by the room's schedule. */
    sweep(): void {
      const gone = new Set<ParticipantId>();
      for (const { connection, screen } of this.#live()) {
        if (screen.role === "participant" && screen.pinged) {
          connection.setState({ ...screen, dropped: true });
          connection.close(1001, "no answer to ping");
          gone.add(screen.pid);
        }
      }
      for (const pid of gone) {
        if (this.#screensOf(pid) === 0) {
          this.#apply({ type: "left", id: pid });
        }
        this.#restream("participant", pid);
      }
      this.#apply({ type: "pruned" });
    }

    #apply(event: RoomEvent<T>): void {
      const before = sharedChannels(this.state).join();
      const next = applyEvent(feature, this.state, event, this.#eventContext());
      this.setState(next.state);
      this.#setTimer();
      if (next.prune) {
        this.#ping();
      }
      this.#sendViews([...this.#live()].map(({ connection }) => connection));
      if (sharedChannels(this.state).join() !== before) {
        this.#sendWhole(this.#readers("participant"));
      }
    }

    /**
     * Sets the timer for the feature's `timerAt`, dropping one set for another time. A time already
     * set, or already gone off, isn't set again, so a feature that keeps asking for it can't spin.
     */
    #setTimer(): void {
      const at = feature.timerAt?.(this.state);
      if (at === this.#timer?.at) {
        return;
      }
      if (this.#timer) {
        clearTimeout(this.#timer.handle);
      }
      this.#timer =
        at === undefined
          ? undefined
          : { at, handle: setTimeout(() => this.#apply({ type: "timer" }), at - Date.now()) };
    }

    #ping(): void {
      const ping = JSON.stringify({ type: "room.ping" } satisfies ServerMessage);
      for (const { connection, screen } of this.#live()) {
        if (screen.role === "participant") {
          connection.setState({ ...screen, pinged: true });
          connection.send(ping);
        }
      }
      void this.schedule(PONG_WINDOW_S, "sweep");
    }

    /** Sends each of `connections` its view, unless that's the one it has. */
    #sendViews(connections: Iterable<Connection>): void {
      const room = this.#context();
      const shared = {
        emcee: frame(feature.views.emcee(this.state, room)),
        front: frame(feature.views.front(this.state, room)),
      };
      for (const connection of connections) {
        const screen = screenOf(connection);
        if (!screen || screen.views === "none") {
          continue;
        }
        const view =
          screen.role === "participant"
            ? frame(feature.views.participant(this.state, screen.pid, room))
            : shared[screen.role];
        if (view !== this.#shown.get(connection)) {
          connection.send(view);
          this.#shown.set(connection, view);
        }
      }
    }

    /**
     * After one of `sender`'s screens closes: its samples are forgotten, then its remaining screens'
     * newest sent again, so what's shown for it stays its newest across the screens still open: a
     * participant's other devices, or a host's own socket that has already reopened. After a
     * participant's last, its history goes too.
     */
    #restream(side: Side, sender: string): void {
      if (!streaming) {
        return;
      }
      if (side === "participant" && this.#screensOf(sender) === 0) {
        this.#derived?.forget(sender);
      }
      const remaining = this.#newest(side, sender);
      this.#queue((pending) => {
        for (const bySender of Object.values(pending.samples)) {
          delete bySender[sender];
        }
        (side === "participant" ? pending.left : pending.hostsLeft).add(sender);
        for (const [channel, bySender] of Object.entries(remaining)) {
          (pending.samples[channel] ??= {})[sender] = bySender[sender];
        }
      });
    }

    /**
     * Records a stream change, and sends the batch it joins at most STREAM_BATCH_MS from now, with
     * the derived channels that are due run just before. A channel not yet due when samples it
     * reads came in gets a batch of its own once it is, so only a stream change leads to a run: a
     * room where nothing moves doesn't recompute.
     */
    #queue(change: (pending: PendingStream) => void): void {
      change(this.#pending);
      if (this.#batch !== undefined) {
        return;
      }
      this.#batch = setTimeout(() => {
        this.#batch = undefined;
        this.#sendBatch();
      }, STREAM_BATCH_MS);
    }

    /** Runs the derived channels that are due and sends what changed since the last batch to the screens showing streams. */
    #sendBatch(): void {
      const { samples, left, hostsLeft } = this.#pending;
      this.#pending = noChanges();
      const derived = this.#derivedChannels()?.run(Date.now(), this.#context().present, left);
      this.#rerunIn(derived?.dueIn);
      const batch = streamOf(
        { ...samples, ...derived?.values },
        [...left, ...hostsLeft],
        derived?.cleared ?? {},
      );
      if (batch === undefined) {
        return;
      }
      sendAll(this.#readers("host"), batch);
      const shared = sharedChannels(this.state);
      if (shared.length > 0) {
        sendAll(this.#readers("participant"), onlyChannels(batch, shared));
      }
    }

    /** The open screens on `side` that read streams. */
    #readers(side: Side): Array<Connection> {
      return [...this.#live()].flatMap(({ connection, screen }) =>
        sideOf(screen) === side && readsStreams(screen) ? [connection] : [],
      );
    }

    /**
     * Everything each of `connections` reads now, to replace what it had: after it connects, and
     * for participants when what their feature shares with them changes.
     */
    #sendWhole(connections: Iterable<Connection>): void {
      if (!streaming) {
        return;
      }
      const everything = {
        ...this.#newest("participant"),
        ...this.#newest("host"),
        ...this.#derivedChannels()?.current(),
      };
      const shared = sharedChannels(this.state);
      for (const connection of connections) {
        const screen = screenOf(connection);
        if (!screen || !readsStreams(screen)) {
          continue;
        }
        if (screen.role !== "participant") {
          sendAll([connection], { samples: everything, left: [], whole: true });
        } else if (feature.participantStreams) {
          sendAll([connection], { samples: only(everything, shared), left: [], whole: true });
        }
      }
    }

    /** Queues an empty change `dueIn` ms from now, so a channel skipped with unread samples runs once due. */
    #rerunIn(dueIn: number | undefined): void {
      if (dueIn === undefined || this.#rerun !== undefined) {
        return;
      }
      this.#rerun = setTimeout(() => {
        this.#rerun = undefined;
        this.#queue(() => {});
      }, dueIn);
    }

    /** Each of `side`'s senders' newest sample per channel across its open screens; only `only`'s, if given. */
    #newest(side: Side, only?: string): Samples {
      const newest: Record<string, Record<string, { value: unknown; at: number }>> = {};
      for (const { connection, screen } of this.#live()) {
        const sender = senderOf(connection, screen);
        if (sideOf(screen) !== side || (only !== undefined && sender !== only)) {
          continue;
        }
        for (const [channel, sample] of Object.entries(screen.samples ?? {})) {
          const bySender = (newest[channel] ??= {});
          if ((bySender[sender]?.at ?? -Infinity) <= sample.at) {
            bySender[sender] = sample;
          }
        }
      }
      return Object.fromEntries(
        Object.entries(newest).map(([channel, bySender]) => [
          channel,
          Object.fromEntries(Object.entries(bySender).map(([id, { value }]) => [id, value])),
        ]),
      );
    }

    /**
     * The feature's derived channels, or undefined when it has none. Their history is in memory,
     * so after the room sleeps they start again from each screen's last sample on its connection.
     */
    #derivedChannels(): DerivedChannels | undefined {
      if (derive === undefined || this.#derived !== undefined) {
        return this.#derived;
      }
      const derived = new DerivedChannels(derive);
      const kept = [...this.#live()].flatMap(({ screen }) =>
        screen.role === "participant"
          ? Object.entries(screen.samples ?? {}).map(([channel, sample]) => ({
              channel,
              screen,
              sample,
            }))
          : [],
      );
      for (const { channel, screen, sample } of kept.toSorted(
        (a, b) => a.sample.at - b.sample.at,
      )) {
        derived.record(channel, screen.pid, sample);
      }
      this.#derived = derived;
      return derived;
    }

    #context(): RoomContext {
      const present = new Set<ParticipantId>();
      for (const { screen } of this.#live()) {
        if (screen.role === "participant") {
          present.add(screen.pid);
        }
      }
      return { present, now: Date.now() };
    }

    /** `#context`, and the participants' latest samples, gathered only if the feature reads them. */
    #eventContext(): EventContext<T> {
      const newest = () => this.#newest("participant");
      return {
        ...this.#context(),
        get latest() {
          const byChannel = Object.entries(newest()).map(([channel, byPid]) => [
            channel,
            new Map(Object.entries(byPid)),
          ]);
          // Each sample was parsed against its channel's schema when it came in.
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          return Object.fromEntries(byChannel) as EventContext<T>["latest"];
        },
      };
    }

    #screensOf(pid: ParticipantId): number {
      return [...this.#live()].filter(
        ({ screen }) => screen.role === "participant" && screen.pid === pid,
      ).length;
    }

    /** Open sockets that passed the connect query. */
    *#live(): Generator<{ connection: Connection; screen: Screen }> {
      for (const connection of this.getConnections()) {
        const screen = screenOf(connection);
        if (screen && connection.readyState === WebSocket.READY_STATE_OPEN) {
          yield { connection, screen };
        }
      }
    }
  }
  // What `@callable()` does, without decorator syntax that whatever loads this would have to transform:
  // it records the method and ignores the context.
  /* oxlint-disable typescript/unbound-method, typescript/no-unsafe-type-assertion */
  callable()(FeatureRoom.prototype.act, {} as ClassMethodDecoratorContext);
  /* oxlint-enable typescript/unbound-method, typescript/no-unsafe-type-assertion */
  return FeatureRoom;
}

function frame(view: unknown): string {
  return JSON.stringify({ type: "room.view", view } satisfies ServerMessage);
}

type Stream = Omit<StreamMessage, "type">;

/** Sends `stream` to each of `connections`, made into a frame once; nothing if it holds nothing new. */
function sendAll(connections: ReadonlyArray<Connection>, stream: Stream | undefined): void {
  if (stream === undefined || connections.length === 0) {
    return;
  }
  const message = JSON.stringify({ type: "room.stream", ...stream } satisfies ServerMessage);
  for (const connection of connections) {
    connection.send(message);
  }
}

/** `stream`'s part on `channels`; undefined when that holds nothing. */
function onlyChannels(
  { samples, left, cleared = {} }: Stream,
  channels: ReadonlyArray<string>,
): Stream | undefined {
  return streamOf(only(samples, channels), left, only(cleared, channels));
}

/** Of `byChannel`, only `channels`. */
function only<V>(byChannel: Record<string, V>, channels: ReadonlyArray<string>): Record<string, V> {
  return Object.fromEntries(
    Object.entries(byChannel).filter(([channel]) => channels.includes(channel)),
  );
}

/** A stream batch of `samples`, `left` and `cleared`, that left out when empty; undefined when it holds nothing. */
function streamOf(
  samples: Samples,
  left: ReadonlyArray<string>,
  cleared: NonNullable<Stream["cleared"]>,
): Stream | undefined {
  const clears = Object.keys(cleared).length > 0;
  if (Object.keys(samples).length === 0 && left.length === 0 && !clears) {
    return undefined;
  }
  return { samples, left: [...left], ...(clears && { cleared }) };
}

function noChanges(): PendingStream {
  return { samples: {}, left: new Set<ParticipantId>(), hostsLeft: new Set<string>() };
}

/** `/agents/<feature>/<session>[/...]`. */
function routeOf(feature: { name: string }): RegExp {
  return new RegExp(`^/agents/${feature.name}/([^/]+)(?:/|$)`);
}

/**
 * Forward a socket request to the feature's room for its session, or return null when the path
 * isn't that feature's. The Worker passes its own namespace, e.g. `ctx.exports.Counter`.
 */
export function routeRoom<R extends Rpc.DurableObjectBranded>(
  request: Request,
  feature: { name: string },
  rooms: DurableObjectNamespace<R>,
): Promise<Response> | null {
  const session = routeOf(feature).exec(new URL(request.url).pathname)?.[1];
  return session === undefined ? null : rooms.getByName(decodeURIComponent(session)).fetch(request);
}
