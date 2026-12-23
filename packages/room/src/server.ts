import { Agent, callable, getCurrentAgent } from "agents";
import type { Connection, ConnectionContext, WSMessage } from "agents";
import { z } from "zod";
import { DerivedChannels } from "./derive.ts";
import type { AnyDerivation, DerivedChanges } from "./derive.ts";
import { applyEvent } from "./feature.ts";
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
  /**
   * A participant's latest sample on each stream channel, and when it arrived. Kept here, not in
   * memory, so a room that sleeps still knows a phone held still: phones send only on change.
   */
  samples: z.record(z.string(), z.object({ value: z.unknown(), at: z.number() })).optional(),
});
type Screen = z.infer<typeof Screen>;
type Samples = StreamMessage["samples"];

/** Stream changes not yet sent: who left, then the latest samples since, by channel and pid. */
interface PendingStream {
  samples: Samples;
  left: Set<ParticipantId>;
}

function screenOf(connection: Connection): Screen | undefined {
  return Screen.safeParse(connection.state).data;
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
  const streams: Partial<Record<string, z.ZodType>> = feature.streams ?? {};
  const streaming = feature.streams !== undefined;
  // `Derivations<T>` names each derivation's types; the room only passes values through them.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const derive = feature.derive as Record<string, AnyDerivation> | undefined;

  /** A participant's frame as a sample on one of the feature's stream channels, its value parsed; undefined if it isn't one. */
  function streamSample(message: WSMessage): { channel: string; value: unknown } | undefined {
    const sample = parseSample(message);
    const parsed = sample && streams[sample.channel]?.safeParse(sample.value);
    return sample && parsed?.success ? { channel: sample.channel, value: parsed.data } : undefined;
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
    /** The wake the feature asked for last, and its timer until it goes off. In memory: `onStart` sets it again. */
    #wake: { at: number; timer: ReturnType<typeof setTimeout> } | undefined;

    override onStart(): void {
      this.#scheduleWake();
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
      const { role, views } = query.data;
      const pid = query.data.pid ?? connection.id;
      connection.setState({ role, pid, pinged: false, dropped: false, views });
      // A reconnect can briefly hold two sockets for one participant: it joins only once.
      if (role === "participant" && this.#screensOf(pid) === 1) {
        this.#apply({ type: "joined", id: pid });
      } else {
        this.#sendViews([connection]);
      }
      if (streaming && role !== "participant" && views !== "none") {
        const samples = { ...this.#newest(), ...this.#derivedChannels()?.current() };
        connection.send(streamFrame({ samples, left: [] }));
      }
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
        this.#restream(screen.pid);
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
      const sample = screen.role === "participant" ? streamSample(message) : undefined;
      if (!sample) {
        this.#logIgnored(connection, screen, message);
        return;
      }
      const timed = { value: sample.value, at: Date.now() };
      // Before it's on the connection, which a first use of the derived channels starts from.
      this.#derivedChannels()?.record(sample.channel, screen.pid, timed);
      connection.setState({ ...screen, samples: { ...screen.samples, [sample.channel]: timed } });
      this.#queue((pending) => {
        (pending.samples[sample.channel] ??= {})[screen.pid] = sample.value;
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
        this.#restream(pid);
      }
      this.#apply({ type: "pruned" });
    }

    #apply(event: RoomEvent<T>): void {
      const next = applyEvent(feature, this.state, event, this.#eventContext());
      this.setState(next.state);
      this.#scheduleWake();
      if (next.prune) {
        this.#ping();
      }
      this.#sendViews([...this.#live()].map(({ connection }) => connection));
    }

    /**
     * Sets the timer for the feature's `wakeAt`, dropping one set for another time. A time already
     * set, or already woken for, isn't set again, so a feature that keeps asking for it can't spin.
     */
    #scheduleWake(): void {
      const at = feature.wakeAt?.(this.state);
      if (at === this.#wake?.at) {
        return;
      }
      clearTimeout(this.#wake?.timer);
      this.#wake =
        at === undefined
          ? undefined
          : { at, timer: setTimeout(() => this.#apply({ type: "woke" }), at - Date.now()) };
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

    #sendViews(connections: Iterable<Connection>): void {
      const room = this.#context();
      const shared = {
        emcee: frame(feature.views.emcee(this.state, room)),
        front: frame(feature.views.front(this.state, room)),
      };
      for (const connection of connections) {
        const screen = screenOf(connection);
        if (screen && screen.views !== "none") {
          connection.send(
            screen.role === "participant"
              ? frame(feature.views.participant(this.state, screen.pid, room))
              : shared[screen.role],
          );
        }
      }
    }

    /**
     * After one of `pid`'s screens closes: its samples are forgotten, then its remaining screens'
     * newest sent again, so what's shown for it stays its newest across the screens still open.
     * After its last, its history goes too.
     */
    #restream(pid: ParticipantId): void {
      if (!streaming) {
        return;
      }
      if (this.#screensOf(pid) === 0) {
        this.#derived?.forget(pid);
      }
      const remaining = this.#newest(pid);
      this.#queue((pending) => {
        for (const byPid of Object.values(pending.samples)) {
          delete byPid[pid];
        }
        pending.left.add(pid);
        for (const [channel, byPid] of Object.entries(remaining)) {
          (pending.samples[channel] ??= {})[pid] = byPid[pid];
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
      const { samples, left } = this.#pending;
      this.#pending = noChanges();
      const derived = this.#derivedChannels()?.run(Date.now(), this.#context().present, left);
      this.#rerunIn(derived?.dueIn);
      const batch = streamBatch(samples, left, derived);
      if (batch === undefined) {
        return;
      }
      const frame = streamFrame(batch);
      for (const { connection, screen } of this.#live()) {
        if (screen.role !== "participant" && screen.views !== "none") {
          connection.send(frame);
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

    /** Each participant's newest sample per channel across its open screens; only `pid`'s, if given. */
    #newest(pid?: ParticipantId): Samples {
      const newest: Record<string, Record<ParticipantId, { value: unknown; at: number }>> = {};
      for (const { screen } of this.#live()) {
        if (screen.role !== "participant" || (pid !== undefined && screen.pid !== pid)) {
          continue;
        }
        for (const [channel, sample] of Object.entries(screen.samples ?? {})) {
          const byPid = (newest[channel] ??= {});
          if ((byPid[screen.pid]?.at ?? -Infinity) <= sample.at) {
            byPid[screen.pid] = sample;
          }
        }
      }
      return Object.fromEntries(
        Object.entries(newest).map(([channel, byPid]) => [
          channel,
          Object.fromEntries(Object.entries(byPid).map(([id, { value }]) => [id, value])),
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
        Object.entries(screen.samples ?? {}).map(([channel, sample]) => ({
          channel,
          screen,
          sample,
        })),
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

    /** `#context`, and the latest samples, gathered only if the feature reads them. */
    #eventContext(): EventContext<T> {
      const newest = () => this.#newest();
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
  // What `@callable()` does, without decorator syntax a library build would have to transform:
  // it records the method and ignores the context.
  /* oxlint-disable typescript/unbound-method, typescript/no-unsafe-type-assertion */
  callable()(FeatureRoom.prototype.act, {} as ClassMethodDecoratorContext);
  /* oxlint-enable typescript/unbound-method, typescript/no-unsafe-type-assertion */
  return FeatureRoom;
}

function frame(view: unknown): string {
  return JSON.stringify({ type: "room.view", view } satisfies ServerMessage);
}

function streamFrame(stream: Omit<StreamMessage, "type">): string {
  return JSON.stringify({ type: "room.stream", ...stream } satisfies ServerMessage);
}

/** A stream batch of `samples`, `left` and the derived channels' run; undefined when it holds nothing. */
function streamBatch(
  samples: Samples,
  left: ReadonlySet<ParticipantId>,
  derived: DerivedChanges | undefined,
): Omit<StreamMessage, "type"> | undefined {
  const cleared = derived?.cleared ?? {};
  const batch = {
    samples: { ...samples, ...derived?.values },
    left: [...left],
    ...(Object.keys(cleared).length > 0 && { cleared }),
  };
  if (Object.keys(batch.samples).length === 0 && left.size === 0 && !batch.cleared) {
    return undefined;
  }
  return batch;
}

function noChanges(): PendingStream {
  return { samples: {}, left: new Set<ParticipantId>() };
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
