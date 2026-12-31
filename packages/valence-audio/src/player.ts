import type { AudioChoice, AudioSignal } from "./settings.ts";
import { play } from "./voices.ts";
import type { Playing } from "./voices.ts";

/** What a screen wants to hear now. */
export interface Wanted {
  playing: boolean;
  /** 0 to 1. */
  volume: number;
  choice: AudioChoice;
  signal: AudioSignal;
}

/**
 * One screen's audio: an `AudioContext`, made on first need and kept, and the sound playing in it.
 * `set` converges it on what's wanted, however often it's called with the same.
 */
export interface Player {
  set: (wanted: Wanted) => void;
  /** Starts the context from a tap, as browsers start audio only from a user gesture. */
  unlock: () => void;
  /** Closes the context. A later `set` makes a new one. */
  release: () => void;
  subscribe: (listener: () => void) => () => void;
  /** Whether the context is running: false before one exists, and while the browser holds it. */
  running: () => boolean;
}

/** Time constants, in seconds: about three of each to get there. */
const FADE_OUT = 1;
/** For a sound that comes in once someone has a valence. */
export const FADE_IN = 0.5;
const SWAP = 0.1;

interface Engine {
  ctx: AudioContext;
  volume: GainNode;
  /** To silence while no one has a valence. */
  fade: GainNode;
}

interface Current {
  playing: Playing;
  /** Its own gain, to fade it out on its own when it stops or another kind takes over. */
  out: GainNode;
  options: string;
}

export function createPlayer(): Player {
  let engine: Engine | null = null;
  let current: Current | null = null;
  /** The valence last passed on; undefined to pass on the next whatever it is. */
  let valence: number | null | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  const ensure = (): Engine => {
    if (engine === null) {
      const ctx = new AudioContext();
      const volume = ctx.createGain();
      volume.connect(ctx.destination);
      const fade = ctx.createGain();
      fade.gain.value = 0;
      fade.connect(volume);
      ctx.addEventListener("statechange", notify);
      engine = { ctx, volume, fade };
      notify();
    }
    return engine;
  };

  const stopCurrent = () => {
    if (current === null || engine === null) {
      return;
    }
    const { playing, out } = current;
    current = null;
    valence = undefined;
    out.gain.setTargetAtTime(0, engine.ctx.currentTime, SWAP);
    setTimeout(() => {
      playing.stop();
      out.disconnect();
    }, 600);
  };

  const start = ({ ctx, fade }: Engine, choice: AudioChoice) => {
    stopCurrent();
    const out = ctx.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(1, ctx.currentTime, SWAP);
    out.connect(fade);
    current = { playing: play(ctx, out, choice), out, options: JSON.stringify(choice.options) };
  };

  const follow = ({ ctx, fade }: Engine, playing: Playing, signal: AudioSignal) => {
    if (signal.valence === valence) {
      return;
    }
    valence = signal.valence;
    playing.update(signal);
    const silent = valence === null;
    fade.gain.setTargetAtTime(silent ? 0 : 1, ctx.currentTime, silent ? FADE_OUT : FADE_IN);
  };

  const pause = () => {
    stopCurrent();
    const ctx = engine?.ctx;
    if (ctx?.state === "running" && idle === undefined) {
      idle = setTimeout(() => void ctx.suspend(), 1000);
    }
  };

  return {
    set({ playing, volume, choice, signal }) {
      if (!playing) {
        pause();
        return;
      }
      clearTimeout(idle);
      idle = undefined;
      const e = ensure();
      if (e.ctx.state === "suspended") {
        void e.ctx.resume();
      }
      e.volume.gain.setTargetAtTime(volume, e.ctx.currentTime, 0.05);
      if (current?.playing.kind !== choice.kind) {
        start(e, choice);
      }
      const now = current!;
      const options = JSON.stringify(choice.options);
      if (now.options !== options) {
        now.options = options;
        now.playing.configure(choice);
      }
      follow(e, now.playing, signal);
    },
    unlock() {
      void ensure().ctx.resume();
    },
    release() {
      stopCurrent();
      clearTimeout(idle);
      idle = undefined;
      void engine?.ctx.close();
      engine = null;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    running: () => engine?.ctx.state === "running",
  };
}
