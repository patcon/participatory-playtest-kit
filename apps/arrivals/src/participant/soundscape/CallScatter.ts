import { playOneShot } from "./oneShot.ts";
import { callDistance, callFiles, callsPerSecond, curveDb } from "./soundProgram.ts";
import type { Calls } from "./soundProgram.ts";

/** How often the scatter wakes, and how far ahead of now it schedules calls. */
const TICK_MS = 250;
const AHEAD_S = 0.5;

/**
 * Animal calls at random moments (a Poisson process): each one's file, level, side and distance
 * drawn for the fill when it's scheduled. Runs only while started.
 */
export class CallScatter {
  #ctx: AudioContext;
  #calls: Calls;
  #sounds: ReadonlyMap<string, AudioBuffer>;
  #destination: AudioNode;
  #timer: ReturnType<typeof setInterval> | null = null;
  #nextAt = 0;
  #fill = 0;

  constructor(
    ctx: AudioContext,
    calls: Calls,
    sounds: ReadonlyMap<string, AudioBuffer>,
    destination: AudioNode,
  ) {
    this.#ctx = ctx;
    this.#calls = calls;
    this.#sounds = sounds;
    this.#destination = destination;
  }

  /** Scatters calls for `fill`, starting if stopped. */
  run(fill: number): void {
    this.#fill = fill;
    if (this.#timer === null) {
      this.#nextAt = this.#ctx.currentTime + this.#gap();
      this.#timer = setInterval(() => this.#schedule(), TICK_MS);
    }
  }

  stop(): void {
    if (this.#timer !== null) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
  }

  #gap(): number {
    return -Math.log(1 - Math.random()) / callsPerSecond(this.#calls.perSecond, this.#fill);
  }

  #schedule(): void {
    const now = this.#ctx.currentTime;
    const horizon = now + AHEAD_S;
    // A hidden tab's timers slow to once a second or less: skip the calls missed, rather than bunching them.
    if (this.#nextAt < now) {
      this.#nextAt = now + this.#gap();
    }
    while (this.#nextAt < horizon) {
      this.#play(this.#nextAt);
      this.#nextAt += this.#gap();
    }
  }

  #play(when: number): void {
    const { gainDb, loudness, distance, pools } = this.#calls;
    const files = callFiles(pools, this.#fill);
    const buffer = this.#sounds.get(files[Math.floor(Math.random() * files.length)] ?? "");
    if (!buffer) {
      return;
    }
    const shot = {
      buffer,
      distance: callDistance(distance, this.#fill, Math.random()),
      gainDb: gainDb + curveDb(loudness, this.#fill),
      pan: Math.random() * 1.8 - 0.9,
    };
    playOneShot(this.#ctx, this.#destination, shot, when);
  }
}
