import type { ComponentType } from "react";
import type { AudioSignal, Kind } from "./settings.ts";

/** One running sound. Built by a voice on start, fed signals while playing, torn down on stop. */
export interface Sound<O> {
  update(signal: AudioSignal): void;
  configure(options: O): void;
  /** Stops scheduling and silences what's held. The caller fades `out` first, and disconnects it after. */
  stop(): void;
}

/** A kind of sound: its options, their defaults, its options' fields, and how to start it into `out`. */
export interface Voice<O> extends Kind<O> {
  start(ctx: AudioContext, out: AudioNode, options: O): Sound<O>;
  Options: ComponentType<{ value: O; onChange(value: O): void }>;
}
