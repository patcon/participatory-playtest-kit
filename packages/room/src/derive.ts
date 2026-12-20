import type { Derivation, ParticipantId, StreamHistory, TimedSample } from "./feature.ts";
import type { StreamMessage } from "./protocol.ts";

/** One participant's value on one channel, as a stream batch carries it. */
type Value = StreamMessage["samples"][string][ParticipantId];

/** A derivation as the room holds it, past its feature's types. */
export type AnyDerivation = Derivation<Record<string, Value>, Value>;

/** What one run adds to a stream batch: values by channel and pid, and pids whose value went, by channel. */
export interface DerivedChanges {
  values: StreamMessage["samples"];
  cleared: Record<string, Array<ParticipantId>>;
  /**
   * In how many ms a channel this run skipped is due, when it has samples it hasn't read; the room
   * sends a batch then, so a participant's last moves are never left out until the next.
   */
  dueIn: number | undefined;
}

/**
 * A feature's derived channels in one room, in memory: the history of the streams they read,
 * each channel's latest values, and when each last ran. The room records samples into it and runs
 * it when a stream batch goes out; it has no clock of its own.
 */
export class DerivedChannels {
  readonly #derive: ReadonlyArray<[string, AnyDerivation]>;
  /** Each stream channel some derivation reads, to the longest window reading it. */
  readonly #windows = new Map<string, number>();
  /** By stream channel and pid, samples in arrival order, trimmed to the channel's window. */
  readonly #history = new Map<string, Map<ParticipantId, Array<TimedSample<Value>>>>();
  /** By derived channel, its last run's values: what screens were last sent. */
  readonly #values = new Map<string, Map<ParticipantId, Value>>();
  readonly #ranAt = new Map<string, number>();
  /** Derived channels with samples recorded since they last ran. */
  readonly #unread = new Set<string>();

  constructor(derive: Record<string, AnyDerivation>) {
    this.#derive = Object.entries(derive);
    for (const [, { from, windowMs }] of this.#derive) {
      for (const channel of from) {
        this.#windows.set(channel, Math.max(this.#windows.get(channel) ?? 0, windowMs));
      }
    }
  }

  /** Keeps `sample` if some derivation reads `channel`. Samples must come in order of `at`. */
  record(channel: string, pid: ParticipantId, sample: TimedSample<Value>): void {
    const windowMs = this.#windows.get(channel);
    if (windowMs === undefined) {
      return;
    }
    const byPid = this.#history.get(channel) ?? new Map<ParticipantId, Array<TimedSample<Value>>>();
    this.#history.set(channel, byPid);
    const samples = byPid.get(pid) ?? [];
    byPid.set(pid, samples);
    samples.push(sample);
    samples.splice(0, firstKept(samples, sample.at - windowMs));
    for (const [derived, { from }] of this.#derive) {
      if (from.includes(channel)) {
        this.#unread.add(derived);
      }
    }
  }

  /** Drops a participant who left: its history, and its values from the next run's `previous`. */
  forget(pid: ParticipantId): void {
    for (const byPid of [...this.#history.values(), ...this.#values.values()]) {
      byPid.delete(pid);
    }
  }

  /** Every channel's values from its last run, for a screen that just connected. */
  current(): DerivedChanges["values"] {
    return Object.fromEntries(
      [...this.#values].map(([channel, byPid]) => [channel, Object.fromEntries(byPid)]),
    );
  }

  /**
   * Runs each channel last run at least its `everyMs` ago, or every channel when `left` has anyone,
   * and returns what changed, and when to come back for those it skipped. Screens forgot everything of those in `left`, so their values go
   * again. A channel's first run here can't know what screens hold from before the room slept, so
   * it clears each of `present` it gives no value.
   */
  run(
    now: number,
    present: ReadonlySet<ParticipantId>,
    left: ReadonlySet<ParticipantId>,
  ): DerivedChanges {
    this.#trim(now);
    const changes: DerivedChanges = { values: {}, cleared: {}, dueIn: undefined };
    for (const [channel, derivation] of this.#derive) {
      const dueIn = (this.#ranAt.get(channel) ?? -Infinity) + derivation.everyMs - now;
      if (left.size === 0 && dueIn > 0) {
        if (this.#unread.has(channel)) {
          changes.dueIn = Math.min(changes.dueIn ?? Infinity, dueIn);
        }
        continue;
      }
      const { values, cleared } = this.#runChannel(channel, derivation, now, present, left);
      if (Object.keys(values).length > 0) {
        changes.values[channel] = values;
      }
      if (cleared.length > 0) {
        changes.cleared[channel] = cleared;
      }
    }
    return changes;
  }

  /** Drops samples older than each stream channel's window needs. */
  #trim(now: number): void {
    for (const [channel, byPid] of this.#history) {
      const cutoff = now - (this.#windows.get(channel) ?? 0);
      for (const samples of byPid.values()) {
        samples.splice(0, firstKept(samples, cutoff));
      }
    }
  }

  /** Runs one derived channel, keeps its values, and returns what screens need of them. */
  #runChannel(
    channel: string,
    derivation: AnyDerivation,
    now: number,
    present: ReadonlySet<ParticipantId>,
    left: ReadonlySet<ParticipantId>,
  ) {
    this.#unread.delete(channel);
    const before = this.#values.get(channel);
    const after = new Map(
      derivation.run(this.#historyFor(derivation, now), now, before ?? new Map()),
    );
    this.#values.set(channel, after);
    this.#ranAt.set(channel, now);
    return changesBetween(before, after, present, left);
  }

  /** `derivation`'s `from` channels, each pid's samples cut to its own window. */
  #historyFor(derivation: AnyDerivation, now: number): StreamHistory<Record<string, Value>> {
    const cutoff = now - derivation.windowMs;
    return Object.fromEntries(
      derivation.from.map((channel) => [
        channel,
        new Map(
          [...(this.#history.get(channel) ?? [])].map(([pid, samples]) => [
            pid,
            samples.slice(firstKept(samples, cutoff)),
          ]),
        ),
      ]),
    );
  }
}

/**
 * Where a window opening at `cutoff` starts in `samples`: at the last sample before it, which says
 * what the value was when it opened, or the first when none is before it.
 */
function firstKept(samples: ReadonlyArray<TimedSample<Value>>, cutoff: number): number {
  const inside = samples.findIndex(({ at }) => at >= cutoff);
  return Math.max(0, (inside === -1 ? samples.length : inside) - 1);
}

/**
 * What screens holding a channel's `before` (undefined on its first run here) need to show `after`:
 * each value that changed or is new to them, and each pid whose value went. Those in `left` were
 * forgotten by screens, so their values go again and nothing of theirs is cleared.
 */
function changesBetween(
  before: ReadonlyMap<ParticipantId, Value> | undefined,
  after: ReadonlyMap<ParticipantId, Value>,
  present: ReadonlySet<ParticipantId>,
  left: ReadonlySet<ParticipantId>,
) {
  const values = Object.fromEntries(
    [...after].filter(
      ([pid, value]) =>
        before === undefined ||
        left.has(pid) ||
        !before.has(pid) ||
        JSON.stringify(before.get(pid)) !== JSON.stringify(value),
    ),
  );
  const cleared = [...(before?.keys() ?? present)].filter(
    (pid) => !after.has(pid) && !left.has(pid),
  );
  return { values, cleared };
}
