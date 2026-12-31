import type { Flip } from "./poses.ts";

/** How one phone looks at a moment. */
export interface PhoneLook {
  /** How lit up its whole screen is, from 0 to 1. */
  level: number;
  /** How much light what's on its screen gives off. */
  light: number;
  /** The colour of that light, 0 to 255 a channel, if not a screen's usual cool white. */
  colour?: readonly [number, number, number];
  /** How much of what's on its screen shows, from 0 to 1. */
  showing: number;
  /** What's on its screen, in words: it's drawn again only when this changes. */
  says: string;
  draw: (ctx: CanvasRenderingContext2D) => void;
  /** How it's held, in a film whose phones flip. */
  flip?: Flip;
}

/** Everything in the room at a moment. */
export interface Shot {
  drawFront: (ctx: CanvasRenderingContext2D) => void;
  phoneOf: (id: string) => PhoneLook;
  /** How far through a sway everyone is, from 0 to 1. */
  sway: number;
  /** How far down the viewer's phone is, from being held up to be looked at, 0, to out of the way, 1. */
  lowered: number;
  /** How dark it all is, from 0 to 1, as a film fades in or out. */
  dark?: number;
}

/** A video of a demo being used in the room. Every shot is worked out from its time alone. */
export interface Film {
  name: string;
  seconds: number;
  /** Loads what the shot at `now` needs, for a film with footage. */
  ready?: (now: number) => Promise<void>;
  shotAt: (now: number) => Shot;
  /** All its sound. One that takes a while tells `onProgress` how far it's got, from 0 to 1. */
  hear: (onProgress?: (part: number) => void) => Promise<AudioBuffer>;
  /** Makes its sounds, and its videos from them and the frames already sent. */
  makeVideos: (say: (status: string) => void) => Promise<void>;
}
