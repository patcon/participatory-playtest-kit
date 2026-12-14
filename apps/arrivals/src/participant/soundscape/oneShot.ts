import { dbToGain, distanceEffect } from "./soundProgram.ts";

export interface OneShot {
  buffer: AudioBuffer;
  gainDb: number;
  pan: number;
  /** 0 (close) to 1 (far): quieter, and duller. */
  distance: number;
}

/** Plays `buffer` once into `destination`, starting `when` (`ctx.currentTime`, now if omitted). */
export function playOneShot(
  ctx: AudioContext,
  destination: AudioNode,
  { buffer, gainDb, pan, distance }: OneShot,
  when?: number,
): AudioBufferSourceNode {
  const { attenuationDb, lowpassHz } = distanceEffect(distance);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowpassHz;
  const gain = ctx.createGain();
  gain.gain.value = dbToGain(gainDb + attenuationDb);
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;
  source.connect(filter).connect(gain).connect(panner).connect(destination);
  source.addEventListener("ended", () => panner.disconnect());
  source.start(when ?? ctx.currentTime);
  return source;
}
