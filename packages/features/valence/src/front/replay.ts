/** A valence a bar received, and when (in `performance.now()` milliseconds). */
export interface Sample {
  at: number;
  v: number;
}

/**
 * How far behind the stream a bar is drawn: about two of a phone's sends, so there's nearly always
 * a sample on each side of the moment drawn to glide between.
 */
export const REPLAY_DELAY_MS = 100;

/**
 * Where the samples put a bar at time `at`: on the straight line between the two around it, the
 * first before they start and the last once they run out; 0 with none. A NaN (no reading) is a
 * step: the value before it holds until its moment, and it until the next sample's.
 */
export function replayAt(samples: ReadonlyArray<Sample>, at: number): number {
  const next = samples.findIndex((sample) => sample.at > at);
  if (next === -1) {
    return samples.at(-1)?.v ?? 0;
  }
  if (next === 0) {
    return samples[0].v;
  }
  const from = samples[next - 1];
  const to = samples[next];
  if (Number.isNaN(from.v) || Number.isNaN(to.v)) {
    return from.v;
  }
  return from.v + ((to.v - from.v) * (at - from.at)) / (to.at - from.at);
}

/**
 * The samples with `v` received at `at`, for drawing `delay` behind. A phone doesn't resend a held
 * valence, so after a pause the bar holds where it was until `at − delay`: it starts to glide as the
 * valence arrives, rather than jumping most of the way at once.
 */
export function receive(
  samples: ReadonlyArray<Sample>,
  at: number,
  v: number,
  delay: number,
): Array<Sample> {
  const last = samples.at(-1);
  if (!last) {
    return [{ at, v }];
  }
  const held = last.at < at - delay ? [{ at: at - delay, v: last.v }] : [];
  return [...samples, ...held, { at, v }];
}
