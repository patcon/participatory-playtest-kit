/** Heads `param` toward `value` from `at`, dropping whatever was scheduled after it. */
export function glide(param: AudioParam, value: number, at: number, timeConstant: number): void {
  param.cancelScheduledValues(at);
  param.setValueAtTime(param.value, at);
  param.setTargetAtTime(value, at, timeConstant);
}

/** Sets `param` to `value` at `at`, dropping whatever was scheduled after it: for while it can't be heard. */
export function jump(param: AudioParam, value: number, at: number): void {
  param.cancelScheduledValues(at);
  param.setValueAtTime(value, at);
}

const FADE_STEPS = 16;

/**
 * Fades `param` from where it is to silence over `seconds` from `at`, on a cos² curve: it holds up
 * longer than a straight line, then lets go. Built from linear ramps rather than
 * `setValueCurveAtTime`, which throws if anything is scheduled while it runs (a restart mid-fade).
 */
export function fadeOut(param: AudioParam, at: number, seconds: number): void {
  const from = param.value;
  param.cancelScheduledValues(at);
  param.setValueAtTime(from, at);
  for (let step = 1; step <= FADE_STEPS; step++) {
    param.linearRampToValueAtTime(
      from * Math.cos(((step / FADE_STEPS) * Math.PI) / 2) ** 2,
      at + (seconds * step) / FADE_STEPS,
    );
  }
}
