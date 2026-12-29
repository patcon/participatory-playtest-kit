/** One phone's sound, heard as loud as the circle's near. Each phone's is a little different, and none keeps time with another. */
export interface Voice {
  /** Follows how lit the phone is, 0 to 1, over about three of `constantS`. */
  follow: (level: number, constantS: number) => void;
  /** Sets its pitch, if it has one to set. */
  tune?: (hz: number) => void;
  /** Ends it at once: whoever calls fades it out first. */
  stop: () => void;
}

export type MakeVoice = (context: AudioContext, out: AudioNode) => Voice;
