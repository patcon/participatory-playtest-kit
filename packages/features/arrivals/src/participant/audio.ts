let context: AudioContext | null = null;

/**
 * Call it from a tap: iOS and Chrome only let audio start from a user gesture, after which the
 * context can play whenever. Playing a silent sample in the same tap is what unlocks older iOS.
 */
export function unlockAudio(): void {
  if (typeof AudioContext === "undefined") {
    return;
  }
  context ??= new AudioContext();
  void context.resume();
  const silence = context.createBufferSource();
  silence.buffer = context.createBuffer(1, 1, context.sampleRate);
  silence.connect(context.destination);
  silence.start();
}

export function unlockedAudio(): AudioContext | null {
  return context;
}
